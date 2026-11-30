/**
 * financialProxyClient.ts
 * 前端雙模金融憑證調度原語 (Server-Side Credential Injection Mesh + SmartKeyRotator 離線輪替 — Spec 0251 T04/T06)
 */

import { ProviderType } from './apiKeyPoolTypes';
import { globalKeyRotator, ensureKeyPoolHydrated } from './smartKeyRotator';

export interface VaultKeySummary {
  id: string;
  provider: string;
  label: string;
  maskedPreview: string;
  enabled: boolean;
  status: 'ACTIVE' | 'COOLDOWN' | 'INVALID';
  cooldownUntil?: number | null;
  updatedAt: string;
}

export interface ToggleVaultKeyResult {
  ok: boolean;
  id?: string;
  enabled?: boolean;
  error?: string;
}

export interface FinancialProxyRequestOptions<T> {
  provider: ProviderType;
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  buildOfflineUrl: (apiKey: string) => string;
  parser: (text: string) => T;
  fallbackKey?: string;
  fetcher?: typeof fetch;
  preferServerProxy?: boolean;
}

/**
 * 查詢 NAS Vault 遮罩金鑰摘要清單（零明文回傳）
 */
export async function fetchVaultKeySummaries(fetcher: typeof fetch = fetch): Promise<VaultKeySummary[] | null> {
  try {
    const res = await fetcher('/api/vault/keys', { method: 'GET', credentials: 'same-origin' });
    if (!res.ok) return null;
    const json = await res.json();
    return Array.isArray(json?.keys) ? json.keys : null;
  } catch {
    return null;
  }
}

/**
 * 新增或更新 NAS 隔離金鑰庫憑證（僅傳入時加密落盤，回傳遮罩摘要）
 */
export async function upsertVaultKey(
  payload: { id?: string; provider: ProviderType; label?: string; secret: string; enabled?: boolean },
  fetcher: typeof fetch = fetch
): Promise<VaultKeySummary | null> {
  const res = await fetcher('/api/vault/keys', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json?.key ?? null;
}

/**
 * 切換 NAS 隔離金鑰庫憑證之啟用／停用狀態 (Spec 0252 T05)
 */
export async function toggleVaultKeyEnabled(
  id: string,
  enabled: boolean,
  fetcher: typeof fetch = fetch
): Promise<ToggleVaultKeyResult> {
  try {
    const res = await fetcher(`/api/vault/keys/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    });
    if (!res.ok) {
      let errMsg = `HTTP ${res.status}`;
      try {
        const errJson = await res.json();
        if (errJson?.error) errMsg = String(errJson.error);
      } catch {}
      return { ok: false, error: errMsg };
    }
    const json = await res.json();
    return {
      ok: Boolean(json?.ok ?? true),
      id: json?.id ?? id,
      enabled: typeof json?.enabled === 'boolean' ? json.enabled : enabled,
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || '網路請求失敗' };
  }
}

/**
 * 刪除 NAS 隔離金鑰庫憑證
 */
export async function deleteVaultKey(id: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await fetcher(`/api/vault/keys/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * 以 NAS_ACCESS_TOKEN 換取 HttpOnly SameSite=Strict Session Cookie (Spec 0251 T06)
 */
export async function unlockNasSession(token: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  const res = await fetcher('/api/auth/session', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  return res.ok;
}

async function parseResponsePayload<T>(res: Response, parser: (text: string) => T): Promise<T> {
  if (typeof res.text === 'function') {
    const text = await res.text();
    return parser(text);
  }
  if (typeof (res as any).json === 'function') {
    const jsonData = await (res as any).json();
    return parser(JSON.stringify(jsonData));
  }
  throw new Error('Response object lacks both text() and json()');
}

/**
 * 雙模執行外部金融 API 請求：
 * 1. NAS 在線（瀏覽器環境或顯式啟用）優先透過 POST /api/proxy/financial/:provider 由後端代注憑證與 429 輪替（瀏覽器 URL 零明文金鑰）
 * 2. 純靜態離線降級經由 SmartKeyRotator.executeWithRotation() 執行客戶端 429 輪替
 */
export async function executeFinancialProviderRequest<T>(
  options: FinancialProxyRequestOptions<T>
): Promise<T> {
  const fetcher = options.fetcher ?? fetch;
  const shouldTryServerProxy =
    options.preferServerProxy === true ||
    (options.preferServerProxy !== false && typeof window !== 'undefined');

  if (shouldTryServerProxy) {
    try {
      const proxyRes = await fetcher(`/api/proxy/financial/${encodeURIComponent(options.provider)}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: options.path,
          query: options.query || {},
        }),
      });
      if (proxyRes.ok) {
        return parseResponsePayload(proxyRes, options.parser);
      }
    } catch {
      // 無 NAS 後端時平滑降級至離線 SmartKeyRotator
    }
  }

  await ensureKeyPoolHydrated(globalKeyRotator);
  if (options.fallbackKey && options.fallbackKey.trim()) {
    globalKeyRotator.registerKey(options.provider, options.fallbackKey.trim());
  }

  // 若無任何已註冊之該供應商金鑰（如公開免 Key 查詢或測試未注入 Token），直接以無憑證公開網址執行
  if (globalKeyRotator.getKeys(options.provider).length === 0) {
    const publicRes = await fetcher(options.buildOfflineUrl(''));
    if (!publicRes.ok) {
      throw new Error(`HTTP Error: ${publicRes.status}`);
    }
    return parseResponsePayload(publicRes, options.parser);
  }

  return globalKeyRotator.executeWithRotation<T>(
    {
      provider: options.provider,
      endpointUrl: options.buildOfflineUrl,
      fetcher: async (url) => {
        const res = await fetcher(url);
        return {
          ok: res.ok,
          status: res.status,
          text: async () =>
            typeof res.text === 'function' ? res.text() : JSON.stringify(await (res as any).json()),
        } as Response;
      },
      maxRetriesPerKey: 1,
    },
    options.parser
  );
}
