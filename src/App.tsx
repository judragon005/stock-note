import { calculateHoldingsAttribution } from './engine/attributionEngine';
import React, { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import {
  TradeRecord,
  MarketType,
  TradeType,
  ColorThemeMode,
  AccountingView,
  ApiKeysConfig,
  PositionFilter,
  HistoricalDailyPriceMap,
  HistoricalFxRateMap,
  CashTransaction,
  LoanRecord,
} from './types/stock';
import { AccountingMethod } from './types/lot';
import { calculateHoldingsAndSummary, repairLedgerTaxAndFee } from './engine/calculator';
import { getTaipeiDateStr } from './utils/formatters';
import { useTaipeiDateStr } from './hooks/useTaipeiDateStr';
import { calculateHistoricalNavSeries } from './engine/historicalNav';
import { fetchSymbolHistoricalPrices, fetchHistoricalFxRates } from './engine/historicalPriceFetcher';
import {
  loadTradesFromStorage,
  saveTradesToStorage,
  loadExchangeRate,
  saveExchangeRate,
  loadCustomPricesFromStorage,
  saveCustomPricesToStorage,
  loadAccountingViewFromStorage,
  saveAccountingViewToStorage,
  exportTradesToCSV,
  loadBrokerAccountsFromStorage,
  saveBrokerAccountsToStorage,
  loadApiKeysConfigFromStorage,
  saveApiKeysConfigToStorage,
  loadHistoricalPricesFromStorage,
  saveHistoricalPricesToStorage,
  loadHistoricalFxFromStorage,
  saveHistoricalFxToStorage,
  loadCashTransactionsFromStorage,
  saveCashTransactionsToStorage,
  loadLoanRecordsFromStorage,
  saveLoanRecordsToStorage,
} from './utils/storage';

import { usePriceAutoRefresh } from './hooks/usePriceAutoRefresh';

import { Header } from './components/Header';
import { SummaryCards } from './components/SummaryCards';
import { AllocationChart } from './components/AllocationChart';
import { HoldingsTable } from './components/HoldingsTable';
import { ImportDeduplicationMode } from './engine/tradeDeduplicator';
import { WorkspaceTabs, WorkspaceTabKey } from './components/WorkspaceTabs';
import {
  loadTargetAllocations,
  loadActiveTargetAllocationId,
  DEFAULT_MARKET_ALLOCATION,
} from './utils/allocationStorage';
import { syncTradesWithCashTransactions, calculateAccountBalances, aggregateInterestIncomeDetails, reconcilePendingDividendTrades } from './engine/cashLedgerEngine';
import { calculatePortfolioXirr, calculateSecurityXirr, XirrResult, CashFlowEvent } from './engine/xirrCalculator';
import { calculatePortfolioExposure, calculateActiveMarginDebt } from './engine/riskExposureEngine';
import { generateDCASchedule } from './engine/dcaSchedulerEngine';
import { inferMarketFromSymbol } from './utils/formatters';
import { calculateReceivableDividends, settleDividendAction } from './engine/receivableDividendEngine';
import { buildTaxComplianceStatus } from './engine/taxComplianceEngine';
import { CorporateActionSessionCache, scanCorporateActions } from './engine/corporateActionScanner';
import { initializeStorageAsync } from './utils/storage';
import { createSystemSnapshot, importFullDatabaseJSON } from './utils/db';
import type { SettingsDomainTab } from './components/settings/types';
import { StockTrackerUnifiedArchiveV2 } from './types/stock';
import { useMarketCatchupSync } from './hooks/useMarketCatchupSync';
import { WorkspaceErrorBoundary } from './components/common/WorkspaceErrorBoundary';
import { hasActiveLockedOverlay } from './components/common/ModalShell';
import { CarbonAppShell } from './components/shell/CarbonAppShell';
import { resolveUiShellMode } from './components/shell/shellPreferences';
import type { UiShellMode } from './components/shell/actionSurfaceLedger';
import {
  CommandPaletteModal,
  buildCommandPaletteItems,
  shouldToggleCommandPaletteOnKeyDown,
} from './components/shell/CommandPaletteModal';
import { migrateLegacyPlaintextApiKeys } from './engine/apiKeyStorage';
import { loadFullStockDictionary } from './engine/stockNameResolver';

// Spec 0251 T11: 非首屏 13 個工作區視圖全量 React.lazy 動態載入（保留首屏 portfolio 同步零閃爍）
const PortfolioGrowthChart = lazy(() =>
  import('./components/PortfolioGrowthChart').then((m) => ({ default: m.PortfolioGrowthChart }))
);
const TradeHistoryTable = lazy(() =>
  import('./components/TradeHistoryTable').then((m) => ({ default: m.TradeHistoryTable }))
);
const CashLedgerWorkspace = lazy(() =>
  import('./components/CashLedgerWorkspace').then((m) => ({ default: m.CashLedgerWorkspace }))
);
const DividendLogView = lazy(() =>
  import('./components/DividendLogView').then((m) => ({ default: m.DividendLogView }))
);
const WarRoomWorkspace = lazy(() =>
  import('./components/WarRoomWorkspace').then((m) => ({ default: m.WarRoomWorkspace }))
);
const MuscleBookerWorkspace = lazy(() =>
  import('./components/MuscleBookerWorkspace').then((m) => ({ default: m.MuscleBookerWorkspace }))
);
const ZavySlowWealthWorkspace = lazy(() =>
  import('./components/zavy/ZavySlowWealthWorkspace').then((m) => ({ default: m.ZavySlowWealthWorkspace }))
);
const ChipsWorkspace = lazy(() =>
  import('./components/ChipsWorkspace').then((m) => ({ default: m.ChipsWorkspace }))
);
const FirePlanningWorkspace = lazy(() =>
  import('./components/FirePlanningWorkspace').then((m) => ({ default: m.FirePlanningWorkspace }))
);
const SettingsWorkspace = lazy(() =>
  import('./components/SettingsWorkspace').then((m) => ({ default: m.SettingsWorkspace }))
);
const BehavioralAuditWorkspace = lazy(() =>
  import('./components/BehavioralAuditWorkspace').then((m) => ({ default: m.BehavioralAuditWorkspace }))
);
const StockAnalysisWorkspace = lazy(() =>
  import('./components/analysis/StockAnalysisWorkspace').then((m) => ({ default: m.StockAnalysisWorkspace }))
);
const AiForceDashboardView = lazy(() =>
  import('./components/aiForceDashboard/AiForceDashboardView').then((m) => ({ default: m.AiForceDashboardView }))
);

// Spec 0251 T12: 全站 12 顆彈窗 React.lazy + 條件掛載（未開啟零下載）
const TradeModal = lazy(() => import('./components/TradeModal').then((m) => ({ default: m.TradeModal })));
const EnhancedImportModal = lazy(() =>
  import('./components/EnhancedImportModal').then((m) => ({ default: m.EnhancedImportModal }))
);
const CorporateActionScannerModal = lazy(() =>
  import('./components/CorporateActionScannerModal').then((m) => ({ default: m.CorporateActionScannerModal }))
);
const XirrDetailModal = lazy(() =>
  import('./components/XirrDetailModal').then((m) => ({ default: m.XirrDetailModal }))
);
const OmniTechnicalInspectorModal = lazy(() =>
  import('./components/OmniTechnicalInspectorModal').then((m) => ({ default: m.OmniTechnicalInspectorModal }))
);
const FinancialForensicModal = lazy(() =>
  import('./components/financial/FinancialForensicModal').then((m) => ({ default: m.FinancialForensicModal }))
);
const EquityDeepDiveModal = lazy(() =>
  import('./components/equityDeepDive/EquityDeepDiveModal').then((m) => ({ default: m.EquityDeepDiveModal }))
);
const MarginStressModal = lazy(() =>
  import('./components/MarginStressModal').then((m) => ({ default: m.MarginStressModal }))
);
const ReconciliationModal = lazy(() =>
  import('./components/ReconciliationModal').then((m) => ({ default: m.ReconciliationModal }))
);

const WorkspaceSuspenseFallback: React.FC = () => (
  <div
    className="glass-card"
    style={{
      padding: '32px',
      margin: '16px 0',
      textAlign: 'center',
      color: 'var(--text-secondary)',
      fontSize: '0.95rem',
    }}
  >
    載入工作區模組中...
  </div>
);

export const App: React.FC = () => {
  const [isStorageInitialized, setIsStorageInitialized] = useState(false);
  const [, setDictHydrationTick] = useState(0);
  useEffect(() => {
    loadFullStockDictionary().then(() => setDictHydrationTick((n) => n + 1));
  }, []);
  const [trades, setTrades] = useState<TradeRecord[]>(() => {
    const loaded = loadTradesFromStorage();
    return reconcilePendingDividendTrades(loaded).updatedTrades;
  });
  const [accounts, setAccounts] = useState(() => loadBrokerAccountsFromStorage());
  const [selectedAccountId, setSelectedAccountId] = useState<string>('ALL');
  const [apiKeys, setApiKeys] = useState<ApiKeysConfig>(() => loadApiKeysConfigFromStorage());
  const [usdToTwdRate, setUsdToTwdRate] = useState<number>(() => loadExchangeRate());
  const [currentMarket, setCurrentMarket] = useState<'ALL' | MarketType>('ALL');
  const [currentPrices, setCurrentPrices] = useState<Record<string, number>>(() => loadCustomPricesFromStorage());
  const [accountingView, setAccountingView] = useState<AccountingView>(() => loadAccountingViewFromStorage());
  const [historicalPrices, setHistoricalPrices] = useState<HistoricalDailyPriceMap>(() => loadHistoricalPricesFromStorage());
  const [historicalFx, setHistoricalFx] = useState<HistoricalFxRateMap>(() => loadHistoricalFxFromStorage());
  const [cashTransactions, setCashTransactions] = useState<CashTransaction[]>(() => {
    const storedCash = loadCashTransactionsFromStorage();
    const storedTrades = loadTradesFromStorage();
    return syncTradesWithCashTransactions(storedTrades, storedCash);
  });
  const [loanRecords, setLoanRecords] = useState<LoanRecord[]>(() => loadLoanRecordsFromStorage());
  const [isHistoricalSyncing, setIsHistoricalSyncing] = useState(false);
  const [historicalSyncProgress, setHistoricalSyncProgress] = useState('');
  const [activeTab, setActiveTab] = useState<WorkspaceTabKey>(() => {
    return (localStorage.getItem('stock_tracker_active_tab') as WorkspaceTabKey) || 'portfolio';
  });
  const [colorTheme, setColorTheme] = useState<ColorThemeMode>(() => {
    return (localStorage.getItem('stock_tracker_color_theme') as ColorThemeMode) || 'taiwan';
  });
  const [accountingMethod, setAccountingMethod] = useState<AccountingMethod>(() => {
    return (localStorage.getItem('stock_tracker_accounting_method') as AccountingMethod) || 'MOVING_AVERAGE';
  });

  useEffect(() => {
    localStorage.setItem('stock_tracker_accounting_method', accountingMethod);
  }, [accountingMethod]);

  // 公司行動除息事件快取版本與同步狀態及全域隱私遮罩
  const [caVersion, setCaVersion] = useState(0);
  const [isCaSyncing, setIsCaSyncing] = useState(false);
  const [isPrivacyMasked, setIsPrivacyMasked] = useState<boolean>(false);
  const [uiShellMode] = useState<UiShellMode>(() => resolveUiShellMode());
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [analysisTargetSymbol, setAnalysisTargetSymbol] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-ui-shell', uiShellMode);
  }, [uiShellMode]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (shouldToggleCommandPaletteOnKeyDown(e, hasActiveLockedOverlay())) {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // 非同步初始化 IndexedDB 與狀態同步
  const loadAllFromDB = useCallback(async () => {
    try {
      migrateLegacyPlaintextApiKeys().catch(() => undefined);
      const data = await initializeStorageAsync();
      const { updatedTrades: reconciledTrades } = reconcilePendingDividendTrades(data.trades);
      setTrades(reconciledTrades);
      setAccounts(data.brokerAccounts);
      setCashTransactions(syncTradesWithCashTransactions(reconciledTrades, data.cashTransactions));
      setLoanRecords(data.loanRecords);
      setApiKeys(data.apiKeys);
      setAccountingView(data.accountingView);
      if (data.historicalPrices && Object.keys(data.historicalPrices).length > 0) {
        setHistoricalPrices(data.historicalPrices);
      }
      if (data.historicalFx && Object.keys(data.historicalFx).length > 0) {
        setHistoricalFx(data.historicalFx);
      }
      // Spec 0246 Ticket 08: 已正式退役開機靜態 JSON 巨檔水合與 IndexedDB 單根覆寫，全面以 SQLite 湖倉 API 為單一事實來源
    } finally {
      setIsStorageInitialized(true);
    }
  }, []);

  useEffect(() => {
    loadAllFromDB();
  }, [loadAllFromDB]);

  // 監聽並持久化 activeTab
  useEffect(() => {
    localStorage.setItem('stock_tracker_active_tab', activeTab);
  }, [activeTab]);

  // 監聽並持久化 historicalPrices 與 fx
  useEffect(() => {
    if (isStorageInitialized) saveHistoricalPricesToStorage(historicalPrices);
  }, [historicalPrices, isStorageInitialized]);

  useEffect(() => {
    if (isStorageInitialized) saveHistoricalFxToStorage(historicalFx);
  }, [historicalFx, isStorageInitialized]);

  useEffect(() => {
    if (isStorageInitialized) saveCashTransactionsToStorage(cashTransactions);
  }, [cashTransactions, isStorageInitialized]);

  useEffect(() => {
    if (isStorageInitialized) saveLoanRecordsToStorage(loanRecords);
  }, [loanRecords, isStorageInitialized]);

  // 監聽並持久化 broker accounts
  useEffect(() => {
    if (isStorageInitialized) saveBrokerAccountsToStorage(accounts);
  }, [accounts, isStorageInitialized]);

  // 監聽並持久化 apiKeys (Spec 0251 T03: 嚴禁再將明文金鑰回寫至 STOCK_TRACKER_API_KEYS_V1)
  const handleSaveApiKeys = (keys: ApiKeysConfig) => {
    setApiKeys(keys);
    saveApiKeysConfigToStorage({ customProxyUrl: keys.customProxyUrl });
  };

  // 監聽並持久化 accountingView (Spec 0251 T09: Boot Hydration Gate)
  useEffect(() => {
    if (isStorageInitialized) {
      saveAccountingViewToStorage(accountingView);
    }
  }, [accountingView, isStorageInitialized]);

  // 監聽並將色彩主題套用到 DOM
  useEffect(() => {
    document.documentElement.setAttribute('data-color-theme', colorTheme);
    localStorage.setItem('stock_tracker_color_theme', colorTheme);
  }, [colorTheme]);

  const handleToggleColorTheme = () => {
    setColorTheme((prev) => (prev === 'taiwan' ? 'international' : 'taiwan'));
  };

  // 彈窗狀態
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTrade, setEditingTrade] = useState<TradeRecord | null>(null);
  const [modalInitialSymbol, setModalInitialSymbol] = useState('');
  const [aiForceTarget, setAiForceTarget] = useState<{ symbol: string; market: MarketType }>({ symbol: '0050', market: 'TW' });
  const [modalInitialType, setModalInitialType] = useState<TradeType>('BUY');
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsDomainTab>('brokers');
  const openSettingsDomain = (tab: SettingsDomainTab) => {
    setSettingsInitialTab(tab);
    setActiveTab('settings');
  };
  const [isMarginStressOpen, setIsMarginStressOpen] = useState(false);
  const [isEnhancedImportModalOpen, setIsEnhancedImportModalOpen] = useState(false);
  const [isReconciliationOpen, setIsReconciliationOpen] = useState(false);

  // 全指標透視彈窗狀態
  const [omniModalState, setOmniModalState] = useState<{
    isOpen: boolean;
    symbol: string;
    market: MarketType;
  }>({
    isOpen: false,
    symbol: '2330',
    market: 'TW',
  });

  const handleOpenOmniInspector = useCallback((symbol: string, market: MarketType) => {
    setOmniModalState({
      isOpen: true,
      symbol,
      market,
    });
  }, []);

  // 穿透式財報深度戰情室彈窗狀態
  const [financialForensicState, setFinancialForensicState] = useState<{
    isOpen: boolean;
    symbol: string;
    market: MarketType;
    companyName: string;
  }>({
    isOpen: false,
    symbol: '2330',
    market: 'TW',
    companyName: '台積電',
  });

  const handleOpenFinancialForensic = useCallback((symbol: string, market: MarketType, companyName?: string) => {
    setFinancialForensicState({
      isOpen: true,
      symbol,
      market,
      companyName: companyName || symbol,
    });
  }, []);

  // 7 步深度投研與決策閉環彈窗狀態 (Debt #0037)
  const [deepDiveState, setDeepDiveState] = useState<{
    isOpen: boolean;
    symbol: string;
    market: MarketType;
    name?: string;
  }>({
    isOpen: false,
    symbol: '2330',
    market: 'TW',
    name: '台積電',
  });

  const handleOpenDeepDive = useCallback((symbol: string, market: MarketType, name?: string) => {
    setDeepDiveState({
      isOpen: true,
      symbol,
      market,
      name,
    });
  }, []);

  // 持久化交易紀錄 (Spec 0251 T09: Boot Hydration Gate 阻斷冷啟動範例資料覆毀真實 IDB 帳本)
  useEffect(() => {
    if (isStorageInitialized) {
      saveTradesToStorage(trades);
    }
  }, [trades, isStorageInitialized]);

  // 持久化自訂市價快照
  useEffect(() => {
    saveCustomPricesToStorage(currentPrices);
  }, [currentPrices]);

  const [positionFilter, setPositionFilter] = useState<PositionFilter>('ACTIVE');

  // 篩選市場交易紀錄
  const displayedTrades = useMemo(() => {
    if (currentMarket === 'ALL') return trades;
    return trades.filter((t) => t.market === currentMarket);
  }, [trades, currentMarket]);

  // 報價與匯率自動輪詢更新回呼
  const handlePricesCalculated = useCallback((newPrices: Record<string, number>) => {
    setCurrentPrices((prev) => ({ ...prev, ...newPrices }));
  }, []);

  const handleExchangeRateCalculated = useCallback((newRate: number) => {
    setUsdToTwdRate(newRate);
    saveExchangeRate(newRate);
  }, []);

  // 智慧報價與匯率自動輪詢 Hook
  const {
    quotes,
    exchangeRateQuote,
    lockedSymbols,
    isRefreshing,
    lastUpdated,
    marketStatus,
    refreshAll,
    refreshSymbol,
    toggleSymbolLock,
  } = usePriceAutoRefresh({
    trades: displayedTrades,
    onPricesCalculated: handlePricesCalculated,
    onExchangeRateCalculated: handleExchangeRateCalculated,
  });

  // Spec 0246 Ticket 08: 全域啟動與分頁甦醒自動追趕（含背景輪詢至完成自動刷新）
  useMarketCatchupSync({
    onSyncCompleted: () => {
      void refreshAll();
    },
  });

  // 提取各標的歷史日 K 棒以驅動技術指標與警示膠囊
  const historicalCandlesMap = useMemo(() => {
    const map: Record<string, import('./types/signal').DailyCandle[]> = {};
    if (quotes) {
      for (const [sym, q] of Object.entries(quotes)) {
        if (q.candles && q.candles.length > 0) {
          map[sym] = q.candles;
        }
      }
    }
    return map;
  }, [quotes]);

  // 執行損益與持倉計算（傳入 accountingView, accounts, selectedAccountId, quotes, accountingMethod, historicalCandlesMap）
  const { holdings, summary, frictionSummary, closedSummary } = useMemo(() => {
    return calculateHoldingsAndSummary(
      displayedTrades,
      currentPrices,
      usdToTwdRate,
      accountingView,
      accounts,
      selectedAccountId,
      quotes,
      accountingMethod,
      historicalCandlesMap,
      historicalFx
    );
  }, [displayedTrades, currentPrices, usdToTwdRate, accountingView, accounts, selectedAccountId, quotes, accountingMethod, historicalCandlesMap, historicalFx]);

  // 7 步深度投研數據裝配 (Spec 0173 / Ticket 03)
  const deepDiveResolvedInput = useMemo<import('./types/equityDeepDive').EquityDeepDiveInput | undefined>(() => {
    if (!deepDiveState.isOpen || !deepDiveState.symbol) return undefined;
    const sym = deepDiveState.symbol;
    const q = quotes ? quotes[sym] : undefined;
    const holding = holdings.find((h) => h.symbol.toUpperCase().trim() === sym.toUpperCase().trim());
    const currentPrice = q?.price || holding?.currentPrice || (currentPrices ? currentPrices[sym] : undefined) || 0;

    return {
      symbol: sym,
      name: deepDiveState.name || holding?.name || sym,
      market: deepDiveState.market,
      quote: {
        price: currentPrice,
        change: q?.change,
        changePercent: q?.changePercent,
        pe: (q as any)?.pe,
        pb: (q as any)?.pb,
        dividendYield: (q as any)?.dividendYield,
      },
      candles: q?.candles || historicalCandlesMap[sym] || [],
    };
  }, [deepDiveState, quotes, holdings, currentPrices, historicalCandlesMap]);

  // 整戶現金帳本與可用餘額匯總（嚴密過濾券商帳戶）
  const cashLedgerSummary = useMemo(() => {
    const scopedAccounts = selectedAccountId === 'ALL'
      ? accounts
      : accounts.filter((a) => a.id === selectedAccountId);
    const scopedCash = selectedAccountId === 'ALL'
      ? cashTransactions
      : cashTransactions.filter((c) => c.accountId === selectedAccountId);
    return calculateAccountBalances(scopedAccounts, scopedCash, usdToTwdRate);
  }, [accounts, cashTransactions, usdToTwdRate, selectedAccountId]);

  // 各券商帳戶之實質可用現金映射
  const accountCashBalances = useMemo(() => {
    const map: Record<string, number> = {};
    for (const acc of accounts) {
      const accSummary = cashLedgerSummary.byAccount[acc.id];
      map[acc.id] = accSummary ? accSummary.settledCash : 0;
    }
    return map;
  }, [accounts, cashLedgerSummary]);

  // 依當前市場與選定券商過濾借貸紀錄
  const scopedLoans = useMemo(() => {
    let filtered = currentMarket === 'ALL'
      ? loanRecords
      : loanRecords.filter((l) => (currentMarket === 'US' ? l.currency === 'USD' : l.currency === 'TWD'));
    if (selectedAccountId !== 'ALL') {
      filtered = filtered.filter((l) => l.accountId === selectedAccountId);
    }
    return filtered;
  }, [currentMarket, loanRecords, selectedAccountId]);

  // 台北當地日期 (YYYY-MM-DD)，跨午夜自動刷新以避免應收狀態機滯後
  const taipeiTodayStr = useTaipeiDateStr();

  // 待發放應收現金股利 (除息日至發放日之間平滑)
  const receivableDividends = useMemo(() => {
    const cachedEvents = CorporateActionSessionCache.getAllEvents();
    return calculateReceivableDividends(holdings, cachedEvents, trades, taipeiTodayStr, usdToTwdRate);
  }, [holdings, trades, usdToTwdRate, caVersion, taipeiTodayStr]);

  const pendingReceivableDividendsTWD = useMemo(() => {
    return receivableDividends
      .filter((d) => d.status === 'PENDING_PAYMENT')
      .reduce((sum, d) => sum + (d.estimatedNetDividendInTWD || 0), 0);
  }, [receivableDividends]);

  // 整戶/分市場總曝險與淨槓桿率 (Net Leverage) 計算（依當前市場隔離持股、現金與負債）
  // 法人歸因指標與 HHI 集中度
  const attributionSummary = useMemo(
    () => calculateHoldingsAttribution(holdings, usdToTwdRate),
    [holdings, usdToTwdRate]
  );

  const exposureMetrics = useMemo(() => {
    const scopedCashBalances = {
      TWD: currentMarket === 'US' ? 0 : cashLedgerSummary.totalTWD,
      USD: currentMarket === 'TW' ? 0 : cashLedgerSummary.totalUSD,
    };

    return calculatePortfolioExposure({
      holdings,
      cashBalances: scopedCashBalances,
      loans: scopedLoans,
      usdToTwdRate,
      trades: displayedTrades,
      receivableDividendsTWD: pendingReceivableDividendsTWD,
    });
  }, [holdings, cashLedgerSummary, scopedLoans, usdToTwdRate, currentMarket, displayedTrades, pendingReceivableDividendsTWD]);

  // 整戶總體 XIRR 計算 (考慮外部出入金與期末淨資產，嚴密過濾券商帳戶與市場)
  const portfolioXirr = useMemo(() => {
    let scopedTrades = currentMarket === 'ALL'
      ? trades
      : trades.filter((t) => t.market === currentMarket);

    if (selectedAccountId !== 'ALL') {
      scopedTrades = scopedTrades.filter((t) => (t.accountId || (t.market === 'TW' ? 'broker-tw-default' : 'broker-us-default')) === selectedAccountId);
    }

    let scopedCash = currentMarket === 'ALL'
      ? cashTransactions
      : cashTransactions.filter((c) => (currentMarket === 'US' ? c.currency === 'USD' : c.currency === 'TWD'));

    if (selectedAccountId !== 'ALL') {
      scopedCash = scopedCash.filter((c) => c.accountId === selectedAccountId);
    }

    const scopedMarginDebtUSD = calculateActiveMarginDebt(scopedTrades.filter((t) => t.market === 'US' || t.currency === 'USD'), 1.0);
    const scopedMarginDebtTWD = calculateActiveMarginDebt(scopedTrades.filter((t) => t.market === 'TW' || t.currency === 'TWD'), 1.0);
    const scopedReceivableUSD = receivableDividends
      .filter((d) => d.status === 'PENDING_PAYMENT' && (d.market === 'US' || d.currency === 'USD'))
      .reduce((sum, d) => sum + (d.estimatedNetDividend || 0), 0);
    const scopedReceivableTWD = receivableDividends
      .filter((d) => d.status === 'PENDING_PAYMENT' && (d.market === 'TW' || d.currency === 'TWD'))
      .reduce((sum, d) => sum + (d.estimatedNetDividendInTWD || 0), 0);

    const terminalNAV = currentMarket === 'US'
      ? Math.max(0, summary.usd.marketValue + cashLedgerSummary.totalUSD + scopedReceivableUSD - (scopedLoans.find((l) => l.currency === 'USD')?.principal || 0) - scopedMarginDebtUSD)
      : currentMarket === 'TW'
      ? Math.max(0, summary.twd.marketValue + cashLedgerSummary.totalTWD + scopedReceivableTWD - (scopedLoans.find((l) => l.currency === 'TWD')?.principal || 0) - scopedMarginDebtTWD)
      : (exposureMetrics.effectiveNavTWD ?? exposureMetrics.navTWD) || (summary.combinedTWD.netAssetValue || (summary.twd.marketValue + summary.usd.marketValue * usdToTwdRate));

    return calculatePortfolioXirr({
      cashTransactions: scopedCash,
      trades: scopedTrades,
      terminalNAV,
      baseCurrency: currentMarket === 'US' ? 'USD' : 'TWD',
      fxMap: historicalFx,
    });
  }, [trades, cashTransactions, summary, currentMarket, usdToTwdRate, selectedAccountId, cashLedgerSummary, scopedLoans, exposureMetrics, historicalFx, receivableDividends]);

  // 各項利息收入明細與總額聚合 (依當前市場過濾)
  const interestIncomeSummary = useMemo(() => {
    return aggregateInterestIncomeDetails(cashTransactions, currentMarket, usdToTwdRate);
  }, [cashTransactions, currentMarket, usdToTwdRate]);

  // 公司行動同步回呼函式

  const handleSyncCorporateActions = useCallback(async (force: boolean = false) => {
    if (isCaSyncing || trades.length === 0) return;
    setIsCaSyncing(true);
    try {
      const activeSymbols = Array.from(new Set(holdings.filter((h) => h.shares > 0).map((h) => h.symbol.toUpperCase())));
      if (activeSymbols.length > 0) {
        await scanCorporateActions(trades, undefined, {
          symbolsToScan: activeSymbols,
          concurrency: 3,
          forceRefresh: force,
        });
        setCaVersion((v) => v + 1);
      }
    } catch {
      // ignore
    } finally {
      setIsCaSyncing(false);
    }
  }, [isCaSyncing, trades, holdings]);


  // 應用程式初始載入就緒時，自動在背景靜默預載在庫持股除息日曆公告 (保留手動強制同步按鈕)
  const hasTriggeredAutoSyncRef = useRef(false);
  useEffect(() => {
    if (!hasTriggeredAutoSyncRef.current && !isCaSyncing && holdings.length > 0) {
      hasTriggeredAutoSyncRef.current = true;
      handleSyncCorporateActions(false);
    }
  }, [isCaSyncing, holdings, handleSyncCorporateActions]);

  // 稅階合規預警狀態 (台股二代健保 20,000 與美股海外所得 100萬/750萬)
  const taxComplianceStatus = useMemo(() => {
    return buildTaxComplianceStatus(receivableDividends, trades, new Date().getFullYear(), usdToTwdRate);
  }, [receivableDividends, trades, usdToTwdRate]);

  // 股利交易筆數
  const dividendTradesCount = useMemo(() => {
    return trades.filter((t) => t.type === 'DIVIDEND').length;
  }, [trades]);

  // XIRR 現金流透視彈窗狀態
  const [xirrModalState, setXirrModalState] = useState<{
    isOpen: boolean;
    title: string;
    subtitle?: string;
    result: XirrResult;
    cashFlows: CashFlowEvent[];
    currency: 'TWD' | 'USD';
  }>({
    isOpen: false,
    title: '',
    subtitle: '',
    result: {
      rate: 0,
      ratePercent: 0,
      isAnnualized: false,
      durationDays: 0,
      iterations: 0,
      method: 'TRIVIAL',
      totalInflow: 0,
      totalOutflow: 0,
      simpleReturnPercent: 0,
    },
    cashFlows: [],
    currency: 'TWD',
  });

  // 整戶 XIRR 透視
  const handleInspectPortfolioXirr = useCallback(() => {
    setXirrModalState({
      isOpen: true,
      title: `整戶總體 XIRR 年化現金流分析 (${currentMarket === 'US' ? '美股市場' : currentMarket === 'TW' ? '台股市場' : '全市場總體'})`,
      subtitle: `彙整歷史外部入金(+)/出金(-)與期末總淨資產 (NAV)，折現加權衡量真實年化投資回報率`,
      result: portfolioXirr,
      cashFlows: portfolioXirr.cashFlows || [],
      currency: currentMarket === 'US' ? 'USD' : 'TWD',
    });
  }, [portfolioXirr, currentMarket]);

  // 個股 XIRR 透視
  const handleInspectSecurityXirr = useCallback((symbol: string) => {
    const symbolTrades = trades.filter((t) => t.symbol.toUpperCase() === symbol.toUpperCase());
    const holding = holdings.find((h) => h.symbol.toUpperCase() === symbol.toUpperCase());
    const currentPrice = currentPrices[symbol] || holding?.currentPrice || 0;
    const currentMarketValue = holding ? (holding.marketValue || (holding.shares * currentPrice) || 0) : 0;

    const res = calculateSecurityXirr({
      symbol,
      trades: symbolTrades,
      currentMarketValue,
      currency: holding?.currency,
    });

    setXirrModalState({
      isOpen: true,
      title: `【${symbol} ${holding?.name || ''}】含息 XIRR 年化報酬分析`,
      subtitle: `逐筆追蹤歷史買進加碼、分批賣出、現金股利與期末在倉持股市值折現`,
      result: res,
      cashFlows: res.cashFlows || [],
      currency: (holding?.currency as 'TWD' | 'USD') || (symbolTrades[0]?.market === 'US' ? 'USD' : 'TWD'),
    });
  }, [trades, holdings, currentPrices]);

  // 資產成長週期 XIRR 透視
  const handleInspectGrowthXirr = useCallback(() => {
    handleInspectPortfolioXirr();
  }, [handleInspectPortfolioXirr]);


  // 新增或編輯交易
  const handleSaveTrade = (
    tradeData: Omit<TradeRecord, 'id' | 'createdAt'>,
    existingTradeId?: string
  ) => {
    let updatedTrades: TradeRecord[];
    if (existingTradeId) {
      updatedTrades = trades.map((t) =>
        t.id === existingTradeId
          ? {
              ...tradeData,
              id: t.id,
              createdAt: t.createdAt,
            }
          : t
      );
    } else {
      const newTrade: TradeRecord = {
        ...tradeData,
        id: `trade-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        createdAt: Date.now(),
      };
      updatedTrades = [newTrade, ...trades];
    }
    const { updatedTrades: reconciledTrades } = reconcilePendingDividendTrades(updatedTrades);
    setTrades(reconciledTrades);
    setCashTransactions((prev) => syncTradesWithCashTransactions(reconciledTrades, prev));

    // 更新市價預設為本次成交價
    if (tradeData.price > 0) {
      setCurrentPrices((prev) => ({
        ...prev,
        [tradeData.symbol]: tradeData.price,
      }));
    }

    setEditingTrade(null);
    setIsModalOpen(false);
  };

  // 單筆 Trade 更新 (供現金流水帳雙向同步回寫)
  const handleUpdateTrade = (updatedTrade: TradeRecord) => {
    const rawUpdated = trades.map((t) => (t.id === updatedTrade.id ? updatedTrade : t));
    const { updatedTrades: reconciledTrades } = reconcilePendingDividendTrades(rawUpdated);
    setTrades(reconciledTrades);
  };

  // 批次補登公司行動
  const handleApplyCorporateActions = (newActions: TradeRecord[]) => {
    const rawUpdated = [...newActions, ...trades];
    const { updatedTrades: reconciledTrades } = reconcilePendingDividendTrades(rawUpdated);
    setTrades(reconciledTrades);
    setCashTransactions((prev) => syncTradesWithCashTransactions(reconciledTrades, prev));
    alert(`✨ 成功補登 ${newActions.length} 筆公司行動紀錄！`);
  };

  // 刪除交易
  const handleDeleteTrade = (id: string) => {
    const rawUpdated = trades.filter((t) => t.id !== id);
    const { updatedTrades: reconciledTrades } = reconcilePendingDividendTrades(rawUpdated);
    setTrades(reconciledTrades);
    setCashTransactions((prev) => syncTradesWithCashTransactions(reconciledTrades, prev));
  };

  // 一鍵確認應收股利入帳 (Spec 0228 / Spec 0231 #550: 狀態機收斂，不重複建立且保留 accountId 與稅費)
  const handleInstantSettleDividend = (dividendId: string, actualPayDate: string) => {
    const updatedTrades = settleDividendAction({
      dividendId,
      actualPayDate,
      receivableDividends,
      trades,
    });
    if (updatedTrades === trades) return;

    const { updatedTrades: reconciledTrades } = reconcilePendingDividendTrades(updatedTrades);
    setTrades(reconciledTrades);
    setCashTransactions((prev) => syncTradesWithCashTransactions(reconciledTrades, prev));
  };

  // 手動更新市價（自動套用鎖定保護）
  const handleUpdatePrice = (symbol: string, price: number) => {
    setCurrentPrices((prev) => ({
      ...prev,
      [symbol]: price,
    }));
    // 手動修改時強制標記為自訂鎖定（冪等操作，不會意外解鎖）
    if (!lockedSymbols.some((s) => s.trim().toUpperCase() === symbol.trim().toUpperCase())) {
      toggleSymbolLock(symbol);
    }
  };

  // 快速加碼或平倉
  const handleQuickTrade = (symbol: string, type: 'BUY' | 'SELL') => {
    setEditingTrade(null);
    setModalInitialSymbol(symbol);
    setModalInitialType(type);
    setIsModalOpen(true);
  };

  // 開啟空白交易彈窗
  const handleOpenNewTrade = () => {
    setEditingTrade(null);
    setModalInitialSymbol('');
    setModalInitialType('BUY');
    setIsModalOpen(true);
  };

  // 系統全態封包匯出：Spec 0252 收斂至設定中心「備份、時光機與字典」分頁
  const handleExportJSON = () => {
    openSettingsDomain('vault');
  };

  // CSV 匯出
  const handleExportCSV = () => {
    exportTradesToCSV(trades);
  };

  // 執行增強型匯入確認 (自動建立時光機快照防呆)
  const handleConfirmEnhancedImport = async (
    finalTrades: TradeRecord[],
    mode: ImportDeduplicationMode,
    rawIncomingCount: number,
    unifiedArchive?: StockTrackerUnifiedArchiveV2
  ) => {
    try {
      await createSystemSnapshot(
        `自動備份 (增強型匯入前: ${mode === 'OVERWRITE' ? '全量覆蓋' : mode === 'SMART_MERGE' ? '智慧追加去重' : '強制追加'})`,
        'AUTO_BEFORE_IMPORT',
        {
          trades,
          brokerAccounts: accounts,
          cashTransactions,
          loanRecords,
          historicalPrices,
          historicalFx,
          priceMetadata: { quotes: {}, lockedSymbols: [] },
          apiKeys,
          accountingView,
        }
      );
    } catch (e) {
      console.warn('Failed to take auto snapshot before import:', e);
    }

    if (unifiedArchive && unifiedArchive.payload) {
      // 1. 寫入 IndexedDB 全態
      try {
        await importFullDatabaseJSON(JSON.stringify(unifiedArchive));
      } catch (err) {
        console.error('Failed to import full database from unified archive:', err);
      }

      // 2. 狀態機全面同態更新（由受水合閘門保護之 useEffect 單次持久化，消除雙寫競態）
      const p = unifiedArchive.payload;
      setTrades(finalTrades);

      if (p.brokerAccounts && p.brokerAccounts.length > 0) {
        setAccounts(p.brokerAccounts);
      }

      if (p.cashTransactions && p.cashTransactions.length > 0) {
        setCashTransactions(p.cashTransactions);
      }

      if (p.loanRecords && p.loanRecords.length > 0) {
        setLoanRecords(p.loanRecords);
      }

      if (p.corporateActions && p.corporateActions.length > 0) {
        p.corporateActions.forEach((ca) => {
          CorporateActionSessionCache.set(ca.symbol, [
            {
              symbol: ca.symbol,
              market: ca.market,
              type: ca.type,
              date: ca.date,
              payDate: ca.payDate,
              price: ca.price,
              ratio: ca.ratio,
              description: ca.description,
              sourceType: (ca.sourceType as any) || 'CACHE',
            },
          ]);
        });
        setCaVersion((v) => v + 1);
      }

      setIsEnhancedImportModalOpen(false);

      if (unifiedArchive.isRedacted) {
        alert(
          `🎉 全態同態遷移完成！\n\n` +
          `• 歷史交易帳本：${finalTrades.length} 筆\n` +
          `• 現金與借貸流水：${p.cashTransactions.length} 筆 (完整保全手動出入金與借貸)\n` +
          `• 不限用途借貸/質押：${p.loanRecords.length} 筆\n` +
          `• 券商與交割帳戶：${p.brokerAccounts.length} 組\n\n` +
          `🛡️ 提示：此檔案為安全脫敏檔，若需即時行情與除權息雷達，請至【設定】頁補填 API 金鑰。`
        );
      } else {
        alert(
          `🎉 全態同態遷移完成！\n\n` +
          `• 歷史交易帳本：${finalTrades.length} 筆\n` +
          `• 現金與借貸流水：${p.cashTransactions.length} 筆\n` +
          `• 不限用途借貸/質押：${p.loanRecords.length} 筆\n` +
          `• API 金鑰與除權息快取已 100% 同態還原！`
        );
      }
      return;
    }

    setTrades(finalTrades);
    saveTradesToStorage(finalTrades);
    setCashTransactions((prev) => syncTradesWithCashTransactions(finalTrades, prev));
    setIsEnhancedImportModalOpen(false);

    const modeText =
      mode === 'OVERWRITE'
        ? `全量覆蓋完成 (共 ${finalTrades.length} 筆)`
        : mode === 'SMART_MERGE'
        ? `智慧追加去重完成 (現有總筆數: ${finalTrades.length} 筆)`
        : `全數追加完成 (現有總筆數: ${finalTrades.length} 筆)`;

    alert(`🎉 ${modeText}！\n\n• 原始檔案共解析出 ${rawIncomingCount} 筆\n• 系統已為您自動建立還原點快照`);
  };

  // 執行歷史賣出紀錄稅費智慧拆分修復 (保持損益與淨額 100% 恆等)
  const handleRepairLedgerTaxAndFee = useCallback(() => {
    const { repairedTrades, fixedCount, totalTaxSeparated } = repairLedgerTaxAndFee(trades);
    if (fixedCount > 0) {
      setTrades(repairedTrades);
      saveTradesToStorage(repairedTrades);
      alert(
        `🎉 成功修復 ${fixedCount} 筆歷史賣出紀錄！\n\n` +
        `• 已精準拆分出證券交易稅：NT$ ${totalTaxSeparated.toLocaleString()}\n` +
        `• 實付手續費與券商折讓金額已即時還原\n` +
        `• 已實現損益與交割總金額 100% 保持恆等！`
      );
    } else {
      alert('歷史帳本格式良好，無未拆分之稅費紀錄。');
    }
  }, [trades]);

  // 歷史每日日 K 與匯率增量同步處理器
  const handleSyncHistoricalPrices = useCallback(async () => {
    if (isHistoricalSyncing || trades.length === 0) return;
    setIsHistoricalSyncing(true);
    setHistoricalSyncProgress('準備同步歷史日 K...');

    try {
      const allDates = trades.map((t) => t.date).sort();
      const earliestTradeDate = allDates[0] || '2020-01-01';
      const todayStr = getTaipeiDateStr();

      // 1. 同步 USD/TWD 歷史匯率
      setHistoricalSyncProgress('同步歷史匯率 (USD/TWD)...');
      const updatedFx = await fetchHistoricalFxRates(earliestTradeDate, todayStr, historicalFx);
      setHistoricalFx(updatedFx);
      saveHistoricalFxToStorage(updatedFx);

      // 2. 逐一同步各標的歷史日 K
      const uniqueSymbols = Array.from(
        new Map(trades.map((t) => [t.symbol.toUpperCase(), { symbol: t.symbol.toUpperCase(), market: t.market }])).values()
      );

      let updatedPriceMap = { ...historicalPrices };
      for (let i = 0; i < uniqueSymbols.length; i++) {
        const item = uniqueSymbols[i];
        setHistoricalSyncProgress(`同步日 K (${i + 1}/${uniqueSymbols.length})：${item.symbol}...`);

        const symbolTrades = trades.filter((t) => t.symbol.toUpperCase() === item.symbol).sort((a, b) => a.date.localeCompare(b.date));
        const symbolStartDate = symbolTrades[0]?.date || earliestTradeDate;

        const prices = await fetchSymbolHistoricalPrices(
          item.symbol,
          item.market,
          symbolStartDate,
          todayStr,
          updatedPriceMap[item.symbol] || {}
        );
        updatedPriceMap[item.symbol] = prices;
      }

      setHistoricalPrices(updatedPriceMap);
      saveHistoricalPricesToStorage(updatedPriceMap);
      setHistoricalSyncProgress('同步完成');
    } catch (err) {
      console.error('Failed to sync historical prices:', err);
    } finally {
      setIsHistoricalSyncing(false);
      setHistoricalSyncProgress('');
    }
  }, [isHistoricalSyncing, trades, historicalPrices, historicalFx]);

  // 全歷史資產淨值 (NAV) 每日序列計算 (支援單一市場精確過濾與即時市價保底)
  const historicalNavSeries = useMemo(() => {
    const scopedTrades = currentMarket === 'ALL'
      ? trades
      : trades.filter((t) => t.market === currentMarket);

    const scopedCash = currentMarket === 'ALL'
      ? cashTransactions
      : cashTransactions.filter((c) => (currentMarket === 'US' ? c.currency === 'USD' : c.currency === 'TWD'));

    const scopedLoans = currentMarket === 'ALL'
      ? loanRecords
      : loanRecords.filter((l) => (currentMarket === 'US' ? l.currency === 'USD' : l.currency === 'TWD' || !l.currency));

    return calculateHistoricalNavSeries({
      trades: scopedTrades,
      cashTransactions: scopedCash,
      loanRecords: scopedLoans,
      priceMap: historicalPrices,
      fxMap: historicalFx,
      currentPrices,
      baseCurrency: currentMarket === 'US' ? 'USD' : 'TWD',
      receivableDividends,
      selectedAccountId,
    });
  }, [trades, cashTransactions, loanRecords, historicalPrices, historicalFx, currentPrices, currentMarket, receivableDividends, selectedAccountId]);

  // 資產成長視圖依券商與市場過濾的現金流 (供 XIRR 與圖表出入金標記使用)
  const growthScopedCash = useMemo(() => {
    return cashTransactions.filter((c) => {
      const matchAccount = !selectedAccountId || c.accountId === selectedAccountId;
      const matchMarket = currentMarket === 'ALL' || (currentMarket === 'US' ? c.currency === 'USD' : c.currency === 'TWD');
      return matchAccount && matchMarket;
    });
  }, [cashTransactions, selectedAccountId, currentMarket]);

  // 7日定時定額承諾預估扣款（台幣計價），用於宏觀戰情室自由發射彈藥守護計算
  const dcaCommitment7dTwd = useMemo(() => {
    try {
      const stored = localStorage.getItem('fire_dca_plans');
      if (stored) {
        const plans = JSON.parse(stored);
        if (Array.isArray(plans)) {
          const schedules = generateDCASchedule(plans, 7);
          return schedules.reduce((sum, s) => sum + (s.amountTwd || 0), 0);
        }
      }
    } catch {
      // 容錯降級
    }
    return 0;
  }, []);

  // 當使用者切換至「資產成長 (NAV)」分頁且缺少歷史日 K 時，自動觸發背景平滑補抓
  useEffect(() => {
    if (activeTab === 'growth' && !isHistoricalSyncing && trades.length > 0) {
      const activeSymbols = Array.from(new Set(trades.map((t) => t.symbol.toUpperCase())));
      const hasMissingHistory = activeSymbols.some((sym) => !historicalPrices[sym] || Object.keys(historicalPrices[sym]).length === 0);
      if (hasMissingHistory) {
        handleSyncHistoricalPrices();
      }
    }
  }, [activeTab, isHistoricalSyncing, trades, historicalPrices, handleSyncHistoricalPrices]);

  // 僅於指令面板開啟時建置，避免關閉狀態之多餘配置與過期閉包依賴
  const commandPaletteItems = isCommandPaletteOpen
    ? buildCommandPaletteItems({
        onSelectTab: setActiveTab,
        onOpenSettingsDomain: openSettingsDomain,
        onOpenTradeModal: handleOpenNewTrade,
        onRefreshAll: refreshAll,
        onOpenScannerModal: () => setIsScannerOpen(true),
        onOpenImportModal: () => setIsEnhancedImportModalOpen(true),
        onExportJSON: handleExportJSON,
        onExportCSV: handleExportCSV,
        onSelectMarket: setCurrentMarket,
        accounts,
        onSelectAccount: setSelectedAccountId,
        onToggleColorTheme: handleToggleColorTheme,
        onChangeAccountingView: setAccountingView,
        accountingView,
        isPrivacyMasked,
        onTogglePrivacyMask: () => setIsPrivacyMasked((prev) => !prev),
        holdings: holdings.map((h) => ({
          symbol: h.symbol,
          name: h.name,
          market: h.market,
        })),
        onOpenAiForceSymbol: (sym, mkt) => {
          setAiForceTarget({ symbol: sym, market: mkt });
          setActiveTab('aiforce');
        },
        onOpenAnalysisSymbol: (sym) => {
          setAnalysisTargetSymbol(sym);
          setActiveTab('analysis');
        },
      })
    : [];

  const workspaceContent = (
    <>
      {/* 活頁 1: 📊 投資組合總覽與庫存 */}
      {activeTab === 'portfolio' && (
        <>
          <AllocationChart
            holdings={holdings}
            usdToTwdRate={usdToTwdRate}
            cashBalanceTwd={
              currentMarket === 'TW'
                ? cashLedgerSummary.totalTWD
                : currentMarket === 'US'
                ? Math.round(cashLedgerSummary.totalUSD * usdToTwdRate)
                : cashLedgerSummary.totalCashInTWD
            }
            totalDebtTwd={exposureMetrics.totalDebtTWD}
            loans={scopedLoans}
            colorTheme={colorTheme}
            attributionSummary={attributionSummary}
          />
          <SummaryCards
            summary={summary}
            currentMarket={currentMarket}
            accountingView={accountingView}
            positionFilter={positionFilter}
            closedSummary={closedSummary}
            frictionSummary={frictionSummary}
            portfolioXirr={portfolioXirr}
            onInspectPortfolioXirr={handleInspectPortfolioXirr}
            exposureMetrics={exposureMetrics}
            onOpenMarginStressModal={() => setIsMarginStressOpen(true)}
            interestIncomeSummary={interestIncomeSummary}
            attributionSummary={attributionSummary}
            onOpenFrictionCenter={() => setActiveTab('behavioral')}
            pendingReceivableDividendsTWD={pendingReceivableDividendsTWD}
            isPrivacyMasked={isPrivacyMasked}
          />
          <HoldingsTable
            isPrivacyMasked={isPrivacyMasked}
            onTogglePrivacyMask={() => setIsPrivacyMasked((prev) => !prev)}
            holdings={holdings}
            trades={trades}
            quotes={quotes}
            lockedSymbols={lockedSymbols}
            accountingView={accountingView}
            accountingMethod={accountingMethod}
            onChangeAccountingMethod={setAccountingMethod}
            positionFilter={positionFilter}
            onChangePositionFilter={setPositionFilter}
            onUpdatePrice={handleUpdatePrice}
            onToggleLock={toggleSymbolLock}
            onRefreshSymbol={refreshSymbol}
            onQuickTrade={handleQuickTrade}
            onInspectSecurityXirr={handleInspectSecurityXirr}
            receivableDividends={receivableDividends}
            usdToTwdRate={usdToTwdRate}
            onOpenReconciliation={() => setIsReconciliationOpen(true)}
            onOpenOmniInspector={handleOpenOmniInspector}
            onOpenFinancialForensic={handleOpenFinancialForensic}
            onOpenDeepDive={handleOpenDeepDive}
            onEditTrade={(trade) => {
              setEditingTrade(trade);
              setIsModalOpen(true);
            }}
          />
        </>
      )}

      {/* 活頁: ⚡ 主力戰情室 (AI Force Decision Dashboard) */}
      <Suspense fallback={<WorkspaceSuspenseFallback />}>
      {activeTab === 'aiforce' && (
        <AiForceDashboardView
          initialSymbol={aiForceTarget.symbol}
          initialMarket={aiForceTarget.market}
          holdings={holdings}
          apiKeys={apiKeys}
          colorTheme={colorTheme}
          loanRecords={loanRecords}
        />
      )}

      {/* 活頁: 📊 個股深度分析 (全面收編股票健診) */}
      {(activeTab === 'analysis' || activeTab === 'health') && (
        <StockAnalysisWorkspace
          key={analysisTargetSymbol || 'default'}
          holdings={holdings}
          trades={trades}
          currentPrices={currentPrices}
          fmpApiKey={apiKeys.fmpApiKey}
          finmindToken={apiKeys.finmindToken}
          usdToTwdRate={usdToTwdRate}
          defaultPrimaryTab={activeTab === 'health' ? 'health' : undefined}
          initialSymbol={analysisTargetSymbol}
        />
      )}

      {/* 活頁: 🏛️ 宏觀總體戰情室 (Market War Room & AI Strategy Advisor) */}
      {activeTab === 'warroom' && (
        <WorkspaceErrorBoundary fallbackTitle="宏觀總體戰情室載入異常">
        <WarRoomWorkspace
          rebalancingConfig={(() => {
            try {
              const configs = typeof localStorage !== 'undefined' ? loadTargetAllocations() : [DEFAULT_MARKET_ALLOCATION];
              const activeId = typeof localStorage !== 'undefined' ? loadActiveTargetAllocationId() : DEFAULT_MARKET_ALLOCATION.id;
              return configs.find((c) => c.id === activeId) || configs[0] || DEFAULT_MARKET_ALLOCATION;
            } catch {
              return DEFAULT_MARKET_ALLOCATION;
            }
          })()}
          holdings={holdings}
          loans={scopedLoans}
          cashBalanceTwd={cashLedgerSummary.totalCashInTWD}
          totalNavTwd={
            (exposureMetrics.effectiveNavTWD ?? exposureMetrics.navTWD) ||
            summary.combinedTWD.netAssetValue ||
            summary.combinedTWD.marketValue
          }
          currentMarket={currentMarket}
          onMarketChange={setCurrentMarket}
          pendingSettlementOutflowTwd={cashLedgerSummary.totalPendingPayablesInTWD}
          dcaCommitment7dTwd={dcaCommitment7dTwd}
          trades={displayedTrades}
          privacyMode={isPrivacyMasked}
          onInspectTechnical={(sym, mkt) => handleOpenOmniInspector(sym, mkt || inferMarketFromSymbol(sym))}
          onOpenAiForce={(sym, mkt) => {
            if (sym) {
              setAiForceTarget({ symbol: sym, market: mkt || (inferMarketFromSymbol(sym) as MarketType) });
            }
            setActiveTab('aiforce');
          }}
          onOpenTradeModal={(sym) => {
            if (sym) {
              handleQuickTrade(sym, 'BUY');
            } else {
              handleOpenNewTrade();
            }
          }}
          usdToTwdRate={usdToTwdRate}
          historicalDailyPrices={historicalPrices}
          receivableDividends={receivableDividends}
          onOpenMarginStressModal={() => setIsMarginStressOpen(true)}
        />
        </WorkspaceErrorBoundary>
      )}

      {/* 活頁: 🐢 Zavy 慢富週期與配置 (Slow Wealth Cycle & Dual Track) */}
      {activeTab === 'zavy' && (
        <ZavySlowWealthWorkspace
          holdings={holdings}
          accounts={accounts}
          totalNavTwd={
            exposureMetrics?.navTWD && exposureMetrics.navTWD > 0
              ? exposureMetrics.navTWD
              : summary.combinedTWD.netAssetValue || 3_000_000
          }
          cashBalanceTwd={cashLedgerSummary.totalCashInTWD}
          usdToTwdRate={usdToTwdRate}
          loans={scopedLoans}
        />
      )}

      {/* 活頁: 💪 肌肉書僮·動能雷達 (Muscle Booker Momentum Radar) */}
      {activeTab === 'musclebooker' && (
        <MuscleBookerWorkspace
          holdings={holdings}
          historicalDailyPrices={historicalPrices}
          currentMarket={currentMarket}
          onOpenOmniInspector={handleOpenOmniInspector}
        />
      )}

      {/* 活頁: 🏖️ 退休財務自由與複利飛輪 (FIRE & Compounding Hub) */}
      {activeTab === 'fire' && (
        <FirePlanningWorkspace
          holdings={holdings}
          accounts={accounts}
          accountCashBalances={accountCashBalances}
          totalNavTwd={
            exposureMetrics?.navTWD && exposureMetrics.navTWD > 0
              ? exposureMetrics.navTWD
              : summary.combinedTWD.netAssetValue || 3_000_000
          }
        />
      )}

      {/* 活頁: 📈 資產成長與全歷史淨值 (NAV) */}
      {activeTab === 'growth' && (
        <PortfolioGrowthChart
          series={historicalNavSeries}
          cashTransactions={growthScopedCash}
          baseCurrency={currentMarket === 'US' ? 'USD' : 'TWD'}
          isSyncing={isHistoricalSyncing}
          syncProgressText={historicalSyncProgress}
          onRefreshHistory={handleSyncHistoricalPrices}
          onInspectXirr={handleInspectGrowthXirr}
        />
      )}

      {/* 活頁: 🪐 籌碼與動態星圖 (Smart Money Bubble Map) */}
      {activeTab === 'chips' && (
        <ChipsWorkspace
          holdings={holdings}
          colorTheme={colorTheme}
          usdToTwdRate={usdToTwdRate}
          market={currentMarket}
          onMarketChange={setCurrentMarket}
          onOpenOmniInspector={(sym, mkt) =>
            handleOpenOmniInspector(sym, mkt || (inferMarketFromSymbol(sym) as MarketType))
          }
          onOpenAiForce={(sym, mkt) => {
            if (sym) {
              setAiForceTarget({
                symbol: sym,
                market: mkt || (inferMarketFromSymbol(sym) as MarketType),
              });
            }
            setActiveTab('aiforce');
          }}
          onOpenDeepDive={handleOpenDeepDive}
          onQuickTrade={(sym) => {
            if (sym) {
              handleQuickTrade(sym, 'BUY');
            } else {
              handleOpenNewTrade();
            }
          }}
        />
      )}

      {/* 活頁: 💰 股利日誌與被動現金流全景 */}
      {activeTab === 'dividend' && (
        <DividendLogView
          trades={trades}
          holdings={holdings}
          receivableDividends={receivableDividends}
          usdToTwdRate={usdToTwdRate}
          market={currentMarket}
          selectedAccountId={selectedAccountId}
          onSyncCorporateActions={() => handleSyncCorporateActions(true)}
          isSyncingCorporateActions={isCaSyncing}
          onInstantSettleDividend={handleInstantSettleDividend}
        />
      )}

      {/* 活頁: 💰 現金帳本與借貸質押管理中心 */}
      {activeTab === 'cash' && (
        <CashLedgerWorkspace
          accounts={accounts}
          transactions={cashTransactions}
          onSaveTransactions={setCashTransactions}
          loans={loanRecords}
          onSaveLoans={setLoanRecords}
          holdings={holdings}
          quotes={quotes}
          usdToTwdRate={usdToTwdRate}
          trades={trades}
          onUpdateTrade={handleUpdateTrade}
          currentMarket={currentMarket}
          selectedAccountId={selectedAccountId}
        />
      )}

      {/* 活頁 2: 📜 交易歷史明細帳本 */}
      {activeTab === 'ledger' && (
        <TradeHistoryTable
          trades={displayedTrades}
          totalTradesCount={trades.length}
          onResetGlobalFilters={() => {
            setCurrentMarket('ALL');
            setSelectedAccountId('ALL');
          }}
          onDeleteTrade={handleDeleteTrade}
          onRepairTaxAndFee={handleRepairLedgerTaxAndFee}
          onEditTrade={(trade) => {
            setEditingTrade(trade);
            setIsModalOpen(true);
          }}
        />
      )}

      {/* 活頁: 🧠 交易行為心理學與情緒偏誤量化覆盤審查 */}
      {activeTab === 'behavioral' && (
        <BehavioralAuditWorkspace
          trades={trades}
          holdings={holdings}
          averageNAV={summary.combinedTWD.marketValue}
        />
      )}

      {/* 活頁 3: ⚙️ 設定中心 (券商、摩擦分析、外部 API Key、時光機資料庫) */}
      {(activeTab === 'settings' || activeTab === 'friction') && (
        <SettingsWorkspace
          accounts={accounts}
          onSaveAccounts={setAccounts}
          frictionSummary={frictionSummary}
          selectedAccountId={selectedAccountId}
          onSelectAccount={setSelectedAccountId}
          apiKeys={apiKeys}
          onSaveApiKeys={handleSaveApiKeys}
          trades={trades}
          cashTransactions={cashTransactions}
          loanRecords={loanRecords}
          onRepairTaxAndFee={handleRepairLedgerTaxAndFee}
          onDataRestored={loadAllFromDB}
          currentMarket={currentMarket}
          usdRate={usdToTwdRate}
          initialTab={settingsInitialTab}
          taxComplianceStatus={taxComplianceStatus}
        />
      )}
      </Suspense>

      {/* Spec 0251 T12: 全站 12 顆彈窗條件掛載 + React.lazy（未開啟零 chunk 下載） */}
      <Suspense fallback={null}>
      {/* 交易錄入與編輯彈窗 */}
      {isModalOpen && (
      <TradeModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTrade(null);
        }}
        onSaveTrade={handleSaveTrade}
        editingTrade={editingTrade}
        initialSymbol={modalInitialSymbol}
        initialType={modalInitialType}
        initialMarket={currentMarket === 'ALL' ? 'TW' : currentMarket}
        initialAccountId={selectedAccountId === 'ALL' ? undefined : selectedAccountId}
        trades={trades}
        accounts={accounts}
      />
      )}

      {/* 智慧掃描公司行動彈窗 */}
      {isScannerOpen && (
      <CorporateActionScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        trades={trades}
        onApplyActions={handleApplyCorporateActions}
      />
      )}

      {/* 增強型 CSV / JSON 智慧匯入精靈彈窗 */}
      {isEnhancedImportModalOpen && (
      <EnhancedImportModal
        isOpen={isEnhancedImportModalOpen}
        onClose={() => setIsEnhancedImportModalOpen(false)}
        accounts={accounts}
        existingTrades={trades}
        onConfirmImport={handleConfirmEnhancedImport}
      />
      )}

      {/* XIRR 現金流明細與收斂診斷透視彈窗 */}
      {xirrModalState.isOpen && (
      <XirrDetailModal
        isOpen={xirrModalState.isOpen}
        onClose={() => setXirrModalState((prev) => ({ ...prev, isOpen: false }))}
        title={xirrModalState.title}
        subtitle={xirrModalState.subtitle}
        result={xirrModalState.result}
        cashFlows={xirrModalState.cashFlows}
        currency={xirrModalState.currency}
      />
      )}

      {/* 質押維持率極端壓力測試與追繳逆運算模擬器彈窗 */}
      {isMarginStressOpen && (
      <MarginStressModal
        isOpen={isMarginStressOpen}
        onClose={() => setIsMarginStressOpen(false)}
        holdings={holdings}
        loans={loanRecords}
        usdToTwdRate={usdToTwdRate}
      />
      )}

      {/* 跨券商持倉對帳審計與匯入衝突消解器彈窗 */}
      {isReconciliationOpen && (
      <ReconciliationModal
        isOpen={isReconciliationOpen}
        onClose={() => setIsReconciliationOpen(false)}
        holdings={holdings}
        onAddTrade={handleSaveTrade}
        selectedAccountId={selectedAccountId}
        accounts={accounts}
      />
      )}

      {/* 全市場個股全技術指標透視分析彈窗 */}
      {omniModalState.isOpen && (
      <OmniTechnicalInspectorModal
        isOpen={omniModalState.isOpen}
        onClose={() => setOmniModalState((prev) => ({ ...prev, isOpen: false }))}
        initialSymbol={omniModalState.symbol}
        initialMarket={omniModalState.market}
        holdings={holdings}
      />
      )}

      {/* 穿透式財報深度戰情室與防雷鑑識彈窗 */}
      {financialForensicState.isOpen && (
      <FinancialForensicModal
        isOpen={financialForensicState.isOpen}
        onClose={() => setFinancialForensicState((prev) => ({ ...prev, isOpen: false }))}
        symbol={financialForensicState.symbol}
        market={financialForensicState.market}
        companyName={financialForensicState.companyName}
        fmpApiKey={apiKeys.fmpApiKey}
        finmindToken={apiKeys.finmindToken}
      />
      )}

      {/* 全市場個股 7 步深度投研與決策閉環視窗 (Debt #0037 / Spec 0173) */}
      {deepDiveState.isOpen && (
      <EquityDeepDiveModal
        isOpen={deepDiveState.isOpen}
        onClose={() => setDeepDiveState((prev) => ({ ...prev, isOpen: false }))}
        symbol={deepDiveState.symbol}
        market={deepDiveState.market}
        name={deepDiveState.name}
        holdings={holdings}
        input={deepDiveResolvedInput}
      />
      )}
      </Suspense>

      {/* Spec 0253 T04: 零依賴 Cmd/Ctrl+K 全站指令面板 (複用 ModalShell layer="nested") */}
      {isCommandPaletteOpen && (
        <CommandPaletteModal
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          items={commandPaletteItems}
        />
      )}
    </>
  );

  if (uiShellMode === 'v10') {
    return (
      <CarbonAppShell
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        holdingsCount={holdings.length}
        tradesCount={trades.length}
        accountsCount={accounts.length}
        dividendTradesCount={dividendTradesCount}
        receivableDividendsCount={receivableDividends.length}
        cashTransactionsCount={cashTransactions.length}
        totalSavedFriction={frictionSummary?.totalFeeSavedByDiscount}
        currentMarket={currentMarket}
        onSelectMarket={setCurrentMarket}
        accounts={accounts}
        selectedAccountId={selectedAccountId}
        onSelectAccount={setSelectedAccountId}
        usdToTwdRate={usdToTwdRate}
        exchangeRateQuote={exchangeRateQuote}
        colorTheme={colorTheme}
        onToggleColorTheme={handleToggleColorTheme}
        accountingView={accountingView}
        onChangeAccountingView={setAccountingView}
        isPrivacyMasked={isPrivacyMasked}
        onTogglePrivacyMask={() => setIsPrivacyMasked((prev) => !prev)}
        isRefreshing={isRefreshing}
        lastUpdated={lastUpdated}
        marketStatus={marketStatus}
        onRefreshAll={refreshAll}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onOpenTradeModal={handleOpenNewTrade}
        onOpenScannerModal={() => setIsScannerOpen(true)}
        onOpenBrokerAccounts={() => openSettingsDomain('brokers')}
        onOpenFrictionCenter={() => openSettingsDomain('brokers')}
        onExportJSON={handleExportJSON}
        onExportCSV={handleExportCSV}
        onOpenImportModal={() => setIsEnhancedImportModalOpen(true)}
        onNavigateToSettings={() => setActiveTab('settings')}
      >
        {workspaceContent}
      </CarbonAppShell>
    );
  }

  return (
    <div className="app-container" data-ui-shell="v9">
      {/* 頂部導航與功能列 (V9 旁路回退外殼，將於 Wave 3 T12 收縮移除) */}
      <Header
        currentMarket={currentMarket}
        onSelectMarket={setCurrentMarket}
        accounts={accounts}
        selectedAccountId={selectedAccountId}
        onSelectAccount={setSelectedAccountId}
        usdToTwdRate={usdToTwdRate}
        exchangeRateQuote={exchangeRateQuote}
        colorTheme={colorTheme}
        onToggleColorTheme={handleToggleColorTheme}
        accountingView={accountingView}
        onChangeAccountingView={setAccountingView}
        isRefreshing={isRefreshing}
        lastUpdated={lastUpdated}
        marketStatus={marketStatus}
        onRefreshAll={refreshAll}
        onOpenTradeModal={handleOpenNewTrade}
        onOpenScannerModal={() => setIsScannerOpen(true)}
        onOpenBrokerAccounts={() => openSettingsDomain('brokers')}
        onOpenFrictionCenter={() => openSettingsDomain('brokers')}
        onExportJSON={handleExportJSON}
        onExportCSV={handleExportCSV}
        onOpenImportModal={() => setIsEnhancedImportModalOpen(true)}
        onNavigateToSettings={() => setActiveTab('settings')}
      />

      {/* 活頁本標籤導覽列 */}
      <WorkspaceTabs
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        holdingsCount={holdings.length}
        tradesCount={trades.length}
        accountsCount={accounts.length}
        dividendTradesCount={dividendTradesCount}
        receivableDividendsCount={receivableDividends.length}
        cashTransactionsCount={cashTransactions.length}
        totalSavedFriction={frictionSummary?.totalFeeSavedByDiscount}
      />

      {workspaceContent}
    </div>
  );
};
