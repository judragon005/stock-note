import React, { useState } from 'react';
import { OBSIDIAN_CARD_CONTAINER } from '../../../constants/designTokens';
import type {
  HealthSummaryData,
  MultiDimensionRadarData,
  RiskSpiderData,
} from '../../../types/aiForceDashboard';
import type { ColorThemeMode, MarketType } from '../../../types/stock';
import { MultiDimensionRadarCard } from './MultiDimensionRadarCard';
import { RiskSpiderCard, getRiskLevelBadge } from './RiskSpiderCard';

export interface DualRadarHealthCardProps {
  radarData: MultiDimensionRadarData;
  riskData: RiskSpiderData;
  healthData: HealthSummaryData;
  colorTheme?: ColorThemeMode;
  market?: MarketType;
}

/**
 * M9：體質 × 風控 雙雷達與健康度綜合卡
 * 整合 Card 03 六維體質雷達 + Card 05 五維風險蛛網 + Card 11 健康度綜合評估表
 * Spec 0254 T5 — Noir Keynote V10
 */
export const DualRadarHealthCard: React.FC<DualRadarHealthCardProps> = ({
  radarData,
  riskData,
  healthData,
  colorTheme,
  market = 'TW',
}) => {
  const [activeMode, setActiveMode] = useState<'RADAR' | 'RISK'>('RADAR');
  const riskBadge = getRiskLevelBadge(riskData.mainForceRiskLevel);

  const healthMetrics = [
    { label: '籌碼健康', val: `${healthData.chipHealth}%`, highlight: healthData.chipHealth >= 60 },
    { label: '技術結構', val: `${healthData.technicalStructure}%`, highlight: healthData.technicalStructure >= 60 },
    { label: '資金動能', val: `${healthData.capitalMomentum}%`, highlight: healthData.capitalMomentum >= 60 },
    { label: '流動性風險', val: `${healthData.liquidityRisk}%`, highlight: healthData.liquidityRisk <= 30 },
    { label: '法人支撐', val: `${healthData.institutionalSupport}%`, highlight: healthData.institutionalSupport >= 60 },
  ];

  return (
    <div
      data-testid="m9-dual-radar-health-card"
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
      {/* 頂部切換器與雙指標總覽膠囊 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          padding: '6px 10px',
          borderRadius: '8px',
          background: '#18181b',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            data-testid="m9-tab-radar"
            onClick={() => setActiveMode('RADAR')}
            style={{
              padding: '4px 10px',
              borderRadius: '6px',
              border: activeMode === 'RADAR' ? '1px solid rgba(255, 122, 26, 0.5)' : '1px solid transparent',
              background: activeMode === 'RADAR' ? '#111114' : 'transparent',
              color: activeMode === 'RADAR' ? '#ff7a1a' : '#a1a1aa',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            多維度判讀 ({radarData.overallScore}分 · {radarData.overallGrade})
          </button>
          <button
            type="button"
            data-testid="m9-tab-risk"
            onClick={() => setActiveMode('RISK')}
            style={{
              padding: '4px 10px',
              borderRadius: '6px',
              border: activeMode === 'RISK' ? '1px solid rgba(255, 122, 26, 0.5)' : '1px solid transparent',
              background: activeMode === 'RISK' ? '#111114' : 'transparent',
              color: activeMode === 'RISK' ? '#ff7a1a' : '#a1a1aa',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            風險雷達圖 ({riskData.mainForceRiskIndex}% · {riskBadge.label})
          </button>
        </div>

        <span style={{ fontSize: '12px', color: '#82828b' }}>
          健康評級：<strong style={{ color: '#fafafa' }}>{healthData.overallRatingLabel}</strong>
        </span>
      </div>

      {/* 主體雷達視圖 */}
      <div style={{ flex: 1, minHeight: 0 }}>
        {activeMode === 'RADAR' ? (
          <MultiDimensionRadarCard data={radarData} colorTheme={colorTheme} market={market} />
        ) : (
          <RiskSpiderCard data={riskData} colorTheme={colorTheme} market={market} />
        )}
      </div>

      {/* 底部：原 Card 11 健康度 5 維度精簡條 */}
      <div
        data-testid="m9-health-summary-strip"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))',
          gap: '6px',
          padding: '8px 10px',
          borderRadius: '8px',
          background: '#18181b',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          fontSize: '12px',
        }}
      >
        {healthMetrics.map((m) => (
          <div key={m.label} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span style={{ color: '#82828b' }}>{m.label}</span>
            <strong style={{ color: m.highlight ? '#10b981' : '#fafafa' }}>{m.val}</strong>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DualRadarHealthCard;
