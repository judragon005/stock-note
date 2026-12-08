import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Brain,
  Building2,
  Coins,
  Compass,
  Database,
  DollarSign,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  Flame,
  History,
  Menu,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart,
  Plus,
  RefreshCw,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import '../../styles/noir-shell.css';
import type {
  AccountingView,
  BrokerAccount,
  ColorThemeMode,
  ExchangeRateQuote,
  MarketType,
} from '../../types/stock';
import type { WorkspaceTabKey } from '../WorkspaceTabs';
import {
  formatQuoteUpdateTime,
  getColorThemeLabel,
  getColorThemeTooltip,
} from '../Header';
import { MarketSyncStatusBadge } from '../MarketSyncStatusBadge';
import { RealtimeMarketClock } from '../RealtimeMarketClock';
import { hasActiveOverlay } from '../common/ModalShell';
import { resolveDirectionalPalette } from '../../constants/designTokens';
import {
  WORKSPACE_NAV_CLUSTERS,
  findWorkspaceNavItem,
  normalizeWorkspaceTabKey,
  type ActionSurfaceId,
  type ActiveWorkspaceTabKey,
} from './actionSurfaceLedger';
import {
  persistRailCollapsed,
  resolveInitialRailCollapsed,
} from './shellPreferences';

const WORKSPACE_ICON_MAP: Record<ActiveWorkspaceTabKey, React.ReactNode> = {
  portfolio: <PieChart size={16} aria-hidden={true} />,
  aiforce: <Sparkles size={16} aria-hidden={true} />,
  warroom: <Compass size={16} aria-hidden={true} />,
  musclebooker: <Flame size={16} aria-hidden={true} />,
  analysis: <BarChart3 size={16} aria-hidden={true} />,
  zavy: <ShieldCheck size={16} aria-hidden={true} />,
  chips: <Activity size={16} aria-hidden={true} />,
  growth: <TrendingUp size={16} aria-hidden={true} />,
  behavioral: <Brain size={16} aria-hidden={true} />,
  dividend: <Coins size={16} aria-hidden={true} />,
  cash: <Wallet size={16} aria-hidden={true} />,
  fire: <TrendingUp size={16} aria-hidden={true} />,
  ledger: <History size={16} aria-hidden={true} />,
  settings: <Settings size={16} aria-hidden={true} />,
};

export interface OverflowActionMenuItem {
  id: ActionSurfaceId;
  label: string;
  separatorBefore?: boolean;
  onSelect: () => void;
}

export function buildOverflowActionItems(params: {
  isPrivacyMasked: boolean;
  onTogglePrivacyMask: () => void;
  onOpenScannerModal: () => void;
  onOpenImportModal: () => void;
  onExportJSON: () => void;
  onExportCSV: () => void;
  onOpenBrokerAccounts: () => void;
  onOpenFrictionCenter: () => void;
}): OverflowActionMenuItem[] {
  return [
    {
      id: 'privacy-mask',
      label: params.isPrivacyMasked ? '關閉隱私遮罩' : '開啟隱私遮罩',
      onSelect: params.onTogglePrivacyMask,
    },
    {
      id: 'scanner',
      label: '智慧掃描公司行動',
      onSelect: params.onOpenScannerModal,
    },
    {
      id: 'import',
      label: '智慧匯入 (CSV / JSON)',
      separatorBefore: true,
      onSelect: params.onOpenImportModal,
    },
    {
      id: 'export-json',
      label: '匯出全態 JSON 備份',
      onSelect: params.onExportJSON,
    },
    {
      id: 'export-csv',
      label: '匯出 CSV 試算表',
      onSelect: params.onExportCSV,
    },
    {
      id: 'nav-brokers',
      label: '券商帳戶與費率設定',
      separatorBefore: true,
      onSelect: params.onOpenBrokerAccounts,
    },
    {
      id: 'nav-friction',
      label: '交易摩擦與稅務合規',
      onSelect: params.onOpenFrictionCenter,
    },
  ];
}

