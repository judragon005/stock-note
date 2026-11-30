import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { dbReplaceStoreAtomic, dbGetAll, exportFullDatabaseJSON, closeDB } from './db';
import { saveTradesToStorage } from './storage';
import { validateFullDatabaseBackup } from '../engine/securitySanitizer';

function createFakeIndexedDb() {
  const stores: Record<string, any[]> = {
    trades: [],
    brokerAccounts: [],
    cashTransactions: [],
    loanRecords: [],
    corporateActions: [],
    snapshots: [],
    settings: [],
    historicalPrices: [],
    historicalFx: [],
  };

  let txCount = 0;

  const fakeDb: any = {
    objectStoreNames: {
      contains: (name: string) => name in stores,
    },
    close: () => {},
    transaction: (storeName: string) => {
      txCount++;
      const tx: any = { oncomplete: null, onerror: null, onabort: null };
      const store = {
        clear: () => {
          stores[storeName] = [];
          const req: any = {};
          queueMicrotask(() => req.onsuccess?.());
          return req;
        },
        put: (val: any) => {
          stores[storeName].push(val);
          const req: any = {};
          queueMicrotask(() => req.onsuccess?.());
          return req;
        },
        getAll: () => {
          const req: any = { result: [...(stores[storeName] || [])] };
          queueMicrotask(() => req.onsuccess?.());
          return req;
        },
      };
      // 模擬非同步事務完成
      setTimeout(() => tx.oncomplete?.(), 1);
      return Object.assign(tx, {
        objectStore: () => store,
      });
    },
  };

  const fakeIndexedDB = {
    open: () => {
      const req: any = {};
      queueMicrotask(() => {
        req.result = fakeDb;
        req.onsuccess?.({ target: req });
      });
      return req;
    },
  };

  return { fakeIndexedDB, stores, getTxCount: () => txCount };
}

describe('Spec 0251 Batch 3 (T08 / T10): Atomic IDB Replace, Quota Fallback & Single-Payload Export', () => {
  let fakeEnv: ReturnType<typeof createFakeIndexedDb>;

  beforeEach(() => {
    closeDB();
    fakeEnv = createFakeIndexedDb();
    vi.stubGlobal('indexedDB', fakeEnv.fakeIndexedDB);
  });

  afterEach(() => {
    closeDB();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. T08: 連續併發 50 次 dbReplaceStoreAtomic 應嚴格 FIFO 串行，最終狀態恆等於最後一次寫入且零資料遺失', async () => {
    const writes: Promise<void>[] = [];
    for (let i = 1; i <= 50; i++) {
      writes.push(
        dbReplaceStoreAtomic('trades', [
          { id: `batch-${i}-a`, symbol: '2330', shares: i },
          { id: `batch-${i}-b`, symbol: '0050', shares: i * 10 },
        ])
      );
    }

    await Promise.all(writes);
    const finalRows = await dbGetAll<any>('trades');
    expect(finalRows.length).toBe(2);
    expect(finalRows[0].id).toBe('batch-50-a');
    expect(finalRows[1].id).toBe('batch-50-b');
  });

  it('2. T08: localStorage 觸發 QuotaExceededError 時應安全降級，不阻斷 IndexedDB 原子寫入', async () => {
    const quotaErr = new Error('QuotaExceededError');
    quotaErr.name = 'QuotaExceededError';
    const setItemMock = vi.fn(() => {
      throw quotaErr;
    });
    vi.stubGlobal('localStorage', {
      setItem: setItemMock,
      getItem: vi.fn(() => null),
      removeItem: vi.fn(),
    });

    expect(() =>
      saveTradesToStorage([
        {
          id: 't-quota-1',
          date: '2026-11-26',
          symbol: '2330',
          market: 'TW',
          type: 'BUY',
          shares: 1000,
          price: 1000,
          fee: 100,
          tax: 0,
          currency: 'TWD',
          createdAt: 1700000000000,
        },
      ])
    ).not.toThrow();

    expect(setItemMock).toHaveBeenCalled();
    // 等待非同步佇列完成
    await new Promise((r) => setTimeout(r, 20));
    const stored = await dbGetAll<any>('trades');
    expect(stored.length).toBe(1);
    expect(stored[0].id).toBe('t-quota-1');
  });

  it('3. T10: exportFullDatabaseJSON 僅輸出單份 payload（無重複 data），且匯入端仍 100% 向下相容舊版 data-only 備份', async () => {
    await dbReplaceStoreAtomic('trades', [
      {
        id: 't-export-1',
        date: '2026-11-26',
        symbol: '0050',
        market: 'TW',
        type: 'BUY',
        shares: 1000,
        price: 180,
        fee: 20,
        tax: 0,
        currency: 'TWD',
        createdAt: 1700000000000,
      },
    ]);

    const jsonStr = await exportFullDatabaseJSON(true);
    const parsed = JSON.parse(jsonStr);

    expect(parsed.schemaVersion).toBe('2.1.0');
    expect(parsed.payload).toBeDefined();
    expect(parsed.payload.trades.length).toBe(1);
    expect(parsed.data).toBeUndefined();

    // 新版 payload-only 可正常驗證匯入
    const validatedNew = validateFullDatabaseBackup(parsed);
    expect(validatedNew?.data.trades?.length).toBe(1);

    // 歷史舊版 data-only 仍 100% 向下相容
    const legacyV1 = {
      version: 2,
      data: {
        trades: parsed.payload.trades,
      },
    };
    const validatedLegacy = validateFullDatabaseBackup(legacyV1);
    expect(validatedLegacy?.data.trades?.length).toBe(1);
  });
});
