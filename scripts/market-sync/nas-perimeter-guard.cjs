/**
 * nas-perimeter-guard.cjs
 * NAS 雙層認證邊界、嚴格 CORS / Same-Origin 守衛與 HTTP CSP 單一事實來源 (Spec 0251 T05/T06/T07)
 */

const crypto = require('node:crypto');

const SESSION_COOKIE_NAME = 'nas_session';
const SESSION_HMAC_CONTEXT = 'stock-tracker-nas-session-v1';

const STRICT_HTTP_CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: https: blob:",
  "connect-src 'self' https://query1.finance.yahoo.com https://openapi.twse.com.tw https://www.twse.com.tw https://www.tpex.org.tw https://api.finmindtrade.com https://financialmodelingprep.com https://www.alphavantage.co https://corsproxy.io https://api.allorigins.win https://api.codetabs.com https://finnhub.io https://api.stlouisfed.org https://api.polygon.io https://api.coingecko.com https://data.sec.gov https://api.tiingo.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];

function buildStrictHttpCsp() {
  return STRICT_HTTP_CSP_DIRECTIVES.join('; ') + ';';
}

function normalizeOriginString(raw) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

function parseAllowedOrigins(explicitOrigins) {
  const result = new Set();
  const sources = [];
  if (Array.isArray(explicitOrigins)) {
    sources.push(...explicitOrigins);
  }
  if (process.env.ALLOWED_ORIGINS) {
    sources.push(...String(process.env.ALLOWED_ORIGINS).split(','));
  }
  for (const item of sources) {
    const norm = normalizeOriginString(item);
    if (norm) result.add(norm);
  }
  return result;
}

function evaluateOriginAccess(req, allowedOriginsSet = new Set()) {
  const rawOrigin = req.headers && req.headers.origin;
  const rawReferer = req.headers && req.headers.referer;
  const candidate = rawOrigin || rawReferer;

  // 無 Origin 且無 Referer（例如同機 CLI / curl / Docker HEALTHCHECK / 直接同源導航）
  if (!candidate) {
    return { allowed: true, corsOrigin: null, hasOriginHeader: false };
  }

  const normalizedOrigin = normalizeOriginString(candidate);
  if (!normalizedOrigin) {
    return { allowed: false, corsOrigin: null, hasOriginHeader: Boolean(rawOrigin), reason: 'INVALID_ORIGIN' };
  }

  const hostHeader = String((req.headers && req.headers.host) || '').trim().toLowerCase();
  const sameHttp = hostHeader ? `http://${hostHeader}` : '';
  const sameHttps = hostHeader ? `https://${hostHeader}` : '';

  const isSameOrigin = normalizedOrigin === sameHttp || normalizedOrigin === sameHttps;
  const isWhitelisted = allowedOriginsSet instanceof Set && allowedOriginsSet.has(normalizedOrigin);

  if (isSameOrigin || isWhitelisted) {
    return {
      allowed: true,
      corsOrigin: rawOrigin ? normalizedOrigin : null,
      hasOriginHeader: Boolean(rawOrigin),
    };
  }

  return {
    allowed: false,
    corsOrigin: null,
    hasOriginHeader: Boolean(rawOrigin),
    reason: 'CROSS_ORIGIN_BLOCKED',
    origin: normalizedOrigin,
  };
}

function buildStrictCorsHeaders(originVerdict) {
  if (!originVerdict || !originVerdict.allowed || !originVerdict.corsOrigin) {
    return {};
  }
  return {
    'Access-Control-Allow-Origin': originVerdict.corsOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
    Vary: 'Origin',
  };
}

function constantTimeTokenEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function deriveSessionCookieValue(accessToken) {
  return crypto.createHmac('sha256', String(accessToken)).update(SESSION_HMAC_CONTEXT).digest('hex');
}

function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        map[key] = decodeURIComponent(val);
      } catch {
        map[key] = val;
      }
    }
  }
  return map;
}

function verifyAccessAuth(req, expectedToken) {
  if (!expectedToken) {
    return { authenticated: true, mode: 'open' };
  }
  const authHeader = String((req.headers && req.headers.authorization) || '').trim();
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (constantTimeTokenEqual(bearer, expectedToken)) {
      return { authenticated: true, mode: 'bearer' };
    }
  }
  const cookies = parseCookies(req.headers && req.headers.cookie);
  const sessionCookie = cookies[SESSION_COOKIE_NAME];
  if (sessionCookie) {
    const expectedSig = deriveSessionCookieValue(expectedToken);
    if (constantTimeTokenEqual(sessionCookie, expectedSig)) {
      return { authenticated: true, mode: 'cookie' };
    }
  }
  return { authenticated: false, mode: 'denied' };
}

function buildSessionSetCookieHeader(accessToken, { clear = false } = {}) {
  if (clear) {
    return `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;
  }
  const sig = deriveSessionCookieValue(accessToken);
  return `${SESSION_COOKIE_NAME}=${sig}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000`;
}

module.exports = {
  SESSION_COOKIE_NAME,
  buildStrictHttpCsp,
  parseAllowedOrigins,
  evaluateOriginAccess,
  buildStrictCorsHeaders,
  constantTimeTokenEqual,
  deriveSessionCookieValue,
  verifyAccessAuth,
  buildSessionSetCookieHeader,
};
