import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  executeFinancialProviderRequest,
  fetchVaultKeySummaries,
  toggleVaultKeyEnabled,
} from './financialProxyClient';
import { resetGlobalKeyRotatorForTest, globalKeyRotator } from './smartKeyRotator';
import { clearKeyPoolStorage } from './apiKeyStorage';

describe('Spec 0251 T04: Financial Proxy Client (Online Proxy Mesh + Offline SmartKeyRotator)', () => {
  beforeEach(() => {
    resetGlobalKeyRotatorForTest();
    clearKeyPoolStorage();
  });

  it('1. NAS 在線模式應優先呼叫 POST /api/proxy/financial/:provider 且 URL 零明文金鑰', async () => {
    const calledUrls: string[] = [];
    const mockFetch = (async (url: RequestInfo | URL) => {
      calledUrls.push(String(url));
      return new Response(JSON.stringify({ data: [42] }), { status: 200 });
    }) as typeof fetch;

    const result = await executeFinancialProviderRequest({
      provider: 'finmind',
      path: '/api/v4/data',
      query: { dataset: 'TaiwanStockDividend', data_id: '2330' },
      buildOfflineUrl: (k) => `https://api.finmindtrade.com/api/v4/data?token=${k}`,
      parser: (txt) => JSON.parse(txt),
      fallbackKey: 'should_not_appear_in_url',
      preferServerProxy: true,
      fetcher: mockFetch,
    });

    expect(result).toEqual({ data: [42] });
    expect(calledUrls).toEqual(['/api/proxy/financial/finmind']);
    expect(calledUrls[0].includes('should_not_appear_in_url')).toBe(false);
  });

  it('2. 純靜態離線降級應經由 SmartKeyRotator.executeWithRotation() 於 429 自動輪替備援金鑰', async () => {
    globalKeyRotator.registerKey('finmind', 'key_rate_limited_1');
    globalKeyRotator.registerKey('finmind', 'key_healthy_2');

    const calledUrls: string[] = [];
    const mockFetch = (async (url: RequestInfo | URL) => {
      const s = String(url);
      calledUrls.push(s);
      if (s.startsWith('/api/proxy/financial/')) {
        throw new TypeError('Failed to fetch');
      }
      if (s.includes('key_rate_limited_1')) {
        return new Response('rate limit', { status: 429 });
      }
      return new Response(JSON.stringify({ ok: true, used: 'backup' }), { status: 200 });
    }) as typeof fetch;

    const result = await executeFinancialProviderRequest({
      provider: 'finmind',
      path: '/api/v4/data',
      buildOfflineUrl: (k) => `https://api.finmindtrade.com/api/v4/data?token=${k}`,
      parser: (txt) => JSON.parse(txt),
      preferServerProxy: true,
      fetcher: mockFetch,
    });

    expect(result).toEqual({ ok: true, used: 'backup' });
    expect(calledUrls.some((u) => u.includes('key_rate_limited_1'))).toBe(true);
    expect(calledUrls.some((u) => u.includes('key_healthy_2'))).toBe(true);
  });

  it('3. toggleVaultKeyEnabled 應呼叫 PATCH /api/vault/keys/:id 並傳遞 enabled 狀態 (Spec 0252 T05)', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, id: 'vk_1', enabled: false }), { status: 200 })
    );

    const res = await toggleVaultKeyEnabled('vk_1', false, mockFetch as unknown as typeof fetch);
    expect(res).toEqual({ ok: true, id: 'vk_1', enabled: false });
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/vault/keys/vk_1',
      expect.objectContaining({
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: false }),
      })
    );
  });

  it('4. toggleVaultKeyEnabled 當後端拒絕 (401/500) 時應回傳 ok: false 並附帶錯誤訊息', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );

    const res = await toggleVaultKeyEnabled('vk_1', true, mockFetch as unknown as typeof fetch);
    expect(res.ok).toBe(false);
  });

  it('5. fetchVaultKeySummaries 應保留後端回傳的 cooldownUntil 欄位', async () => {
    const futureTs = Date.now() + 25000;
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          keys: [
            {
              id: 'vk_cd',
              provider: 'finmind',
              label: '主帳號',
              maskedPreview: '••••1234',
              enabled: true,
              status: 'COOLDOWN',
              cooldownUntil: futureTs,
              updatedAt: '2026-11-30T00:00:00Z',
            },
          ],
        }),
        { status: 200 }
      )
    );

    const keys = await fetchVaultKeySummaries(mockFetch as unknown as typeof fetch);
    expect(keys).toHaveLength(1);
    expect(keys?.[0].cooldownUntil).toBe(futureTs);
  });
});
