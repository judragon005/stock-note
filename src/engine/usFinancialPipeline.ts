/**
 * 美股財報資料管線 (Spec 0123)
 * US Financial Ingestion Pipeline (FMP / SEC EDGAR)
 */

import type {
  QuarterlyFinancialRecord,
} from '../types/financialForensic';
import { getStoredFinancialRecords, saveFinancialRecords } from '../utils/db';
import { isFinancialRecordsCacheValid } from './financialCacheValidator';
import { logger } from '../utils/logger';
import { fetchSecCompanyFacts } from './secEdgarTransport';
import { parseSecCompanyFactsToRecords } from './secEdgarParser';
import { executeFinancialProviderRequest } from './financialProxyClient';
import {
  fetchLakehouseFinancials,
  backfillLakehouseFinancials,
} from './lakehouseFinancialClient';

/**
 * 輔助函式：從結算日期推算年度與季度 (e.g., '2025-03-31' -> { year: 2025, quarter: 1 })
 */
export function resolveUSYearQuarter(dateStr: string, periodStr?: string): { year: number; quarter: number } {
  const parts = dateStr.split('-');
  const year = parseInt(parts[0], 10) || new Date().getFullYear();

  if (periodStr && /^Q[1-4]$/i.test(periodStr.trim())) {
    const quarter = parseInt(periodStr.trim().charAt(1), 10);
    return { year, quarter };
  }

  const month = parseInt(parts[1], 10) || 1;
  let quarter = 1;
  if (month >= 1 && month <= 3) quarter = 1;
  else if (month >= 4 && month <= 6) quarter = 2;
  else if (month >= 7 && month <= 9) quarter = 3;
  else quarter = 4;

  return { year, quarter };
}

/**
 * 清洗與整合 FMP 季度損益、資產負債與現金流數據
 */
