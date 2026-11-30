/**
 * vault-proxy-mesh.cjs
 * 後端 Vault 管理 API 與憑證代注代理網格 (Server-Side Credential Injection Mesh — Spec 0251 T02)
 *
 * 1. GET /api/vault/keys — 僅回傳遮罩摘要 (VaultKeySummary[])，零明文回傳
 * 2. POST /api/vault/keys — 加密寫入或更新金鑰
 * 3. DELETE /api/vault/keys/:id — 刪除指定金鑰
 * 4. POST /api/vault/probe — 後端解密代測 Provider 有效度
 * 5. POST /api/proxy/financial/:provider — 後端注入憑證與合規 User-Agent，遇 429 自動輪替下一組金鑰
 */

const { validateOutboundTargetUrl, isRedirectResponseStatus } = require('./ssrf-origin-guard.cjs');

const SEC_COMPLIANT_UA = 'StockTracker/1.0 (nas-private-vault@stocknote.org)';
const DEFAULT_COOLDOWN_MS = 60_000;

const PROVIDER_CONFIGS = {
  finmind: {
    baseUrl: 'https://api.finmindtrade.com',
    defaultPath: '/api/v4/data',
    probePath: '/api/v4/data',
    probeQuery: { dataset: 'TaiwanStockInfo' },
    authMode: 'query',
    authKeyName: 'token',
  },
  fmp: {
    baseUrl: 'https://financialmodelingprep.com',
    defaultPath: '/stable/profile',
    probePath: '/stable/profile',
    probeQuery: { symbol: 'AAPL' },
    authMode: 'query',
    authKeyName: 'apikey',
  },
  fred: {
    baseUrl: 'https://api.stlouisfed.org',
    defaultPath: '/fred/series/observations',
    probePath: '/fred/series',
    probeQuery: { series_id: 'DGS10', file_type: 'json' },
    authMode: 'query',
    authKeyName: 'api_key',
  },
  finnhub: {
    baseUrl: 'https://finnhub.io',
    defaultPath: '/api/v1/quote',
    probePath: '/api/v1/stock/profile2',
    probeQuery: { symbol: 'AAPL' },
    authMode: 'query',
    authKeyName: 'token',
  },
  alphavantage: {
    baseUrl: 'https://www.alphavantage.co',
    defaultPath: '/query',
    probePath: '/query',
    probeQuery: { function: 'GLOBAL_QUOTE', symbol: 'IBM' },
    authMode: 'query',
    authKeyName: 'apikey',
  },
  polygon: {
    baseUrl: 'https://api.polygon.io',
    defaultPath: '/v2/aggs/ticker/AAPL/prev',
    probePath: '/v1/meta/symbols/AAPL/company',
    probeQuery: {},
    authMode: 'query',
    authKeyName: 'apiKey',
  },
  tiingo: {
    baseUrl: 'https://api.tiingo.com',
    defaultPath: '/tiingo/daily/aapl/prices',
    probePath: '/tiingo/daily/aapl/prices',
    probeQuery: {},
    authMode: 'query',
    authKeyName: 'token',
  },
  coingecko: {
    baseUrl: 'https://api.coingecko.com',
    defaultPath: '/api/v3/ping',
    probePath: '/api/v3/ping',
    probeQuery: {},
    authMode: 'none',
    authKeyName: '',
  },
  sec: {
    baseUrl: 'https://data.sec.gov',
    defaultPath: '/api/xbrl/companyfacts/CIK0000320193.json',
    probePath: '/api/xbrl/companyfacts/CIK0000320193.json',
    probeQuery: {},
    authMode: 'none',
    authKeyName: '',
    extraHeaders: {
      'User-Agent': SEC_COMPLIANT_UA,
      Accept: 'application/json',
    },
  },
};

