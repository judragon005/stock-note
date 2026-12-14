import React from 'react';
import { OBSIDIAN_CARD_CONTAINER, resolveDirectionalPalette } from '../../../constants/designTokens';
import type {
  BullBearEnergyData,
  BullBearStrengthData,
  DayTradeRiskData,
  ForceDistributionData,
  MarketSentimentData,
} from '../../../types/aiForceDashboard';
import type { ColorThemeMode, MarketType } from '../../../types/stock';
import { calculateAlphaResonance } from '../../../engine/alphaResonanceEngine';
import { DayTradeRiskCard } from './DayTradeRiskCard';

export interface MomentumDayTradeCardProps {
  energyData: BullBearEnergyData;
  sentimentData: MarketSentimentData;
  forceData: ForceDistributionData;
  strengthData: BullBearStrengthData;
  dayTradeData: DayTradeRiskData;
  colorTheme?: ColorThemeMode;
  market?: MarketType;
}

/**
 * M10：多空動能情緒 × 隔日沖風控整合卡
 * 四合一收斂 Card 10/13/16/17 重複多空條，下方銜接 Card 09 隔日沖與資券借券風控
 * Spec 0254 T5 — Noir Keynote V10
 */
export const MomentumDayTradeCard: React.FC<MomentumDayTradeCardProps> = ({
  energyData,
  sentimentData,
  forceData,
  strengthData,
  dayTradeData,
  colorTheme,
  market = 'TW',
}) => {
  const palette = resolveDirectionalPalette(colorTheme, market);
  const bullPct = Math.max(0, Math.min(100, Math.round(energyData.bullEnergyPercent ?? 50)));
  const bearPct = Math.max(0, 100 - bullPct);
  const sentimentText =
    sentimentData.sentimentState === 'GREED'
      ? '貪婪偏熱'
      : sentimentData.sentimentState === 'FEAR'
      ? '恐慌保守'
      : '中性平衡';

  return (
    <div
      data-testid="m10-momentum-daytrade-card"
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
      {/* 上區：四合一正交多空動能與情緒儀表板 (Card 10 + 13 + 16 + 17) */}
      <div
        data-testid="m10-unified-momentum-panel"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          padding: '10px 12px',
          borderRadius: '8px',
          background: '#18181b',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#fafafa' }}>
              多空動能與市場情緒總覽
            </span>
            {(() => {
              const resonance = calculateAlphaResonance(
                energyData.bullBearRatio,
                sentimentData.overallSentimentIndex
              );
              return (
                <span
                  data-testid="m10-alpha-resonance-badge"
                  style={{
                    padding: '2px 7px',
                    borderRadius: '4px',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: resonance.color,
                    background: resonance.bg,
                    border: `1px solid ${resonance.border}`,
                  }}
                >
                  {resonance.label}
                </span>
              );
            })()}
          </div>
          <span style={{ fontSize: '12px', color: '#a1a1aa' }}>
            動能判定：<strong style={{ color: '#ff7a1a' }}>{energyData.bullBearConclusion}</strong> ({energyData.bullBearRatio.toFixed(2)}x)
          </span>
        </div>

        {/* 單一統一多空能量對抗條 */}
        <div
          style={{
            display: 'flex',
            height: '10px',
            borderRadius: '999px',
            overflow: 'hidden',
            background: '#111114',
          }}
        >
          <div style={{ width: `${bullPct}%`, background: palette.upColor }} />
          <div style={{ width: `${bearPct}%`, background: palette.downColor }} />
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
            gap: '8px',
            fontSize: '12px',
          }}
        >
          <div>
            <span style={{ color: '#82828b' }}>多空量能比</span>
            <div style={{ color: '#fafafa', fontWeight: 700 }}>
              <span style={{ color: palette.upLightColor }}>多 {bullPct}%</span> /{' '}
              <span style={{ color: palette.downLightColor }}>空 {bearPct}%</span>
            </div>
          </div>
          <div>
            <span style={{ color: '#82828b' }}>大戶 / 散戶買力 / 賣壓</span>
            <div style={{ color: '#fafafa', fontWeight: 700 }}>
              {forceData.largePlayerBuyPercent}% / {forceData.retailBuyPercent}% / 賣壓 {forceData.retailSellPressurePercent}%
            </div>
          </div>
          <div>
            <span style={{ color: '#82828b' }}>多空綜合強度</span>
            <div style={{ color: '#fafafa', fontWeight: 700 }}>
              {strengthData.compositeScore} 分 (等級 {strengthData.signalTierLevel}) · 多{strengthData.bullStrengthPercent}%/空{strengthData.bearStrengthPercent}%/量{strengthData.volumeStrengthPercent}%
            </div>
          </div>
          <div>
            <span style={{ color: '#82828b' }}>市場情緒溫度</span>
            <div style={{ color: '#fafafa', fontWeight: 700 }}>
              {sentimentData.overallSentimentIndex} ({sentimentText})
            </div>
          </div>
        </div>

        {/* 三類情緒分項比進度條與資料基準日 (Spec 0255 T3 — Zero-Mock) */}
        <div
          data-testid="m10-sentiment-breakdown"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px 12px',
            paddingTop: '6px',
            borderTop: '1px solid rgba(255, 255, 255, 0.06)',
            fontSize: '12px',
            color: '#a1a1aa',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {(
              [
                { label: '散戶', value: sentimentData.retailSentimentPercent, color: '#a1a1aa' },
                { label: '法人', value: sentimentData.institutionalSentimentPercent, color: palette.upColor },
                { label: '主力', value: sentimentData.mainForceSentimentPercent, color: '#ff7a1a' },
              ] as const
            ).map((item) => {
              const hasVal = typeof item.value === 'number' && Number.isFinite(item.value);
              const pct = hasVal ? Math.max(0, Math.min(100, Math.round(item.value))) : null;
              return (
                <div key={item.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span>
                    {item.label}{' '}
                    <strong style={{ color: hasVal ? '#fafafa' : '#82828b' }}>
                      {pct !== null ? `${pct}%` : '--'}
                    </strong>
                  </span>
                  <div
                    data-testid={`m10-sentiment-bar-${item.label}`}
                    style={{
                      width: '44px',
                      height: '4px',
                      borderRadius: '999px',
                      background: '#111114',
                      overflow: 'hidden',
                    }}
                  >
                    {pct !== null && (
                      <div style={{ width: `${pct}%`, height: '100%', background: item.color }} />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {(forceData.asOfDateText || sentimentData.twMacroData?.asOfDateText || sentimentData.usMacroData?.asOfDateText) && (
            <span data-testid="m10-asof-date" style={{ color: '#82828b' }}>
              {forceData.asOfDateText ||
                sentimentData.twMacroData?.asOfDateText ||
                sentimentData.usMacroData?.asOfDateText}
            </span>
          )}
        </div>

        {/* 宏觀情緒指標列 (原 Card 13 台美總經零流失映射) */}
        {(sentimentData.twMacroData || sentimentData.usMacroData) && (
          <div
            data-testid="m10-macro-sentiment-strip"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              flexWrap: 'wrap',
              paddingTop: '6px',
              borderTop: '1px solid rgba(255, 255, 255, 0.06)',
              fontSize: '12px',
              color: '#a1a1aa',
            }}
          >
            {sentimentData.twMacroData?.putCallRatio !== undefined && (
              <span>
                P/C 比 <strong style={{ color: '#fafafa' }}>{sentimentData.twMacroData.putCallRatio.toFixed(2)}</strong>
              </span>
            )}
            {sentimentData.twMacroData?.foreignFuturesOi !== undefined && (
              <span>
                外資期貨未平倉 <strong style={{ color: '#fafafa' }}>{sentimentData.twMacroData.foreignFuturesOi.toLocaleString()} 口</strong>
              </span>
            )}
            {sentimentData.twMacroData?.trustFuturesOi !== undefined && (
              <span>
                投信期貨未平倉 <strong style={{ color: '#fafafa' }}>{sentimentData.twMacroData.trustFuturesOi.toLocaleString()} 口</strong>
              </span>
            )}
            {(sentimentData.usMacroData?.vixValue ?? sentimentData.usMacroData?.vix) !== undefined && (
              <span>
                VIX <strong style={{ color: '#fafafa' }}>{(sentimentData.usMacroData?.vixValue ?? sentimentData.usMacroData?.vix)?.toFixed(2)}</strong>
              </span>
            )}
            {(sentimentData.usMacroData?.us10yYield ?? sentimentData.usMacroData?.tenYearTreasury) !== undefined && (
              <span>
                10Y 美債 <strong style={{ color: '#fafafa' }}>{(sentimentData.usMacroData?.us10yYield ?? sentimentData.usMacroData?.tenYearTreasury)?.toFixed(2)}%</strong>
              </span>
            )}
            {(sentimentData.usMacroData?.cnnScore !== undefined || sentimentData.usMacroData?.cnnStateText) && (
              <span>
                CNN 情緒{' '}
                <strong style={{ color: '#fafafa' }}>
                  {sentimentData.usMacroData?.cnnScore ?? '--'} {sentimentData.usMacroData?.cnnStateText || sentimentData.usMacroData?.cnnRatingText || ''}
                </strong>
              </span>
            )}
          </div>
        )}
      </div>

      {/* 下區：Card 09 隔日沖風險與資券借券風控 */}
      <div style={{ flex: 1, minHeight: 0 }}>
        <DayTradeRiskCard data={dayTradeData} colorTheme={colorTheme} market={market} />
      </div>
    </div>
  );
};

export default MomentumDayTradeCard;
