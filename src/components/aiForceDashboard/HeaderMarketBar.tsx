import React, { useState, useEffect } from 'react';
import { resolveDirectionalPalette } from '../../constants/designTokens';
import { MarketBarData } from '../../types/aiForceDashboard';
import { ColorThemeMode, HoldingPosition, MarketType } from '../../types/stock';
import { AlertOctagon, AlertTriangle, Briefcase, ChevronDown, Database, Download, Printer, RefreshCw, Search, Zap } from 'lucide-react';
import { inferMarketType, resolveSymbolAndMarket } from './HeaderQueryBar';
import { searchStockSuggestions } from '../../engine/stockNameResolver';
import { TermTooltip } from '../common/TermTooltip';
import { AiForceDashboardReport } from '../../types/aiForceDashboard';
import { EXPORT_ACTIONS_CONFIG, ExportActionItem } from './HeaderExportBar';
import {
  triggerCsvDownload,
  triggerHtmlDownload,
  triggerPrintPdf,
  triggerAllChartsDownload,
} from '../../engine/exportReportPipeline';
import { triggerDashboardCanvasPngDownload } from '../../engine/dashboardCanvasExporter';
import { getInvestmentMemo } from '../../utils/investmentMemoStorage';

export type SystemBadgeType = 'AI_SCAN' | 'MAIN_FORCE' | 'MARKET_STATUS' | 'VOLATILITY';

export interface SystemBadgeConfig {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  dotAnimate?: boolean;
}

/**
 * 格式化漲跌額與百分比色彩
 */
export function formatMarketChange(
  change?: number,
  changePercent?: number,
  theme: ColorThemeMode = 'taiwan'
): { changeText: string; percentText: string; color: string } {
  if (change === undefined || changePercent === undefined || isNaN(change) || isNaN(changePercent)) {
    return { changeText: '-', percentText: '-', color: '#94a3b8' };
  }


  const isZero = Math.abs(change) < 0.0001;
  if (isZero) {
    return { changeText: '0.00', percentText: '0.00%', color: '#94a3b8' };
  }

  const isPositive = change > 0;
  const changeText = `${isPositive ? '+' : ''}${change.toFixed(2)}`;
  const percentText = `${isPositive ? '+' : ''}${changePercent.toFixed(2)}%`;

  let color: string;
  if (theme === 'taiwan') {
    color = isPositive ? '#ef4444' : '#10b981';
  } else {
    color = isPositive ? '#10b981' : '#ef4444';
  }

  return { changeText, percentText, color };
}

/**
 * 取得系統狀態燈號之配置
 */
export function getSystemBadgeConfig(type: SystemBadgeType, active: boolean = true): SystemBadgeConfig {
  switch (type) {
    case 'AI_SCAN':
      return {
        label: 'AI 智慧掃描',
        color: active ? '#10b981' : '#94a3b8',
        bgColor: active ? 'rgba(16, 185, 129, 0.15)' : 'rgba(100, 116, 139, 0.1)',
        borderColor: active ? 'rgba(16, 185, 129, 0.35)' : 'rgba(100, 116, 139, 0.2)',
        dotAnimate: active,
      };
    case 'MAIN_FORCE':
      return {
        label: '主力行為追蹤',
        color: active ? '#38bdf8' : '#94a3b8',
        bgColor: active ? 'rgba(56, 189, 248, 0.15)' : 'rgba(100, 116, 139, 0.1)',
        borderColor: active ? 'rgba(56, 189, 248, 0.35)' : 'rgba(100, 116, 139, 0.2)',
      };
    case 'MARKET_STATUS':
      return {
        label: '市場即時狀態',
        color: active ? '#818cf8' : '#94a3b8',
        bgColor: active ? 'rgba(129, 140, 248, 0.15)' : 'rgba(100, 116, 139, 0.1)',
        borderColor: active ? 'rgba(129, 140, 248, 0.35)' : 'rgba(100, 116, 139, 0.2)',
      };
    case 'VOLATILITY':
      return {
        label: '波動異常預警',
        color: active ? '#ef4444' : '#94a3b8',
        bgColor: active ? 'rgba(239, 68, 68, 0.15)' : 'rgba(100, 116, 139, 0.1)',
        borderColor: active ? 'rgba(239, 68, 68, 0.35)' : 'rgba(100, 116, 139, 0.2)',
        dotAnimate: active,
      };
  }
}

