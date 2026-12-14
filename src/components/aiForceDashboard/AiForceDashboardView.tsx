import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ChevronDown, ChevronRight, Radio, SatelliteDish, Sparkles } from 'lucide-react';
import {
  MarketType,
  HoldingPosition,
  PriceQuote,
  ApiKeysConfig,
  ColorThemeMode,
  LoanRecord,
} from '../../types/stock';
import { AiForceDashboardReport } from '../../types/aiForceDashboard';
import {
  createDefaultAiForceReport,
  generateAiForceReportFromCandles,
  RawInstitutionalRecord,
  GenerateReportOptions,
} from '../../engine/aiForceDashboardEngine';

export type DashboardValuationCombinedData = NonNullable<GenerateReportOptions['valuationData']>;
import { fetchRecentTwseReports } from '../../engine/smartMoneyFetcher';
import { backfillSymbolOhlcvAndIndicators } from '../../engine/historicalOhlcvBackfill';
import { fetchStockQuote } from '../../engine/priceFetcher';
import {
  loadSymbolDispositionStatus,
  loadSymbolFullLakehouseData,
  requestManualTdccBackfill,
} from '../../engine/marketCacheLoader';
import { logger } from '../../utils/logger';
import { HeaderMarketBar } from './HeaderMarketBar';
import { KLineChartCard } from './cards/KLineChartCard';
import { TechnicalResonanceCard } from './cards/TechnicalResonanceCard';
import { aggregateCandlesToTimeframe, type KlineTimeframe } from '../../engine/klineAggregationEngine';
import { buildTechnicalResonance } from '../../engine/technicalResonanceEngine';
import type { SubchartIndicatorMode } from '../../types/aiForceDashboard';
import { VolumeProfileCard } from './cards/VolumeProfileCard';
import { ForecastConeCard } from './cards/ForecastConeCard';
import { VwapCostStructureCard } from './cards/VwapCostStructureCard';
import { ValuationMetricsCard } from './cards/ValuationMetricsCard';
import { MainForceVerdictCard } from './cards/MainForceVerdictCard';
import { TdccDistributionCard } from './cards/TdccDistributionCard';
import { MonthlyRevenueCard } from './cards/MonthlyRevenueCard';
import { InstitutionalChipsDeckCard } from './cards/InstitutionalChipsDeckCard';
import { DualRadarHealthCard } from './cards/DualRadarHealthCard';
import { MomentumDayTradeCard } from './cards/MomentumDayTradeCard';
import { TaskViewsSwitcher } from './TaskViewsSwitcher';
import { TechnicalAlertsView, RawDataView } from './TaskPanels';
import { resolveOfficialSecurityName } from '../../engine/stockNameResolver';
import { EquityDeepDiveModal } from '../equityDeepDive/EquityDeepDiveModal';
import { useMarketCatchupSync } from '../../hooks/useMarketCatchupSync';
import type { AiForceTaskTabKey } from '../../types/aiForceDashboard';
import { WarRoomPromptCard } from './WarRoomPromptCard';
import { createWarRoomPromptDigest } from '../../engine/aiForcePromptAdapter';
import { loadOrFetchFinancialReport } from '../../engine/financialReportService';

/**
 * 背景增量補齊受控退避輪詢序列 (Spec 0254 T2)
 * 總覆蓋 15.5 秒，完整包覆後端 ON_DEMAND_BG_MAX_MS (15 秒) 背景補齊時窗
 */
export const ENRICHMENT_POLL_DELAYS_MS = [1500, 2500, 3500, 4000, 4000] as const;

export interface SymbolRequestGuard {
  next: () => number;
  current: () => number;
  isCurrent: (requestId: number) => boolean;
}

/**
 * 建立非同步標的載入競態防護器 (Spec 0237)
 */
export function createSymbolRequestGuard(): SymbolRequestGuard {
  let latestId = 0;
  return {
    next: () => {
      latestId += 1;
      return latestId;
    },
    current: () => latestId,
    isCurrent: (requestId: number) => requestId === latestId,
  };
}

/**
 * Spec 0254 T2: 受控退避輪詢排程器，涵蓋 15.5s 後端補齊視窗並支援切換標的即時中止
 */
