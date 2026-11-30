import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DataVaultTab,
  parseBackupImportFileContent,
  buildManualSnapshotPayload,
  formatOfficialSyncFeedback,
  CACHE_PURGE_TARGETS,
  formatBytes,
} from './DataVaultTab';
import { ALL_INDEXED_DB_STORES, BACKUP_LOCAL_STORAGE_KEYS } from '../../utils/backupStorageRegistry';
import type { LocalStorageInspectionStats, TradeRecord, BrokerAccount } from '../../types/stock';
import type { SystemSnapshot } from '../../utils/db';
import type { StockDictionaryStats } from '../../types/stockDictionary';

const mockAccount: BrokerAccount = {
  id: 'acc-1',
  name: '國泰證券',
  market: 'TW',
  feeRate: 0.001425,
  discountRate: 0.28,
  minFee: 1,
  taxRate: 0.003,
};

const mockTrade: TradeRecord = {
  id: 'tr-1',
  date: '2026-01-15',
  symbol: '2330',
  name: '台積電',
  market: 'TW',
  currency: 'TWD',
  type: 'BUY',
  shares: 1000,
  price: 1000,
  fee: 399,
  tax: 0,
  accountId: 'acc-1',
  createdAt: 1768435200000,
};

const mockSnapshot: SystemSnapshot = {
  id: 'snap-1',
  name: '季度結算前備份',
  reason: 'MANUAL',
  createdAt: '2026-11-29T08:30:00.000Z',
  isLocked: true,
  metricsSummary: {
    totalTrades: 42,
    totalAccounts: 3,
    totalCashTransactions: 18,
    totalNavTwd: 2500000,
  },
  payload: {
    trades: [],
    brokerAccounts: [],
    cashTransactions: [],
    loanRecords: [
      {
        id: 'loan-1',
        name: '元大證金股票質押',
        loanType: 'PLEDGE',
        principal: 300000,
        annualInterestRate: 2.2,
        currency: 'TWD',
        startDate: '2026-01-01',
        createdAt: 1767225600000,
      },
    ],
    historicalPrices: {},
    historicalFx: {},
    priceMetadata: { quotes: {}, lockedSymbols: [] },
    corporateActions: [],
    apiKeys: {},
    accountingView: 'TOTAL_RETURN',
  },
};

function createMockInspectionStats(overrides: Partial<LocalStorageInspectionStats> = {}): LocalStorageInspectionStats {
  return {
    storageUsageBytes: 1024 * 512,
    storageQuotaBytes: 1024 * 1024 * 100,
    usagePercentage: 0.5,
    isStorageEstimateSupported: true,
    isIndexedDbHealthy: true,
    isLocalStorageHealthy: true,
    indexedDbName: 'StockTrackerDB',
    indexedDbVersion: 4,
    coreAssets: {
      totalTrades: 42,
      buyTrades: 30,
      sellTrades: 10,
      dividendTrades: 2,
      totalAccounts: 3,
      totalCashTransactions: 18,
      totalLoanRecords: 1,
    },
    marketCache: {
      historicalPricesSymbols: 12,
      historicalPricesDataPoints: 2400,
      historicalFxPairs: 2,
      historicalFxDataPoints: 500,
      priceMetadataSymbols: 15,
      corporateActionsTotal: 25,
      corporateActionsSymbols: 8,
      stockDictionaryTotalCount: 2950,
      stockDictionaryOfficialCount: 1800,
      stockDictionaryCustomCount: 5,
      institutionalChipsDays: 30,
      institutionalChipsTotalRecords: 1200,
      historicalOhlcvSymbols: 10,
      technicalIndicatorsSymbols: 10,
      financialStatementsCount: 40,
    },
    systemConfig: {
      totalSnapshots: 1,
      lockedSnapshots: 1,
      hasFinMindKey: true,
      hasFmpKey: false,
      hasTwseConfig: true,
      credentialSource: 'NAS_VAULT',
      accountingView: 'TOTAL_RETURN',
      brokerFeeDiscount: 0.28,
    },
    stores: ALL_INDEXED_DB_STORES.map((name, idx) => ({
      name,
      count: (idx + 1) * 3,
      description: name,
      category: idx < 4 ? 'CORE_ASSETS' : idx < 9 ? 'MARKET_CACHE' : 'SYSTEM_CONFIG',
    })),
    ...overrides,
  };
}