/**
 * 數值安全格式化
 */
export function formatMarketMetric(val?: number, fractionDigits: number = 0): string {
  if (val === undefined || val === null || isNaN(val)) {
    return '-';
  }
  return val.toLocaleString(undefined, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

/**
 * 核心常駐快速切換標籤 (Spec 0169 Ticket 05)
 */
export const QUICK_CHIPS: Array<{ symbol: string; name: string; market: MarketType }> = [
  { symbol: '0050', name: '元大台灣50', market: 'TW' },
  { symbol: '2330', name: '台積電', market: 'TW' },
  { symbol: '2454', name: '聯發科', market: 'TW' },
  { symbol: 'NVDA', name: '輝達', market: 'US' },
  { symbol: 'AAPL', name: '蘋果', market: 'US' },
];

/**
 * 本地備援模糊搜尋候選標的 (支援代碼與中文名稱)
 */
export function searchCandidateSymbols(
  query: string,
  extraList?: Array<{ symbol: string; name: string; market: MarketType }>
): Array<{ symbol: string; name: string; market: MarketType }> {
  if (!query || query.trim().length === 0) return [];
  const q = query.trim().toLowerCase();
  const dictMatches = searchStockSuggestions(query.trim(), 'ALL', 8).map((item) => ({
    symbol: item.symbol,
    name: item.name,
    market: item.market,
  }));
  const pool = [
    ...dictMatches,
    ...QUICK_CHIPS,
    { symbol: '2317', name: '鴻海', market: 'TW' as const },
    { symbol: '0056', name: '元大高股息', market: 'TW' as const },
    { symbol: '00878', name: '國泰永續高股息', market: 'TW' as const },
    { symbol: '2308', name: '台達電', market: 'TW' as const },
    { symbol: '2382', name: '廣達', market: 'TW' as const },
    { symbol: '2603', name: '長榮', market: 'TW' as const },
    { symbol: 'TSLA', name: '特斯拉', market: 'US' as const },
    { symbol: 'MSFT', name: '微軟', market: 'US' as const },
    ...(extraList || []),
  ];

  const seen = new Set<string>();
  const results: Array<{ symbol: string; name: string; market: MarketType }> = [];
  for (const item of pool) {
    const key = `${item.market}:${item.symbol.toUpperCase()}`;
    if (seen.has(key)) continue;
    if (
      item.symbol.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q)
    ) {
      seen.add(key);
      results.push(item);
    }
  }
  return results.slice(0, 8);
}

export interface HeaderMarketBarProps {
  data: MarketBarData;
  report?: AiForceDashboardReport;
  colorTheme?: ColorThemeMode;
  currentSymbol?: string;
  currentName?: string;
  currentMarket?: MarketType;
  isLoading?: boolean;
  holdings?: HoldingPosition[];
  vwapCost?: number;
  onAnalyze?: (symbol: string, market: MarketType) => void;
  onOpenDeepDive?: () => void;
  onQuickPrompt?: () => void;
}

export const HeaderMarketBar: React.FC<HeaderMarketBarProps> = ({
  data,
  report,
  colorTheme = 'taiwan',
  currentSymbol = '0050',
  currentName = '元大台灣50',
  currentMarket,
  isLoading = false,
  holdings = [],
  vwapCost,
  onAnalyze,
  onOpenDeepDive,
  onQuickPrompt,
}) => {
  const [inputVal, setInputVal] = useState(currentSymbol);
  const [suggestions, setSuggestions] = useState<Array<{ symbol: string; name: string; market: MarketType }>>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const searchContainerRef = React.useRef<HTMLDivElement>(null);
  const exportContainerRef = React.useRef<HTMLDivElement>(null);
  const exportToastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setInputVal(currentSymbol);
  }, [currentSymbol]);

  // 監聽全域點擊事件，點擊外部時關閉下拉選單 (Ticket 05 UX 強化)
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (exportContainerRef.current && !exportContainerRef.current.contains(e.target as Node)) {
        setIsExportOpen(false);
      }
    };

    document.addEventListener('mousedown', handleDocumentClick);
    return () => {
      document.removeEventListener('mousedown', handleDocumentClick);
      if (exportToastTimerRef.current) {
        clearTimeout(exportToastTimerRef.current);
      }
    };
  }, []);

  // 30ms 防抖搜尋下拉補全 (Ticket 05)
  useEffect(() => {
    let isCancelled = false;
    const trimmed = inputVal.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/market/symbols?q=${encodeURIComponent(trimmed)}`);
        if (res.ok && !isCancelled) {
          const list = await res.json();
          if (Array.isArray(list) && list.length > 0) {
            setSuggestions(
              list.slice(0, 8).map((s: any) => ({
                symbol: s.symbol,
                name: s.name,
                market: (s.market as MarketType) || inferMarketType(s.symbol),
              }))
            );
            return;
          }
        }
      } catch {
        // 忽略網路錯誤，降級使用本地備援搜尋
      }

      if (!isCancelled) {
        // 本地模糊匹配
        const fallbackList = searchCandidateSymbols(trimmed);
        setSuggestions(fallbackList);
      }
    }, 30);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [inputVal]);

  const changeMeta = formatMarketChange(data.change, data.changePercent, colorTheme);
  const directionalPalette = resolveDirectionalPalette(colorTheme, currentMarket ?? (data.currency === 'USD' ? 'US' : 'TW'));
  const resolvedChangeColor =
    data.change === undefined || isNaN(data.change) || Math.abs(data.change) < 0.0001
      ? '#82828b'
      : data.change > 0
      ? directionalPalette.upColor
      : directionalPalette.downColor;
  const changeArrow =
    data.change !== undefined && !isNaN(data.change) && Math.abs(data.change) >= 0.0001
      ? data.change > 0
        ? '▲ '
        : '▼ '
      : '';

  const showExportToast = (msg: string) => {
    if (exportToastTimerRef.current) clearTimeout(exportToastTimerRef.current);
    setExportToast(msg);
    exportToastTimerRef.current = setTimeout(() => {
      setExportToast(null);
      exportToastTimerRef.current = null;
    }, 3000);
  };

  const handleExportAction = (id: ExportActionItem['id']) => {
    setIsExportOpen(false);
    if (!report) return;
    switch (id) {
      case 'CSV':
        triggerCsvDownload(report);
        showExportToast('已匯出 CSV');
        break;
      case 'HTML':
        triggerHtmlDownload(report);
        showExportToast('已匯出 HTML 報告');
        break;
      case 'PDF':
        triggerPrintPdf();
        break;
      case 'DASHBOARD_PNG': {
        const memo = getInvestmentMemo(report.symbol);
        Promise.resolve(triggerDashboardCanvasPngDownload(report, memo || undefined)).then((ok) => {
          showExportToast(ok !== false ? '已下載決策快照 PNG' : '快照生成失敗');
        });
        break;
      }
      case 'ALL_CHARTS_PNG':
        showExportToast('打包圖表中...');
        triggerAllChartsDownload(report.symbol).then((count) => {
          showExportToast(count > 0 ? `已匯出 ${count} 張圖表` : '無可匯出圖表');
        });
        break;
    }
  };

  const handleSelectSymbol = (sym: string, mkt: MarketType) => {
    setInputVal(sym);
    setIsDropdownOpen(false);
    onAnalyze?.(sym, mkt);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsDropdownOpen(false);
    if (!onAnalyze) return;
    const resolved = resolveSymbolAndMarket(inputVal);
    if (!resolved.symbol) return;
    setInputVal(resolved.symbol);
    onAnalyze(resolved.symbol, resolved.market);
  };

  // 計算當前標的持倉彙總與前四大持股快速切換膠囊
  const effectiveCurrentMarket = currentMarket ?? (data.currency === 'USD' ? 'US' : inferMarketType(currentSymbol));
  const matchingHoldings = holdings.filter(
    (h) =>
      h.symbol.toUpperCase() === currentSymbol.toUpperCase() &&
      (!h.market || h.market === effectiveCurrentMarket) &&
      h.shares > 0
  );
  const heldShares = matchingHoldings.reduce((sum, h) => sum + h.shares, 0);
  const heldAvgCost =
    heldShares > 0
      ? matchingHoldings.reduce((sum, h) => sum + h.avgCost * h.shares, 0) / heldShares
      : 0;
  const hasVwapComparison = heldShares > 0 && vwapCost !== undefined && vwapCost > 0;
  const vwapDiffPct = hasVwapComparison ? ((heldAvgCost - vwapCost) / vwapCost) * 100 : 0;

  const quickChipSymbols = new Set(QUICK_CHIPS.map((c) => c.symbol.toUpperCase()));
  const topHoldingPills: Array<{ symbol: string; name: string; market: MarketType }> = [];
  const seenHoldingSymbols = new Set<string>();
  for (const h of [...holdings]
    .filter((item) => item.shares > 0)
    .sort((a, b) => (b.marketValue || 0) - (a.marketValue || 0))) {
    const sym = h.symbol.toUpperCase();
    if (quickChipSymbols.has(sym) || seenHoldingSymbols.has(sym)) continue;
    seenHoldingSymbols.add(sym);
    topHoldingPills.push({ symbol: h.symbol, name: h.name, market: h.market });
    if (topHoldingPills.length >= 4) break;
  }

  return (
    <div
      data-testid="war-room-command-bar"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        padding: '12px 16px',
        background: '#111114',
        borderRadius: '10px',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.05)',
        width: '100%',
        boxSizing: 'border-box',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {/* 1. 第一層：單列整合指揮列（搜尋 + 監管警燈 + 湖倉新鮮度 + Prompt 快捷 + 深度投研 + 匯出下拉） */}
      <div
        data-testid="header-market-bar-row1"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          width: '100%',
          paddingBottom: '10px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        {/* 左側：股票代號輸入框、即時下拉提示與分析按鈕 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flexShrink: 0 }}>
          <div ref={searchContainerRef} style={{ position: 'relative' }}>
            <form
              onSubmit={handleSearchSubmit}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: '#18181b',
                padding: '4px 10px 4px 8px',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.14)',
              }}
            >
              <input
                type="text"
                value={inputVal}
                onChange={(e) => {
                  setInputVal(e.target.value);
                  setIsDropdownOpen(true);
                }}
                onFocus={() => setIsDropdownOpen(true)}
                placeholder="代號/中文"
                aria-label="股票代號"
                style={{
                  minWidth: '90px',
                  maxWidth: '140px',
                  width: `${Math.max(6, inputVal.length + 1)}ch`,
                  padding: '0 4px',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#ff7a1a',
                  fontSize: '1.1rem',
                  fontWeight: 800,
                  textAlign: 'center',
                  letterSpacing: '0.5px',
                }}
              />
              <span style={{ fontSize: '1rem', fontWeight: 700, color: '#fafafa', whiteSpace: 'nowrap' }}>
                {currentName}
              </span>
              <button
                type="submit"
                disabled={isLoading}
                style={{
                  padding: '4px 12px',
                  borderRadius: '6px',
                  background: '#ff7a1a',
                  border: 'none',
                  color: '#09090b',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  cursor: isLoading ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  flexShrink: 0,
                }}
              >
                {isLoading ? <RefreshCw size={12} /> : <span>分析</span>}
              </button>
            </form>

            {/* 即時搜尋下拉補全卡片 (Ticket 05) */}
            {isDropdownOpen && suggestions.length > 0 && (
              <div
                data-testid="search-autocomplete-dropdown"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 4px)',
                  left: 0,
                  width: '280px',
                  background: '#18181b',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  borderRadius: '8px',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.6)',
                  zIndex: 50,
                  overflow: 'hidden',
                }}
              >
                {suggestions.map((item) => (
                  <div
                    key={`${item.market}-${item.symbol}`}
                    data-testid={`suggestion-item-${item.symbol}`}
                    onClick={() => handleSelectSymbol(item.symbol, item.market)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      cursor: 'pointer',
                      borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background = 'rgba(255, 122, 26, 0.14)';
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = 'transparent';
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ color: '#ff7a1a', fontWeight: 800, fontSize: '0.9rem' }}>
                        {item.symbol}
                      </span>
                      <span style={{ color: '#fafafa', fontSize: '0.85rem' }}>{item.name}</span>
                    </div>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        padding: '1px 5px',
                        borderRadius: '4px',
                        background: item.market === 'US' ? 'rgba(16, 185, 129, 0.16)' : 'rgba(255, 255, 255, 0.08)',
                        color: item.market === 'US' ? '#34d399' : '#a1a1aa',
                      }}
                    >
                      {item.market}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 處置/注意股票動態警示徽章 */}
          {data.marketStatusTag === 'DISPOSITION' && (
            <span
              data-testid="market-disposition-badge"
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                background: 'rgba(244, 63, 94, 0.16)',
                color: '#fb7185',
                border: '1px solid rgba(244, 63, 94, 0.45)',
                fontSize: '0.75rem',
                fontWeight: 800,
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <AlertOctagon size={13} />
              <span>處置股票 (分盤撮合)</span>
            </span>
          )}
          {data.marketStatusTag === 'ATTENTION' && (
            <span
              data-testid="market-attention-badge"
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                background: 'rgba(245, 158, 11, 0.16)',
                color: '#fbbf24',
                border: '1px solid rgba(245, 158, 11, 0.45)',
                fontSize: '0.75rem',
                fontWeight: 800,
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <AlertTriangle size={13} />
              <span>注意股票</span>
            </span>
          )}
        </div>

        {/* 右側：單一湖倉新鮮度膠囊 + 快捷 Prompt + 7 步深度投研 + 匯出下拉 (Spec 0254 T3) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span
            data-testid="lakehouse-freshness-pill"
            title={data.dataRangeText || data.dataSourceText}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: '6px',
              background: '#18181b',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              fontSize: '0.75rem',
              color: '#a1a1aa',
              fontWeight: 600,
            }}
          >
            <Database size={12} color={data.statusBadges.aiScanActive ? '#10b981' : '#82828b'} />
            <span>湖倉 {data.latestTradingDate || '--'}</span>
          </span>

          {onQuickPrompt && (
            <button
              type="button"
              data-testid="btn-quick-prompt"
              onClick={onQuickPrompt}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 10px',
                borderRadius: '6px',
                background: '#18181b',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                color: '#fafafa',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
              title="展開並定位至外聯 AI 戰情提示詞中樞"
            >
              <Zap size={12} color="#ff7a1a" />
              <span>戰情 Prompt</span>
            </button>
          )}

          {onOpenDeepDive && (
            <button
              type="button"
              data-testid="export-btn-deep-dive"
              onClick={onOpenDeepDive}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 10px',
                borderRadius: '6px',
                border: '1px solid rgba(255, 122, 26, 0.45)',
                background: 'rgba(255, 122, 26, 0.14)',
                color: '#ff7a1a',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
              title="開啟全市場個股 7 步深度投研與決策閉環視窗"
            >
              <Search size={12} />
              <span>7步深度投研</span>
            </button>
          )}

          {report && (
            <div ref={exportContainerRef} style={{ position: 'relative' }}>
              <button
                type="button"
                data-testid="btn-export-dropdown"
                onClick={() => setIsExportOpen((prev) => !prev)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '5px 10px',
                  borderRadius: '6px',
                  background: '#18181b',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  color: '#a1a1aa',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Download size={12} />
                <span>匯出</span>
                <ChevronDown size={12} />
              </button>
              {isExportOpen && (
                <div
                  data-testid="export-dropdown-menu"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    right: 0,
                    minWidth: '180px',
                    background: '#18181b',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    borderRadius: '8px',
                    boxShadow: '0 10px 28px rgba(0, 0, 0, 0.65)',
                    zIndex: 60,
                    padding: '4px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  {EXPORT_ACTIONS_CONFIG.map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      data-testid={`export-btn-${act.id}`}
                      onClick={() => handleExportAction(act.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        width: '100%',
                        textAlign: 'left',
                        padding: '7px 10px',
                        borderRadius: '6px',
                        border: 'none',
                        background: 'transparent',
                        color: '#fafafa',
                        fontSize: '0.75rem',
                        fontWeight: 500,
                        cursor: 'pointer',
                      }}
                    >
                      {act.icon === 'printer' ? <Printer size={12} color="#a1a1aa" /> : <Download size={12} color="#a1a1aa" />}
                      <span>{act.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {exportToast && (
            <span
              style={{
                fontSize: '0.75rem',
                color: '#ff7a1a',
                background: 'rgba(255, 122, 26, 0.12)',
                padding: '3px 8px',
                borderRadius: '4px',
                border: '1px solid rgba(255, 122, 26, 0.35)',
              }}
            >
              {exportToast}
            </span>
          )}
        </div>
      </div>

      {/* 2. 第二層：寬幅即時行情大面板 (Noir Keynote 精準數據列) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          width: '100%',
          fontSize: '0.85rem',
          paddingTop: '2px',
        }}
      >
        {/* 今日收盤價 / 前日收盤價 */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <TermTooltip termId="closePrice">
              <span style={{ fontSize: '0.75rem', color: '#82828b' }}>
                {data.isSettled === false ? '前日收盤價' : '今日收盤價'}
              </span>
            </TermTooltip>
            {data.isSettled === false && (
              <span
                data-testid="market-unsettled-badge"
                style={{
                  fontSize: '0.75rem',
                  padding: '1px 6px',
                  borderRadius: '4px',
                  background: 'rgba(245, 158, 11, 0.16)',
                  color: '#fbbf24',
                  border: '1px solid rgba(245, 158, 11, 0.4)',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                }}
                title={data.settlementReason || '市場尚未收盤結算，以確定之前日收盤數據為準'}
              >
                <AlertTriangle size={10} />
                <span>盤中未結算</span>
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fafafa' }}>
              {formatMarketMetric(data.currentPrice, 2)}
            </span>
            {data.currency && (
              <span
                data-testid="market-currency-badge"
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: '#a1a1aa',
                  background: '#18181b',
                  padding: '1px 5px',
                  borderRadius: '4px',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                }}
              >
                {data.currency}
              </span>
            )}
            {data.isSettled === false && data.intradayQuote && (
              <span
                data-testid="market-intraday-reference"
                style={{
                  fontSize: '0.75rem',
                  color: '#a1a1aa',
                  background: '#18181b',
                  padding: '1px 6px',
                  borderRadius: '4px',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                }}
                title="盤中即時行情參考，不參與歷史量化模型運算"
              >
                盤中即時:{' '}
                {(() => {
                  const intradayColor =
                    data.intradayQuote.change > 0
                      ? directionalPalette.upColor
                      : data.intradayQuote.change < 0
                      ? directionalPalette.downColor
                      : directionalPalette.neutralColor;
                  return (
                    <span style={{ color: intradayColor, fontWeight: 700 }}>
                      {formatMarketMetric(data.intradayQuote.price, 2)} (
                      {Number.isFinite(data.intradayQuote.changePercent)
                        ? `${data.intradayQuote.changePercent >= 0 ? '+' : ''}${data.intradayQuote.changePercent.toFixed(2)}%`
                        : '-'}
                      )
                    </span>
                  );
                })()}
              </span>
            )}
          </div>
        </div>

        {/* 今日漲跌 */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <TermTooltip termId="closePrice">
            <span style={{ fontSize: '0.75rem', color: '#82828b' }}>
              {data.isSettled === false ? '前日漲跌' : '今日漲跌'}
            </span>
          </TermTooltip>
          <span style={{ fontSize: '1.15rem', fontWeight: 800, color: resolvedChangeColor }}>
            {changeArrow}{changeMeta.changeText}
          </span>
        </div>

        {/* 今日漲幅 */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <TermTooltip termId="closePrice">
            <span style={{ fontSize: '0.75rem', color: '#82828b' }}>
              {data.isSettled === false ? '前日漲幅' : '今日漲幅'}
            </span>
          </TermTooltip>
          <span style={{ fontSize: '1.15rem', fontWeight: 800, color: resolvedChangeColor }}>
            {changeArrow}{changeMeta.percentText}
          </span>
        </div>

        <div style={{ width: '1px', height: '26px', background: 'rgba(255,255,255,0.08)' }} />

        {/* 成交量 (張/股) */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <TermTooltip termId="volumeShares">
            <span style={{ fontSize: '0.75rem', color: '#82828b' }}>
              {data.isSettled === false
                ? `前日成交量(${data.volumeUnit ?? (data.currency === 'USD' ? '股' : '張')})`
                : `成交量(${data.volumeUnit ?? (data.currency === 'USD' ? '股' : '張')})`}
            </span>
          </TermTooltip>
          <span style={{ fontSize: '1.02rem', fontWeight: 700, color: '#fafafa' }}>
            {formatMarketMetric(data.volumeShares, 0)}
          </span>
        </div>

        {/* 成交筆數 */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <TermTooltip termId="transactionCount">
            <span style={{ fontSize: '0.75rem', color: '#82828b' }}>
              {data.isSettled === false ? '前日筆數' : '成交筆數'}
            </span>
          </TermTooltip>
          <span style={{ fontSize: '1.02rem', fontWeight: 700, color: '#a1a1aa' }}>
            {formatMarketMetric(data.transactionCount, 0)}
          </span>
        </div>

        {/* 開盤 / 最高 / 最低 */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <TermTooltip termId="openPrice">
            <span style={{ fontSize: '0.75rem', color: '#82828b' }}>開盤</span>
          </TermTooltip>
          <span style={{ fontSize: '0.98rem', fontWeight: 700, color: '#fafafa' }}>
            {formatMarketMetric(data.openPrice, 2)}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <TermTooltip termId="highPrice">
            <span style={{ fontSize: '0.75rem', color: '#82828b' }}>最高</span>
          </TermTooltip>
          <span style={{ fontSize: '0.98rem', fontWeight: 700, color: directionalPalette.upLightColor }}>
            {formatMarketMetric(data.highPrice, 2)}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <TermTooltip termId="lowPrice">
            <span style={{ fontSize: '0.75rem', color: '#82828b' }}>最低</span>
          </TermTooltip>
          <span style={{ fontSize: '0.98rem', fontWeight: 700, color: directionalPalette.downLightColor }}>
            {formatMarketMetric(data.lowPrice, 2)}
          </span>
        </div>

        <div style={{ width: '1px', height: '26px', background: 'rgba(255,255,255,0.08)' }} />

        {/* 最新交易日 */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <span style={{ fontSize: '0.75rem', color: '#82828b' }}>
            {data.isSettled === false ? '定錨基準日' : '最新交易日'}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span
              style={{
                fontSize: '0.88rem',
                fontWeight: 600,
                color: data.isSettled === false ? '#fbbf24' : '#a1a1aa',
              }}
            >
              {data.latestTradingDate}
            </span>
            {data.isSettled === false && (
              <span style={{ fontSize: '0.75rem', color: '#f59e0b', fontWeight: 700 }}>
                [前日收盤]
              </span>
            )}
          </div>
        </div>

        {/* 資料筆數 */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <span style={{ fontSize: '0.75rem', color: '#82828b' }}>資料筆數</span>
          <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#fafafa' }}>
            {data.dataPointsCount} 日
          </span>
        </div>
      </div>

      {/* 3. 第三層：快速切換膠囊 (QUICK_CHIPS + 庫存前大持股) 與 Portfolio Position HUD */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          paddingTop: '8px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {QUICK_CHIPS.map((chip) => {
            const isActive = chip.symbol.toUpperCase() === currentSymbol.toUpperCase();
            return (
              <button
                key={`quick-${chip.symbol}`}
                type="button"
                onClick={() => handleSelectSymbol(chip.symbol, chip.market)}
                style={{
                  padding: '3px 9px',
                  borderRadius: '6px',
                  border: isActive
                    ? '1px solid rgba(255, 122, 26, 0.5)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
                  background: isActive ? 'rgba(255, 122, 26, 0.14)' : '#18181b',
                  color: isActive ? '#ff7a1a' : '#a1a1aa',
                  fontSize: '0.75rem',
                  fontWeight: isActive ? 700 : 500,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <span>{chip.symbol}</span>
                <span style={{ color: isActive ? '#fafafa' : '#82828b' }}>{chip.name}</span>
              </button>
            );
          })}
          {topHoldingPills.map((pill) => {
            const isActive = pill.symbol.toUpperCase() === currentSymbol.toUpperCase();
            return (
              <button
                key={`holding-${pill.symbol}`}
                type="button"
                onClick={() => handleSelectSymbol(pill.symbol, pill.market)}
                style={{
                  padding: '3px 9px',
                  borderRadius: '6px',
                  border: isActive
                    ? '1px solid rgba(16, 185, 129, 0.5)'
                    : '1px solid rgba(16, 185, 129, 0.2)',
                  background: isActive ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.06)',
                  color: isActive ? '#34d399' : '#6ee7b7',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <Briefcase size={11} />
                <span>{pill.symbol}</span>
                <span style={{ opacity: 0.8 }}>{pill.name}</span>
              </button>
            );
          })}
        </div>

        {/* Portfolio Position HUD 膠囊：當持有當前標的時顯示股數與均價 vs VWAP 對比 */}
        {heldShares > 0 && (
          <div
            data-testid="portfolio-position-hud"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              padding: '4px 10px',
              borderRadius: '7px',
              background: '#18181b',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              fontSize: '0.75rem',
              color: '#fafafa',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#34d399', fontWeight: 700 }}>
              <Briefcase size={12} />
              <span>持倉 {heldShares.toLocaleString()} 股</span>
            </span>
            <span style={{ color: '#82828b' }}>
              均價 <strong style={{ color: '#fafafa' }}>{heldAvgCost.toFixed(2)}</strong>
            </span>
            {hasVwapComparison && (
              <span style={{ color: vwapDiffPct <= 0 ? '#34d399' : '#fbbf24', fontWeight: 600 }}>
                vs VWAP {vwapCost.toFixed(2)} ({vwapDiffPct >= 0 ? '+' : ''}
                {vwapDiffPct.toFixed(1)}%)
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default HeaderMarketBar;
