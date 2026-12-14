import React, { useState, useEffect, useRef } from 'react';
import { resolveDirectionalPalette } from '../../constants/designTokens';
import type { AiForceDashboardReport, MarketBarData } from '../../types/aiForceDashboard';
import type { ColorThemeMode, HoldingPosition, MarketType } from '../../types/stock';
import { inferMarketType, resolveSymbolAndMarket } from './HeaderQueryBar';
import {
  ExportActionItem,
  executeDashboardExportAction,
} from '../../engine/dashboardExportActions';
import {
  QUICK_CHIPS,
  formatMarketChange,
  formatMarketMetric,
  getSystemBadgeConfig,
  searchCandidateSymbols,
} from './header/headerMarketBarUtils';
import type { SystemBadgeConfig, SystemBadgeType } from './header/headerMarketBarUtils';
import { HeaderCommandRow } from './header/HeaderCommandRow';
import { HeaderQuoteHudRow } from './header/HeaderQuoteHudRow';

export type { SystemBadgeType, SystemBadgeConfig };
export {
  formatMarketChange,
  getSystemBadgeConfig,
  formatMarketMetric,
  QUICK_CHIPS,
  searchCandidateSymbols,
};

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
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const exportContainerRef = useRef<HTMLDivElement>(null);
  const exportToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setInputVal(currentSymbol);
  }, [currentSymbol]);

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
        // 降級使用本地備援搜尋
      }
      if (!isCancelled) {
        setSuggestions(searchCandidateSymbols(trimmed));
      }
    }, 30);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [inputVal]);

  const changeMeta = formatMarketChange(data.change, data.changePercent, colorTheme);
  const directionalPalette = resolveDirectionalPalette(
    colorTheme,
    currentMarket ?? (data.currency === 'USD' ? 'US' : 'TW')
  );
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
    executeDashboardExportAction(id, report, showExportToast);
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

  const effectiveCurrentMarket =
    currentMarket ?? (data.currency === 'USD' ? 'US' : inferMarketType(currentSymbol));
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
        gap: '8px',
        padding: '10px 14px',
        background: '#111114',
        borderRadius: '10px',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.05)',
        width: '100%',
        boxSizing: 'border-box',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <HeaderCommandRow
        data={data}
        report={report}
        currentSymbol={currentSymbol}
        currentName={currentName}
        isLoading={isLoading}
        inputVal={inputVal}
        onInputChange={setInputVal}
        suggestions={suggestions}
        isDropdownOpen={isDropdownOpen}
        onDropdownOpenChange={setIsDropdownOpen}
        searchContainerRef={searchContainerRef}
        exportContainerRef={exportContainerRef}
        isExportOpen={isExportOpen}
        onToggleExportOpen={() => setIsExportOpen((prev) => !prev)}
        exportToast={exportToast}
        topHoldingPills={topHoldingPills}
        onSearchSubmit={handleSearchSubmit}
        onSelectSymbol={handleSelectSymbol}
        onExportAction={handleExportAction}
        onOpenDeepDive={onOpenDeepDive}
        onQuickPrompt={onQuickPrompt}
      />
      <HeaderQuoteHudRow
        data={data}
        directionalPalette={directionalPalette}
        resolvedChangeColor={resolvedChangeColor}
        changeArrow={changeArrow}
        changeText={changeMeta.changeText}
        percentText={changeMeta.percentText}
        heldShares={heldShares}
        heldAvgCost={heldAvgCost}
        hasVwapComparison={hasVwapComparison}
        vwapCost={vwapCost}
        vwapDiffPct={vwapDiffPct}
      />
    </div>
  );
};

export default HeaderMarketBar;