export interface CarbonAppShellProps {
  activeTab: WorkspaceTabKey;
  onChangeTab: (tab: WorkspaceTabKey) => void;
  holdingsCount: number;
  tradesCount: number;
  accountsCount: number;
  dividendTradesCount?: number;
  receivableDividendsCount?: number;
  cashTransactionsCount?: number;
  totalSavedFriction?: number;
  currentMarket: 'ALL' | MarketType;
  onSelectMarket: (market: 'ALL' | MarketType) => void;
  accounts: BrokerAccount[];
  selectedAccountId: string;
  onSelectAccount: (id: string) => void;
  usdToTwdRate: number;
  exchangeRateQuote?: ExchangeRateQuote;
  colorTheme: ColorThemeMode;
  onToggleColorTheme: () => void;
  accountingView: AccountingView;
  onChangeAccountingView: (view: AccountingView) => void;
  isPrivacyMasked: boolean;
  onTogglePrivacyMask: () => void;
  isRefreshing: boolean;
  lastUpdated: number | null;
  marketStatus?: { isTWOpen: boolean; isUSOpen: boolean; isAnyOpen: boolean };
  onRefreshAll: () => void;
  onOpenCommandPalette: () => void;
  onOpenTradeModal: () => void;
  onOpenScannerModal: () => void;
  onExportJSON: () => void;
  onExportCSV: () => void;
  onOpenImportModal: () => void;
  onNavigateToSettings: () => void;
  onOpenBrokerAccounts: () => void;
  onOpenFrictionCenter: () => void;
  children: React.ReactNode;
}

