import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Briefcase,
  ChevronDown,
  Database,
  Download,
  Printer,
  RefreshCw,
  Search,
  Zap,
} from 'lucide-react';
import type { AiForceDashboardReport, MarketBarData } from '../../../types/aiForceDashboard';
import type { MarketType } from '../../../types/stock';
import { EXPORT_ACTIONS_CONFIG, ExportActionItem } from '../../../engine/dashboardExportActions';
import { QUICK_CHIPS } from './headerMarketBarUtils';

export interface HeaderCommandRowProps {
  data: MarketBarData;
  report?: AiForceDashboardReport;
  currentSymbol: string;
  currentName: string;
  isLoading: boolean;
  inputVal: string;
  onInputChange: (val: string) => void;
  suggestions: Array<{ symbol: string; name: string; market: MarketType }>;
  isDropdownOpen: boolean;
  onDropdownOpenChange: (open: boolean) => void;
  searchContainerRef: React.RefObject<HTMLDivElement>;
  exportContainerRef: React.RefObject<HTMLDivElement>;
  isExportOpen: boolean;
  onToggleExportOpen: () => void;
  exportToast: string | null;
  topHoldingPills: Array<{ symbol: string; name: string; market: MarketType }>;
  onSearchSubmit: (e: React.FormEvent) => void;
  onSelectSymbol: (sym: string, mkt: MarketType) => void;
  onExportAction: (id: ExportActionItem['id']) => void;
  onOpenDeepDive?: () => void;
  onQuickPrompt?: () => void;
}

export const HeaderCommandRow: React.FC<HeaderCommandRowProps> = ({
  data,
  report,
  currentSymbol,
  currentName,
  isLoading,
  inputVal,
  onInputChange,
  suggestions,
  isDropdownOpen,
  onDropdownOpenChange,
  searchContainerRef,
  exportContainerRef,
  isExportOpen,
  onToggleExportOpen,
  exportToast,
  topHoldingPills,
  onSearchSubmit,
  onSelectSymbol,
  onExportAction,
  onOpenDeepDive,
  onQuickPrompt,
}) => {
  return (
    <div
      data-testid="header-market-bar-row1"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '8px 12px',
        width: '100%',
        paddingBottom: '8px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
      }}
    >
      {/* 左側：搜尋框 + 監管警燈 + 快選/前四大持倉膠囊 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: '1 1 auto' }}>
        <div ref={searchContainerRef} style={{ position: 'relative' }}>
          <form
            onSubmit={onSearchSubmit}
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
                onInputChange(e.target.value);
                onDropdownOpenChange(true);
              }}
              onFocus={() => onDropdownOpenChange(true)}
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
                fontSize: '1.05rem',
                fontWeight: 800,
                textAlign: 'center',
                letterSpacing: '0.5px',
              }}
            />
            <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#fafafa', whiteSpace: 'nowrap' }}>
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
                  onClick={() => onSelectSymbol(item.symbol, item.market)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    cursor: 'pointer',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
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

        {data.marketStatusTag === 'DISPOSITION' && (
          <span
            data-testid="market-disposition-badge"
            style={{
              padding: '3px 9px',
              borderRadius: '6px',
              background: 'rgba(244, 63, 94, 0.16)',
              color: '#fb7185',
              border: '1px solid rgba(244, 63, 94, 0.45)',
              fontSize: '0.75rem',
              fontWeight: 800,
              whiteSpace: 'nowrap',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <AlertOctagon size={12} />
            <span>處置股票 (分盤撮合)</span>
          </span>
        )}
        {data.marketStatusTag === 'ATTENTION' && (
          <span
            data-testid="market-attention-badge"
            style={{
              padding: '3px 9px',
              borderRadius: '6px',
              background: 'rgba(245, 158, 11, 0.16)',
              color: '#fbbf24',
              border: '1px solid rgba(245, 158, 11, 0.45)',
              fontSize: '0.75rem',
              fontWeight: 800,
              whiteSpace: 'nowrap',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <AlertTriangle size={12} />
            <span>注意股票</span>
          </span>
        )}

        {/* 快選 + 前四大持倉膠囊（併入第一層收斂為 2 層指揮列） */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
          {QUICK_CHIPS.map((chip) => {
            const isActive = chip.symbol.toUpperCase() === currentSymbol.toUpperCase();
            return (
              <button
                key={`quick-${chip.symbol}`}
                type="button"
                onClick={() => onSelectSymbol(chip.symbol, chip.market)}
                style={{
                  padding: '3px 8px',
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
                onClick={() => onSelectSymbol(pill.symbol, pill.market)}
                style={{
                  padding: '3px 8px',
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
                <span style={{ opacity: 0.85 }}>{pill.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 右側：湖倉新鮮度 + Prompt 快捷 + 7 步深度投研 + 匯出下拉 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', flexShrink: 0 }}>
        <span
          data-testid="lakehouse-freshness-pill"
          title={data.dataRangeText || data.dataSourceText}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '4px 9px',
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
              padding: '4px 9px',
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
              padding: '4px 9px',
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
              onClick={onToggleExportOpen}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 9px',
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
                    onClick={() => onExportAction(act.id)}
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
                    {act.icon === 'printer' ? (
                      <Printer size={12} color="#a1a1aa" />
                    ) : (
                      <Download size={12} color="#a1a1aa" />
                    )}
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
  );
};
