import type { ColorThemeMode, MarketType } from '../../../types/stock';
import { resolveDirectionalPalette } from '../../../constants/designTokens';
import { searchStockSuggestions } from '../../../engine/stockNameResolver';

export type SystemBadgeType = 'AI_SCAN' | 'MAIN_FORCE' | 'MARKET_STATUS' | 'VOLATILITY';

export interface SystemBadgeConfig {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  dotAnimate?: boolean;
}

/**
 * 格式化漲跌額與百分比色彩 (Noir Keynote V10: #f43f5e / #10b981 / #82828b)
 */
export function formatMarketChange(
  change?: number,
  changePercent?: number,
  theme: ColorThemeMode = 'taiwan',
  market?: MarketType
): { changeText: string; percentText: string; color: string } {
  if (change === undefined || changePercent === undefined || isNaN(change) || isNaN(changePercent)) {
    return { changeText: '-', percentText: '-', color: '#82828b' };
  }

  const isZero = Math.abs(change) < 0.0001;
  if (isZero) {
    return { changeText: '0.00', percentText: '0.00%', color: '#82828b' };
  }

  const isPositive = change > 0;
  const changeText = `${isPositive ? '+' : ''}${change.toFixed(2)}`;
  const percentText = `${isPositive ? '+' : ''}${changePercent.toFixed(2)}%`;
  const palette = resolveDirectionalPalette(theme, market);
  const color = isPositive ? palette.upColor : palette.downColor;

  return { changeText, percentText, color };
}

/**
 * 取得系統狀態燈號之配置 (Noir Keynote V10)
 */
export function getSystemBadgeConfig(type: SystemBadgeType, active: boolean = true): SystemBadgeConfig {
  switch (type) {
    case 'AI_SCAN':
      return {
        label: 'AI 智慧掃描',
        color: active ? '#10b981' : '#82828b',
        bgColor: active ? 'rgba(16, 185, 129, 0.15)' : 'rgba(130, 130, 139, 0.1)',
        borderColor: active ? 'rgba(16, 185, 129, 0.35)' : 'rgba(130, 130, 139, 0.2)',
        dotAnimate: active,
      };
    case 'MAIN_FORCE':
      return {
        label: '主力行為追蹤',
        color: active ? '#38bdf8' : '#82828b',
        bgColor: active ? 'rgba(56, 189, 248, 0.15)' : 'rgba(130, 130, 139, 0.1)',
        borderColor: active ? 'rgba(56, 189, 248, 0.35)' : 'rgba(130, 130, 139, 0.2)',
      };
    case 'MARKET_STATUS':
      return {
        label: '市場即時狀態',
        color: active ? '#818cf8' : '#82828b',
        bgColor: active ? 'rgba(129, 140, 248, 0.15)' : 'rgba(130, 130, 139, 0.1)',
        borderColor: active ? 'rgba(129, 140, 248, 0.35)' : 'rgba(130, 130, 139, 0.2)',
      };
    case 'VOLATILITY':
      return {
        label: '波動異常預警',
        color: active ? '#f43f5e' : '#82828b',
        bgColor: active ? 'rgba(244, 63, 94, 0.15)' : 'rgba(130, 130, 139, 0.1)',
        borderColor: active ? 'rgba(244, 63, 94, 0.35)' : 'rgba(130, 130, 139, 0.2)',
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

export const QUICK_CHIPS: Array<{ symbol: string; name: string; market: MarketType }> = [
  { symbol: '0050', name: '元大台灣50', market: 'TW' },
  { symbol: '2330', name: '台積電', market: 'TW' },
  { symbol: '2454', name: '聯發科', market: 'TW' },
  { symbol: 'NVDA', name: '輝達', market: 'US' },
  { symbol: 'AAPL', name: '蘋果', market: 'US' },
];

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
    if (item.symbol.toLowerCase().includes(q) || item.name.toLowerCase().includes(q)) {
      seen.add(key);
      results.push(item);
    }
  }
  return results.slice(0, 8);
}
