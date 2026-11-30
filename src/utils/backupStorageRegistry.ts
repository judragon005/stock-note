/**
 * Backup Storage Registry — 全站備份與還原單一事實來源 (SSOT) (Spec 0252 Ticket 01/02)
 *
 * 集中宣告所有隨完整 JSON / E2EE 備份與還原之：
 * 1. 高價值使用者 localStorage 設定與工作區偏好鍵（含脫敏分級）
 * 2. IndexedDB 核心帳本與鏡像 localStorage 對應關係（防禦空集合還原殭屍復活）
 * 3. 全系統 13 個 IndexedDB Object Store 清單
 */

export type BackupKeyCategory =
  | 'PREFERENCE'
  | 'WORKBENCH'
  | 'MARKET_SETTING'
  | 'DICTIONARY'
  | 'SECRET';

export interface BackupStorageKeySpec {
  key: string;
  category: BackupKeyCategory;
  description: string;
  /** 若為 true，於脫敏備份 (redactSensitive = true) 時剔除，僅於完整／E2EE 備份保留 */
  sensitive?: boolean;
}

/**
 * 全系統 13 個 IndexedDB Object Stores (DB_VERSION = 4)
 */
export const ALL_INDEXED_DB_STORES = [
  'trades',
  'brokerAccounts',
  'cashTransactions',
  'loanRecords',
  'historicalPrices',
  'historicalFx',
  'priceMetadata',
  'snapshots',
  'settings',
  'corporateActions',
  'historicalOhlcv',
  'technicalIndicators',
  'financialStatements',
] as const;

export type RegisteredStoreName = (typeof ALL_INDEXED_DB_STORES)[number];

/**
 * 全站 24 個高價值使用者 localStorage 鍵白名單註冊表
 */
export const BACKUP_LOCAL_STORAGE_KEYS: readonly BackupStorageKeySpec[] = [
  // 1. 投資筆記與策略工作區
  {
    key: 'stock_investment_memos',
    category: 'WORKBENCH',
    description: '個股投資備忘錄與核心論點',
  },
  {
    key: 'stock_tracker_target_allocations',
    category: 'WORKBENCH',
    description: '目標資產配置方案清單',
  },
  {
    key: 'stock_tracker_active_target_allocation_id',
    category: 'WORKBENCH',
    description: '當前啟用之目標資產配置方案 ID',
  },
  {
    key: 'stock_note_pinned_strategies',
    category: 'WORKBENCH',
    description: '個股釘選戰術策略',
  },
  {
    key: 'stock_note_strategy_outcomes',
    category: 'WORKBENCH',
    description: '策略回測與執行成果追蹤',
  },
  {
    key: 'STOCK_TRACKER_MACRO_PULSE_HISTORY_V1',
    category: 'WORKBENCH',
    description: '總體經濟景氣脈動歷史紀錄',
  },
  {
    key: 'stock_tracker_macro_strategy_pins_v1',
    category: 'WORKBENCH',
    description: '總經策略釘選項目',
  },
  {
    key: 'STOCK_TRACKER_UPCOMING_CATALYSTS_V1',
    category: 'WORKBENCH',
    description: '使用者自訂重要催化劑與事件行事曆',
  },
  {
    key: 'STOCK_TRACKER_MUSCLE_BOOKER_WATCHLIST_V1',
    category: 'WORKBENCH',
    description: '肌肉書僮動能觀察名單',
  },
  {
    key: 'STOCK_TRACKER_DIVIDEND_TARGET_EXPENSE',
    category: 'WORKBENCH',
    description: '股息日誌月度生活費目標',
  },
  {
    key: 'stock_tracker_custom_csv_mapping',
    category: 'WORKBENCH',
    description: '自訂券商 CSV 匯入欄位映射範本',
  },
  {
    key: 'stock_tracker_fire_plan_v1',
    category: 'WORKBENCH',
    description: 'FIRE 退休與定期定額模擬計畫',
  },
  {
    key: 'stock_tracker_watchlist_v1',
    category: 'WORKBENCH',
    description: '全域自選觀察名單',
  },

  // 2. 會計與視覺偏好
  {
    key: 'STOCK_TRACKER_ACCOUNTING_VIEW_V1',
    category: 'PREFERENCE',
    description: '會計視角設定 (BROKER / TOTAL_RETURN)',
  },
  {
    key: 'STOCK_TRACKER_BROKER_FEE_DISCOUNT_V1',
    category: 'PREFERENCE',
    description: '預設券商手續費折數',
  },
  {
    key: 'stock_tracker_accounting_method_v1',
    category: 'PREFERENCE',
    description: '成本計算會計方法 (AVG / FIFO / LIFO)',
  },
  {
    key: 'stock_tracker_color_theme_v1',
    category: 'PREFERENCE',
    description: '介面色彩主題偏好',
  },

  // 3. 匯率與自訂報價設定
  {
    key: 'STOCK_TRACKER_USD_TWD_RATE',
    category: 'MARKET_SETTING',
    description: 'USD/TWD 基準匯率',
  },
  {
    key: 'STOCK_TRACKER_CUSTOM_PRICES_V1',
    category: 'MARKET_SETTING',
    description: '使用者自訂市價覆寫',
  },
  {
    key: 'STOCK_TRACKER_PRICE_METADATA_V1',
    category: 'MARKET_SETTING',
    description: '即期報價中繼資料與鎖定標的清單',
  },

  // 4. 自訂股票名稱字典
  {
    key: 'stock_custom_dictionary_v1',
    category: 'DICTIONARY',
    description: '使用者自訂股票名稱 (USER_CUSTOM)',
  },

  // 5. 離線加密憑證與設備種子 (脫敏模式下自動剔除)
  {
    key: '__stock_tracker_api_keys_v1__',
    category: 'SECRET',
    description: '離線 Web Crypto AES-256-GCM 加密金鑰池',
    sensitive: true,
  },
  {
    key: '__stock_note_device_seed__',
    category: 'SECRET',
    description: '離線 Web Crypto 金鑰池衍生設備種子',
    sensitive: true,
  },
  {
    key: 'STOCK_TRACKER_API_KEYS_V1',
    category: 'SECRET',
    description: '舊版／非機敏代理 API 設定',
    sensitive: true,
  },
] as const;

