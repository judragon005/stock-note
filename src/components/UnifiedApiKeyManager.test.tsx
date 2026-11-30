import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  UnifiedApiKeyManager,
  PROVIDER_CONFIGS,
  DISPLAYED_PROVIDERS,
  computeProviderKeyCount,
  computeProviderStatusTone,
  computeKeyCooldownSecondsMap,
  executeAddKeyFlow,
  executeToggleKeyEnabledFlow,
  executeDeleteKeyFlow,
  executeProbeKeyFlow,
} from './UnifiedApiKeyManager';
import { probeApiKey } from '../engine/apiKeyHealthProbe';
import { createDefaultApiKeyItem } from '../engine/apiKeyPoolTypes';
import { maskApiKey } from '../engine/apiKeyStorage';
import { VaultKeySummary } from '../engine/financialProxyClient';

describe('UnifiedApiKeyManager - 統一金融 API 金鑰控制台 (Spec 0252 T05/T06)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. 活躍供應商收斂規格檢驗 (剔除 4 幽靈供應商與孤兒代理)', () => {
    it('DISPLAYED_PROVIDERS 應嚴格收斂為 5 個真實活躍供應商且排除 4 個幽靈供應商', () => {
      expect(DISPLAYED_PROVIDERS).toEqual(['finmind', 'tiingo', 'fred', 'fmp', 'sec']);
      expect(DISPLAYED_PROVIDERS).not.toContain('finnhub');
      expect(DISPLAYED_PROVIDERS).not.toContain('coingecko');
      expect(DISPLAYED_PROVIDERS).not.toContain('alphavantage');
      expect(DISPLAYED_PROVIDERS).not.toContain('polygon');
    });

    it('各活躍供應商配置應具備正確中文標籤與預設配額', () => {
      expect(PROVIDER_CONFIGS.finmind.label).toBe('FinMind');
      expect(PROVIDER_CONFIGS.finmind.defaultQuota).toBe(300);

      expect(PROVIDER_CONFIGS.fmp.label).toContain('FMP');
      expect(PROVIDER_CONFIGS.fmp.defaultQuota).toBe(250);

      expect(PROVIDER_CONFIGS.tiingo.label).toBe('Tiingo');
      expect(PROVIDER_CONFIGS.tiingo.defaultQuota).toBe(500);

      expect(PROVIDER_CONFIGS.fred.label).toContain('FRED');
      expect(PROVIDER_CONFIGS.sec.defaultQuota).toBe(-1);
    });
  });

  describe('2. UI 渲染：離線模式 vs NAS Vault 模式動態隱私聲明、Tab 數量徽章與零孤兒代理', () => {
    it('離線模式應顯示 Web Crypto 本機儲存隱私聲明，且不含孤兒 Proxy 卡片與幽靈供應商 Tab', () => {
      const html = renderToStaticMarkup(<UnifiedApiKeyManager />);

      expect(html).toContain('外部金融 API 整合控制台');
      expect(html).toContain('Web Crypto 256-bit 保護中');
      expect(html).toContain('本機瀏覽器');

      // 絕不渲染零消費孤兒全域代理卡片
      expect(html).not.toContain('自訂代理伺服器端點 (Proxy URL)');
      expect(html).not.toContain('global-proxy-config');

      // 僅呈現 5 個活躍供應商 Tab，不含 4 個幽靈供應商
      expect(html).toContain('data-testid="tab-provider-finmind"');
      expect(html).toContain('data-testid="tab-provider-tiingo"');
      expect(html).toContain('data-testid="tab-provider-fred"');
      expect(html).toContain('data-testid="tab-provider-fmp"');
      expect(html).toContain('data-testid="tab-provider-sec"');
      expect(html).not.toContain('data-testid="tab-provider-finnhub"');
      expect(html).not.toContain('data-testid="tab-provider-coingecko"');
      expect(html).not.toContain('data-testid="tab-provider-alphavantage"');
      expect(html).not.toContain('data-testid="tab-provider-polygon"');

      // 絕不呈現重複的主要金鑰輸入框
      expect(html).not.toContain('data-testid="input-primary-key"');
    });

    it('NAS 模式應顯示獨立隔離金鑰庫 vault.db 隱私聲明、正確 Tab 數量徽章與零二次遮罩', () => {
      const mockVaultKeys: VaultKeySummary[] = [
        {
          id: 'vk_fm_1',
          provider: 'finmind',
          label: '主帳號',
          maskedPreview: '••••1234',
          enabled: true,
          status: 'ACTIVE',
          cooldownUntil: null,
          updatedAt: '2026-11-30T00:00:00Z',
        },
        {
          id: 'vk_fm_2',
          provider: 'finmind',
          label: '備用帳號',
          maskedPreview: '••••5678',
          enabled: false,
          status: 'ACTIVE',
          cooldownUntil: null,
          updatedAt: '2026-11-30T00:00:00Z',
        },
        {
          id: 'vk_fmp_1',
          provider: 'fmp',
          label: 'FMP 主帳',
          maskedPreview: '••••9012',
          enabled: true,
          status: 'ACTIVE',
          cooldownUntil: null,
          updatedAt: '2026-11-30T00:00:00Z',
        },
      ];

      const html = renderToStaticMarkup(
        <UnifiedApiKeyManager initialNasVaultKeys={mockVaultKeys} />
      );

      // 動態隱私聲明應顯示獨立隔離金鑰庫 vault.db 保護中，而非本機瀏覽器 LocalStorage
      expect(html).toContain('vault.db');
      expect(html).toContain('NAS 隔離金鑰庫');
      expect(html).not.toContain('均儲存在您瀏覽器的本機 LocalStorage');

      // 遮罩摘要零二次遮罩
      expect(html).toContain('••••1234');
      expect(html).toContain('••••5678');
      expect(html).not.toContain('•***4');
      expect(html).not.toContain('•***8');

      // Tab 數量徽章正確讀取 Vault 摘要（FinMind 2 組、FMP 1 組）
      expect(computeProviderKeyCount('finmind', true, mockVaultKeys, [])).toBe(2);
      expect(computeProviderKeyCount('fmp', true, mockVaultKeys, [])).toBe(1);
      expect(computeProviderKeyCount('tiingo', true, mockVaultKeys, [])).toBe(0);
    });

    it('冷卻計時器應於 NAS 模式正確讀取 Vault 摘要的 cooldownUntil', () => {
      const now = 1_700_000_000_000;
      const mockVaultKeys: VaultKeySummary[] = [
        {
          id: 'vk_cool',
          provider: 'finmind',
          label: '冷卻中帳號',
          maskedPreview: '••••1234',
          enabled: true,
          status: 'COOLDOWN',
          cooldownUntil: now + 24_500,
          updatedAt: '2026-11-30T00:00:00Z',
        },
        {
          id: 'vk_ready',
          provider: 'finmind',
          label: '正常帳號',
          maskedPreview: '••••5678',
          enabled: true,
          status: 'ACTIVE',
          cooldownUntil: null,
          updatedAt: '2026-11-30T00:00:00Z',
        },
      ];

      const cooldowns = computeKeyCooldownSecondsMap(true, mockVaultKeys, [], now);
      expect(cooldowns['vk_cool']).toBe(25);
      expect(cooldowns['vk_ready']).toBeUndefined();
    });
  });

  describe('3. NAS 模式單腦對齊互動驗證（0 本地覆寫、失敗不落盤、PATCH 切換與測活後自動刷新）', () => {
    it('NAS 模式新增金鑰成功應僅走 upsertVaultKey + fetchVaultKeySummaries，0 寫入本地 WebCrypto 池', async () => {
      const savedSummary: VaultKeySummary = {
        id: 'vk_new',
        provider: 'finmind',
        label: '新帳號',
        maskedPreview: '••••4321',
        enabled: true,
        status: 'ACTIVE',
        cooldownUntil: null,
        updatedAt: '2026-11-30T00:00:00Z',
      };
      const saveLocalSpy = vi.fn();
      const upsertSpy = vi.fn().mockResolvedValue(savedSummary);
      const fetchSummariesSpy = vi.fn().mockResolvedValue([savedSummary]);

      const res = await executeAddKeyFlow({
        isNasMode: true,
        provider: 'finmind',
        secret: 'real_secret_4321',
        alias: '新帳號',
        quota: 300,
        localKeys: [],
        deps: {
          upsertVaultKey: upsertSpy,
          fetchVaultKeySummaries: fetchSummariesSpy,
          saveEncryptedKeyPool: saveLocalSpy,
        },
      });

      expect(res.ok).toBe(true);
      expect(upsertSpy).toHaveBeenCalledTimes(1);
      expect(fetchSummariesSpy).toHaveBeenCalledTimes(1);
      expect(res.nextNasVaultKeys).toEqual([savedSummary]);
      expect(saveLocalSpy).not.toHaveBeenCalled();
    });

    it('NAS 模式新增金鑰失敗時必須明確回報錯誤並中止，絕不靜默落盤本地 WebCrypto 池', async () => {
      const saveLocalSpy = vi.fn();
      const upsertSpy = vi.fn().mockResolvedValue(null);
      const fetchSummariesSpy = vi.fn();

      const res = await executeAddKeyFlow({
        isNasMode: true,
        provider: 'finmind',
        secret: 'secret_must_not_leak_locally',
        alias: '失敗帳號',
        quota: 300,
        localKeys: [],
        deps: {
          upsertVaultKey: upsertSpy,
          fetchVaultKeySummaries: fetchSummariesSpy,
          saveEncryptedKeyPool: saveLocalSpy,
        },
      });

      expect(res.ok).toBe(false);
      expect(res.error).toBeTruthy();
      expect(saveLocalSpy).not.toHaveBeenCalled();
    });

    it('NAS 模式啟用/停用切換應呼叫 PATCH /api/vault/keys/:id 並刷新摘要，失敗時不落盤本地池', async () => {
      const item = createDefaultApiKeyItem('finmind', '••••1234', { enabled: true });
      item.id = 'vk_toggle_1';

      const saveLocalSpy = vi.fn();
      const toggleSpy = vi.fn().mockResolvedValue({ ok: true, id: 'vk_toggle_1', enabled: false });
      const refreshed: VaultKeySummary[] = [
        {
          id: 'vk_toggle_1',
          provider: 'finmind',
          label: '主帳號',
          maskedPreview: '••••1234',
          enabled: false,
          status: 'ACTIVE',
          cooldownUntil: null,
          updatedAt: '2026-11-30T00:00:00Z',
        },
      ];
      const fetchSummariesSpy = vi.fn().mockResolvedValue(refreshed);

      const okRes = await executeToggleKeyEnabledFlow({
        isNasMode: true,
        item,
        localKeys: [],
        deps: {
          toggleVaultKeyEnabled: toggleSpy,
          fetchVaultKeySummaries: fetchSummariesSpy,
          saveEncryptedKeyPool: saveLocalSpy,
        },
      });

      expect(okRes.ok).toBe(true);
      expect(toggleSpy).toHaveBeenCalledWith('vk_toggle_1', false);
      expect(fetchSummariesSpy).toHaveBeenCalledTimes(1);
      expect(okRes.nextNasVaultKeys).toEqual(refreshed);
      expect(saveLocalSpy).not.toHaveBeenCalled();

      // 失敗時應明確回錯且絕不寫入本地池
      const failToggleSpy = vi.fn().mockResolvedValue({ ok: false, error: 'Unauthorized' });
      const failRes = await executeToggleKeyEnabledFlow({
        isNasMode: true,
        item,
        localKeys: [],
        deps: {
          toggleVaultKeyEnabled: failToggleSpy,
          fetchVaultKeySummaries: fetchSummariesSpy,
          saveEncryptedKeyPool: saveLocalSpy,
        },
      });
      expect(failRes.ok).toBe(false);
      expect(failRes.error).toContain('Unauthorized');
      expect(saveLocalSpy).not.toHaveBeenCalled();
    });

    it('NAS 模式刪除金鑰失敗時必須明確回報錯誤並中止，絕不覆寫本地池', async () => {
      const saveLocalSpy = vi.fn();
      const deleteSpy = vi.fn().mockResolvedValue(false);
      const fetchSummariesSpy = vi.fn();

      const res = await executeDeleteKeyFlow({
        isNasMode: true,
        id: 'vk_del_1',
        localKeys: [createDefaultApiKeyItem('finmind', 'local_key')],
        deps: {
          deleteVaultKey: deleteSpy,
          fetchVaultKeySummaries: fetchSummariesSpy,
          saveEncryptedKeyPool: saveLocalSpy,
        },
      });

      expect(res.ok).toBe(false);
      expect(res.error).toBeTruthy();
      expect(saveLocalSpy).not.toHaveBeenCalled();
    });

    it('NAS 模式測活完成後應自動刷新 Vault 摘要 (GET /api/vault/keys)', async () => {
      const item = createDefaultApiKeyItem('finmind', '••••1234', { enabled: true });
      item.id = 'vk_probe_1';

      const probeSpy = vi.fn().mockResolvedValue({
        provider: 'finmind',
        status: 'HEALTHY',
        httpStatus: 200,
        message: '連線成功，金鑰健康正常',
        latencyMs: 42,
      });
      const refreshed: VaultKeySummary[] = [
        {
          id: 'vk_probe_1',
          provider: 'finmind',
          label: '主帳號',
          maskedPreview: '••••1234',
          enabled: true,
          status: 'ACTIVE',
          cooldownUntil: null,
          updatedAt: '2026-11-30T00:01:00Z',
        },
      ];
      const fetchSummariesSpy = vi.fn().mockResolvedValue(refreshed);

      const res = await executeProbeKeyFlow({
        isNasMode: true,
        item,
        deps: {
          probeApiKey: probeSpy,
          fetchVaultKeySummaries: fetchSummariesSpy,
        },
      });

      expect(probeSpy).toHaveBeenCalledWith(
        'finmind',
        '••••1234',
        expect.anything(),
        expect.objectContaining({ enforceCooldown: true, vaultKeyId: 'vk_probe_1' })
      );
      expect(fetchSummariesSpy).toHaveBeenCalledTimes(1);
      expect(res.result.status).toBe('HEALTHY');
      expect(res.nextNasVaultKeys).toEqual(refreshed);
    });
  });

  describe('4. 金鑰遮罩與 FMP /stable/ 探針基礎相容性', () => {
    it('maskApiKey 應正確遮蔽明文且不對已含 • 遮罩字串二次遮罩', () => {
      expect(maskApiKey('fm_live_abcdef123456')).toBe('fm_live_****3456');
      expect(maskApiKey('••••1234')).toBe('••••1234');
    });

    it('probeApiKey 能正確映射 FMP /stable/、FinMind 與 Tiingo 端點發起探針', async () => {
      const mockFetcher = vi.fn().mockResolvedValue({
        status: 200,
        text: async () => JSON.stringify({ status: 200, msg: 'success', data: [] }),
      } as unknown as Response);

      const fmpRes = await probeApiKey('fmp', 'test_fmp_key_123', mockFetcher, { skipRelay: true });
      expect(mockFetcher).toHaveBeenCalledWith(
        expect.stringContaining('financialmodelingprep.com/stable/profile?symbol=AAPL&apikey=test_fmp_key_123'),
        expect.anything()
      );
      expect(fmpRes.status).toBe('HEALTHY');

      const finmindRes = await probeApiKey('finmind', 'test_fm_token_456', mockFetcher, { skipRelay: true });
      expect(mockFetcher).toHaveBeenCalledWith(
        expect.stringContaining('api.finmindtrade.com/api/v4/data?dataset=TaiwanStockInfo&token=test_fm_token_456'),
        expect.anything()
      );
      expect(finmindRes.status).toBe('HEALTHY');

      const tiingoRes = await probeApiKey('tiingo', 'test_tiingo_token_789', mockFetcher, { skipRelay: true });
      expect(mockFetcher).toHaveBeenCalledWith(
        expect.stringContaining('api.tiingo.com/tiingo/daily/aapl/prices?token=test_tiingo_token_789'),
        expect.anything()
      );
      expect(tiingoRes.status).toBe('HEALTHY');
    });
  });

  describe('5. Spec 0252 PR-2 Ticket 10：暗艙語意化樣式、即時狀態圓點、零 Emoji、重複防呆與刪除確認', () => {
    it('應以 .cockpit-segmented 呈現 5 個活躍供應商與狀態圓點，且零功能性 Emoji', () => {
      const mockVaultKeys: VaultKeySummary[] = [
        {
          id: 'vk_fm_ok',
          provider: 'finmind',
          label: '主帳號',
          maskedPreview: '••••1234',
          enabled: true,
          status: 'ACTIVE',
          cooldownUntil: null,
          updatedAt: '2026-11-30T00:00:00Z',
        },
        {
          id: 'vk_fmp_bad',
          provider: 'fmp',
          label: '失效帳號',
          maskedPreview: '••••9999',
          enabled: true,
          status: 'INVALID',
          cooldownUntil: null,
          updatedAt: '2026-11-30T00:00:00Z',
        },
      ];

      const html = renderToStaticMarkup(
        <UnifiedApiKeyManager initialNasVaultKeys={mockVaultKeys} />
      );

      expect(html).toContain('cockpit-segmented');
      expect(html).toContain('cockpit-segmented__btn');
      expect(html).toContain('cockpit-dot cockpit-dot--ok');
      expect(html).toContain('cockpit-dot cockpit-dot--danger');
      expect(html).toContain('cockpit-dot cockpit-dot--idle');

      // 嚴禁功能性 Emoji
      expect(html).not.toMatch(/[🇹🇼🇺🇸🏛️📑💡➕🪙🌐🔑]/u);
      expect(html).not.toContain('animate-spin');
    });

    it('computeProviderStatusTone 應依供應商金鑰健康狀態回傳 ok / warn / danger / idle', () => {
      const now = 1_700_000_000_000;
      const keys: VaultKeySummary[] = [
        {
          id: 'k1',
          provider: 'finmind',
          label: 'OK',
          maskedPreview: '••••1111',
          enabled: true,
          status: 'ACTIVE',
          cooldownUntil: null,
          updatedAt: '2026-11-30T00:00:00Z',
        },
        {
          id: 'k2',
          provider: 'tiingo',
          label: 'Cooling',
          maskedPreview: '••••2222',
          enabled: true,
          status: 'COOLDOWN',
          cooldownUntil: now + 30_000,
          updatedAt: '2026-11-30T00:00:00Z',
        },
        {
          id: 'k3',
          provider: 'fmp',
          label: 'Invalid',
          maskedPreview: '••••3333',
          enabled: true,
          status: 'INVALID',
          cooldownUntil: null,
          updatedAt: '2026-11-30T00:00:00Z',
        },
      ];

      expect(computeProviderStatusTone('finmind', true, keys, [], {}, now)).toBe('ok');
      expect(computeProviderStatusTone('tiingo', true, keys, [], {}, now)).toBe('warn');
      expect(computeProviderStatusTone('fmp', true, keys, [], {}, now)).toBe('danger');
      expect(computeProviderStatusTone('fred', true, keys, [], {}, now)).toBe('idle');
      expect(computeProviderStatusTone('sec', true, keys, [], {}, now)).toBe('ok');
    });

    it('executeAddKeyFlow 應阻擋重複金鑰與誤貼遮罩摘要', async () => {
      const saveLocalSpy = vi.fn();
      const existing = createDefaultApiKeyItem('finmind', 'fm_dup_secret_1234', {
        alias: '主帳',
      });

      const dupRes = await executeAddKeyFlow({
        isNasMode: false,
        provider: 'finmind',
        secret: 'fm_dup_secret_1234',
        alias: '重複帳',
        quota: 300,
        localKeys: [existing],
        deps: { saveEncryptedKeyPool: saveLocalSpy },
      });
      expect(dupRes.ok).toBe(false);
      expect(dupRes.error).toContain('重複');
      expect(saveLocalSpy).not.toHaveBeenCalled();

      const upsertSpy = vi.fn();
      const maskedPasteRes = await executeAddKeyFlow({
        isNasMode: true,
        provider: 'finmind',
        secret: '••••1234',
        alias: '誤貼遮罩',
        quota: 300,
        localKeys: [],
        deps: { upsertVaultKey: upsertSpy },
      });
      expect(maskedPasteRes.ok).toBe(false);
      expect(maskedPasteRes.error).toContain('遮罩');
      expect(upsertSpy).not.toHaveBeenCalled();
    });
  });
});
