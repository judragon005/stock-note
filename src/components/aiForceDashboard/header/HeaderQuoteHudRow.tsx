import React from 'react';
import { AlertTriangle, Briefcase } from 'lucide-react';
import type { MarketBarData } from '../../../types/aiForceDashboard';
import type { DirectionalPalette } from '../../../constants/designTokens';
import { TermTooltip } from '../../common/TermTooltip';
import { formatMarketMetric } from './headerMarketBarUtils';

export interface HeaderQuoteHudRowProps {
  data: MarketBarData;
  directionalPalette: DirectionalPalette;
  resolvedChangeColor: string;
  changeArrow: string;
  changeText: string;
  percentText: string;
  heldShares: number;
  heldAvgCost: number;
  hasVwapComparison: boolean;
  vwapCost?: number;
  vwapDiffPct: number;
}

export const HeaderQuoteHudRow: React.FC<HeaderQuoteHudRowProps> = ({
  data,
  directionalPalette,
  resolvedChangeColor,
  changeArrow,
  changeText,
  percentText,
  heldShares,
  heldAvgCost,
  hasVwapComparison,
  vwapCost,
  vwapDiffPct,
}) => {
  return (
    <div
      data-testid="header-market-bar-row2"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px 14px',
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
          <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fafafa' }}>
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
                const intradayArrow =
                  Number.isFinite(data.intradayQuote.changePercent) &&
                  Math.abs(data.intradayQuote.changePercent) >= 0.0001
                    ? data.intradayQuote.changePercent > 0
                      ? '▲ '
                      : '▼ '
                    : '';
                return (
                  <span style={{ color: intradayColor, fontWeight: 700 }}>
                    {formatMarketMetric(data.intradayQuote.price, 2)} (
                    {Number.isFinite(data.intradayQuote.changePercent)
                      ? `${intradayArrow}${data.intradayQuote.changePercent >= 0 ? '+' : ''}${data.intradayQuote.changePercent.toFixed(2)}%`
                      : '-'}
                    )
                  </span>
                );
              })()}
            </span>
          )}
        </div>
      </div>

      {/* 今日漲跌 / 漲幅 */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <TermTooltip termId="closePrice">
          <span style={{ fontSize: '0.75rem', color: '#82828b' }}>
            {data.isSettled === false ? '前日漲跌' : '今日漲跌'}
          </span>
        </TermTooltip>
        <span style={{ fontSize: '1.1rem', fontWeight: 800, color: resolvedChangeColor }}>
          {changeArrow}
          {changeText}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <TermTooltip termId="closePrice">
          <span style={{ fontSize: '0.75rem', color: '#82828b' }}>
            {data.isSettled === false ? '前日漲幅' : '今日漲幅'}
          </span>
        </TermTooltip>
        <span style={{ fontSize: '1.1rem', fontWeight: 800, color: resolvedChangeColor }}>
          {changeArrow}
          {percentText}
        </span>
      </div>

      <div style={{ width: '1px', height: '24px', background: 'rgba(255,255,255,0.08)' }} />

      {/* 成交量 / 成交筆數 / 開高低 */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <TermTooltip termId="volumeShares">
          <span style={{ fontSize: '0.75rem', color: '#82828b' }}>
            {data.isSettled === false
              ? `前日成交量(${data.volumeUnit ?? (data.currency === 'USD' ? '股' : '張')})`
              : `成交量(${data.volumeUnit ?? (data.currency === 'USD' ? '股' : '張')})`}
          </span>
        </TermTooltip>
        <span style={{ fontSize: '0.98rem', fontWeight: 700, color: '#fafafa' }}>
          {formatMarketMetric(data.volumeShares, 0)}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <TermTooltip termId="transactionCount">
          <span style={{ fontSize: '0.75rem', color: '#82828b' }}>
            {data.isSettled === false ? '前日筆數' : '成交筆數'}
          </span>
        </TermTooltip>
        <span style={{ fontSize: '0.98rem', fontWeight: 700, color: '#a1a1aa' }}>
          {formatMarketMetric(data.transactionCount, 0)}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <TermTooltip termId="openPrice">
          <span style={{ fontSize: '0.75rem', color: '#82828b' }}>開盤</span>
        </TermTooltip>
        <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#fafafa' }}>
          {formatMarketMetric(data.openPrice, 2)}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <TermTooltip termId="highPrice">
          <span style={{ fontSize: '0.75rem', color: '#82828b' }}>最高</span>
        </TermTooltip>
        <span style={{ fontSize: '0.95rem', fontWeight: 700, color: directionalPalette.upLightColor }}>
          {formatMarketMetric(data.highPrice, 2)}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <TermTooltip termId="lowPrice">
          <span style={{ fontSize: '0.75rem', color: '#82828b' }}>最低</span>
        </TermTooltip>
        <span style={{ fontSize: '0.95rem', fontWeight: 700, color: directionalPalette.downLightColor }}>
          {formatMarketMetric(data.lowPrice, 2)}
        </span>
      </div>

      <div style={{ width: '1px', height: '24px', background: 'rgba(255,255,255,0.08)' }} />

      {/* 最新交易日與資料筆數 */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <span style={{ fontSize: '0.75rem', color: '#82828b' }}>
          {data.isSettled === false ? '定錨基準日' : '最新交易日'}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span
            style={{
              fontSize: '0.85rem',
              fontWeight: 600,
              color: data.isSettled === false ? '#fbbf24' : '#a1a1aa',
            }}
          >
            {data.latestTradingDate}
          </span>
          {data.isSettled === false && (
            <span style={{ fontSize: '0.75rem', color: '#f59e0b', fontWeight: 700 }}>[前日收盤]</span>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <span style={{ fontSize: '0.75rem', color: '#82828b' }}>資料筆數</span>
        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#fafafa' }}>
          {data.dataPointsCount} 日
        </span>
      </div>

      {/* Portfolio Position HUD 膠囊（併入第二層右側，達成緊湊 2 層指揮列） */}
      {heldShares > 0 && (
        <div
          data-testid="portfolio-position-hud"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '4px 10px',
            borderRadius: '7px',
            background: '#18181b',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            fontSize: '0.75rem',
            color: '#fafafa',
            fontVariantNumeric: 'tabular-nums',
            marginLeft: 'auto',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#34d399', fontWeight: 700 }}>
            <Briefcase size={12} />
            <span>持倉 {heldShares.toLocaleString()} 股</span>
          </span>
          <span style={{ color: '#82828b' }}>
            均價 <strong style={{ color: '#fafafa' }}>{heldAvgCost.toFixed(2)}</strong>
          </span>
          {hasVwapComparison && vwapCost !== undefined && (
            <span style={{ color: vwapDiffPct <= 0 ? '#34d399' : '#fbbf24', fontWeight: 600 }}>
              vs VWAP {vwapCost.toFixed(2)} ({vwapDiffPct >= 0 ? '+' : ''}
              {vwapDiffPct.toFixed(1)}%)
            </span>
          )}
        </div>
      )}
    </div>
  );
};