function buildProviderTargetUrl(provider, reqPath, queryObj, secret) {
  const cfg = PROVIDER_CONFIGS[provider];
  if (!cfg) return null;

  const cleanPath = typeof reqPath === 'string' && reqPath.startsWith('/') ? reqPath : cfg.defaultPath;
  const target = new URL(cleanPath, cfg.baseUrl);
  // 防止 path 夾帶不同 origin（如 //evil.com）
  if (target.origin !== new URL(cfg.baseUrl).origin) {
    return null;
  }

  if (queryObj && typeof queryObj === 'object') {
    for (const [k, v] of Object.entries(queryObj)) {
      if (v !== undefined && v !== null) {
        target.searchParams.set(k, String(v));
      }
    }
  }

  if (cfg.authMode === 'query' && cfg.authKeyName && secret) {
    target.searchParams.set(cfg.authKeyName, secret);
  }

  const ssrf = validateOutboundTargetUrl(target.toString());
  if (!ssrf.ok) return null;

  return {
    url: ssrf.normalizedUrl.toString(),
    headers: {
      Accept: 'application/json, text/plain, */*',
      ...(cfg.extraHeaders || {}),
    },
  };
}

function applyUpstreamKeyVerdict(vaultStore, keyId, status) {
  if (!keyId) return;
  if (status === 429) {
    vaultStore.updateKeyStatus(String(keyId), 'COOLDOWN', Date.now() + DEFAULT_COOLDOWN_MS);
  } else if (status === 401 || status === 403) {
    vaultStore.updateKeyStatus(String(keyId), 'INVALID', 0);
  } else if (status >= 200 && status < 300) {
    vaultStore.updateKeyStatus(String(keyId), 'ACTIVE', 0);
  }
}

/**
 * 嚴格評估上游測活回應健康度 (Spec 0252 Ticket 06)：
 * 1. HTTP 4xx / 5xx（含 404/500/502/503）一律判定非健康，絕不回退 HEALTHY
 * 2. HTTP 2xx 強制解析供應商業務錯誤 JSON（FinMind status != 200、FMP Error Message 等）
 */
