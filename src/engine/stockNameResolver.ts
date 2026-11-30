import { MarketType } from '../types/stock';
import { StockDictionaryItem, StockDictionaryStats, StockDictionarySource } from '../types/stockDictionary';
import { logger } from '../utils/logger';

// Spec 0251 T13: 輕量同步核心熱表（徹底切斷 308.6 KB stockDictionary.ts 對首屏入口之同步強依賴）
const CORE_HOT_SECURITY_NAMES: Record<string, string> = {
  '0050': '元大台灣50',
  '0056': '元大高股息',
  '00878': '國泰永續高股息',
  '00919': '群益台灣精選高息',
  '00400A': '主動國泰動能高息',
  '00403A': '主動統一升級50',
  '2330': '台積電',
  '2317': '鴻海',
  '2454': '聯發科',
  '2755': '揚秦',
  '6547': '高端疫苗',
  AAPL: '蘋果',
  NVDA: '輝達',
  MSFT: '微軟',
  TSLA: '特斯拉',
  SPY: 'SPDR標普500指數ETF',
  QQQ: 'Invesco納斯達克100指數ETF',
  VOO: 'Vanguard標普500 ETF',
  VT: 'Vanguard全世界股票ETF',
  TLT: 'iShares 20年期以上美國公債ETF',
  SGOV: 'iShares 0-3月美國公債ETF',
};

const loadedStaticDictionary: StockDictionaryItem[] = [];
let loadedTwStocks: StockDictionaryItem[] = [];
const loadedStaticSecurityNames: Record<string, string> = { ...CORE_HOT_SECURITY_NAMES };
let loadedSectorMap: Record<string, string> = {};
let dictionaryLoadPromise: Promise<void> | null = null;

export const STATIC_SECURITY_NAMES = loadedStaticSecurityNames;
export const STATIC_STOCK_DICTIONARY = loadedStaticDictionary;

/**
 * 非同步單例載入完整 2,900+ 檔股票字典 (Spec 0251 T13)
 */
export function loadFullStockDictionary(): Promise<void> {
  if (loadedStaticDictionary.length > 0) {
    return Promise.resolve();
  }
  if (!dictionaryLoadPromise) {
    dictionaryLoadPromise = import('../data/stockDictionary')
      .then((mod) => {
        loadedStaticDictionary.length = 0;
        loadedStaticDictionary.push(...mod.STATIC_STOCK_DICTIONARY);
        loadedTwStocks = mod.STATIC_TW_STOCKS;
        Object.assign(loadedStaticSecurityNames, mod.STATIC_SECURITY_NAMES);
        const nextSectorMap: Record<string, string> = {};
        for (const item of mod.STATIC_STOCK_DICTIONARY) {
          if (item.category && item.category.trim().length > 0) {
            nextSectorMap[item.symbol.toUpperCase()] = item.category.trim();
          }
        }
        loadedSectorMap = nextSectorMap;
      })
      .catch((err) => {
        dictionaryLoadPromise = null;
        logger.warn('[StockNameResolver] 背景載入完整字典失敗:', err);
      });
  }
  return dictionaryLoadPromise;
}

export function getLoadedTwStocks(): StockDictionaryItem[] {
  return loadedTwStocks;
}

export function getLoadedSectorMap(): Record<string, string> {
  return loadedSectorMap;
}

export const CUSTOM_STOCK_NAMES_STORAGE_KEY = 'stock_custom_dictionary_v1';
export const OFFICIAL_SYNC_CACHE_STORAGE_KEY = 'stock_official_sync_cache_v1';

// Spec 0252 Ticket 04: 物理分離「使用者自訂股名 (USER_CUSTOM)」與「官方同步快取 (OPENAPI_SYNC)」
const userCustomStockMap: Map<string, StockDictionaryItem> = new Map();
const officialSyncStockMap: Map<string, StockDictionaryItem> = new Map();

// 初始化時從 localStorage 嘗試載入使用者自訂與官方同步快取
loadCustomStockNamesFromStorage();

/**
 * 從 Storage 載入使用者自訂股票名稱與官方同步快取（向下相容舊混合資料自動分流）
 */
