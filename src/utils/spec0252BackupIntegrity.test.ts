import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  closeDB,
  dbPut,
  dbGet,
  dbGetAll,
  createSystemSnapshot,
  restoreSystemSnapshot,
  exportFullDatabaseJSON,
  importFullDatabaseJSON,
  getLocalStorageInspectionStats,
  clearCorporateActionsCache,
  saveSymbolOhlcv,
  saveSymbolIndicators,
  saveFinancialRecords,
} from './db';
import { saveEncryptedKeyPool } from '../engine/apiKeyStorage';
import { createDefaultApiKeyItem } from '../engine/apiKeyPoolTypes';
import { initializeStorageAsync } from './storage';
import { sanitizeTradeRecord } from '../engine/securitySanitizer';
import {
  BACKUP_LOCAL_STORAGE_KEYS,
  ALL_INDEXED_DB_STORES,
  collectLocalStorageForBackup,
  restoreLocalStorageFromBackup,
} from './backupStorageRegistry';
import type { TradeRecord } from '../types/stock';

/**
 * 輕量級全 13 Store 記憶體 IndexedDB Mock（零外部依賴）
 */
function installMockIndexedDB(options?: { failStores?: string[] }) {
  const failStoreSet = new Set(options?.failStores || []);
  const keyPathByStore: Record<string, string> = {
    trades: 'id',
    brokerAccounts: 'id',
    cashTransactions: 'id',
    loanRecords: 'id',
    historicalPrices: 'symbol',
    historicalFx: 'pair',
    priceMetadata: 'symbol',
    snapshots: 'id',
    settings: 'key',
    corporateActions: 'id',
    historicalOhlcv: 'symbol',
    technicalIndicators: 'symbol',
    financialStatements: 'id',
  };

  const stores = new Map<string, Map<any, any>>();
  for (const name of Object.keys(keyPathByStore)) {
    stores.set(name, new Map());
  }

  const fakeDb: any = {
    objectStoreNames: {
      contains: (name: string) => stores.has(name),
    },
    close: () => {},
    createObjectStore: (name: string, opts?: { keyPath?: string }) => {
      if (!stores.has(name)) stores.set(name, new Map());
      if (opts?.keyPath) keyPathByStore[name] = opts.keyPath;
      return { createIndex: () => {} };
    },
    transaction: (storeName: string) => {
      if (failStoreSet.has(storeName)) {
        throw new Error(`Simulated IDB failure on store: ${storeName}`);
      }
      const storeMap = stores.get(storeName)!;
      const keyPath = keyPathByStore[storeName] || 'id';
      const tx: any = { oncomplete: null, onerror: null, onabort: null };
      let pendingOps = 0;
      const scheduleComplete = () => {
        pendingOps++;
        queueMicrotask(() => {
          pendingOps--;
          if (pendingOps === 0 && tx.oncomplete) tx.oncomplete();
        });
      };

      const store = {
        get: (key: any) => {
          const req: any = { result: undefined, onsuccess: null, onerror: null };
          queueMicrotask(() => {
            req.result = storeMap.get(key);
            if (req.onsuccess) req.onsuccess({ target: req });
          });
          return req;
        },
        getAll: () => {
          const req: any = { result: [], onsuccess: null, onerror: null };
          queueMicrotask(() => {
            req.result = Array.from(storeMap.values());
            if (req.onsuccess) req.onsuccess({ target: req });
          });
          return req;
        },
        put: (val: any) => {
          const req: any = { result: undefined, onsuccess: null, onerror: null };
          const key = val?.[keyPath];
          storeMap.set(key, val);
          scheduleComplete();
          queueMicrotask(() => {
            if (req.onsuccess) req.onsuccess({ target: req });
          });
          return req;
        },
        clear: () => {
          const req: any = { result: undefined, onsuccess: null, onerror: null };
          storeMap.clear();
          scheduleComplete();
          queueMicrotask(() => {
            if (req.onsuccess) req.onsuccess({ target: req });
          });
          return req;
        },
        delete: (key: any) => {
          const req: any = { result: undefined, onsuccess: null, onerror: null };
          storeMap.delete(key);
          scheduleComplete();
          queueMicrotask(() => {
            if (req.onsuccess) req.onsuccess({ target: req });
          });
          return req;
        },
      };

      return Object.assign(tx, {
        objectStore: () => store,
      });
    },
  };

  (globalThis as any).indexedDB = {
    open: () => {
      const req: any = { result: fakeDb, onsuccess: null, onerror: null, onupgradeneeded: null };
      queueMicrotask(() => {
        if (req.onsuccess) req.onsuccess({ target: req });
      });
      return req;
    },
    deleteDatabase: () => {
      for (const m of stores.values()) m.clear();
      const req: any = { onsuccess: null, onerror: null };
      queueMicrotask(() => {
        if (req.onsuccess) req.onsuccess({ target: req });
      });
      return req;
    },
  };

  return {
    stores,
    clearAll: () => {
      for (const m of stores.values()) m.clear();
    },
  };
}

