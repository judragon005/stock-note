/**
 * 台股財報資料管線 (Spec 0123 / Spec 0125)
 * Taiwan Financial Ingestion Pipeline (FinMind Tri-Statement Ingestion)
 */

import type {
  QuarterlyFinancialRecord,
} from '../types/financialForensic';
import { getStoredFinancialRecords, saveFinancialRecords } from '../utils/db';
import { isFinancialRecordsCacheValid } from './financialCacheValidator';
import { logger } from '../utils/logger';
import {
  fetchLakehouseFinancials,
  backfillLakehouseFinancials,
} from './lakehouseFinancialClient';
import { executeFinancialProviderRequest } from './financialProxyClient';

export interface FinmindFinancialItem {
  date: string;
  type: string;
  value: number;
  origin_name?: string;
}

/**
 * 輔助函式：從結算日期推算年度與季度 (e.g., '2025-06-30' -> { year: 2025, quarter: 2 })
 */
export function resolveYearQuarter(dateStr: string): { year: number; quarter: number } {
  const parts = dateStr.split('-');
  const year = parseInt(parts[0], 10) || new Date().getFullYear();
  const month = parseInt(parts[1], 10) || 1;

  let quarter = 1;
  if (month >= 1 && month <= 3) quarter = 1;
  else if (month >= 4 && month <= 6) quarter = 2;
  else if (month >= 7 && month <= 9) quarter = 3;
  else quarter = 4;

  return { year, quarter };
}

/**
 * 清洗與聚合 FinMind 三大表原始科目數據至標準 16 科目 QuarterlyFinancialRecord
 */
export function parseTaiwanFinancialStatements(
  symbol: string,
  items: FinmindFinancialItem[]
): QuarterlyFinancialRecord[] {
  if (!items || items.length === 0) return [];

  // 依據日期分組
  const byDate = new Map<string, Record<string, number>>();

  for (const item of items) {
    if (!item.date || !item.type) continue;
    if (!byDate.has(item.date)) {
      byDate.set(item.date, {});
    }
    byDate.get(item.date)![item.type] = item.value;
  }

  const results: QuarterlyFinancialRecord[] = [];

  for (const [dateStr, values] of byDate.entries()) {
    const { year, quarter } = resolveYearQuarter(dateStr);

    // 1. 損益表科目 (Income Statement)
    const revenue = values['Revenue'] || values['營業收入'] || values['營業收入合計'] || 0;
    const grossProfit = values['GrossProfit'] || values['營業毛利'] || values['營業毛利（毛損）'] || 0;
    const operatingIncome = values['OperatingIncome'] || values['營業利益'] || values['營業利益（損失）'] || 0;
    const netIncome =
      values['EquityAttributableToOwnersOfParent'] ||
      values['歸屬於母公司業主之本期淨利（淨損）'] ||
      values['歸屬於母公司業主之本期淨利'] ||
      values['母公司業主淨利'] ||
      values['IncomeAfterTaxes'] ||
      values['NetIncome'] ||
      values['本期淨利（淨損）'] ||
      values['本期淨利'] ||
      values['稅後淨利'] ||
      0;
    const eps = values['EPS'] || values['每股盈餘'] || values['基本每股盈餘'] || 0;

    // 2. 資產負債表科目 (Balance Sheet)
    const rawAssets =
      values['TotalAssets'] || values['資產總計'] || values['資產總額'] || values['資產合計'] || 0;
    let rawLiab =
      values['Liabilities'] ||
      values['TotalLiabilities'] ||
      values['負債總計'] ||
      values['負債總額'] ||
      values['負債合計'] ||
      0;
    let rawEquity =
      values['Equity'] ||
      values['EquityAttributableToOwnersOfParent'] ||
      values['TotalEquity'] ||
      values['權益總計'] ||
      values['權益總額'] ||
      values['權益合計'] ||
      0;

    // 會計恆等式自癒平衡 (Assets = Liabilities + Equity)
    if (rawAssets > 0 && rawEquity > 0 && rawLiab === 0) {
      rawLiab = Math.max(0, rawAssets - rawEquity);
    } else if (rawAssets > 0 && rawLiab > 0 && rawEquity === 0) {
      rawEquity = Math.max(0, rawAssets - rawLiab);
    }

    const totalAssets = rawAssets;
    const totalLiabilities = rawLiab;
    const totalEquity = rawEquity;

    const currentAssets =
      values['CurrentAssets'] ||
      values['流動資產'] ||
      values['流動資產合計'] ||
      values['流動資產總計'] ||
      undefined;

    const currentLiabilities =
      values['CurrentLiabilities'] ||
      values['流動負債'] ||
      values['流動負債合計'] ||
      values['流動負債總計'] ||
      undefined;

    const capitalStock =
      values['CapitalStock'] ||
      values['OrdinaryShare'] ||
      values['股本'] ||
      values['普通股股本'] ||
      undefined;

    const accountsReceivable =
      values['AccountsReceivableNet'] ||
      values['BillsReceivableNet'] ||
      values['AccountsReceivable'] ||
      values['NotesAndAccountsReceivable'] ||
      values['應收帳款及票據'] ||
      values['應收票據及帳款'] ||
      values['應收帳款'] ||
      0;
    const inventory = values['Inventories'] || values['存貨'] || values['存貨合計'] || 0;
    const cashAndEquivalents =
      values['CashAndCashEquivalents'] || values['現金及約當現金'] || values['現金及約當現金總額'] || 0;
    const shortTermDebt =
      values['ShorttermBorrowings'] ||
      values['ShortTermDebt'] ||
      values['短期借款'] ||
      values['短期有息負債'] ||
      undefined;
    const longTermDebt =
      values['LongtermBorrowings'] ||
      values['LongTermDebt'] ||
      values['長期借款'] ||
      values['長期有息負債'] ||
      values['BondsPayable'] ||
      undefined;

    // 3. 現金流量表科目 (Cash Flow Statement)
    const operatingCashFlow =
      values['CashFlowsFromOperatingActivities'] ||
      values['NetCashInflowFromOperatingActivities'] ||
      values['營業活動之淨現金流入（流出）'] ||
      values['營業活動之現金流量'] ||
      values['營業活動之現金流量合計'] ||
      values['OperatingCashFlow'] ||
      0;
    const rawCapex =
      values['PropertyAndPlantAndEquipment'] ||
      values['CapitalExpenditures'] ||
      values['取得不動產、廠房及設備'] ||
      values['取得不動產廠房及設備'] ||
      values['購置不動產、廠房及設備'] ||
      values['資本支出'] ||
      0;
    const capitalExpenditure = Math.abs(rawCapex);
    const dividendPaid =
      values['CashDividendsPaid'] || values['發放現金股利'] || values['發放之現金股利'] || undefined;
    const interestPaid =
      values['PayTheInterest'] ||
      values['InterestExpense'] ||
      values['支付之利息'] ||
      values['支付利息'] ||
      values['利息費用'] ||
      undefined;

    results.push({
      symbol: symbol.toUpperCase(),
      market: 'TW',
      year,
      quarter,
      periodDate: dateStr,
      income: {
        revenue,
        grossProfit,
        operatingIncome,
        netIncome,
        eps,
      },
      balanceSheet: {
        totalAssets,
        totalLiabilities,
        totalEquity,
        accountsReceivable,
        inventory,
        cashAndEquivalents,
        currentAssets,
        currentLiabilities,
        capitalStock,
        shortTermDebt,
        longTermDebt,
      },
      cashFlow: {
        operatingCashFlow,
        capitalExpenditure,
        stockBasedCompensation: 0,
        dividendPaid,
        interestPaid,
      },
      auditInfo: {
        opinionType: 'UNREVIEWED',
        cpaFirm: undefined,
        isBigFour: false,
      },
      updatedAt: Date.now(),
    });
  }

  // 排序：由新到舊
  return results.sort((a, b) => {
    if (a.year !== b.year) return b.year - a.year;
    return b.quarter - a.quarter;
  });
}

