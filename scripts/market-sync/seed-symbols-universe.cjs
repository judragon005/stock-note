/**
 * seed-symbols-universe.cjs
 * 標的註冊表種子入庫與極速模糊搜尋
 */

const fs = require('fs');
const path = require('path');
const { getSqliteDbConnection, initSqliteLakehouseDb } = require('./sqlite-db-core.cjs');
const { MARKET_HEALTH_THRESHOLDS } = require('./sync-thresholds.cjs');

// Tier 1 核心美股標的種子
const DEFAULT_US_SEED = [
  { symbol: 'VOO', name: 'Vanguard標普500 ETF', market: 'US', exchange: 'NYSE', type: 'ETF' },
  { symbol: 'SPY', name: 'SPDR標普500 ETF', market: 'US', exchange: 'NYSE', type: 'ETF' },
  { symbol: 'QQQ', name: 'Invesco那斯達克100 ETF', market: 'US', exchange: 'NASDAQ', type: 'ETF' },
  { symbol: 'IVV', name: 'iShares核心標普500 ETF', market: 'US', exchange: 'NYSE', type: 'ETF' },
  { symbol: 'VTI', name: 'Vanguard整體股市ETF', market: 'US', exchange: 'NYSE', type: 'ETF' },
  { symbol: 'VT', name: 'Vanguard全世界股票ETF', market: 'US', exchange: 'NYSE', type: 'ETF' },
  { symbol: 'TLT', name: 'iShares 20年期以上美國公債ETF', market: 'US', exchange: 'NASDAQ', type: 'ETF' },
  { symbol: 'IEF', name: 'iShares 7-10年期美國公債ETF', market: 'US', exchange: 'NASDAQ', type: 'ETF' },
  { symbol: 'GLD', name: 'SPDR黃金ETF', market: 'US', exchange: 'NYSE', type: 'ETF' },
  { symbol: 'AAPL', name: '蘋果', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'MSFT', name: '微軟', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'NVDA', name: '輝達', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'AMZN', name: '亞馬遜', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'GOOGL', name: 'Alphabet A', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'GOOG', name: 'Alphabet C', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'META', name: 'Meta', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'TSLA', name: '特斯拉', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'AVGO', name: '博通', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'COST', name: '好市多', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'AMD', name: '超微', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'NFLX', name: '網飛', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'BRK-B', name: '波克夏B', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'JNJ', name: '嬌生', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'JPM', name: '摩根大通', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'UNH', name: '聯合健康', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'XOM', name: '埃克森美孚', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'LLY', name: '禮來', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'PG', name: '寶僑', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'HD', name: '家得寶', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'V', name: 'Visa', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'MA', name: '萬事達卡', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'CRM', name: '賽富時', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'ABBV', name: '艾伯維', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'CVX', name: '雪佛龍', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'MRK', name: '默克', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'BAC', name: '美國銀行', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'KO', name: '可口可樂', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'PEP', name: '百事可樂', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'TMO', name: '賽默飛世爾', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'WMT', name: '沃爾瑪', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'MCD', name: '麥當勞', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'DIS', name: '迪士尼', market: 'US', exchange: 'NYSE', type: 'STOCK' },
  { symbol: 'CSCO', name: '思科', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
  { symbol: 'ADBE', name: '奧多比', market: 'US', exchange: 'NASDAQ', type: 'STOCK' },
];

/**
 * 批次更新或插入標的元數據
 * @param {Array<{ symbol: string, name: string, market: string, exchange?: string, type?: string, status?: string }>} symbols
 * @param {string} [customDbPath]
 */
function upsertSymbolsMeta(symbols, customDbPath) {
  if (!Array.isArray(symbols) || symbols.length === 0) {
    return { upsertedCount: 0 };
  }

  const db = initSqliteLakehouseDb(customDbPath);
  const now = Date.now();

  const stmt = db.prepare(`
    INSERT INTO symbols_meta (symbol, name, market, exchange, type, status, industry, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(symbol) DO UPDATE SET
      name = excluded.name,
      market = excluded.market,
      exchange = COALESCE(excluded.exchange, symbols_meta.exchange),
      type = COALESCE(excluded.type, symbols_meta.type),
      status = COALESCE(symbols_meta.status, excluded.status),
      industry = COALESCE(excluded.industry, symbols_meta.industry),
      updated_at = excluded.updated_at
  `);

  db.exec('BEGIN TRANSACTION;');
  let count = 0;
  try {
    for (const item of symbols) {
      if (!item || !item.symbol || !item.name) continue;
      const cleanSym = String(item.symbol).trim().toUpperCase();
      const cleanName = String(item.name).trim();
      const market = String(item.market || 'TW').trim().toUpperCase();
      const exchange = item.exchange ? String(item.exchange).trim() : (market === 'TW' ? 'TWSE' : 'US');
      const type = item.type ? String(item.type).trim() : (cleanSym.startsWith('00') ? 'ETF' : 'STOCK');
      const status = item.status ? String(item.status).trim() : 'NORMAL';
      const industry = item.industry ? String(item.industry).trim() : null;

      stmt.run(cleanSym, cleanName, market, exchange, type, status, industry, now);
      count++;
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return { upsertedCount: count };
}

/**
 * 極速模糊搜尋標的（30ms 內）
 * @param {string} query
 * @param {number} [limit=20]
 * @param {string} [customDbPath]
 */
function searchSymbolsMeta(query, limit = 20, customDbPath) {
  if (!query || typeof query !== 'string' || !query.trim()) {
    return [];
  }

  const cleanQuery = query.trim();
  // 防禦特殊無效字元
  if (cleanQuery.includes(';') || cleanQuery.includes('--')) {
    return [];
  }

  const db = getSqliteDbConnection(customDbPath);
  const pattern = `%${cleanQuery}%`;
  const exactSym = cleanQuery.toUpperCase();
  const prefixSym = `${exactSym}%`;

  const stmt = db.prepare(`
    SELECT symbol, name, market, exchange, type, status, industry
    FROM symbols_meta
    WHERE symbol LIKE ? OR name LIKE ?
    ORDER BY
      CASE
        WHEN symbol = ? THEN 0
        WHEN symbol LIKE ? THEN 1
        WHEN name LIKE ? THEN 2
        ELSE 3
      END,
      symbol ASC
    LIMIT ?
  `);

  return stmt.all(pattern, pattern, exactSym, prefixSym, pattern, Math.max(1, limit));
}

/**
 * 聯網自證交所 OpenAPI (t187ap03_L) 抓取並更新全體上市櫃標的產業代碼 (Spec 0203 Ticket 07)
 */
async function fetchAndIngestTwIndustries(customDbPath, fetcher = fetch) {
  try {
    const url = 'https://openapi.twse.com.tw/v1/opendata/t187ap03_L';
    const res = await fetcher(url, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'StockTracker/1.0 (local-sync)',
      },
    });

    if (!res.ok) {
      return { success: false, count: 0, error: `HTTP ${res.status}` };
    }

    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) {
      return { success: false, count: 0, error: 'NO_DATA' };
    }

    const db = initSqliteLakehouseDb(customDbPath);
    const updateStmt = db.prepare(`
      UPDATE symbols_meta
      SET industry = ?, updated_at = ?
      WHERE symbol = ?
    `);

    const now = Date.now();
    let count = 0;
    db.exec('BEGIN TRANSACTION;');
    try {
      for (const row of data) {
        if (!row || typeof row !== 'object') continue;
        const symbol = String(row['公司代號'] || row.CompanyCode || row.Code || '').trim().toUpperCase();
        const industry = String(row['產業別'] || row.Industry || row['產業代碼'] || '').trim();
        if (symbol && industry) {
          updateStmt.run(industry, now, symbol);
          count++;
        }
      }
      db.exec('COMMIT;');
      return { success: true, count };
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  } catch (err) {
    return { success: false, count: 0, error: err.message };
  }
}


let FULL_US_MARKET_UNIVERSE = [];
try {
  const universeData = require('./us-market-universe-data.cjs');
  FULL_US_MARKET_UNIVERSE = universeData.FULL_US_MARKET_UNIVERSE || [];
} catch {
  // 若尚未產生則回退為空
}

/**
 * 取得完整美股標的種子清單 (涵蓋 S&P 1500、NASDAQ 100 與熱門 ETF，共 1,500+ 檔)
 * @returns {Array<{ symbol: string, name: string, market: 'US', exchange: string, type: 'STOCK' | 'ETF', status: string }>}
 */
function getFullUsSeedUniverse() {
  const symbolMap = new Map();

  // 1. 核心 Tier 1 先加入
  for (const item of DEFAULT_US_SEED) {
    symbolMap.set(item.symbol.toUpperCase(), {
      symbol: item.symbol.toUpperCase(),
      name: item.name,
      market: 'US',
      exchange: item.exchange || 'NASDAQ',
      type: item.type || 'STOCK',
      status: 'NORMAL',
    });
  }

  // 2. 擴充全市場標的
  if (Array.isArray(FULL_US_MARKET_UNIVERSE)) {
    for (const item of FULL_US_MARKET_UNIVERSE) {
      const sym = String(item.symbol).toUpperCase();
      if (!symbolMap.has(sym)) {
        symbolMap.set(sym, {
          symbol: sym,
          name: item.name || sym,
          market: 'US',
          exchange: item.exchange || 'NASDAQ',
          type: item.type || 'STOCK',
          status: 'NORMAL',
        });
      }
    }
  }

  return Array.from(symbolMap.values());
}

/**
 * 匯入預設全市場標的種子名單（台股 2,300+ 檔 + 美股全市場 1,500+ 檔）
 * @param {string} [customDbPath]
 */
function seedDefaultSymbolsUniverse(customDbPath) {
  const seeds = getFullUsSeedUniverse();

  // 嘗試讀取 public/market-cache/tw_market_summary.json
  const twSummaryPath = path.resolve(__dirname, '../../public/market-cache/tw_market_summary.json');
  if (fs.existsSync(twSummaryPath)) {
    try {
      const content = fs.readFileSync(twSummaryPath, 'utf8');
      const data = JSON.parse(content);
      if (data && data.stocks) {
        for (const [sym, stock] of Object.entries(data.stocks)) {
          seeds.push({
            symbol: sym,
            name: stock.name || sym,
            market: 'TW',
            exchange: 'TWSE',
            type: sym.startsWith('00') ? 'ETF' : 'STOCK',
          });
        }
      }
    } catch (e) {
      // 忽略
    }
  }

  // 嘗試從 src/data/stockDictionary.ts 擷取台股清單 (若台股種子少於 500 檔)
  const twSeedsCount = seeds.filter((s) => s.market === 'TW').length;
  if (twSeedsCount < MARKET_HEALTH_THRESHOLDS.TW_SEEDS_MIN) {
    const dictPath = path.resolve(__dirname, '../../src/data/stockDictionary.ts');
    if (fs.existsSync(dictPath)) {
      try {
        const text = fs.readFileSync(dictPath, 'utf8');
        const regex = /\{\s*symbol:\s*'([^']+)',\s*name:\s*'([^']+)',\s*market:\s*'([^']+)'/g;
        let match;
        while ((match = regex.exec(text)) !== null) {
          seeds.push({
            symbol: match[1],
            name: match[2],
            market: match[3],
            exchange: match[3] === 'TW' ? 'TWSE' : 'NASDAQ',
            type: match[1].startsWith('00') ? 'ETF' : 'STOCK',
          });
        }
      } catch (e) {
        // 忽略
      }
    }
  }

  const result = upsertSymbolsMeta(seeds, customDbPath);
  return { totalSeeded: result.upsertedCount };
}

module.exports = {
  upsertSymbolsMeta,
  searchSymbolsMeta,
  seedDefaultSymbolsUniverse,
  getFullUsSeedUniverse,
  fetchAndIngestTwIndustries,
  DEFAULT_US_SEED,
};