export function loadCustomStockNamesFromStorage(): void {
  try {
    if (typeof localStorage === 'undefined') return;

    userCustomStockMap.clear();
    officialSyncStockMap.clear();

    const rawOfficial = localStorage.getItem(OFFICIAL_SYNC_CACHE_STORAGE_KEY);
    if (rawOfficial) {
      const items: StockDictionaryItem[] = JSON.parse(rawOfficial);
      if (Array.isArray(items)) {
        for (const item of items) {
          if (item && item.symbol && item.name) {
            officialSyncStockMap.set(item.symbol.trim().toUpperCase(), {
              ...item,
              source: item.source || 'OPENAPI_SYNC',
            });
          }
        }
      }
    }

    const rawCustom = localStorage.getItem(CUSTOM_STOCK_NAMES_STORAGE_KEY);
    if (rawCustom) {
      const items: StockDictionaryItem[] = JSON.parse(rawCustom);
      if (Array.isArray(items)) {
        for (const item of items) {
          if (item && item.symbol && item.name) {
            const sym = item.symbol.trim().toUpperCase();
            if (item.source === 'OPENAPI_SYNC') {
              if (!officialSyncStockMap.has(sym)) {
                officialSyncStockMap.set(sym, item);
              }
            } else {
              userCustomStockMap.set(sym, { ...item, source: 'USER_CUSTOM' });
            }
          }
        }
      }
    }
  } catch (err) {
    logger.error('Failed to load custom stock names from storage:', err);
  }
}

/**
 * 儲存使用者自訂股票名稱至 Storage
 */
export function saveCustomStockNamesToStorage(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const items = Array.from(userCustomStockMap.values());
    localStorage.setItem(CUSTOM_STOCK_NAMES_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    logger.error('Failed to save custom stock names to storage:', err);
  }
}

/**
 * 儲存官方同步台股快取至獨立 Storage 鍵
 */
function saveOfficialSyncCacheToStorage(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const items = Array.from(officialSyncStockMap.values());
    localStorage.setItem(OFFICIAL_SYNC_CACHE_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    logger.error('Failed to save official sync stock cache to storage:', err);
  }
}

/**
 * 註冊或覆蓋自訂股票中文名稱（依來源物理分流，USER_CUSTOM 具最高優先權）
 */
export function registerCustomStockName(
  symbol: string,
  name: string,
  market: MarketType,
  source: StockDictionarySource = 'USER_CUSTOM'
): void {
  const cleanSymbol = symbol.trim().toUpperCase();
  const cleanName = name.trim();
  if (!cleanSymbol || !cleanName) return;

  const item: StockDictionaryItem = {
    symbol: cleanSymbol,
    name: cleanName,
    market,
    source,
    updatedAt: new Date().toISOString(),
  };

  if (source === 'OPENAPI_SYNC') {
    officialSyncStockMap.set(cleanSymbol, item);
    saveOfficialSyncCacheToStorage();
  } else {
    userCustomStockMap.set(cleanSymbol, item);
    saveCustomStockNamesToStorage();
  }
}

/**
 * 清除所有使用者自訂名稱
 */
export function clearCustomStockNames(): void {
  userCustomStockMap.clear();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(CUSTOM_STOCK_NAMES_STORAGE_KEY);
    }
  } catch (err) {
    logger.error('Failed to clear custom stock names from storage:', err);
  }
}

/**
 * 僅清除官方 OpenAPI 同步快取，100% 保留使用者自訂股名 (USER_CUSTOM) (Spec 0252 Ticket 04)
 */
export function clearOfficialSyncStockCache(): void {
  officialSyncStockMap.clear();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(OFFICIAL_SYNC_CACHE_STORAGE_KEY);
    }
  } catch (err) {
    logger.error('Failed to clear official sync stock cache from storage:', err);
  }
}

/**
 * 批次匯入股票字典項目（物理分流：OPENAPI_SYNC 寫入官方快取，永不覆寫 USER_CUSTOM）
 */
export function batchImportStockDictionary(items: StockDictionaryItem[]): void {
  if (!Array.isArray(items)) return;
  let officialTouched = false;
  let customTouched = false;

  for (const item of items) {
    if (item && item.symbol && item.name) {
      const sym = item.symbol.trim().toUpperCase();
      if (item.source === 'OPENAPI_SYNC') {
        officialSyncStockMap.set(sym, { ...item, symbol: sym });
        officialTouched = true;
      } else {
        userCustomStockMap.set(sym, { ...item, symbol: sym, source: 'USER_CUSTOM' });
        customTouched = true;
      }
    }
  }

  if (officialTouched) {
    saveOfficialSyncCacheToStorage();
  }
  if (customTouched) {
    saveCustomStockNamesToStorage();
  }
}

/**
 * 全域核心函式：解析官方標的中文名稱
 * 查詢優先序：USER_CUSTOM (最高) ➔ 官方同步快取 (OPENAPI_SYNC) ➔ 靜態官方字典 ➔ fallbackName ➔ 原始代碼
 */
