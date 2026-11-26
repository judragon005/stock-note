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
  updatedAt: string;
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
 * 刪除 NAS 隔離金鑰庫憑證
 */
export async function deleteVaultKey(id: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  const res = await fetcher(`/api/vault/keys/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  return res.ok;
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

/**
 * 雙模執行外部金融 API 請求：
 * 1. NAS 在線優先透過 POST /api/proxy/financial/:provider 由後端代注憑證與 429 輪替（瀏覽器 URL 零明文金鑰）
 * 2. 純靜態離線降級經由 SmartKeyRotator.executeWithRotation() 執行客戶端 429 輪替
 */
export async function executeFinancialProviderRequest<T>(
  options: FinancialProxyRequestOptions<T>
): Promise<T> {
  const fetcher = options.fetcher ?? fetch;

  if (options.preferServerProxy !== false) {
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
        const text = await proxyRes.text();
        return options.parser(text);
      }
    } catch {
      // 無 NAS 後端時平滑降級至離線 SmartKeyRotator
    }
  }

  await ensureKeyPoolHydrated(globalKeyRotator);
  if (options.fallbackKey && options.fallbackKey.trim()) {
    globalKeyRotator.registerKey(options.provider, options.fallbackKey.trim());
  }

  return globalKeyRotator.executeWithRotation<T>(
    {
      provider: options.provider,
      endpointUrl: options.buildOfflineUrl,
      fetcher: (url) => fetcher(url),
      maxRetriesPerKey: 1,
    },
    options.parser
  );
}