export const CarbonAppShell: React.FC<CarbonAppShellProps> = ({
  activeTab,
  onChangeTab,
  holdingsCount,
  tradesCount,
  accountsCount,
  dividendTradesCount = 0,
  receivableDividendsCount = 0,
  cashTransactionsCount = 0,
  totalSavedFriction = 0,
  currentMarket,
  onSelectMarket,
  accounts,
  selectedAccountId,
  onSelectAccount,
  usdToTwdRate,
  exchangeRateQuote,
  colorTheme,
  onToggleColorTheme,
  accountingView,
  onChangeAccountingView,
  isPrivacyMasked,
  onTogglePrivacyMask,
  isRefreshing,
  lastUpdated,
  marketStatus,
  onRefreshAll,
  onOpenCommandPalette,
  onOpenTradeModal,
  onOpenScannerModal,
  onExportJSON,
  onExportCSV,
  onOpenImportModal,
  onNavigateToSettings,
  onOpenBrokerAccounts,
  onOpenFrictionCenter,
  children,
}) => {
  const [railCollapsed, setRailCollapsed] = useState<boolean>(() => resolveInitialRailCollapsed());
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const overflowRef = useRef<HTMLDivElement | null>(null);

  // 行動版展開抽屜時永遠顯示完整文字與徽章，不受桌機折疊記憶影響
  const isIconOnly = railCollapsed && !mobileDrawerOpen;

  const normalizedActiveTab = normalizeWorkspaceTabKey(activeTab);
  const activeNavItem = findWorkspaceNavItem(activeTab);

  useEffect(() => {
    if ((!overflowOpen && !mobileDrawerOpen) || typeof document === 'undefined') return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (overflowOpen && overflowRef.current && !overflowRef.current.contains(e.target as Node)) {
        setOverflowOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (hasActiveOverlay()) return;
      if (overflowOpen) setOverflowOpen(false);
      if (mobileDrawerOpen) setMobileDrawerOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [overflowOpen, mobileDrawerOpen]);

  const handleToggleCollapse = () => {
    setRailCollapsed((prev) => {
      const next = !prev;
      persistRailCollapsed(next);
      return next;
    });
  };

  const getTabBadge = (key: ActiveWorkspaceTabKey): { text?: string; signal?: boolean } => {
    switch (key) {
      case 'portfolio':
        return { text: String(holdingsCount) };
      case 'dividend':
        return receivableDividendsCount > 0
          ? { text: `${receivableDividendsCount}待`, signal: true }
          : dividendTradesCount > 0
            ? { text: String(dividendTradesCount) }
            : {};
      case 'cash':
        return cashTransactionsCount > 0 ? { text: String(cashTransactionsCount) } : {};
      case 'ledger':
        return { text: String(tradesCount) };
      case 'settings':
        return totalSavedFriction > 0
          ? { text: `${accountsCount}帳` }
          : { text: String(accountsCount) };
      default:
        return {};
    }
  };

  const isAnyOpen = Boolean(marketStatus?.isTWOpen || marketStatus?.isUSOpen);
  const marketStatusLabel = marketStatus?.isTWOpen
    ? '台股盤中'
    : marketStatus?.isUSOpen
      ? '美股盤中'
      : '休市中';

  const fxStatusTag =
    exchangeRateQuote?.status === 'PREVIOUS_CLOSE'
      ? '昨收'
      : exchangeRateQuote?.status === 'CACHED'
        ? '快取'
        : null;

  const polarityDotColor = resolveDirectionalPalette(colorTheme).upColor;

  const overflowItems = buildOverflowActionItems({
    isPrivacyMasked,
    onTogglePrivacyMask,
    onOpenScannerModal,
    onOpenImportModal,
    onExportJSON,
    onExportCSV,
    onOpenBrokerAccounts,
    onOpenFrictionCenter,
  });

  const renderOverflowIcon = (id: ActionSurfaceId) => {
    switch (id) {
      case 'privacy-mask':
        return isPrivacyMasked ? <EyeOff size={14} aria-hidden={true} /> : <Eye size={14} aria-hidden={true} />;
      case 'scanner':
        return <Sparkles size={14} aria-hidden={true} />;
      case 'import':
        return <Upload size={14} aria-hidden={true} />;
      case 'export-json':
        return <FileJson size={14} aria-hidden={true} />;
      case 'export-csv':
        return <FileSpreadsheet size={14} aria-hidden={true} />;
      case 'nav-brokers':
        return <Building2 size={14} aria-hidden={true} />;
      case 'nav-friction':
        return <Scale size={14} aria-hidden={true} />;
      default:
        return null;
    }
  };

  return (
    <div className="noir-shell" data-ui-shell="v10">
      {mobileDrawerOpen && (
        <div
          className="noir-drawer-scrim"
          aria-hidden="true"
          onClick={() => setMobileDrawerOpen(false)}
        />
      )}

      {/* Left Collapsible Carbon Rail */}
      <aside
        className={`noir-rail${isIconOnly ? ' noir-rail--collapsed' : ''}${
          mobileDrawerOpen ? ' noir-rail--mobile-open' : ''
        }`}
        aria-label="全站工作區導覽"
      >
        <div>
          <div className="noir-rail__brand">
            {!isIconOnly && (
              <div className="noir-rail__brand-left">
                <span className="noir-rail__logo">V10</span>
                <span className="noir-rail__title">股市戰情室 V10</span>
              </div>
            )}
            <button
              type="button"
              className="noir-rail__collapse-btn"
              onClick={handleToggleCollapse}
              title={isIconOnly ? '展開側邊欄' : '收合側邊欄'}
              aria-label={isIconOnly ? '展開側邊欄' : '收合側邊欄'}
              data-testid="noir-rail-collapse-btn"
            >
              {isIconOnly ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
          </div>
        </div>

        <nav className="noir-rail__nav" aria-label="14 大工作區群組">
          {WORKSPACE_NAV_CLUSTERS.map((cluster) => (
            <div key={cluster.id}>
              {!isIconOnly && <div className="noir-rail__cluster-title">{cluster.label}</div>}
              <ul className="noir-rail__list">
                {cluster.items.map((item) => {
                  const isActive = normalizedActiveTab === item.key;
                  const badge = getTabBadge(item.key);
                  const tooltip = badge.text ? `${item.label} (${badge.text})` : item.label;
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        className={`noir-rail__item${isActive ? ' noir-rail__item--active' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        title={tooltip}
                        data-testid={`noir-nav-${item.key}`}
                        onClick={() => {
                          onChangeTab(item.key);
                          setMobileDrawerOpen(false);
                        }}
                      >
                        <span className="noir-rail__item-main">
                          <span className="noir-rail__item-icon">{WORKSPACE_ICON_MAP[item.key]}</span>
                          {!isIconOnly && (
                            <span className="noir-rail__item-label">{item.label}</span>
                          )}
                        </span>
                        {!isIconOnly && badge.text && (
                          <span
                            className={`noir-rail__badge${
                              badge.signal ? ' noir-rail__badge--signal' : ''
                            }`}
                          >
                            {badge.text}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="noir-rail__footer">
          <div data-action-surface="lakehouse-sync">
            {isIconOnly ? (
              <button
                type="button"
                className="noir-rail__collapse-btn"
                onClick={onNavigateToSettings}
                title="檢視 SQLite 湖倉同步狀態"
                aria-label="檢視 SQLite 湖倉同步狀態"
              >
                <Database size={15} aria-hidden={true} />
              </button>
            ) : (
              <MarketSyncStatusBadge onNavigateToSettings={onNavigateToSettings} />
            )}
          </div>
          <div className="noir-rail__clock-row" data-action-surface="market-clock">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span
                className={`noir-rail__status-dot${isAnyOpen ? ' noir-rail__status-dot--live' : ''}`}
              />
              {!isIconOnly && <span>{marketStatusLabel}</span>}
            </span>
            {!isIconOnly && <RealtimeMarketClock />}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="noir-main">
        {/* 48px Top Telemetry Bar */}
        <header className="noir-topbar" data-testid="noir-topbar">
          <div className="noir-topbar__group">
            <button
              type="button"
              className="noir-topbar__chip noir-mobile-toggle"
              onClick={() => setMobileDrawerOpen((v) => !v)}
              aria-expanded={mobileDrawerOpen}
              aria-label="切換行動端選單"
            >
              {mobileDrawerOpen ? <X size={15} /> : <Menu size={15} />}
            </button>

            <div className="noir-topbar__crumb">
              {activeNavItem && (
                <>
                  <span className="noir-topbar__crumb-cluster">{activeNavItem.clusterLabel}</span>
                  <span className="noir-topbar__crumb-cluster">/</span>
                  <span>{activeNavItem.label}</span>
                </>
              )}
            </div>

            <span className="noir-topbar__divider" aria-hidden="true" />

            {/* Market Filter (Homomorphic Context Closure) */}
            <div
              className="noir-segmented"
              role="group"
              aria-label="市場同態篩選"
              data-action-surface="market-filter"
            >
              {(['ALL', 'TW', 'US'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={currentMarket === m}
                  className={`noir-segmented__btn${
                    currentMarket === m ? ' noir-segmented__btn--active' : ''
                  }`}
                  onClick={() => onSelectMarket(m)}
                >
                  {m === 'ALL' ? '全部' : m === 'TW' ? '台股' : '美股'}
                </button>
              ))}
            </div>

            {/* Broker Account Selector */}
            <div className="noir-topbar__select-wrap" data-action-surface="account-filter">
              <Building2 size={13} color="var(--text-muted)" aria-hidden={true} />
              <select
                aria-label="券商帳戶篩選"
                className="noir-topbar__select"
                value={selectedAccountId}
                onChange={(e) => onSelectAccount(e.target.value)}
              >
                <option value="ALL">全部帳戶合併</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    [{acc.market}] {acc.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Accounting View Mode Toggle */}
            <div
              className="noir-segmented"
              role="group"
              aria-label="會計口徑切換"
              data-action-surface="accounting-view"
            >
              <button
                type="button"
                aria-pressed={accountingView === 'BROKER'}
                className={`noir-segmented__btn${
                  accountingView === 'BROKER' ? ' noir-segmented__btn--active' : ''
                }`}
                onClick={() => onChangeAccountingView('BROKER')}
                title="券商核帳模式（淨變現清算值）"
              >
                券商核帳
              </button>
              <button
                type="button"
                aria-pressed={accountingView === 'TOTAL_RETURN'}
                className={`noir-segmented__btn${
                  accountingView === 'TOTAL_RETURN' ? ' noir-segmented__btn--active' : ''
                }`}
                onClick={() => onChangeAccountingView('TOTAL_RETURN')}
                title="總報酬模式（含息複利）"
              >
                總報酬
              </button>
            </div>
          </div>

          <div className="noir-topbar__group">
            {/* Cmd/Ctrl+K Trigger */}
            <button
              type="button"
              className="noir-topbar__chip"
              onClick={onOpenCommandPalette}
              data-action-surface="command-palette"
              data-testid="noir-cmdk-trigger"
              title="開啟全站快速搜尋指令面板 (Cmd/Ctrl + K)"
            >
              <Search size={13} aria-hidden={true} />
              <span>快速搜尋</span>
              <kbd className="noir-topbar__kbd">⌘K</kbd>
            </button>

            {/* Live Quote Refresh + Last Updated */}
            <button
              type="button"
              className="noir-topbar__chip"
              onClick={onRefreshAll}
              disabled={isRefreshing}
              data-action-surface="refresh-quotes"
              title="一鍵更新全場有效持股市價"
            >
              <RefreshCw size={13} className={isRefreshing ? 'spin-animation' : ''} aria-hidden={true} />
              <span>{isRefreshing ? '更新中' : '更新市價'}</span>
              <span
                className="mono"
                data-testid="quote-last-updated"
                data-action-surface="quote-timestamp"
                style={{ color: 'var(--text-muted)' }}
              >
                {lastUpdated ? formatQuoteUpdateTime(lastUpdated) : '--:--:--'}
              </span>
            </button>

            {/* USD/TWD Rate Telemetry */}
            <div
              className="noir-topbar__chip noir-topbar__chip--static mono"
              data-action-surface="fx-rate"
              title={`USD/TWD 匯率：${usdToTwdRate > 0 ? usdToTwdRate.toFixed(2) : '32.50'}`}
            >
              <DollarSign size={13} color="var(--text-muted)" aria-hidden={true} />
              <span>USD/TWD</span>
              <strong style={{ color: 'var(--text-primary)' }}>
                {usdToTwdRate > 0 ? usdToTwdRate.toFixed(2) : '32.50'}
              </strong>
              {fxStatusTag && (
                <span style={{ color: 'var(--text-muted)' }}>{fxStatusTag}</span>
              )}
            </div>

            {/* Color Polarity Toggle */}
            <button
              type="button"
              className="noir-topbar__chip"
              onClick={onToggleColorTheme}
              title={getColorThemeTooltip(colorTheme)}
              data-action-surface="color-theme"
            >
              <span
                className="noir-topbar__polarity-dot"
                style={{ backgroundColor: polarityDotColor }}
                aria-hidden="true"
              />
              <span>{getColorThemeLabel(colorTheme)}</span>
            </button>

            {/* Overflow Operations Drawer (Lossless Secondary Actions) */}
            <div className="noir-overflow" ref={overflowRef}>
              <button
                type="button"
                className="noir-topbar__chip"
                onClick={() => setOverflowOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={overflowOpen}
                aria-label="更多帳務與系統作業"
                data-testid="noir-overflow-toggle"
              >
                <MoreHorizontal size={15} aria-hidden={true} />
              </button>

              {overflowOpen && (
                <div className="noir-overflow__menu" role="menu" data-testid="topbar-actions-menu">
                  {overflowItems.map((item) => (
                    <React.Fragment key={item.id}>
                      {item.separatorBefore && <div className="noir-overflow__sep" />}
                      <button
                        type="button"
                        role="menuitem"
                        className="noir-overflow__item"
                        data-action-surface={item.id}
                        onClick={() => {
                          item.onSelect();
                          setOverflowOpen(false);
                        }}
                      >
                        <span className="noir-overflow__item-left">
                          {renderOverflowIcon(item.id)}
                          <span>{item.label}</span>
                        </span>
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>

            {/* Primary Signal Orange CTA */}
            <button
              type="button"
              className="noir-topbar__cta"
              onClick={onOpenTradeModal}
              data-action-surface="new-trade"
            >
              <Plus size={14} aria-hidden={true} />
              <span>新增交易</span>
            </button>
          </div>
        </header>

        <main className="noir-canvas">{children}</main>
      </div>
    </div>
  );
};