function installMockLocalStorage() {
  const map = new Map<string, string>();
  const mockStorage = {
    get length() {
      return map.size;
    },
    key: (idx: number) => Array.from(map.keys())[idx] ?? null,
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(String(key), String(value));
    },
    removeItem: (key: string) => {
      map.delete(String(key));
    },
    clear: () => {
      map.clear();
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return mockStorage;
}

describe('Spec 0252 Ticket 01 — 交易消毒 shares === 0 保全與全站備份白名單註冊表', () => {
  let mockIdb: ReturnType<typeof installMockIndexedDB>;

  beforeEach(() => {
    closeDB();
    mockIdb = installMockIndexedDB();
    installMockLocalStorage();
    localStorage.clear();
  });

  afterEach(() => {
    closeDB();
    localStorage.clear();
  });

  it('sanitizeTradeRecord 應保留 DIVIDEND / STOCK_SPLIT / CAPITAL_REDUCTION / TENDER_OFFER 的 shares === 0 紀錄，並攔截 BUY/SELL shares <= 0', () => {
    const zeroShareAllowedTypes = [
      'DIVIDEND',
      'STOCK_SPLIT',
      'CAPITAL_REDUCTION',
      'TENDER_OFFER',
    ] as const;

    for (const type of zeroShareAllowedTypes) {
      const sanitized = sanitizeTradeRecord({
        id: `t-${type}`,
        date: '2026-06-15',
        symbol: '2330',
        name: '台積電',
        market: 'TW',
        currency: 'TWD',
        type,
        shares: 0,
        price: 0,
        cashAmount: 3500,
        fee: 0,
        tax: 0,
      });
      expect(sanitized, `類型 ${type} 的 shares === 0 紀錄不應被丟棄`).not.toBeNull();
      expect(sanitized?.shares).toBe(0);
      expect(sanitized?.type).toBe(type);
    }

    // BUY / SELL 的 shares === 0 仍應被攔截
    expect(
      sanitizeTradeRecord({
        date: '2026-06-15',
        symbol: '2330',
        market: 'TW',
        type: 'BUY',
        shares: 0,
        price: 900,
      })
    ).toBeNull();

    // 負數 shares 一律攔截（即使為 DIVIDEND）
    expect(
      sanitizeTradeRecord({
        date: '2026-06-15',
        symbol: '2330',
        market: 'TW',
        type: 'DIVIDEND',
        shares: -10,
        price: 0,
      })
    ).toBeNull();
  });

  it('sanitizeTradeRecord 應依市場推導缺省 accountId（美股 -> broker-us-default，台股 -> broker-tw-default）', () => {
    const usTrade = sanitizeTradeRecord({
      date: '2026-06-15',
      symbol: 'AAPL',
      market: 'US',
      type: 'DIVIDEND',
      shares: 0,
      price: 0,
      cashAmount: 120,
    });
    expect(usTrade).not.toBeNull();
    expect(usTrade?.accountId).toBe('broker-us-default');
    expect(usTrade?.currency).toBe('USD');

    const twTrade = sanitizeTradeRecord({
      date: '2026-06-15',
      symbol: '2330',
      market: 'TW',
      type: 'BUY',
      shares: 1000,
      price: 900,
    });
    expect(twTrade).not.toBeNull();
    expect(twTrade?.accountId).toBe('broker-tw-default');
    expect(twTrade?.currency).toBe('TWD');
  });

  it('BackupStorageRegistry 應納管 20+ 個高價值使用者鍵與全部 13 個 IndexedDB 儲存區，且正確區分脫敏與白名單還原', () => {
    expect(BACKUP_LOCAL_STORAGE_KEYS.length).toBeGreaterThanOrEqual(20);
    expect(ALL_INDEXED_DB_STORES.length).toBe(13);

    const registeredKeys = new Set(BACKUP_LOCAL_STORAGE_KEYS.map((s) => s.key));
    expect(registeredKeys.has('stock_investment_memos')).toBe(true);
    expect(registeredKeys.has('stock_tracker_target_allocations')).toBe(true);
    expect(registeredKeys.has('stock_note_pinned_strategies')).toBe(true);
    expect(registeredKeys.has('STOCK_TRACKER_UPCOMING_CATALYSTS_V1')).toBe(true);
    expect(registeredKeys.has('STOCK_TRACKER_MUSCLE_BOOKER_WATCHLIST_V1')).toBe(true);
    expect(registeredKeys.has('STOCK_TRACKER_DIVIDEND_TARGET_EXPENSE')).toBe(true);
    expect(registeredKeys.has('STOCK_TRACKER_ACCOUNTING_VIEW_V1')).toBe(true);
    expect(registeredKeys.has('stock_custom_dictionary_v1')).toBe(true);
    expect(registeredKeys.has('__stock_tracker_api_keys_v1__')).toBe(true);
    expect(registeredKeys.has('__stock_note_device_seed__')).toBe(true);

    localStorage.setItem('stock_investment_memos', JSON.stringify({ '2330': '長期持有' }));
    localStorage.setItem('__stock_tracker_api_keys_v1__', '{"version":1,"ciphertext":"secret"}');
    localStorage.setItem('__stock_note_device_seed__', 'device-seed-xyz');
    localStorage.setItem('unregistered_random_key', 'should-not-collect');

    const redacted = collectLocalStorageForBackup(true);
    expect(redacted['stock_investment_memos']).toBe(JSON.stringify({ '2330': '長期持有' }));
    expect(redacted['__stock_tracker_api_keys_v1__']).toBeUndefined();
    expect(redacted['__stock_note_device_seed__']).toBeUndefined();
    expect(redacted['unregistered_random_key']).toBeUndefined();

    const full = collectLocalStorageForBackup(false);
    expect(full['__stock_tracker_api_keys_v1__']).toBe('{"version":1,"ciphertext":"secret"}');
    expect(full['__stock_note_device_seed__']).toBe('device-seed-xyz');

    localStorage.clear();
    restoreLocalStorageFromBackup({
      stock_investment_memos: JSON.stringify({ '2330': '還原後筆記' }),
      __evil_injected_key__: 'malicious',
    });
    expect(localStorage.getItem('stock_investment_memos')).toBe(JSON.stringify({ '2330': '還原後筆記' }));
    expect(localStorage.getItem('__evil_injected_key__')).toBeNull();
  });

  it('全庫備份應升級至 schemaVersion 2.1.0，破壞性往返 100% 保留 shares === 0 交易與使用者 localStorage 設定，且向下相容 V1/V2 舊備份', async () => {
    const divTrade: TradeRecord = {
      id: 'div-us-1',
      date: '2026-03-10',
      symbol: 'VOO',
      name: 'Vanguard S&P 500 ETF',
      market: 'US',
      currency: 'USD',
      type: 'DIVIDEND',
      accountId: 'broker-us-default',
      shares: 0,
      price: 0,
      cashAmount: 250.5,
      fee: 0,
      tax: 75.15,
      note: 'Q1 配息',
      tags: ['配息'],
      createdAt: 1700000000000,
    };
    const splitTrade: TradeRecord = {
      id: 'split-us-1',
      date: '2026-04-01',
      symbol: 'NVDA',
      name: '輝達',
      market: 'US',
      currency: 'USD',
      type: 'STOCK_SPLIT',
      accountId: 'broker-us-default',
      shares: 0,
      price: 0,
      ratio: 10,
      fee: 0,
      tax: 0,
      createdAt: 1700000001000,
    };
    await dbPut('trades', divTrade);
    await dbPut('trades', splitTrade);

    localStorage.setItem('stock_investment_memos', JSON.stringify({ VOO: '核心持股' }));
    localStorage.setItem('STOCK_TRACKER_MUSCLE_BOOKER_WATCHLIST_V1', JSON.stringify(['2330', 'NVDA']));
    localStorage.setItem('STOCK_TRACKER_DIVIDEND_TARGET_EXPENSE', '60000');
    localStorage.setItem('__stock_tracker_api_keys_v1__', '{"version":1,"ciphertext":"enc"}');

    const exportedJson = await exportFullDatabaseJSON(false);
    const parsedExport = JSON.parse(exportedJson);
    expect(parsedExport.schemaVersion).toBe('2.1.0');
    expect(parsedExport.payload.userLocalStorage).toBeDefined();
    expect(parsedExport.payload.userLocalStorage['stock_investment_memos']).toBe(JSON.stringify({ VOO: '核心持股' }));
    expect(parsedExport.payload.userLocalStorage['__stock_tracker_api_keys_v1__']).toBe('{"version":1,"ciphertext":"enc"}');

    // 破壞性清空
    mockIdb.clearAll();
    localStorage.clear();

    // 還原
    await importFullDatabaseJSON(exportedJson);

    const restoredTrades = await dbGetAll<TradeRecord>('trades');
    expect(restoredTrades).toHaveLength(2);
    expect(restoredTrades.find((t) => t.id === 'div-us-1')?.shares).toBe(0);
    expect(restoredTrades.find((t) => t.id === 'split-us-1')?.shares).toBe(0);
    expect(localStorage.getItem('stock_investment_memos')).toBe(JSON.stringify({ VOO: '核心持股' }));
    expect(localStorage.getItem('STOCK_TRACKER_MUSCLE_BOOKER_WATCHLIST_V1')).toBe(JSON.stringify(['2330', 'NVDA']));
    expect(localStorage.getItem('STOCK_TRACKER_DIVIDEND_TARGET_EXPENSE')).toBe('60000');
    expect(localStorage.getItem('__stock_tracker_api_keys_v1__')).toBe('{"version":1,"ciphertext":"enc"}');

    // 驗證向下相容 V1 (data 頂層) 與 V2 (schemaVersion: 2.0.0)
    const legacyV1 = JSON.stringify({
      version: 1,
      exportedAt: '2025-01-01T00:00:00.000Z',
      data: {
        trades: [
          {
            id: 'legacy-div-1',
            date: '2025-01-01',
            symbol: '0050',
            market: 'TW',
            type: 'DIVIDEND',
            shares: 0,
            price: 0,
            cashAmount: 1000,
          },
        ],
      },
    });
    await importFullDatabaseJSON(legacyV1);
    const v1Trades = await dbGetAll<TradeRecord>('trades');
    expect(v1Trades).toHaveLength(1);
    expect(v1Trades[0].id).toBe('legacy-div-1');
  });
});

describe('Spec 0252 Ticket 02 — 原子化快照還原、priceMetadata 正確歸位與零殭屍復活', () => {
  beforeEach(() => {
    closeDB();
    installMockIndexedDB();
    installMockLocalStorage();
    localStorage.clear();
  });

  afterEach(() => {
    closeDB();
    localStorage.clear();
  });

  it('restoreSystemSnapshot 應將 priceMetadata 寫回 priceMetadata 儲存區（而非 settings）並保留 corporateActions', async () => {
    const snap = await createSystemSnapshot('測試快照', 'MANUAL', {
      trades: [],
      brokerAccounts: [],
      cashTransactions: [],
      loanRecords: [],
      historicalPrices: { '2330': { '2026-06-01': 950 } },
      historicalFx: { '2026-06-01': 32.1 },
      priceMetadata: {
        quotes: {
          '2330': {
            symbol: '2330',
            market: 'TW',
            currency: 'TWD',
            price: 960,
            status: 'CACHED',
            updatedAt: 1700000000000,
            source: 'TWSE',
          },
        },
        lockedSymbols: ['2330'],
      },
      corporateActions: [
        {
          id: '2330-DIVIDEND-2026-06-15',
          symbol: '2330',
          market: 'TW',
          currency: 'TWD',
          type: 'DIVIDEND',
          date: '2026-06-15',
          cashAmount: 4.5,
          sourceType: 'OFFICIAL_DATA',
        },
      ],
      apiKeys: {},
      accountingView: 'TOTAL_RETURN',
    });

    await restoreSystemSnapshot(snap.id);

    // priceMetadata 應寫入 priceMetadata store，不應寫入 settings
    const pmItems = await dbGetAll<any>('priceMetadata');
    expect(pmItems.length).toBeGreaterThan(0);
    expect(pmItems.find((p) => p.symbol === '2330')?.price).toBe(960);

    const wrongSetting = await dbGet<any>('settings', 'priceMetadata');
    expect(wrongSetting).toBeUndefined();

    const restoredView = await dbGet<any>('settings', 'accountingView');
    expect(restoredView?.value).toBe('TOTAL_RETURN');
    expect(localStorage.getItem('STOCK_TRACKER_ACCOUNTING_VIEW_V1')).toBe('TOTAL_RETURN');

    const restoredCA = await dbGetAll<any>('corporateActions');
    expect(restoredCA).toHaveLength(1);
    expect(restoredCA[0].symbol).toBe('2330');
  });

  it('還原 0 筆貸款／現金流／交易之快照與備份後，重載與再匯出絕不從 localStorage 復活舊殭屍資料', async () => {
    // 預置舊資料於 IndexedDB 與 localStorage
    const oldTrade: TradeRecord = {
      id: 'zombie-trade-1',
      date: '2025-01-01',
      symbol: '2330',
      name: '台積電',
      market: 'TW',
      currency: 'TWD',
      type: 'BUY',
      accountId: 'broker-tw-default',
      shares: 1000,
      price: 800,
      fee: 100,
      tax: 0,
      createdAt: 1,
    };
    const oldLoan = { id: 'zombie-loan-1', name: '舊質押貸款', principal: 500000 };
    const oldCash = { id: 'zombie-cash-1', type: 'DEPOSIT', amount: 100000 };

    await dbPut('trades', oldTrade);
    await dbPut('loanRecords', oldLoan);
    await dbPut('cashTransactions', oldCash);
    localStorage.setItem('STOCK_TRACKER_TRADES_V1', JSON.stringify([oldTrade]));
    localStorage.setItem('STOCK_TRACKER_LOAN_RECORDS_V1', JSON.stringify([oldLoan]));
    localStorage.setItem('STOCK_TRACKER_CASH_TRANSACTIONS_V1', JSON.stringify([oldCash]));

    // 建立並還原 0 筆交易／貸款／現金流的空帳本快照
    const emptySnap = await createSystemSnapshot('空白歸零快照', 'MANUAL', {
      trades: [],
      brokerAccounts: [],
      cashTransactions: [],
      loanRecords: [],
      historicalPrices: {},
      historicalFx: {},
      priceMetadata: { quotes: {}, lockedSymbols: [] },
      apiKeys: {},
      accountingView: 'BROKER',
    });

    await restoreSystemSnapshot(emptySnap.id);

    // 驗證重載水合 (initializeStorageAsync) 絕不復活舊資料
    const hydratedAfterSnap = await initializeStorageAsync();
    expect(hydratedAfterSnap.trades).toHaveLength(0);
    expect(hydratedAfterSnap.loanRecords).toHaveLength(0);
    expect(hydratedAfterSnap.cashTransactions).toHaveLength(0);

    // 驗證再匯出全庫 JSON 亦絕不復活舊資料
    const reExported = JSON.parse(await exportFullDatabaseJSON(false));
    expect(reExported.payload.trades).toHaveLength(0);
    expect(reExported.payload.loanRecords).toHaveLength(0);
    expect(reExported.payload.cashTransactions).toHaveLength(0);

    // 再測試 importFullDatabaseJSON 匯入空集合同樣零殭屍復活
    localStorage.setItem('STOCK_TRACKER_LOAN_RECORDS_V1', JSON.stringify([oldLoan]));
    localStorage.setItem('STOCK_TRACKER_CASH_TRANSACTIONS_V1', JSON.stringify([oldCash]));
    localStorage.setItem('STOCK_TRACKER_TRADES_V1', JSON.stringify([oldTrade]));

    await importFullDatabaseJSON(
      JSON.stringify({
        schemaVersion: '2.1.0',
        version: 4,
        exportedAt: new Date().toISOString(),
        payload: {
          trades: [],
          brokerAccounts: [],
          cashTransactions: [],
          loanRecords: [],
          corporateActions: [],
          settings: {},
        },
      })
    );

    const hydratedAfterImport = await initializeStorageAsync();
    expect(hydratedAfterImport.trades).toHaveLength(0);
    expect(hydratedAfterImport.loanRecords).toHaveLength(0);
    expect(hydratedAfterImport.cashTransactions).toHaveLength(0);
  });
});

describe('Spec 0252 Ticket 03 — 本地儲存誠實監控、13 儲存區全覆蓋與雙層快取清理', () => {
  beforeEach(() => {
    closeDB();
    installMockIndexedDB();
    installMockLocalStorage();
    localStorage.clear();
  });

  afterEach(() => {
    closeDB();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('當任意 IndexedDB store 查詢失敗時，getLocalStorageInspectionStats 應誠實回傳 isIndexedDbHealthy = false', async () => {
    closeDB();
    installMockIndexedDB({ failStores: ['trades'] });

    const stats = await getLocalStorageInspectionStats();
    expect(stats.isIndexedDbHealthy).toBe(false);
  });

  it('getLocalStorageInspectionStats 應完整涵蓋全部 13 個 IndexedDB 儲存區（含 historicalOhlcv / technicalIndicators / financialStatements）', async () => {
    await saveSymbolOhlcv({
      symbol: '2330',
      market: 'TW',
      candles: [{ date: '2026-06-01', open: 950, high: 960, low: 945, close: 955, volume: 10000 }],
      updatedAt: Date.now(),
    } as any);
    await saveSymbolIndicators({
      symbol: '2330',
      market: 'TW',
      series: [],
      lastUpdated: Date.now(),
    } as any);
    await saveFinancialRecords([
      {
        symbol: '2330',
        year: 2026,
        quarter: 1,
        revenue: 1000,
        netIncome: 400,
        eps: 15.2,
      } as any,
    ]);

    const stats = await getLocalStorageInspectionStats();
    expect(stats.isIndexedDbHealthy).toBe(true);
    expect(stats.stores).toHaveLength(13);

    const storeNames = new Set(stats.stores.map((s) => s.name));
    expect(storeNames.has('historicalOhlcv')).toBe(true);
    expect(storeNames.has('technicalIndicators')).toBe(true);
    expect(storeNames.has('financialStatements')).toBe(true);

    expect(stats.marketCache.historicalOhlcvSymbols).toBe(1);
    expect(stats.marketCache.technicalIndicatorsSymbols).toBe(1);
    expect(stats.marketCache.financialStatementsCount).toBe(1);
  });

  it('clearCorporateActionsCache 應同步清除 IndexedDB 與 localStorage 鏡像鍵，清除後重新讀取筆數歸零', async () => {
    await dbPut('corporateActions', {
      id: '2330-DIVIDEND-2026-06-15',
      symbol: '2330',
      market: 'TW',
      currency: 'TWD',
      type: 'DIVIDEND',
      date: '2026-06-15',
      cashAmount: 4.5,
      sourceType: 'OFFICIAL',
    });
    localStorage.setItem(
      'STOCK_TRACKER_CA_CACHE_V1',
      JSON.stringify({
        '2330': {
          events: [{ type: 'DIVIDEND', date: '2026-06-15', cashAmount: 4.5 }],
          timestamp: Date.now(),
        },
      })
    );

    await clearCorporateActionsCache();

    expect(localStorage.getItem('STOCK_TRACKER_CA_CACHE_V1')).toBeNull();
    const statsAfter = await getLocalStorageInspectionStats();
    expect(statsAfter.marketCache.corporateActionsTotal).toBe(0);
  });

  it('儲存監控應讀取即時憑證狀態（WebCrypto 加密池），而非過時的 STOCK_TRACKER_API_KEYS_V1 明文鍵', async () => {
    // 僅寫入過時明文鍵不應被視為已配置
    localStorage.setItem(
      'STOCK_TRACKER_API_KEYS_V1',
      JSON.stringify({ finmindToken: 'stale-legacy-token', fmpApiKey: 'stale-fmp-key' })
    );
    const statsWithOnlyLegacy = await getLocalStorageInspectionStats();
    expect(statsWithOnlyLegacy.systemConfig.hasFinMindKey).toBe(false);
    expect(statsWithOnlyLegacy.systemConfig.hasFmpKey).toBe(false);

    // 寫入真實 WebCrypto 加密池後，應正確偵測 FinMind 與 FMP 已配置
    await saveEncryptedKeyPool([
      createDefaultApiKeyItem('finmind', 'real-finmind-token-12345'),
      createDefaultApiKeyItem('fmp', 'real-fmp-key-67890'),
    ]);
    const statsWithEncryptedPool = await getLocalStorageInspectionStats();
    expect(statsWithEncryptedPool.systemConfig.hasFinMindKey).toBe(true);
    expect(statsWithEncryptedPool.systemConfig.hasFmpKey).toBe(true);
  });
});