export function startEnrichmentPolling({
  delaysMs = ENRICHMENT_POLL_DELAYS_MS,
  isActive,
  onTick,
  onComplete,
}: {
  delaysMs?: readonly number[];
  isActive: () => boolean;
  onTick: (attemptIdx: number) => Promise<boolean>;
  onComplete: () => void;
}): () => void {
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let cancelled = false;

  const cancel = () => {
    cancelled = true;
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  const scheduleNext = (attemptIdx: number) => {
    if (cancelled || !isActive() || attemptIdx >= delaysMs.length) {
      if (!cancelled && isActive()) onComplete();
      return;
    }
    timerId = setTimeout(async () => {
      timerId = null;
      if (cancelled || !isActive()) return;
      try {
        const shouldContinue = await onTick(attemptIdx);
        if (cancelled || !isActive()) return;
        if (shouldContinue && attemptIdx + 1 < delaysMs.length) {
          scheduleNext(attemptIdx + 1);
        } else {
          onComplete();
        }
      } catch {
        if (!cancelled && isActive()) onComplete();
      }
    }, delaysMs[attemptIdx]);
  };

  scheduleNext(0);
  return cancel;
}

export interface AiForceDashboardViewProps {
  initialSymbol?: string;
  initialMarket?: MarketType;
  holdings?: HoldingPosition[];
  initialReport?: AiForceDashboardReport;
  apiKeys?: ApiKeysConfig;
  colorTheme?: ColorThemeMode;
  loanRecords?: LoanRecord[];
}

export const AiForceDashboardView: React.FC<AiForceDashboardViewProps> = ({
  initialSymbol = '0050',
  initialMarket = 'TW',
  holdings: _holdings = [],
  initialReport,
  apiKeys,
  colorTheme,
  loanRecords = [],
}) => {
  const [symbol, setSymbol] = useState(initialSymbol);
  const [market, setMarket] = useState<MarketType>(initialMarket);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<AiForceTaskTabKey>('TASK_1_COMPREHENSIVE');
  const [isDeepDiveOpen, setIsDeepDiveOpen] = useState(false);
  const [isAdvancedDrawerOpen, setIsAdvancedDrawerOpen] = useState(false);
  const [macroMaintenanceRatio, setMacroMaintenanceRatio] = useState<number | undefined>(undefined);
  const [isTdccBackfilling, setIsTdccBackfilling] = useState(false);
  const requestGuardRef = useRef(createSymbolRequestGuard());
  const pollCancelRef = useRef<(() => void) | null>(null);
  const advancedDrawerRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (pollCancelRef.current) {
        pollCancelRef.current();
        pollCancelRef.current = null;
      }
    };
  }, []);
  const [report, setReport] = useState<AiForceDashboardReport>(
    () =>
      initialReport ||
      createDefaultAiForceReport(
        initialSymbol,
        resolveOfficialSecurityName(initialSymbol, initialSymbol) || initialSymbol,
        initialMarket
      )
  );

  const resolvedColorTheme: ColorThemeMode =
    colorTheme ?? (market === 'US' ? 'international' : 'taiwan');

  const userAvgCost = useMemo(() => {
    const matched = _holdings.filter(
      (h) => h.symbol.toUpperCase() === symbol.toUpperCase() && h.shares > 0
    );
    const totalShares = matched.reduce((sum, h) => sum + h.shares, 0);
    if (totalShares <= 0) return undefined;
    return matched.reduce((sum, h) => sum + h.avgCost * h.shares, 0) / totalShares;
  }, [_holdings, symbol]);

  // 戰情室專屬高濃度提示詞特徵模型 (Spec 0181 / Ticket 16)
  const warRoomDigest = useMemo(() => {
    return createWarRoomPromptDigest(report, _holdings);
  }, [report, _holdings]);

  // Spec 0255 T5: 靜默同步公開標的代碼至伺服器端 Tracked Symbols Registry（持倉 + 檢視標的，嚴格零財務隱私）
  const hasSyncedTrackedRef = useRef(false);
  useEffect(() => {
    if (typeof fetch !== 'function') return;
    const dedup = new Map<string, 'portfolio' | 'watchlist'>();
    for (const h of _holdings) {
      if (h.shares > 0 && typeof h.symbol === 'string' && h.symbol.trim().length > 0) {
        dedup.set(h.symbol.trim().toUpperCase(), 'portfolio');
      }
    }
    const activeSym = typeof symbol === 'string' ? symbol.trim().toUpperCase() : '';
    if (activeSym && !dedup.has(activeSym)) {
      dedup.set(activeSym, 'watchlist');
    }
    const payloadSymbols = Array.from(dedup.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([sym, source]) => ({ symbol: sym, source }));

    // 首次若完全為空則不覆寫伺服器表；一旦曾同步過且後續清空，仍送出 [] 以清除殘留
    if (payloadSymbols.length === 0 && !hasSyncedTrackedRef.current) return;
    const timer = setTimeout(() => {
      hasSyncedTrackedRef.current = true;
      fetch('/api/market/tracked-symbols', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols: payloadSymbols }),
      }).catch(() => {});
    }, 600);
    return () => clearTimeout(timer);
  }, [_holdings, symbol]);

  const loadDataForSymbol = async (targetSymbol: string, targetMarket: MarketType) => {
    const requestId = requestGuardRef.current.next();
    if (pollCancelRef.current) {
      pollCancelRef.current();
      pollCancelRef.current = null;
    }
    setIsLoading(true);
    setIsTdccBackfilling(false);
    setSymbol(targetSymbol);
    setMarket(targetMarket);
    setMacroMaintenanceRatio(undefined);
    let resolvedName = resolveOfficialSecurityName(targetSymbol, targetSymbol) || targetSymbol;
    setReport(createDefaultAiForceReport(targetSymbol, resolvedName, targetMarket));
    let quote:
      | (PriceQuote & { open?: number; high?: number; low?: number; volume?: number })
      | null
      | undefined = undefined;

    try {
      let candles: any[] = [];
      let institutionalRecords: RawInstitutionalRecord[] | undefined = undefined;
      let marginData: GenerateReportOptions['marginData'] = undefined;
      let tdccRecords: any[] | undefined = undefined;
      let revenueRecords: any[] | undefined = undefined;
      let quarterlyValuationData: DashboardValuationCombinedData | undefined = undefined;
      let macroData: any = undefined;
      let pledgeData: GenerateReportOptions['pledge'] = undefined;
      let etfNavData: GenerateReportOptions['etfNav'] = undefined;
      let etfNavHistoryData: GenerateReportOptions['etfNavHistory'] = undefined;
      let corporateActionsData: GenerateReportOptions['corporateActions'] = undefined;
      let us13fData: GenerateReportOptions['us13fData'] = undefined;
      let etfMetaData: GenerateReportOptions['etfMeta'] = undefined;
      let quarterlyFinancialsData: GenerateReportOptions['quarterlyFinancials'] = undefined;
      let lakehouseMetaType: string | undefined = undefined;
      let enrichmentPending = false;

      let lakehouseMetaStatus: 'NORMAL' | 'ATTENTION' | 'DISPOSITION' | undefined = undefined;

      // 1. Layer 1: 優先嘗試從本地 SQLite 數據湖倉直讀歷史日 K、籌碼、集保與月營收 (Spec 0169 & Spec 0197 & Spec 0239)
      try {
        const lakehouseData = await loadSymbolFullLakehouseData(targetSymbol, targetMarket);
        if (!requestGuardRef.current.isCurrent(requestId)) return;
        if (lakehouseData?.meta) {
          const st = lakehouseData.meta.status;
          if (st === 'NORMAL' || st === 'ATTENTION' || st === 'DISPOSITION') {
            lakehouseMetaStatus = st;
          }
          if (lakehouseData.meta.type) {
            lakehouseMetaType = lakehouseData.meta.type;
          }
          if (
            resolvedName === targetSymbol &&
            lakehouseData.meta.name &&
            lakehouseData.meta.name !== targetSymbol
          ) {
            resolvedName = lakehouseData.meta.name;
          }
        }
        if (lakehouseData?.enrichmentPending) {
          enrichmentPending = true;
        }
        if (lakehouseData && lakehouseData.candles.length >= 1) {
          candles = lakehouseData.candles;
          if (lakehouseData.institutionalRecords && lakehouseData.institutionalRecords.length > 0) {
            institutionalRecords = lakehouseData.institutionalRecords;
          }
          if (lakehouseData.tdccRecords && lakehouseData.tdccRecords.length > 0) {
            tdccRecords = lakehouseData.tdccRecords;
          }
          if (lakehouseData.revenueRecords && lakehouseData.revenueRecords.length > 0) {
            revenueRecords = lakehouseData.revenueRecords;
          }
          if (
            lakehouseData.marginBalance !== undefined ||
            lakehouseData.shortBalance !== undefined ||
            lakehouseData.dayTradeRate !== undefined ||
            lakehouseData.sblBalance !== undefined ||
            lakehouseData.marginBalanceChange !== undefined ||
            lakehouseData.shortBalanceChange !== undefined
          ) {
            marginData = {
              marginBalance: lakehouseData.marginBalance,
              shortBalance: lakehouseData.shortBalance,
              dayTradeRate: lakehouseData.dayTradeRate,
              sblBalance: lakehouseData.sblBalance,
              marginBalanceChange: lakehouseData.marginBalanceChange,
              shortBalanceChange: lakehouseData.shortBalanceChange,
            };
          }
          if (lakehouseData.valuation) {
            quarterlyValuationData = {
              pe: lakehouseData.valuation.pe,
              forwardPe: lakehouseData.valuation.forwardPe,
              pb: lakehouseData.valuation.pb,
              psRatio: lakehouseData.valuation.psRatio,
              dividendYield: lakehouseData.valuation.dividendYield,
              asOfDate: lakehouseData.valuation.asOfDate,
              history: lakehouseData.valuation.history,
            };
          }
          if (lakehouseData.us13fData) {
            us13fData = lakehouseData.us13fData;
          }
          if (lakehouseData.etfMeta) {
            etfMetaData = lakehouseData.etfMeta;
          }
          if (lakehouseData.quarterlyFinancials && lakehouseData.quarterlyFinancials.length > 0) {
            quarterlyFinancialsData = lakehouseData.quarterlyFinancials;
          }
          if (lakehouseData.macro) {
            macroData = lakehouseData.macro;
            const rawMaint = lakehouseData.macro.tw_margin_maintenance_ratio;
            if (typeof rawMaint === 'number' && !isNaN(rawMaint) && rawMaint > 0) {
              setMacroMaintenanceRatio(rawMaint);
            }
          }
          if (lakehouseData.pledge) {
            pledgeData = lakehouseData.pledge;
          }
          if (lakehouseData.etfNav) {
            etfNavData = lakehouseData.etfNav;
          }
          if (lakehouseData.etfNavHistory && lakehouseData.etfNavHistory.length > 0) {
            etfNavHistoryData = lakehouseData.etfNavHistory;
          }
          if (lakehouseData.corporateActions && lakehouseData.corporateActions.length > 0) {
            corporateActionsData = lakehouseData.corporateActions;
          }
        }
      } catch (err) {
        logger.warn(`Lakehouse load failed for ${targetSymbol}, falling back to hybrid pipeline:`, err);
      }

      if (!requestGuardRef.current.isCurrent(requestId)) return;

      // 若湖倉無數據，降級走常規拉取管線 (Layer 2~3)
      if (candles.length === 0) {
        const res = await backfillSymbolOhlcvAndIndicators(targetSymbol, targetMarket, false);
        if (!requestGuardRef.current.isCurrent(requestId)) return;
        candles = res?.candles || [];
      }

      const buildReportOptions = (
        statusTag: 'NORMAL' | 'ATTENTION' | 'DISPOSITION' | undefined,
        override?: Partial<GenerateReportOptions>
      ): GenerateReportOptions => ({
        statusTag,
        currency: targetMarket === 'US' ? 'USD' : 'TWD',
        volumeUnit: targetMarket === 'US' ? '股' : '張',
        marginData,
        tdccRecords,
        revenueRecords,
        us13fData,
        etfMeta: etfMetaData,
        metaType: lakehouseMetaType,
        quarterlyFinancials: quarterlyFinancialsData,
        valuationData: quarterlyValuationData,
        macroData,
        pledge: pledgeData,
        etfNav: etfNavData,
        etfNavHistory: etfNavHistoryData,
        corporateActions: corporateActionsData,
        ...override,
      });

      // ⚡ 階段一：若日 K 在庫 (>= 1 根)，0.3 秒立即首屏渲染，結束等待 (Spec 0197 Ticket 03)
      if (candles.length >= 1) {
        const firstPaintReport = generateAiForceReportFromCandles(
          targetSymbol,
          resolvedName,
          targetMarket,
          candles,
          undefined,
          institutionalRecords,
          undefined,
          buildReportOptions(lakehouseMetaStatus ?? (targetMarket === 'TW' ? 'NORMAL' : undefined))
        );
        firstPaintReport.marketBar.dataSourceText = `本地盤後歷史資料庫 (共 ${candles.length} 日 K)`;
        if (!requestGuardRef.current.isCurrent(requestId)) return;
        setReport(firstPaintReport);
        setIsLoading(false);
      }

      // ⚡ 階段二：背景非同步增量增強（即時報價、處置狀態與單季財報）
      // 2. 嘗試抓取即時行情 (非阻塞背景執行)
      let resolvedStatusTag: 'NORMAL' | 'ATTENTION' | 'DISPOSITION' = 'NORMAL';
      try {
        quote = await fetchStockQuote(targetSymbol, targetMarket);
      } catch {
        // 即時報價若失敗則安靜降級由日 K 替補
      }

      // 3. 若尚未取得法人籌碼且為台股市場，嘗試從網路拉取三大法人籌碼歷史記錄
      if (!institutionalRecords && targetMarket === 'TW') {
        try {
          const reports = await fetchRecentTwseReports(20);
          if (reports && reports.length > 0) {
            const cleanSym = targetSymbol.replace(/\.(TW|TWO)$/i, '').trim();
            const extracted: RawInstitutionalRecord[] = [];
            for (const r of reports) {
              const row = r.data[cleanSym] || r.data[targetSymbol];
              if (row) {
                const formattedDate =
                  r.date.length === 8
                    ? `${r.date.substring(0, 4)}-${r.date.substring(4, 6)}-${r.date.substring(6, 8)}`
                    : r.date;
                extracted.push({
                  date: formattedDate,
                  foreignShares: row.foreignNetShares,
                  trustShares: row.trustNetShares,
                  dealerShares: row.dealerNetShares,
                });
              }
            }
            if (extracted.length > 0) {
              institutionalRecords = extracted;
            }
          }
        } catch {
          // 籌碼查詢靜默容錯降級
        }
      }

      // 4. 取得注意與處置狀態（若湖倉 history meta 已回傳則直接復用，避免冗餘 /quote 請求, Spec 0239 T01）
      if (targetMarket === 'TW') {
        if (lakehouseMetaStatus) {
          resolvedStatusTag = lakehouseMetaStatus;
        } else {
          try {
            resolvedStatusTag = await loadSymbolDispositionStatus(targetSymbol, targetMarket);
          } catch {
            resolvedStatusTag = 'NORMAL';
          }
        }
      }

      // 4.5 嘗試載入單季財報 EPS/毛利 (Spec 0196 & Spec 0197)
      try {
        const forensic = await loadOrFetchFinancialReport(targetSymbol, targetMarket, resolvedName, {
          fmpApiKey: apiKeys?.fmpApiKey,
          finmindToken: apiKeys?.finmindToken,
        });
        if (!requestGuardRef.current.isCurrent(requestId)) return;
        if (forensic && Array.isArray(forensic.historicalRecords) && forensic.historicalRecords.length > 0) {
          const sorted = [...forensic.historicalRecords].sort((a, b) => (b.year * 10 + b.quarter) - (a.year * 10 + a.quarter));
          // Spec 0239 T07: 同步將美股 10-Q/10-K 季營收歷史餵入 Card 20 季營收管線
          if (!quarterlyFinancialsData || quarterlyFinancialsData.length < sorted.length) {
            quarterlyFinancialsData = sorted.slice(0, 12).map((q) => ({
              year: q.year,
              quarter: q.quarter,
              periodDate: q.periodDate,
              revenue: typeof q.income?.revenue === 'number' ? q.income.revenue : null,
              grossProfit: typeof q.income?.grossProfit === 'number' ? q.income.grossProfit : null,
              operatingIncome: typeof q.income?.operatingIncome === 'number' ? q.income.operatingIncome : null,
              netIncome: typeof q.income?.netIncome === 'number' ? q.income.netIncome : null,
              eps: typeof q.income?.eps === 'number' ? q.income.eps : null,
            }));
          }
          const latestQ = sorted[0];
          if (latestQ && latestQ.income) {
            const rev = typeof latestQ.income.revenue === 'number' ? latestQ.income.revenue : 0;
            const grossProfit = typeof latestQ.income.grossProfit === 'number' ? latestQ.income.grossProfit : undefined;
            const operatingIncome = typeof latestQ.income.operatingIncome === 'number' ? latestQ.income.operatingIncome : undefined;

            const grossMargin = rev > 0 && grossProfit !== undefined
              ? Number(((grossProfit / rev) * 100).toFixed(2))
              : undefined;
            const operatingMargin = rev > 0 && operatingIncome !== undefined
              ? Number(((operatingIncome / rev) * 100).toFixed(2))
              : undefined;

            quarterlyValuationData = {
              ...(quarterlyValuationData || {}),
              eps: typeof latestQ.income.eps === 'number' ? latestQ.income.eps : null,
              quarterName: latestQ.year && latestQ.quarter ? `${latestQ.year}Q${latestQ.quarter}` : undefined,
              grossMargin,
              operatingMargin,
            };
          }
        }
      } catch (err) {
        logger.warn(`[AiForceDashboard] 載入 ${targetSymbol} 歷史單季財報時發生非致命異常，優雅降級:`, err);
      }

      if (!requestGuardRef.current.isCurrent(requestId)) return;

      // 5. 背景增量補強後二次渲染
      if (candles.length >= 1) {
        const fullReport = generateAiForceReportFromCandles(
          targetSymbol,
          resolvedName,
          targetMarket,
          candles,
          quote || undefined,
          institutionalRecords,
          undefined,
          buildReportOptions(targetMarket === 'TW' ? resolvedStatusTag : undefined)
        );
        if (!quote && targetMarket === 'TW') {
          fullReport.marketBar.dataSourceText = `本地盤後歷史資料庫 (共 ${candles.length} 日 K)`;
        }
        setReport(fullReport);

        // Spec 0254 T2: 退避輪詢拉齊至 15.5s (完整覆蓋後端 15s 背景補齊時窗) 並在完成後熱重繪
        if (enrichmentPending) {
          setIsTdccBackfilling(targetMarket === 'TW');
          const cancelPoll = startEnrichmentPolling({
            isActive: () => mountedRef.current && requestGuardRef.current.isCurrent(requestId),
            onTick: async () => {
              const refreshed = await loadSymbolFullLakehouseData(targetSymbol, targetMarket);
              if (!mountedRef.current || !requestGuardRef.current.isCurrent(requestId)) return false;
              if (!refreshed || refreshed.candles.length === 0) return false;
              const refreshedMarginData =
                refreshed.marginBalance !== undefined ||
                refreshed.shortBalance !== undefined ||
                refreshed.dayTradeRate !== undefined ||
                refreshed.sblBalance !== undefined
                  ? {
                      marginBalance: refreshed.marginBalance ?? marginData?.marginBalance,
                      shortBalance: refreshed.shortBalance ?? marginData?.shortBalance,
                      dayTradeRate: refreshed.dayTradeRate ?? marginData?.dayTradeRate,
                      sblBalance: refreshed.sblBalance ?? marginData?.sblBalance,
                      marginBalanceChange: refreshed.marginBalanceChange ?? marginData?.marginBalanceChange,
                      shortBalanceChange: refreshed.shortBalanceChange ?? marginData?.shortBalanceChange,
                    }
                  : marginData;
              const hydratedReport = generateAiForceReportFromCandles(
                targetSymbol,
                resolvedName,
                targetMarket,
                refreshed.candles,
                quote || undefined,
                refreshed.institutionalRecords || institutionalRecords,
                undefined,
                buildReportOptions(targetMarket === 'TW' ? resolvedStatusTag : undefined, {
                  marginData: refreshedMarginData,
                  tdccRecords: refreshed.tdccRecords || tdccRecords,
                  revenueRecords: refreshed.revenueRecords || revenueRecords,
                  us13fData: refreshed.us13fData || us13fData,
                  etfMeta: refreshed.etfMeta || etfMetaData,
                  metaType: refreshed.meta?.type || lakehouseMetaType,
                  quarterlyFinancials: refreshed.quarterlyFinancials || quarterlyFinancialsData,
                  valuationData: refreshed.valuation
                    ? { ...(quarterlyValuationData || {}), ...refreshed.valuation }
                    : quarterlyValuationData,
                  macroData: refreshed.macro || macroData,
                  pledge: refreshed.pledge || pledgeData,
                  etfNav: refreshed.etfNav || etfNavData,
                  etfNavHistory: refreshed.etfNavHistory || etfNavHistoryData,
                  corporateActions: refreshed.corporateActions || corporateActionsData,
                })
              );
              setReport(hydratedReport);
              return Boolean(refreshed.enrichmentPending);
            },
            onComplete: () => setIsTdccBackfilling(false),
          });
          pollCancelRef.current = cancelPoll;
        }
      } else {
        const fallback = createDefaultAiForceReport(targetSymbol, resolvedName, targetMarket, quote?.price);
        fallback.marketBar.marketStatusTag = targetMarket === 'TW' ? resolvedStatusTag : undefined;
        if (quote) {
          fallback.marketBar.currentPrice = quote.price;
          if (quote.change !== undefined) fallback.marketBar.change = quote.change;
          if (quote.changePercent !== undefined) fallback.marketBar.changePercent = quote.changePercent;
          if (quote.open !== undefined) fallback.marketBar.openPrice = quote.open;
          if (quote.high !== undefined) fallback.marketBar.highPrice = quote.high;
          if (quote.low !== undefined) fallback.marketBar.lowPrice = quote.low;
          if (quote.volume !== undefined) {
            fallback.marketBar.volumeShares =
              targetMarket === 'TW' ? Math.round(quote.volume / 1000) : quote.volume;
          }
        } else if (resolvedName === targetSymbol) {
          fallback.marketBar.dataSourceText =
            targetMarket === 'US'
              ? `查無此美股標的代碼 (${targetSymbol})，請確認代碼是否輸入正確（如 NVDA、BRK.B、VT）`
              : `查無此台股標的代碼 (${targetSymbol})，請確認代碼是否輸入正確（如 00403A、2330）`;
        }
        setReport(fallback);
      }
    } catch (err) {
      logger.warn(`Failed to backfill data for ${targetSymbol}, falling back to default:`, err);
      if (requestGuardRef.current.isCurrent(requestId)) {
        setReport(createDefaultAiForceReport(targetSymbol, resolvedName, targetMarket, quote?.price));
      }
    } finally {
      if (requestGuardRef.current.isCurrent(requestId)) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    loadDataForSymbol(initialSymbol, initialMarket);
  }, [initialSymbol, initialMarket]);

  const handleMarketCatchupCompleted = React.useCallback(() => {
    loadDataForSymbol(symbol, market);
  }, [symbol, market]);

  useMarketCatchupSync({
    onSyncCompleted: handleMarketCatchupCompleted,
  });

  const [klineTimeframe, setKlineTimeframe] = useState<KlineTimeframe>('DAY');
  const [klineSubchartMode, setKlineSubchartMode] = useState<SubchartIndicatorMode>('VOL');

  const technicalResonance = React.useMemo(() => {
    const rawCandles = report.klineSystem?.candles ?? [];
    const timeframeCandles = aggregateCandlesToTimeframe(rawCandles, klineTimeframe);
    return buildTechnicalResonance({
      candles: timeframeCandles,
      dailyCandles: rawCandles,
      timeframe: klineTimeframe,
      market,
      keyLevels: report.klineSystem?.keyLevels,
    });
  }, [report.klineSystem?.candles, report.klineSystem?.keyLevels, klineTimeframe, market]);

  const handleAnalyze = (newSymbol: string, newMarket: MarketType) => {
    loadDataForSymbol(newSymbol, newMarket);
  };

  const handleManualTdccBackfill = async () => {
    if (market !== 'TW' || isTdccBackfilling) return;
    const targetSym = symbol;
    const targetMkt = market;
    const startReqId = requestGuardRef.current.current();
    setIsTdccBackfilling(true);
    try {
      const res = await requestManualTdccBackfill(targetSym);
      if (!mountedRef.current || !requestGuardRef.current.isCurrent(startReqId)) return;
      if (res && !res.inFlight && !res.rateLimited && res.savedCount > 0) {
        await loadDataForSymbol(targetSym, targetMkt);
      }
    } finally {
      if (mountedRef.current && requestGuardRef.current.isCurrent(startReqId)) {
        setIsTdccBackfilling(false);
      }
    }
  };

  const handleQuickPrompt = () => {
    setActiveTab('TASK_1_COMPREHENSIVE');
    setIsAdvancedDrawerOpen(true);
    setTimeout(() => {
      advancedDrawerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const normalizedActiveTab: AiForceTaskTabKey =
    activeTab === 'TASK_2_TECHNICAL_ALERTS' || activeTab === 'TASK_5_RAW_DATA'
      ? activeTab
      : 'TASK_1_COMPREHENSIVE';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        width: '100%',
        minHeight: '80vh',
        color: '#fafafa',
      }}
    >
      {/* 單列整合指揮列 (Spec 0254 T3: 合併搜尋、報價、HUD、湖倉新鮮度、Prompt 快捷、深度投研與匯出下拉) */}
      <HeaderMarketBar
        data={report.marketBar}
        report={report}
        currentSymbol={symbol}
        currentName={report.name}
        currentMarket={market}
        isLoading={isLoading}
        onAnalyze={handleAnalyze}
        colorTheme={resolvedColorTheme}
        holdings={_holdings}
        vwapCost={report.vwapCostStructure?.mainForceVwap}
        onOpenDeepDive={() => setIsDeepDiveOpen(true)}
        onQuickPrompt={handleQuickPrompt}
      />

      {/* 頂部 3 大正交任務視圖切換器 (Spec 0254 T3) */}
      <TaskViewsSwitcher activeTab={normalizedActiveTab} onChangeTab={setActiveTab} />

      {/* Tab 1：綜合戰情座艙 (M1-M10 正交架構) */}
      {normalizedActiveTab === 'TASK_1_COMPREHENSIVE' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%' }}>
          {/* ZONE 01: 行動指令與價格結構 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '4px 2px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
              fontSize: '12px',
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#82828b',
            }}
          >
            <span>ZONE 01 // 行動指令與價格結構</span>
          </div>

          {/* M1: 主力追蹤總評判司令台 HUD (整合 18 + 02 XAI/支壓 + 12 戰術 + 14 信心明細) */}
          {!report.isDataPending && !isLoading && (
            <div
              data-layer="8-main-force-verdict-deck"
              data-module="M1"
              style={{ width: '100%', minWidth: 0 }}
            >
              <MainForceVerdictCard
                key={symbol}
                data={report.mainForceVerdict}
                decisionCore={report.decisionCore}
                dynamicSignals={report.dynamicSignals}
                aiConfidence={report.aiConfidence}
                colorTheme={resolvedColorTheme}
                market={market}
              />
            </div>
          )}

          {/* M2: 主 K 線與技術共鳴中樞 (Card 01 + Card 1B) */}
          <div data-layer="1-kline" data-module="M2" style={{ width: '100%', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <KLineChartCard
              data={report.klineSystem}
              colorTheme={resolvedColorTheme}
              market={market}
              timeframe={klineTimeframe}
              onTimeframeChange={setKlineTimeframe}
              subchartMode={klineSubchartMode}
              onSubchartModeChange={setKlineSubchartMode}
              {...(userAvgCost !== undefined ? { userAvgCost } : {})}
            />

            {!report.isDataPending && !isLoading && (report.klineSystem?.candles?.length ?? 0) >= 5 && (
              <div data-layer="1b-technical-resonance" style={{ width: '100%', minWidth: 0 }}>
                <TechnicalResonanceCard
                  resonance={technicalResonance}
                  activeSubchartMode={klineSubchartMode}
                  onSelectSubchart={setKlineSubchartMode}
                  primaryVerb={report.mainForceVerdict.primaryVerb}
                  verdictSummary={
                    report.decisionCore.xaiExplanation || report.mainForceVerdict.fullVerdictText
                  }
                  stopLossPrice={report.mainForceVerdict.stopLossPrice}
                  takeProfitPrice={report.mainForceVerdict.takeProfitPrice}
                  colorTheme={resolvedColorTheme}
                  market={market}
                />
              </div>
            )}
            {!report.isDataPending && !isLoading && (report.klineSystem?.candles?.length ?? 0) < 5 && (
              <div
                data-testid="executive-verdict-strip"
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  background: '#111114',
                  border: '1px solid rgba(255, 122, 26, 0.3)',
                  fontSize: '0.75rem',
                  color: '#a1a1aa',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <strong style={{ color: '#ff7a1a' }}>{report.mainForceVerdict.primaryVerb}</strong>
                <span>{report.decisionCore.xaiExplanation || report.mainForceVerdict.fullVerdictText}</span>
              </div>
            )}
          </div>

          {/* 載入中骨架防閃爍 (Spec 0239 T09) 或 無真實資料待命空狀態 (Spec 0162) */}
          {isLoading && report.isDataPending ? (
            <div
              data-testid="ai-force-loading-skeleton"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '48px 24px',
                background: '#111114',
                borderRadius: '10px',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                textAlign: 'center',
                gap: '12px',
                margin: '12px 0',
              }}
            >
              <div style={{ color: '#ff7a1a' }}>
                <Radio size={36} />
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fafafa' }}>
                正在自本地湖倉與雙市場管線載入【{symbol}】真實數據...
              </div>
              <div style={{ fontSize: '0.85rem', color: '#82828b' }}>
                ARINC 661 零幻覺閘門保護中，數據就緒後將立即渲染 10 大正交作戰模組。
              </div>
            </div>
          ) : report.isDataPending ? (
            <div
              data-testid="ai-force-empty-state-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '48px 24px',
                background: '#111114',
                borderRadius: '10px',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                textAlign: 'center',
                gap: '16px',
                margin: '12px 0',
              }}
            >
              <div style={{ color: '#ff7a1a' }}>
                <SatelliteDish size={42} />
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fafafa' }}>
                查無此標的真實數據（{symbol}）
              </div>
              <div style={{ fontSize: '0.88rem', color: '#a1a1aa', maxWidth: '520px', lineHeight: 1.6 }}>
                系統嚴格秉持 <b>Zero-Mock Policy</b>（杜絕任何捏造之假價格與假 K 棒），標的【{symbol}】目前在本地歷史數據湖倉中尚無足夠之 250 日真實日 K 或籌碼資料。您可以點擊下方按鈕嘗試在線連線回補，或切換至已收錄的核心個股。
              </div>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '8px' }}>
                <button
                  type="button"
                  data-testid="btn-online-backfill"
                  disabled={isLoading}
                  onClick={async () => {
                    setIsLoading(true);
                    try {
                      const res = await backfillSymbolOhlcvAndIndicators(symbol, market, true);
                      if (res && res.candles.length >= 1) {
                        await loadDataForSymbol(symbol, market);
                      }
                    } finally {
                      setIsLoading(false);
                    }
                  }}
                  style={{
                    padding: '8px 18px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 122, 26, 0.5)',
                    background: 'rgba(255, 122, 26, 0.16)',
                    color: '#ff7a1a',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Radio size={14} />
                  <span>{isLoading ? '數據回補中...' : '嘗試在線即時回補 250 日數據'}</span>
                </button>
                <button
                  type="button"
                  data-testid="btn-quick-switch-0050"
                  onClick={() => handleAnalyze('0050', 'TW')}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    background: '#18181b',
                    color: '#fafafa',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  切換至 0050
                </button>
                <button
                  type="button"
                  data-testid="btn-quick-switch-2330"
                  onClick={() => handleAnalyze('2330', 'TW')}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    background: '#18181b',
                    color: '#fafafa',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  切換至 2330
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* ZONE 02: 籌碼大數據與成本結構 (2x2 黃金對照矩陣: M3, M4, M5, M6) */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '4px 2px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  color: '#82828b',
                }}
              >
                <span>ZONE 02 // 籌碼大數據與成本結構</span>
              </div>

              <div
                data-layer="zone02-chips-cost"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))',
                  gap: '12px',
                  alignItems: 'stretch',
                }}
              >
                {/* M3: 法人行為與籌碼異動戰區 (Card 08 + Card 15) */}
                <div data-module="M3" style={{ minWidth: 0, height: '100%' }}>
                  <InstitutionalChipsDeckCard
                    flowData={report.institutionalFlow}
                    summaryData={report.chipsSummary}
                    colorTheme={resolvedColorTheme}
                    market={market}
                  />
                </div>

                {/* M4: TDCC 集保自癒趨勢 / 美股 13F (Card 19 升級) */}
                <div data-module="M4" style={{ minWidth: 0, height: '100%' }}>
                  <TdccDistributionCard
                    key={symbol}
                    data={report.tdccDistribution}
                    colorTheme={resolvedColorTheme}
                    market={market}
                    isBackfilling={isTdccBackfilling}
                    onTriggerBackfill={market === 'TW' ? handleManualTdccBackfill : undefined}
                  />
                </div>

                {/* M5: 籌碼熱區與量價分佈 POC (Card 04) */}
                <div data-module="M5" style={{ minWidth: 0, height: '100%' }}>
                  <VolumeProfileCard
                    data={report.volumeProfile}
                    colorTheme={resolvedColorTheme}
                    market={market}
                  />
                </div>

                {/* M6: 主力 VWAP 成本結構與乖離 (Card 07) */}
                <div data-module="M6" style={{ minWidth: 0, height: '100%' }}>
                  <VwapCostStructureCard
                    data={report.vwapCostStructure}
                    colorTheme={resolvedColorTheme}
                    market={market}
                  />
                </div>
              </div>

              {/* ZONE 03: 基本面估值與量化體質 (2x2 深度檢驗矩陣: M7, M8, M9, M10) */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '4px 2px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  color: '#82828b',
                }}
              >
                <span>ZONE 03 // 基本面估值與量化體質</span>
              </div>

              <div
                data-layer="zone03-fundamental-quant"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))',
                  gap: '12px',
                  alignItems: 'stretch',
                }}
              >
                {/* M7: 月營收動能 / ETF 折溢價 (Card 20) */}
                <div data-module="M7" style={{ minWidth: 0, height: '100%' }}>
                  <MonthlyRevenueCard
                    data={report.monthlyRevenue}
                    colorTheme={resolvedColorTheme}
                    market={market}
                  />
                </div>

                {/* M8: 估值與殖利率量化矩陣 (Card 21) */}
                <div data-module="M8" style={{ minWidth: 0, height: '100%' }}>
                  <ValuationMetricsCard
                    data={report.valuationMetrics}
                    market={market}
                    colorTheme={resolvedColorTheme}
                  />
                </div>

                {/* M9: 體質 × 風控 雙雷達與健康表 (Card 03 + 05 + 11) */}
                <div data-module="M9" style={{ minWidth: 0, height: '100%' }}>
                  <DualRadarHealthCard
                    radarData={report.multiDimensionRadar}
                    riskData={report.riskSpider}
                    healthData={report.healthSummary}
                    colorTheme={resolvedColorTheme}
                    market={market}
                  />
                </div>

                {/* M10: 多空動能情緒 × 隔日沖風控 (Card 10+13+16+17 + 09) */}
                <div data-module="M10" style={{ minWidth: 0, height: '100%' }}>
                  <MomentumDayTradeCard
                    energyData={report.bullBearEnergy}
                    sentimentData={report.marketSentiment}
                    forceData={report.forceDistribution}
                    strengthData={report.bullBearStrength}
                    dayTradeData={report.dayTradeRisk}
                    colorTheme={resolvedColorTheme}
                    market={market}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 2 & Tab 3：Zero-Mock 載入/待命閘門保護 */}
      {normalizedActiveTab !== 'TASK_1_COMPREHENSIVE' && (isLoading || report.isDataPending) && (
        <div
          data-testid="task-panel-pending-gate"
          style={{
            padding: '28px 20px',
            borderRadius: '10px',
            background: '#111114',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            color: '#a1a1aa',
            fontSize: '13px',
            textAlign: 'center',
          }}
        >
          {isLoading
            ? `正在載入 ${report.symbol} 歷史量價與指標數據，請稍候...`
            : `${report.symbol} 歷史有效日 K 不足（< 5 日），已啟動 Zero-Mock 保護閘門，暫停顯示風控與明細子頁籤。`}
        </div>
      )}

      {/* Tab 2：風控與壓力測試 */}
      {normalizedActiveTab === 'TASK_2_TECHNICAL_ALERTS' && !isLoading && !report.isDataPending && (
        <TechnicalAlertsView
          report={report}
          holdings={_holdings}
          loanRecords={loanRecords}
          macroMaintenanceRatio={macroMaintenanceRatio}
          colorTheme={resolvedColorTheme}
          market={market}
        />
      )}

      {/* Tab 3：原始數據與稽核 */}
      {normalizedActiveTab === 'TASK_5_RAW_DATA' && !isLoading && !report.isDataPending && (
        <RawDataView report={report} colorTheme={resolvedColorTheme} market={market} />
      )}

      {/* ZONE 04：進階量化與外聯 AI 折疊抽屜 (Spec 0254 T5: 預設收合，點擊或由 Top Bar 快捷展開) */}
      <div
        ref={advancedDrawerRef}
        data-layer="zone04-advanced-drawer"
        style={{
          background: '#111114',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.05)',
          borderRadius: '10px',
          padding: '12px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <button
          type="button"
          data-testid="btn-toggle-advanced-drawer"
          onClick={() => setIsAdvancedDrawerOpen((prev) => !prev)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            background: 'transparent',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            color: '#fafafa',
            fontSize: '13px',
            fontWeight: 700,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            {isAdvancedDrawerOpen ? (
              <ChevronDown size={15} color="#ff7a1a" />
            ) : (
              <ChevronRight size={15} color="#82828b" />
            )}
            <Sparkles size={14} color="#ff7a1a" />
            <span>ZONE 04 // 進階量化預測路徑 (06 Cone) 與外聯 AI 戰情提示詞中樞</span>
          </span>
          <span style={{ fontSize: '12px', color: '#82828b' }}>
            {isAdvancedDrawerOpen ? '點擊收合' : '點擊展開'}
          </span>
        </button>

        {isAdvancedDrawerOpen && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {!report.isDataPending && !isLoading && (
              <div style={{ minWidth: 0 }}>
                <ForecastConeCard
                  data={report.forecastCone}
                  colorTheme={resolvedColorTheme}
                  market={market}
                />
              </div>
            )}
            <WarRoomPromptCard
              digest={warRoomDigest}
              isLoading={isLoading}
              isDataPending={report.isDataPending}
            />
          </div>
        )}
      </div>

      {/* 7 步深度投研與決策閉環 Modal (Debt #0037 / Spec 0173) */}
      <EquityDeepDiveModal
        isOpen={isDeepDiveOpen}
        onClose={() => setIsDeepDiveOpen(false)}
        symbol={symbol}
        market={market}
        name={report.name || symbol}
        reportContext={report}
        holdings={_holdings}
        input={{
          symbol,
          name: report.name || symbol,
          market,
          candles: report.klineSystem.candles,
          institutionalRecords: report.institutionalFlow.history,
          boxFloorPrice: report.klineSystem.keyLevels.supportLevel,
          boxCeilingPrice: report.klineSystem.keyLevels.highResistance,
          quote: {
            price: report.marketBar?.currentPrice || 0,
            change: report.marketBar?.change || 0,
            changePercent: report.marketBar?.changePercent || 0,
            pe: report.valuationMetrics?.pe ?? undefined,
            pb: report.valuationMetrics?.pb ?? undefined,
            dividendYield: report.valuationMetrics?.dividendYield ?? undefined,
          },
          statusTag: report.marketBar?.marketStatusTag || 'NORMAL',
          sblBalance: report.dayTradeRisk?.sblBalance,
          apiKeys,
        }}
      />
    </div>
  );
};