export function resolveOfficialSecurityName(symbol: string, fallbackName?: string): string {
  if (!symbol) return fallbackName || '';
  const cleanSymbol = symbol.trim().toUpperCase();

  // 1. 最高優先權：使用者自訂股名 (USER_CUSTOM)
  if (userCustomStockMap.has(cleanSymbol)) {
    return userCustomStockMap.get(cleanSymbol)!.name;
  }

  // 2. 次高優先權：官方 OpenAPI 同步快取
  if (officialSyncStockMap.has(cleanSymbol)) {
    return officialSyncStockMap.get(cleanSymbol)!.name;
  }

  // 3. 查核同步熱表 / 已水合靜態官方字典
  if (loadedStaticSecurityNames[cleanSymbol]) {
    return loadedStaticSecurityNames[cleanSymbol];
  }

  // 3.1 容錯：去除市場後綴 (如 6204.TWO -> 6204, AAPL.US -> AAPL)
  const baseSymbol = cleanSymbol.replace(/\.(TW|TWO|US)$/i, '');
  if (loadedStaticSecurityNames[baseSymbol]) {
    return loadedStaticSecurityNames[baseSymbol];
  }

  // 3.2 容錯：上櫃歷史代碼結尾 O (如 6203 查 6203O, 或 6203O 查 6203)
  if (loadedStaticSecurityNames[`${baseSymbol}O`]) {
    return loadedStaticSecurityNames[`${baseSymbol}O`];
  }
  if (baseSymbol.endsWith('O') && loadedStaticSecurityNames[baseSymbol.slice(0, -1)]) {
    return loadedStaticSecurityNames[baseSymbol.slice(0, -1)];
  }

  // 4. 回退至傳入之 fallbackName 或原始代碼
  return fallbackName ? fallbackName.trim() : cleanSymbol;
}

/**
 * 雙向模糊智慧搜尋候選標的
 * 支援代碼 (Ticker)、中文名稱、英文名稱檢索，並依匹配精確度排序
 */
export function searchStockSuggestions(
  query: string,
  market: MarketType | 'ALL' = 'ALL',
  limit: number = 6
): StockDictionaryItem[] {
  const cleanQuery = query.trim().toUpperCase();
  const allItems = getAllStockDictionaryItems();

  if (!cleanQuery) {
    return allItems
      .filter((item) => (market === 'ALL' ? true : item.market === market))
      .slice(0, limit);
  }

  const scoredItems: { item: StockDictionaryItem; score: number }[] = [];

  for (const item of allItems) {
    if (market !== 'ALL' && item.market !== market) {
      continue;
    }

    const sym = item.symbol.toUpperCase();
    const name = item.name.toUpperCase();
    const engName = (item.englishName || '').toUpperCase();

    let score = 0;

    // 1. 代碼精確命中
    if (sym === cleanQuery) {
      score += 100;
    }
    // 2. 代碼前綴命中
    else if (sym.startsWith(cleanQuery)) {
      score += 60;
    }
    // 3. 代碼包含
    else if (sym.includes(cleanQuery)) {
      score += 30;
    }

    // 4. 中文名稱精確命中
    if (name === cleanQuery) {
      score += 90;
    }
    // 5. 中文名稱前綴命中
    else if (name.startsWith(cleanQuery)) {
      score += 50;
    }
    // 6. 中文名稱包含
    else if (name.includes(cleanQuery)) {
      score += 40;
    }

    // 7. 英文全名包含
    if (engName && engName.includes(cleanQuery)) {
      score += 20;
    }

    if (score > 0) {
      scoredItems.push({ item, score });
    }
  }

  // 依權重降冪排序
  scoredItems.sort((a, b) => b.score - a.score);

  return scoredItems.slice(0, limit).map((s) => s.item);
}

/**
 * 取得合併後的全量股票字典清單 (去重，優先序：靜態 ➔ 官方同步 ➔ 使用者自訂)
 */
export function getAllStockDictionaryItems(): StockDictionaryItem[] {
  const mergedMap = new Map<string, StockDictionaryItem>();

  // 1. 先放靜態字典
  for (const item of loadedStaticDictionary) {
    mergedMap.set(item.symbol.toUpperCase(), item);
  }

  // 2. 再用官方同步快取覆蓋
  for (const [sym, item] of officialSyncStockMap.entries()) {
    mergedMap.set(sym, item);
  }

  // 3. 最後以使用者自訂股名覆蓋（最高優先權）
  for (const [sym, item] of userCustomStockMap.entries()) {
    mergedMap.set(sym, item);
  }

  return Array.from(mergedMap.values());
}

/**
 * 取得字典統計資訊
 */
export function getStockDictionaryStats(): StockDictionaryStats {
  const allItems = getAllStockDictionaryItems();
  let twCount = 0;
  let usCount = 0;

  for (const item of allItems) {
    if (item.market === 'TW') twCount++;
    else if (item.market === 'US') usCount++;
  }

  return {
    totalCount: allItems.length,
    twCount,
    usCount,
    customCount: userCustomStockMap.size,
    officialSyncCount: officialSyncStockMap.size,
  };
}