const REGISTERED_KEY_SET = new Set<string>(BACKUP_LOCAL_STORAGE_KEYS.map((spec) => spec.key));

/**
 * IndexedDB 核心集合對應之 localStorage 鏡像鍵（用於還原／匯入後同步覆寫或清空，防止殭屍資料復活）
 */
export const IDB_MIRROR_LOCAL_STORAGE_KEYS = {
  trades: 'STOCK_TRACKER_TRADES_V1',
  brokerAccounts: 'STOCK_TRACKER_BROKER_ACCOUNTS_V1',
  cashTransactions: 'STOCK_TRACKER_CASH_TRANSACTIONS_V1',
  loanRecords: 'STOCK_TRACKER_LOAN_RECORDS_V1',
  historicalPrices: 'STOCK_TRACKER_HISTORICAL_PRICES_V1',
  historicalFx: 'STOCK_TRACKER_HISTORICAL_FX_V1',
  priceMetadata: 'STOCK_TRACKER_PRICE_METADATA_V1',
  accountingView: 'STOCK_TRACKER_ACCOUNTING_VIEW_V1',
  corporateActions: 'STOCK_TRACKER_CA_CACHE_V1',
} as const;

/**
 * 收集全站白名單使用者 localStorage 鍵值供備份匯出
 */
export function collectLocalStorageForBackup(redactSensitive: boolean): Record<string, string> {
  const result: Record<string, string> = {};
  if (typeof localStorage === 'undefined') {
    return result;
  }

  for (const spec of BACKUP_LOCAL_STORAGE_KEYS) {
    if (redactSensitive && spec.sensitive) {
      continue;
    }
    try {
      const value = localStorage.getItem(spec.key);
      if (value !== null) {
        result[spec.key] = value;
      }
    } catch {
      // 忽略單一鍵讀取異常
    }
  }

  return result;
}

/**
 * 依白名單安全還原使用者 localStorage 鍵值（拒絕未註冊之任意鍵注入）
 */
