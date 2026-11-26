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
    defaultPath: '/api/v3/profile/AAPL',
    probePath: '/api/v3/profile/AAPL',
    probeQuery: {},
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

  // 2. DELETE /api/vault/keys/:id
  if (reqPathname.startsWith('/api/vault/keys/')) {
    const keyId = decodeURIComponent(reqPathname.slice('/api/vault/keys/'.length));
    if (reqMethod === 'DELETE') {
      const deleted = vaultStore.deleteKey(keyId);
      return safeSendJson(res, deleted ? 200 : 404, { ok: deleted, id: keyId }, corsHeaders);
    }
    return safeSendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' }, { ...corsHeaders, Allow: 'DELETE' });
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

      if (body.keyId) {
        if (upstream.status === 429) {
          vaultStore.updateKeyStatus(String(body.keyId), 'COOLDOWN', Date.now() + DEFAULT_COOLDOWN_MS);
        } else if (upstream.status === 401 || upstream.status === 403) {
          vaultStore.updateKeyStatus(String(body.keyId), 'INVALID', 0);
        } else if (upstream.status >= 200 && upstream.status < 300) {
          vaultStore.updateKeyStatus(String(body.keyId), 'ACTIVE', 0);
        }
      }

      return safeSendJson(
        res,
        200,
        {
          ok: upstream.status >= 200 && upstream.status < 300,
          provider,
          httpStatus: upstream.status,
          statusText: upstream.statusText || '',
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

        if (upstream.status === 429 && candidate.id) {
          vaultStore.updateKeyStatus(candidate.id, 'COOLDOWN', Date.now() + DEFAULT_COOLDOWN_MS);
          continue; // 自動輪替下一把可用金鑰
        }

        if ((upstream.status === 401 || upstream.status === 403) && candidate.id) {
          vaultStore.updateKeyStatus(candidate.id, 'INVALID', 0);
          continue;
        }

        if (upstream.status >= 200 && upstream.status < 300 && candidate.id) {
          vaultStore.updateKeyStatus(candidate.id, 'ACTIVE', 0);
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
  handleVaultApiRequest,
};