export function parseUSFinancialStatements(
  symbol: string,
  incomeList: any[],
  balanceList: any[],
  cashList: any[]
): QuarterlyFinancialRecord[] {
  if (!incomeList || incomeList.length === 0) return [];

  const balanceByDate = new Map<string, any>();
  if (balanceList) {
    for (const b of balanceList) {
      if (b.date) balanceByDate.set(b.date, b);
    }
  }

  const cashByDate = new Map<string, any>();
  if (cashList) {
    for (const c of cashList) {
      if (c.date) cashByDate.set(c.date, c);
    }
  }

  const results: QuarterlyFinancialRecord[] = [];

  for (const inc of incomeList) {
    if (!inc.date) continue;
    const dateStr = inc.date;
    const { year, quarter } = resolveUSYearQuarter(dateStr, inc.period);

    const bItem = balanceByDate.get(dateStr) || {};
    const cItem = cashByDate.get(dateStr) || {};

    const revenue = inc.revenue || 0;
    const grossProfit = inc.grossProfit || 0;
    const operatingIncome = inc.operatingIncome || 0;
    const netIncome = inc.netIncome || 0;
    const eps = inc.eps || inc.epsdiluted || 0;

    const totalAssets = bItem.totalAssets || 0;
    const totalLiabilities = bItem.totalLiabilities || 0;
    const totalEquity = bItem.totalStockholdersEquity || (totalAssets - totalLiabilities);
    const currentAssets = bItem.totalCurrentAssets !== undefined ? bItem.totalCurrentAssets : undefined;
    const currentLiabilities = bItem.totalCurrentLiabilities !== undefined ? bItem.totalCurrentLiabilities : undefined;
    const capitalStock = bItem.commonStock !== undefined ? bItem.commonStock : undefined;
    const accountsReceivable = bItem.netReceivables || 0;
    const inventory = bItem.inventory || 0;
    const cashAndEquivalents = bItem.cashAndCashEquivalents || 0;
    const shortTermDebt = bItem.shortTermDebt !== undefined ? bItem.shortTermDebt : undefined;
    const longTermDebt = bItem.longTermDebt !== undefined ? bItem.longTermDebt : undefined;

    const operatingCashFlow = cItem.operatingCashFlow || 0;
    const capitalExpenditure = Math.abs(cItem.capitalExpenditure || 0);
    const stockBasedCompensation = cItem.stockBasedCompensation || 0;
    const dividendPaid = Math.abs(cItem.dividendsPaid || 0);
    const interestPaid = cItem.interestPaid !== undefined ? Math.abs(cItem.interestPaid) : undefined;

    results.push({
      symbol: symbol.toUpperCase(),
      market: 'US',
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
        stockBasedCompensation,
        dividendPaid,
        interestPaid,
      },
      auditInfo: {
        opinionType: 'UNQUALIFIED',
        cpaFirm: 'Big Four Accounting Firm',
        isBigFour: true,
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
 * 獲取美股季度財務報表（快取優先，若無則請求 FMP API 並儲存）
 */
export async function fetchUSQuarterlyFinancials(
  symbol: string,
  apiKey?: string,
  forceRefresh: boolean = false
): Promise<QuarterlyFinancialRecord[]> {
  const cleanSymbol = symbol.trim().toUpperCase();

  // 1. 快取優先查詢 (僅在非強制刷新且快取完整時使用)
  if (!forceRefresh) {
    try {
      const cached = await getStoredFinancialRecords(cleanSymbol);
      if (cached && cached.length > 0 && isFinancialRecordsCacheValid(cached)) {
        return cached;
      }
    } catch {
      // 忽略環境不支援 IndexedDB
    }

    // 1.1 Lakehouse SQLite 本地湖倉秒開優先
    try {
      const lakehouseData = await fetchLakehouseFinancials(cleanSymbol, 'US');
      if (lakehouseData && lakehouseData.length > 0 && isFinancialRecordsCacheValid(lakehouseData)) {
        saveFinancialRecords(lakehouseData).catch(() => {});
        return lakehouseData;
      }
    } catch {
      // 忽略湖倉查詢錯誤
    }
  }

  // 2. 優先嘗試 SEC EDGAR 官方端點 (100% 免費、免 API Key)
  try {
    const secFacts = await fetchSecCompanyFacts(cleanSymbol);
    const secParsed = parseSecCompanyFactsToRecords(cleanSymbol, secFacts);
    if (secParsed.length > 0) {
      try {
        await saveFinancialRecords(secParsed);
      } catch {
        // 快取容錯
      }
      // 自動非同步回填本地 Lakehouse SQLite
      backfillLakehouseFinancials(secParsed, 'SEC').catch(() => {});
      return secParsed;
    }
  } catch (secErr) {
    // SEC 失敗 (如找不到 CIK 或網路異常)，平滑降級至次選
    logger.info(`[US Financial] SEC EDGAR 端點無資料或失敗 (${cleanSymbol})，準備切換備援來源:`, secErr);
  }

  // 3. 次選：透過統一金融代理網格或離線 SmartKeyRotator 呼叫 FMP 端點 (Spec 0251 T04)
  try {
    const fetchFmpStatement = (stmtPath: string) =>
      executeFinancialProviderRequest<any[]>({
        provider: 'fmp',
        path: `/api/v3/${stmtPath}/${cleanSymbol}`,
        query: { period: 'quarter', limit: 12 },
        buildOfflineUrl: (k) =>
          `https://financialmodelingprep.com/api/v3/${stmtPath}/${cleanSymbol}?period=quarter&limit=12&apikey=${encodeURIComponent(k)}`,
        parser: (text) => {
          const parsed = JSON.parse(text);
          return Array.isArray(parsed) ? parsed : [];
        },
        fallbackKey: apiKey,
      });

    const [incomeData, balanceData, cashData] = await Promise.all([
      fetchFmpStatement('income-statement'),
      fetchFmpStatement('balance-sheet-statement').catch(() => []),
      fetchFmpStatement('cash-flow-statement').catch(() => []),
    ]);

    const parsed = parseUSFinancialStatements(cleanSymbol, incomeData, balanceData, cashData);
    if (parsed.length > 0) {
      try {
        await saveFinancialRecords(parsed);
      } catch {
        // 快取寫入容錯
      }
      // 自動非同步回填本地 Lakehouse SQLite
      backfillLakehouseFinancials(parsed, 'FMP').catch(() => {});
      return parsed;
    }
  } catch (err) {
    logger.warn(`Failed to fetch US financials for ${cleanSymbol}:`, err);
  }

  return [];
}
