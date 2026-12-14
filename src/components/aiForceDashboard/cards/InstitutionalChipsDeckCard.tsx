import React from 'react';
import { OBSIDIAN_CARD_CONTAINER, resolveDirectionalPalette } from '../../../constants/designTokens';
import type { ChipsSummaryData, InstitutionalFlowData } from '../../../types/aiForceDashboard';
import type { ColorThemeMode, MarketType } from '../../../types/stock';
import { InstitutionalFlowCard } from './InstitutionalFlowCard';

export interface InstitutionalChipsDeckCardProps {
  flowData: InstitutionalFlowData;
  summaryData: ChipsSummaryData;
  colorTheme?: ColorThemeMode;
  market?: MarketType;
}

/**
 * M3：法人行為與籌碼異動戰區（整合 Card 15 籌碼摘要頂帶 + Card 08 三大法人/美股微觀結構）
 * Spec 0254 T5 — Noir Keynote V10
 */
export const InstitutionalChipsDeckCard: React.FC<InstitutionalChipsDeckCardProps> = ({
  flowData,
  summaryData,
  colorTheme,
  market = 'TW',
}) => {
  const isUs = market === 'US' || Boolean(summaryData?.isUsMarket || flowData?.isUsMarket);
  const palette = resolveDirectionalPalette(colorTheme, isUs ? 'US' : 'TW');
  const formatNet = (val?: number) => {
    if (val === undefined || !Number.isFinite(val)) return '--';
    const rounded = Math.round(val);
    return `${rounded > 0 ? '+' : ''}${rounded.toLocaleString()}`;
  };
  const netColor = (val?: number) => {
    if (val === undefined || !Number.isFinite(val) || val === 0) return '#a1a1aa';
    return val > 0 ? palette.upLightColor : palette.downLightColor;
  };

  return (
    <div
      data-testid="m3-institutional-chips-deck"
      style={{
        ...OBSIDIAN_CARD_CONTAINER,
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        padding: '12px',
        height: '100%',
        boxSizing: 'border-box',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {/* 頂帶：原 Card 15 籌碼異動摘要 (零流失映射) */}
      <div
        data-testid="m3-chips-summary-strip"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          padding: '8px 12px',
          borderRadius: '8px',
          background: '#18181b',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          fontSize: '12px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          {isUs ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ color: '#fafafa', fontWeight: 700 }}>機構量價摘要</span>
              {summaryData.usMicroMetrics?.rvol !== undefined && (
                <span style={{ color: '#82828b' }}>
                  量比 <strong style={{ color: '#fafafa' }}>{summaryData.usMicroMetrics.rvol.toFixed(2)}x</strong>
                </span>
              )}
              {summaryData.usMicroMetrics?.vwapBiasPct !== undefined && (
                <span style={{ color: '#82828b' }}>
                  VWAP 乖離{' '}
                  <strong style={{ color: netColor(summaryData.usMicroMetrics.vwapBiasPct) }}>
                    {summaryData.usMicroMetrics.vwapBiasPct > 0
                      ? '▲ '
                      : summaryData.usMicroMetrics.vwapBiasPct < 0
                      ? '▼ '
                      : ''}
                    {summaryData.usMicroMetrics.vwapBiasPct >= 0 ? '+' : ''}
                    {summaryData.usMicroMetrics.vwapBiasPct.toFixed(2)}%
                  </strong>
                </span>
              )}
              {summaryData.usMicroMetrics?.mfiScore !== undefined && (
                <span style={{ color: '#82828b' }}>
                  MFI <strong style={{ color: '#fafafa' }}>{Math.round(summaryData.usMicroMetrics.mfiScore)}</strong>
                </span>
              )}
              {summaryData.usMicroMetrics?.atrValue !== undefined && (
                <span style={{ color: '#82828b' }}>
                  ATR <strong style={{ color: '#fafafa' }}>{summaryData.usMicroMetrics.atrValue.toFixed(2)}</strong>
                </span>
              )}
              <span style={{ color: '#a1a1aa' }}>
                {summaryData.usMicroNote || summaryData.verdictNote}
              </span>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <span style={{ color: '#82828b' }}>
                外資 <strong style={{ color: netColor(summaryData.foreignNetShares) }}>{formatNet(summaryData.foreignNetShares)}</strong>
                {summaryData.foreignConsecutiveDays ? ` (連${summaryData.foreignConsecutiveDays > 0 ? '買' : '賣'}${Math.abs(summaryData.foreignConsecutiveDays)}日)` : ''}
              </span>
              <span style={{ color: '#82828b' }}>
                投信 <strong style={{ color: netColor(summaryData.trustNetShares) }}>{formatNet(summaryData.trustNetShares)}</strong>
                {summaryData.trustConsecutiveDays ? ` (連${summaryData.trustConsecutiveDays > 0 ? '買' : '賣'}${Math.abs(summaryData.trustConsecutiveDays)}日)` : ''}
              </span>
              <span style={{ color: '#82828b' }}>
                自營 <strong style={{ color: netColor(summaryData.dealerNetShares) }}>{formatNet(summaryData.dealerNetShares)}</strong>
              </span>
              <span style={{ color: '#82828b' }}>
                合計 <strong style={{ color: netColor(summaryData.threeInstitutionsTotal) }}>{formatNet(summaryData.threeInstitutionsTotal)} 張</strong>
              </span>
            </div>
          )}
          <span
            style={{
              padding: '2px 8px',
              borderRadius: '6px',
              background: '#111114',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              color: '#fafafa',
              fontWeight: 700,
              fontSize: '12px',
            }}
          >
            {summaryData.conclusionBadge}
          </span>
        </div>

        {(!isUs || (Array.isArray(summaryData.sparklineHistory) && summaryData.sparklineHistory.length >= 2)) &&
          (summaryData.verdictNote ||
            summaryData.marginBalance !== undefined ||
            summaryData.shortBalance !== undefined ||
            summaryData.sblBalance !== undefined ||
            (Array.isArray(summaryData.sparklineHistory) && summaryData.sparklineHistory.length >= 2)) && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', color: '#a1a1aa' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              {!isUs && summaryData.verdictNote && <span>{summaryData.verdictNote}</span>}
              {!isUs && summaryData.marginBalance !== undefined && (
                <span style={{ color: '#82828b' }}>
                  融資餘額 <strong style={{ color: '#fafafa' }}>{summaryData.marginBalance.toLocaleString()} 張</strong>
                </span>
              )}
              {!isUs && summaryData.shortBalance !== undefined && (
                <span style={{ color: '#82828b' }}>
                  融券餘額 <strong style={{ color: '#fafafa' }}>{summaryData.shortBalance.toLocaleString()} 張</strong>
                </span>
              )}
              {!isUs && summaryData.sblBalance !== undefined && Number.isFinite(summaryData.sblBalance) && (
                <span data-testid="m3-sbl-balance" style={{ color: '#82828b', fontVariantNumeric: 'tabular-nums' }}>
                  借券餘額 <strong style={{ color: '#fafafa' }}>{Math.round(summaryData.sblBalance).toLocaleString()} 張</strong>
                </span>
              )}
            </div>
            {Array.isArray(summaryData.sparklineHistory) && summaryData.sparklineHistory.length >= 2 && (() => {
              const pts = summaryData.sparklineHistory.filter((n) => Number.isFinite(n));
              if (pts.length < 2) return null;
              const min = Math.min(...pts);
              const max = Math.max(...pts);
              const span = max - min || 1;
              const width = 96;
              const height = 22;
              const poly = pts
                .map((v, idx) => {
                  const x = (idx / (pts.length - 1)) * width;
                  const y = height - 2 - ((v - min) / span) * (height - 4);
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ');
              const isRising = pts[pts.length - 1] >= pts[0];
              const strokeColor = isRising ? palette.upColor : palette.downColor;
              return (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '12px', color: '#82828b' }}>10日走勢</span>
                  <svg
                    data-testid="m3-sparkline-svg"
                    width={width}
                    height={height}
                    viewBox={`0 0 ${width} ${height}`}
                    aria-label="近10日籌碼累計走勢"
                  >
                    <polyline fill="none" stroke={strokeColor} strokeWidth="1.75" points={poly} />
                  </svg>
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* 主體：Card 08 三大法人 20 日 / 美股微觀結構 */}
      <div style={{ flex: 1, minHeight: 0 }}>
        <InstitutionalFlowCard data={flowData} colorTheme={colorTheme} market={market} />
      </div>
    </div>
  );
};

export default InstitutionalChipsDeckCard;