/**
 * 獲取台股季度財務報表（快取優先，若無則並行請求 FinMind 三大報表資料集並原子歸併入庫）
 */
export async function fetchTaiwanQuarterlyFinancials(
  symbol: string,
  token?: string,
  forceRefresh: boolean = false
): Promise<QuarterlyFinancialRecord[]> {
  const cleanSymbol = symbol.trim().toUpperCase();

  let cached: QuarterlyFinancialRecord[] = [];
  // 1. 快取優先查詢 (僅在非強制刷新且快取完整時使用)
  if (!forceRefresh) {
    try {
      cached = (await getStoredFinancialRecords(cleanSymbol)) || [];
      if (cached.length > 0 && isFinancialRecordsCacheValid(cached)) {
        return cached;
      }
    } catch {
      // 忽略環境不支援 IndexedDB 的快取錯誤
    }

    // 1.1 Lakehouse SQLite 本地湖倉秒開優先
    try {
      const lakehouseData = await fetchLakehouseFinancials(cleanSymbol, 'TW');
      if (lakehouseData && lakehouseData.length > 0 && isFinancialRecordsCacheValid(lakehouseData)) {
        saveFinancialRecords(lakehouseData).catch(() => {});
        return lakehouseData;
      }
    } catch {
      // 忽略湖倉查詢錯誤
    }
  }

  // 2. 外部 API 並行請求三大報表 (Spec 0251 T04: 在線走後端代注網格，離線走 SmartKeyRotator)
  try {
    const datasets = [
      'TaiwanStockFinancialStatements',
      'TaiwanStockBalanceSheet',
      'TaiwanStockCashFlowsStatement',
    ];

    const fetchDataset = async (dataset: string): Promise<FinmindFinancialItem[]> => {
      try {
        const json = await executeFinancialProviderRequest<any>({
          provider: 'finmind',
          path: '/api/v4/data',
          query: {
            dataset,
            data_id: cleanSymbol,
            start_date: '2021-01-01',
          },
          buildOfflineUrl: (apiKey) =>
            `https://api.finmindtrade.com/api/v4/data?dataset=${dataset}&data_id=${encodeURIComponent(
              cleanSymbol
            )}&start_date=2021-01-01${apiKey ? `&token=${encodeURIComponent(apiKey)}` : ''}`,
          parser: (text) => JSON.parse(text),
          fallbackKey: token,
          fetcher: (url, init) => {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3000);
            return fetch(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timeoutId));
          },
        });
        return Array.isArray(json?.data) ? json.data : [];
      } catch {
        return [];
      }
    };

    const results = await Promise.allSettled(datasets.map(fetchDataset));
    const allItems: FinmindFinancialItem[] = [];

    for (const r of results) {
      if (r.status === 'fulfilled' && r.value.length > 0) {
        allItems.push(...r.value);
      }
    }

    if (allItems.length > 0) {
      const parsed = parseTaiwanFinancialStatements(cleanSymbol, allItems);
      if (parsed.length > 0) {
        try {
          await saveFinancialRecords(parsed);
        } catch {
          // 快取寫入容錯 (如環境無 IndexedDB)
        }
        // 自動觸發非同步回填至本地 Lakehouse SQLite
        backfillLakehouseFinancials(parsed, 'FinMind').catch(() => {});
        return parsed;
      }
    }
  } catch (err) {
    logger.warn(`Failed to fetch Taiwan tri-statement financials for ${cleanSymbol}:`, err);
  }

  return cached || [];
}