function evaluateUpstreamProbeHealth(provider, httpStatus, bodyText) {
  const status = Number(httpStatus) || 0;
  if (status === 429) {
    return { healthy: false, verdictStatus: 'COOLDOWN', reason: 'HTTP_429_RATE_LIMITED' };
  }
  if (status === 401 || status === 403) {
    return { healthy: false, verdictStatus: 'INVALID', reason: `HTTP_${status}_AUTH_FAILED` };
  }
  if (status < 200 || status >= 300) {
    return { healthy: false, verdictStatus: 'ERROR', reason: `HTTP_${status}_UPSTREAM_ERROR` };
  }

  const trimmed = String(bodyText || '').trim();
  if (!trimmed || (!trimmed.startsWith('{') && !trimmed.startsWith('['))) {
    return { healthy: true, verdictStatus: 'ACTIVE', reason: null };
  }

  let parsed = null;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { healthy: true, verdictStatus: 'ACTIVE', reason: null };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { healthy: true, verdictStatus: 'ACTIVE', reason: null };
  }

  const cleanProvider = String(provider || '').trim().toLowerCase();

  // FinMind: { status: 402/400/429, msg: "..." }
  if (cleanProvider === 'finmind') {
    if (typeof parsed.status === 'number' && parsed.status !== 200) {
      const msg = String(parsed.msg || '').toLowerCase();
      if (parsed.status === 429 || /rate|limit|quota|too many/.test(msg)) {
        return { healthy: false, verdictStatus: 'COOLDOWN', reason: `FINMIND_${parsed.status}_RATE_LIMITED` };
      }
      if (parsed.status === 401 || parsed.status === 402 || parsed.status === 403 || /token|auth|invalid|expired|key/.test(msg)) {
        return { healthy: false, verdictStatus: 'INVALID', reason: `FINMIND_${parsed.status}_INVALID_KEY` };
      }
      return { healthy: false, verdictStatus: 'ERROR', reason: `FINMIND_${parsed.status}_ERROR` };
    }
    if (typeof parsed.msg === 'string' && parsed.msg.trim() && parsed.msg.trim().toLowerCase() !== 'success') {
      const msg = parsed.msg.toLowerCase();
      if (/rate|limit|quota|too many/.test(msg)) {
        return { healthy: false, verdictStatus: 'COOLDOWN', reason: 'FINMIND_RATE_LIMITED' };
      }
      if (/invalid|expired|token|error|fail|unauthorized|forbidden/.test(msg)) {
        return { healthy: false, verdictStatus: 'INVALID', reason: 'FINMIND_BUSINESS_ERROR' };
      }
    }
  }

  // FMP: { "Error Message": "..." } 或 { error: "..." }
  if (cleanProvider === 'fmp') {
    const fmpErr = parsed['Error Message'] || parsed.error || parsed.message;
    if (typeof fmpErr === 'string' && fmpErr.trim()) {
      const lower = fmpErr.toLowerCase();
      if (/limit|quota|rate|too many/.test(lower)) {
        return { healthy: false, verdictStatus: 'COOLDOWN', reason: 'FMP_RATE_LIMITED' };
      }
      if (/invalid|api\s*key|apikey|unauthorized|forbidden|expired/.test(lower)) {
        return { healthy: false, verdictStatus: 'INVALID', reason: 'FMP_INVALID_KEY' };
      }
      return { healthy: false, verdictStatus: 'ERROR', reason: 'FMP_BUSINESS_ERROR' };
    }
  }

  // 通用 JSON 業務錯誤欄位（FRED / AlphaVantage / Finnhub / Polygon / Tiingo 等）
  const genericErr =
    (typeof parsed['Error Message'] === 'string' && parsed['Error Message'].trim()) ||
    (typeof parsed.error_message === 'string' && parsed.error_message.trim()) ||
    (typeof parsed.error === 'string' && parsed.error.trim()) ||
    (typeof parsed.Note === 'string' && parsed.Note.trim()) ||
    (typeof parsed.Information === 'string' && parsed.Information.trim()) ||
    '';
  if (genericErr) {
    const lower = genericErr.toLowerCase();
    if (/rate|limit|quota|frequency|too many/.test(lower)) {
      return { healthy: false, verdictStatus: 'COOLDOWN', reason: 'UPSTREAM_RATE_LIMITED' };
    }
    if (/invalid|api\s*key|apikey|token|unauthorized|forbidden|expired/.test(lower)) {
      return { healthy: false, verdictStatus: 'INVALID', reason: 'UPSTREAM_INVALID_KEY' };
    }
    return { healthy: false, verdictStatus: 'ERROR', reason: 'UPSTREAM_BUSINESS_ERROR' };
  }

  return { healthy: true, verdictStatus: 'ACTIVE', reason: null };
}

function applyProbeVerdictToVault(vaultStore, keyId, verdict) {
  if (!keyId || !verdict) return;
  if (verdict.verdictStatus === 'COOLDOWN') {
    vaultStore.updateKeyStatus(String(keyId), 'COOLDOWN', Date.now() + DEFAULT_COOLDOWN_MS);
  } else if (verdict.verdictStatus === 'INVALID') {
    vaultStore.updateKeyStatus(String(keyId), 'INVALID', 0);
  } else if (verdict.healthy && verdict.verdictStatus === 'ACTIVE') {
    vaultStore.updateKeyStatus(String(keyId), 'ACTIVE', 0);
  }
}