const mockDictStats: StockDictionaryStats = {
  totalCount: 2955,
  twCount: 2100,
  usCount: 855,
  officialSyncCount: 1820,
  customCount: 5,
};

describe('DataVaultTab (Spec 0252 Ticket 12)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('1. 區段 1：應明確展示 13 個 IndexedDB 儲存區 + 偏好鍵數，並提供鍵盤可達之標準 JSON / E2EE 備份與匯入控制項（0 display:none 隱藏輸入）', () => {
    const html = renderToStaticMarkup(
      <DataVaultTab
        trades={[mockTrade]}
        accounts={[mockAccount]}
        cashTransactions={[]}
        loanRecords={[]}
        apiKeys={{}}
        initialSnapshots={[mockSnapshot]}
        initialInspectionStats={createMockInspectionStats()}
        initialDictStats={mockDictStats}
      />
    );

    expect(html).toContain(`${ALL_INDEXED_DB_STORES.length} 個 IndexedDB 儲存區`);
    expect(html).toContain(`${BACKUP_LOCAL_STORAGE_KEYS.length} 個使用者偏好設定鍵`);
    expect(html).toContain('下載標準 JSON 備份');
    expect(html).toContain('下載 E2EE 加密備份');
    expect(html).toContain('匯入備份檔');
    expect(html).toContain('for="vault-redact-sensitive"');
    expect(html).toContain('id="vault-redact-sensitive"');
    expect(html).not.toContain('display:none');
  });

  it('2. 區段 1 純函式 Seam：應正確辨識一般 JSON、E2EE 封包、.e2ee.json 與格式錯誤檔案', () => {
    const plainRes = parseBackupImportFileContent('{"schemaVersion":"2.1.0","payload":{}}', 'backup.json');
    expect(plainRes).toEqual({ kind: 'plain', content: '{"schemaVersion":"2.1.0","payload":{}}' });

    const e2eeJson = JSON.stringify({
      format: 'STOCK_TRACKER_E2EE_BACKUP',
      version: 1,
      createdAt: '2026-11-30T00:00:00Z',
      crypto: { algorithm: 'AES-GCM', keyDerivation: 'PBKDF2', iterations: 100000, salt: 'abc', iv: 'def' },
      ciphertext: 'xyz',
    });
    expect(parseBackupImportFileContent(e2eeJson, 'my.json').kind).toBe('e2ee');
    expect(parseBackupImportFileContent('{"any":true}', 'vault.e2ee.json').kind).toBe('e2ee');

    const badRes = parseBackupImportFileContent('{broken json', 'bad.json');
    expect(badRes.kind).toBe('invalid');
    if (badRes.kind === 'invalid') {
      expect(badRes.error).toContain('匯入格式錯誤');
    }
  });

  it('3. 區段 2：應渲染四維筆數（交易/帳戶/現金/借貸，套用 .mono）、時間戳記與鎖定/還原/刪除按鈕（具 aria-label）', () => {
    const html = renderToStaticMarkup(
      <DataVaultTab
        trades={[mockTrade]}
        accounts={[mockAccount]}
        cashTransactions={[]}
        loanRecords={[]}
        apiKeys={{}}
        initialSnapshots={[mockSnapshot]}
        initialInspectionStats={createMockInspectionStats()}
        initialDictStats={mockDictStats}
      />
    );

    expect(html).toContain('季度結算前備份');
    expect(html).toContain('for="vault-snapshot-name"');
    expect(html).toContain('id="vault-snapshot-name"');
    expect(html).toContain('交易 42');
    expect(html).toContain('帳戶 3');
    expect(html).toContain('現金 18');
    expect(html).toContain('借貸 1');
    expect(html).toContain('class="mono"');
    expect(html).toContain('aria-label="解鎖快照 季度結算前備份"');
    expect(html).toContain('aria-label="刪除快照 季度結算前備份"');
  });

  it('4. 區段 2 純函式 Seam：手動快照應保留真實 historicalPrices / historicalFx / priceMetadata / corporateActions / accountingView', () => {
    const payload = buildManualSnapshotPayload({
      trades: [mockTrade],
      accounts: [mockAccount],
      cashTransactions: [],
      loanRecords: [],
      apiKeys: { finmindToken: 'test-token' },
      historicalPrices: { '2330': { '2026-01-15': 1000 } },
      historicalFx: { '2026-01-15': 32.5 },
      priceMetadata: { quotes: {}, lockedSymbols: ['2330'] },
      corporateActions: [{ id: 'ca-1' } as any],
      accountingView: 'BROKER',
    });

    expect(payload.historicalPrices).toEqual({ '2330': { '2026-01-15': 1000 } });
    expect(payload.historicalFx).toEqual({ '2026-01-15': 32.5 });
    expect(payload.priceMetadata.lockedSymbols).toEqual(['2330']);
    expect(payload.corporateActions).toHaveLength(1);
    expect(payload.accountingView).toBe('BROKER');
  });

  it('5. 區段 3：isIndexedDbHealthy 為 false 時應誠實呈現 danger 狀態而非假綠燈，並列出全部 13 個儲存區與憑證來源', () => {
    const unhealthyStats = createMockInspectionStats({
      isIndexedDbHealthy: false,
      systemConfig: {
        totalSnapshots: 0,
        lockedSnapshots: 0,
        hasFinMindKey: false,
        hasFmpKey: false,
        hasTwseConfig: false,
        credentialSource: 'LOCAL_WEBCRYPTO',
        accountingView: 'TOTAL_RETURN',
        brokerFeeDiscount: 0.28,
      },
    });

    const html = renderToStaticMarkup(
      <DataVaultTab
        trades={[mockTrade]}
        accounts={[mockAccount]}
        cashTransactions={[]}
        loanRecords={[]}
        apiKeys={{}}
        initialSnapshots={[]}
        initialInspectionStats={unhealthyStats}
        initialDictStats={mockDictStats}
      />
    );

    expect(html).toContain('settings-status-pill--danger');
    expect(html).toContain('IndexedDB 讀取異常');
    expect(html).toContain('本機 WebCrypto 加密池');
    for (const storeName of ALL_INDEXED_DB_STORES) {
      expect(html).toContain(storeName);
    }
  });

  it('6. 區段 3：股票字典卡應呈現收錄總數、官方同步數、使用者自訂數；同步回饋應準確區分上市/上櫃/興櫃 esbCount', () => {
    const html = renderToStaticMarkup(
      <DataVaultTab
        trades={[mockTrade]}
        accounts={[mockAccount]}
        cashTransactions={[]}
        loanRecords={[]}
        apiKeys={{}}
        initialSnapshots={[]}
        initialInspectionStats={createMockInspectionStats()}
        initialDictStats={mockDictStats}
      />
    );

    expect(html).toContain('2,955');
    expect(html).toContain('1,820');
    expect(html).toContain('一鍵同步官方台股字典');
    expect(html).toContain('重設官方快取');

    const msg = formatOfficialSyncFeedback({
      success: true,
      twseCount: 1010,
      tpexCount: 820,
      esbCount: 340,
      totalSynced: 2170,
    });
    expect(msg).toContain('上市 1,010 檔');
    expect(msg).toContain('上櫃 820 檔');
    expect(msg).toContain('興櫃 340 檔');
  });

  it('7. 區段 3 與無障礙：底部應使用 .cockpit-card--danger 呈現 7 大快取清理矩陣，具備 role="status" aria-live="polite" 且 0 功能性 Emoji', () => {
    const html = renderToStaticMarkup(
      <DataVaultTab
        trades={[mockTrade]}
        accounts={[mockAccount]}
        cashTransactions={[]}
        loanRecords={[]}
        apiKeys={{}}
        initialSnapshots={[mockSnapshot]}
        initialInspectionStats={createMockInspectionStats()}
        initialDictStats={mockDictStats}
      />
    );

    expect(html).toContain('cockpit-card cockpit-card--danger');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(CACHE_PURGE_TARGETS).toHaveLength(7);
    for (const target of CACHE_PURGE_TARGETS) {
      expect(html).toContain(target.buttonLabel);
      expect(typeof target.clearFn).toBe('function');
    }

    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u);
    expect(formatBytes(1024 * 1024)).toBe('1 MB');
  });
});