export function restoreLocalStorageFromBackup(
  userLocalStorage: Record<string, unknown> | undefined | null
): void {
  if (!userLocalStorage || typeof userLocalStorage !== 'object' || typeof localStorage === 'undefined') {
    return;
  }

  for (const [key, value] of Object.entries(userLocalStorage)) {
    if (!REGISTERED_KEY_SET.has(key)) {
      continue;
    }
    try {
      if (typeof value === 'string') {
        localStorage.setItem(key, value);
      } else if (value === null) {
        localStorage.removeItem(key);
      }
    } catch {
      // 遇配額上限或環境限制時不阻斷主還原流程
    }
  }
}

export interface CoreMirrorSyncInput {
  trades?: unknown[];
  brokerAccounts?: unknown[];
  cashTransactions?: unknown[];
  loanRecords?: unknown[];
  historicalPrices?: Record<string, unknown>;
  historicalFx?: Record<string, unknown>;
  priceMetadata?: unknown;
  accountingView?: string;
  corporateActions?: unknown[];
}

/**
 * 將已寫入 IndexedDB 之核心集合同步覆寫／清空至對應 localStorage 鏡像鍵，
 * 徹底阻斷空集合還原後重載時從舊 localStorage 復活殭屍資料 (Spec 0252 Ticket 02)
 */
export function syncCoreMirrorsToLocalStorage(input: CoreMirrorSyncInput): void {
  if (typeof localStorage === 'undefined') return;

  const safeWriteJson = (key: string, val: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // 若達配額上限無法寫入大物件，至少清除舊鏡像避免復活過期資料
      try {
        localStorage.removeItem(key);
      } catch {}
    }
  };

  if (Array.isArray(input.trades)) {
    safeWriteJson(IDB_MIRROR_LOCAL_STORAGE_KEYS.trades, input.trades);
  }
  if (Array.isArray(input.brokerAccounts)) {
    safeWriteJson(IDB_MIRROR_LOCAL_STORAGE_KEYS.brokerAccounts, input.brokerAccounts);
  }
  if (Array.isArray(input.cashTransactions)) {
    safeWriteJson(IDB_MIRROR_LOCAL_STORAGE_KEYS.cashTransactions, input.cashTransactions);
  }
  if (Array.isArray(input.loanRecords)) {
    safeWriteJson(IDB_MIRROR_LOCAL_STORAGE_KEYS.loanRecords, input.loanRecords);
  }
  if (input.historicalPrices !== undefined) {
    if (Object.keys(input.historicalPrices).length === 0) {
      try {
        localStorage.removeItem(IDB_MIRROR_LOCAL_STORAGE_KEYS.historicalPrices);
      } catch {}
    } else {
      safeWriteJson(IDB_MIRROR_LOCAL_STORAGE_KEYS.historicalPrices, input.historicalPrices);
    }
  }
  if (input.historicalFx !== undefined) {
    if (Object.keys(input.historicalFx).length === 0) {
      try {
        localStorage.removeItem(IDB_MIRROR_LOCAL_STORAGE_KEYS.historicalFx);
      } catch {}
    } else {
      safeWriteJson(IDB_MIRROR_LOCAL_STORAGE_KEYS.historicalFx, input.historicalFx);
    }
  }
  if (input.priceMetadata !== undefined) {
    safeWriteJson(IDB_MIRROR_LOCAL_STORAGE_KEYS.priceMetadata, input.priceMetadata);
  }
  if (typeof input.accountingView === 'string' && input.accountingView) {
    try {
      localStorage.setItem(IDB_MIRROR_LOCAL_STORAGE_KEYS.accountingView, input.accountingView);
    } catch {}
  }
  if (Array.isArray(input.corporateActions)) {
    if (input.corporateActions.length === 0) {
      try {
        localStorage.removeItem(IDB_MIRROR_LOCAL_STORAGE_KEYS.corporateActions);
      } catch {}
    } else {
      safeWriteJson(IDB_MIRROR_LOCAL_STORAGE_KEYS.corporateActions, input.corporateActions);
    }
  }
}