async function readJsonPayload(req, readRequestBodyFn, maxBytes = 64 * 1024) {
  const buf = await readRequestBodyFn(req, maxBytes);
  const raw = buf.toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

async function handleVaultApiRequest(
  req,
  res,
  { vaultStore, upstreamFetcher = fetch, readRequestBody, safeSendJson, corsHeaders = {} }
) {
  const reqPathname = (req.url || '/').split('?')[0];
  const reqMethod = (req.method || 'GET').toUpperCase();

  // 1. /api/vault/keys
  if (reqPathname === '/api/vault/keys') {
    if (reqMethod === 'GET') {
      const keys = vaultStore.listKeySummaries();
      return safeSendJson(res, 200, { ok: true, keys }, corsHeaders);
    }
    if (reqMethod === 'POST') {
      try {
        const body = await readJsonPayload(req, readRequestBody);
        const provider = String(body.provider || '').trim().toLowerCase();
        if (!PROVIDER_CONFIGS[provider]) {
          return safeSendJson(res, 400, { error: 'UNSUPPORTED_PROVIDER', provider }, corsHeaders);
        }
        const summary = vaultStore.upsertKey({
          id: body.id,
          provider,
          label: body.label || '',
          secret: body.secret,
          enabled: body.enabled !== false,
        });
        return safeSendJson(res, 200, { ok: true, key: summary }, corsHeaders);
      } catch (err) {
        return safeSendJson(res, 400, { error: 'INVALID_VAULT_PAYLOAD', message: err?.message || 'Bad request' }, corsHeaders);
      }
    }
    return safeSendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { ...corsHeaders, Allow: 'GET, POST' });
  }

  // 2. PATCH / DELETE /api/vault/keys/:id
  if (reqPathname.startsWith('/api/vault/keys/')) {
    const keyId = decodeURIComponent(reqPathname.slice('/api/vault/keys/'.length));
    if (reqMethod === 'PATCH') {
      try {
        const body = await readJsonPayload(req, readRequestBody);
        if (typeof body.enabled !== 'boolean') {
          return safeSendJson(res, 400, { error: 'INVALID_ENABLED_FLAG', message: 'enabled 必須為布林值' }, corsHeaders);
        }
        const updated = vaultStore.setKeyEnabled(keyId, body.enabled);
        if (!updated) {
          return safeSendJson(res, 404, { ok: false, error: 'VAULT_KEY_NOT_FOUND', id: keyId }, corsHeaders);
        }
        return safeSendJson(res, 200, { ok: true, id: keyId, enabled: body.enabled }, corsHeaders);
      } catch (err) {
        return safeSendJson(res, 400, { error: 'INVALID_VAULT_PAYLOAD', message: err?.message || 'Bad request' }, corsHeaders);
      }
    }
    if (reqMethod === 'DELETE') {
      const deleted = vaultStore.deleteKey(keyId);
      return safeSendJson(res, deleted ? 200 : 404, { ok: deleted, id: keyId }, corsHeaders);
    }
    return safeSendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { ...corsHeaders, Allow: 'PATCH, DELETE' });
  }

  // 3. POST /api/vault/probe
  if (reqPathname === '/api/vault/probe') {
    if (reqMethod !== 'POST') {
      return safeSendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { ...corsHeaders, Allow: 'POST' });
    }
    try {
      const body = await readJsonPayload(req, readRequestBody);
      let provider = String(body.provider || '').trim().toLowerCase();
      let secret = typeof body.secret === 'string' ? body.secret.trim() : '';

      if (body.keyId) {
        const rec = vaultStore.getKeyRecordWithSecret(String(body.keyId));
        if (!rec) {
          return safeSendJson(res, 404, { error: 'VAULT_KEY_NOT_FOUND' }, corsHeaders);
        }
        provider = rec.provider;
        secret = rec.secret;
      }

      const cfg = PROVIDER_CONFIGS[provider];
      if (!cfg) {
        return safeSendJson(res, 400, { error: 'UNSUPPORTED_PROVIDER', provider }, corsHeaders);
      }

      const built = buildProviderTargetUrl(provider, cfg.probePath, cfg.probeQuery, secret);
      if (!built) {
        return safeSendJson(res, 403, { error: 'SSRF_GUARD_BLOCKED' }, corsHeaders);
      }

      const start = Date.now();
      const upstream = await upstreamFetcher(built.url, {
        method: 'GET',
        headers: built.headers,
        redirect: 'manual',
      });

      if (isRedirectResponseStatus(upstream.status)) {
        return safeSendJson(
          res,
          403,
          { error: 'SSRF_REDIRECT_BLOCKED', httpStatus: upstream.status },
          corsHeaders
        );
      }

      const text = await upstream.text();
      const latencyMs = Date.now() - start;
      const verdict = evaluateUpstreamProbeHealth(provider, upstream.status, text);
      applyProbeVerdictToVault(vaultStore, body.keyId, verdict);

      return safeSendJson(
        res,
        200,
        {
          ok: verdict.healthy,
          provider,
          httpStatus: upstream.status,
          statusText: upstream.statusText || '',
          ...(verdict.reason ? { error: verdict.reason } : {}),
          latencyMs,
          body: text.slice(0, 4096),
        },
        corsHeaders
      );
    } catch (err) {
      return safeSendJson(res, 502, { error: 'VAULT_PROBE_FAILED', message: err?.message || 'Probe error' }, corsHeaders);
    }
  }

  // 4. POST /api/proxy/financial/:provider
  if (reqPathname.startsWith('/api/proxy/financial/')) {
    if (reqMethod !== 'POST') {
      return safeSendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { ...corsHeaders, Allow: 'POST' });
    }
    const provider = decodeURIComponent(reqPathname.slice('/api/proxy/financial/'.length)).trim().toLowerCase();
    const cfg = PROVIDER_CONFIGS[provider];
    if (!cfg) {
      return safeSendJson(res, 400, { error: 'UNSUPPORTED_PROVIDER', provider }, corsHeaders);
    }

    let body = {};
    try {
      body = await readJsonPayload(req, readRequestBody);
    } catch {
      return safeSendJson(res, 400, { error: 'INVALID_JSON' }, corsHeaders);
    }

    const candidates = cfg.authMode === 'none'
      ? [{ id: null, secret: '' }]
      : vaultStore.listActiveDecryptedKeys(provider);

    if (cfg.authMode !== 'none' && candidates.length === 0) {
      return safeSendJson(
        res,
        503,
        { error: 'NO_ACTIVE_VAULT_KEY', provider, message: `金鑰庫中無可用的 ${provider} 金鑰` },
        corsHeaders
      );
    }

    let lastStatus = 502;
    let lastBody = '';
    let lastContentType = 'application/json; charset=utf-8';

    for (const candidate of candidates) {
      const built = buildProviderTargetUrl(provider, body.path, body.query, candidate.secret);
      if (!built) {
        return safeSendJson(res, 403, { error: 'SSRF_GUARD_BLOCKED' }, corsHeaders);
      }

      try {
        const upstream = await upstreamFetcher(built.url, {
          method: 'GET',
          headers: built.headers,
          redirect: 'manual',
        });

        if (isRedirectResponseStatus(upstream.status)) {
          return safeSendJson(res, 403, { error: 'SSRF_REDIRECT_BLOCKED', status: upstream.status }, corsHeaders);
        }

        lastStatus = upstream.status;
        lastContentType = upstream.headers?.get?.('content-type') || 'application/json; charset=utf-8';
        lastBody = await upstream.text();

        applyUpstreamKeyVerdict(vaultStore, candidate.id, upstream.status);
        if ((upstream.status === 429 || upstream.status === 401 || upstream.status === 403) && candidate.id) {
          continue; // 自動輪替下一把可用金鑰
        }

        if (res.headersSent || res.writableEnded) return;
        res.writeHead(upstream.status, { 'Content-Type': lastContentType, ...corsHeaders });
        res.end(lastBody);
        return;
      } catch (err) {
        lastStatus = 502;
        lastBody = JSON.stringify({ error: 'UPSTREAM_FETCH_ERROR', message: err?.message || 'Fetch error' });
      }
    }

    if (res.headersSent || res.writableEnded) return;
    res.writeHead(lastStatus, { 'Content-Type': lastContentType, ...corsHeaders });
    res.end(lastBody);
    return;
  }

  return safeSendJson(res, 404, { error: 'VAULT_ENDPOINT_NOT_FOUND' }, corsHeaders);
}

module.exports = {
  PROVIDER_CONFIGS,
  SEC_COMPLIANT_UA,
  buildProviderTargetUrl,
  evaluateUpstreamProbeHealth,
  handleVaultApiRequest,
};
