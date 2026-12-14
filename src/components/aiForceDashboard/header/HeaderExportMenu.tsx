import React from 'react';
import { ChevronDown, Database, Download, Printer, Search, Zap } from 'lucide-react';
import type { AiForceDashboardReport, MarketBarData } from '../../../types/aiForceDashboard';
import { EXPORT_ACTIONS_CONFIG, ExportActionItem } from '../../../engine/dashboardExportActions';

export interface HeaderExportMenuProps {
  data: MarketBarData;
  report?: AiForceDashboardReport;
  exportContainerRef: React.RefObject<HTMLDivElement>;
  isExportOpen: boolean;
  onToggleExportOpen: () => void;
  exportToast: string | null;
  onExportAction: (id: ExportActionItem['id']) => void;
  onOpenDeepDive?: () => void;
  onQuickPrompt?: () => void;
}

export const HeaderExportMenu: React.FC<HeaderExportMenuProps> = ({
  data,
  report,
  exportContainerRef,
  isExportOpen,
  onToggleExportOpen,
  exportToast,
  onExportAction,
  onOpenDeepDive,
  onQuickPrompt,
}) => {
  return (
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
  );
};
