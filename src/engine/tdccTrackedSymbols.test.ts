import { describe, it, expect, beforeEach, afterEach } from 'vitest';

declare const require: (id: string) => any;
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

describe('Spec 0255 T5 (#647): TDCC { rows, rateLimited } 與純代碼 tracked_symbols 契約 (S4 Seam)', () => {
  let tmpDir: string;
  let dbPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec0255-t5-'));
    dbPath = path.join(tmpDir, 'test_lakehouse.db');
  });

  afterEach(() => {
    const sqliteCore = require('../../scripts/market-sync/sqlite-db-core.cjs');
    if (typeof sqliteCore.closeSqliteDb === 'function') {
      sqliteCore.closeSqliteDb();
    }
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  });

  it('fetchSymbolTdccHistoryFromOfficial 遇 429 應回傳標準物件 { rows: [], rateLimited: true } 而非陣列屬性', async () => {
    const { fetchSymbolTdccHistoryFromOfficial } = require('../../scripts/market-sync/ingest-tw-tdcc.cjs');
    const rateLimitedFetcher = async () => ({
      ok: false,
      status: 429,
      headers: { get: () => null },
      text: async () => 'Too Many Requests',
    });

    const result = await fetchSymbolTdccHistoryFromOfficial(
      '2330',
      4,
      new Set(),
      rateLimitedFetcher,
      undefined,
      0
    );
    expect(Array.isArray(result)).toBe(false);
    expect(result).toEqual({ rows: [], rateLimited: true });
  });

  it('replaceTrackedSymbols 與 listTrackedSymbols 應僅存合法公開代碼並支援原子置換', () => {
    const {
      initSqliteLakehouseDb,
      replaceTrackedSymbols,
      listTrackedSymbols,
    } = require('../../scripts/market-sync/sqlite-db-core.cjs');

    initSqliteLakehouseDb(dbPath);
    expect(listTrackedSymbols(dbPath)).toEqual([]);

    const saved = replaceTrackedSymbols(
      [
        { symbol: '2330.TW', source: 'portfolio', shares: 99999, avgCost: 850 },
        { symbol: 'nvda', source: 'watchlist' },
        { symbol: '0050', source: 'portfolio' },
        { symbol: '2330', source: 'watchlist' },
        { symbol: 'INVALID;DROP TABLE', source: 'portfolio' },
        { symbol: '', source: 'portfolio' },
      ],
      dbPath
    );

    expect(saved.count).toBe(3);
    expect(saved.symbols).toEqual(['0050', '2330', 'NVDA']);
    expect(listTrackedSymbols(dbPath)).toEqual(['0050', '2330', 'NVDA']);

    // 確認資料表 schema 不含任何個人財務隱私欄位
    const db = initSqliteLakehouseDb(dbPath);
    const cols = db.prepare('PRAGMA table_info(tracked_symbols)').all().map((c: any) => c.name);
    expect(cols).not.toContain('shares');
    expect(cols).not.toContain('avgCost');
    expect(cols).not.toContain('cost');

    // 原子置換為新清單
    const replaced = replaceTrackedSymbols(['2886', 'BRK.B'], dbPath);
    expect(replaced.symbols).toEqual(['2886', 'BRK.B']);
    expect(listTrackedSymbols(dbPath)).toEqual(['2886', 'BRK.B']);
  });

  it('resolveTrackedSymbolsForSync 於表有資料時優先讀表、空表時回退 DEFAULT_PORTFOLIO_SYMBOLS', () => {
    const {
      initSqliteLakehouseDb,
      replaceTrackedSymbols,
    } = require('../../scripts/market-sync/sqlite-db-core.cjs');
    const {
      DEFAULT_PORTFOLIO_SYMBOLS,
      resolveTrackedSymbolsForSync,
    } = require('../../scripts/market-sync/backfill-portfolio-series.cjs');

    initSqliteLakehouseDb(dbPath);
    expect(resolveTrackedSymbolsForSync(undefined, dbPath)).toEqual(DEFAULT_PORTFOLIO_SYMBOLS);

    replaceTrackedSymbols(['2330', '00878'], dbPath);
    expect(resolveTrackedSymbolsForSync(undefined, dbPath)).toEqual(['00878', '2330']);

    // 若顯式傳入清單，優先採用顯式清單
    expect(resolveTrackedSymbolsForSync(['2454'], dbPath)).toEqual(['2454']);
  });
});
