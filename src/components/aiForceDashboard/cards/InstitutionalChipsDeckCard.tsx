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
      {/* 頂帶：原 Card 15 籌碼異動摘要 */}
      <div
        data-testid="m3-chips-summary-strip"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          padding: '8px 12px',
          borderRadius: '8px',
          background: '#18181b',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          fontSize: '12px',
        }}
      >
        {isUs ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ color: '#fafafa', fontWeight: 700 }}>機構量價摘要</span>
            <span style={{ color: '#a1a1aa' }}>
              {summaryData.usMicroNote || summaryData.verdictNote}
            </span>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span style={{ color: '#82828b' }}>
              外資 <strong style={{ color: netColor(summaryData.foreignNetShares) }}>{formatNet(summaryData.foreignNetShares)}</strong>
            </span>
            <span style={{ color: '#82828b' }}>
              投信 <strong style={{ color: netColor(summaryData.trustNetShares) }}>{formatNet(summaryData.trustNetShares)}</strong>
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

      {/* 主體：Card 08 三大法人 20 日 / 美股微觀結構 */}
      <div style={{ flex: 1, minHeight: 0 }}>
        <InstitutionalFlowCard data={flowData} colorTheme={colorTheme} market={market} />
      </div>
    </div>
  );
};

export default InstitutionalChipsDeckCard;
