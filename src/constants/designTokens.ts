/**
 * designTokens.ts
 * 全域漲跌色彩極性解析與 Noir Keynote 炭黑卡片設計 Token 單一事實來源 (SSOT)
 * Spec 0240 T08 / Spec 0253 T02
 */

import type { CSSProperties } from 'react';
import type { ColorThemeMode, MarketType } from '../types/stock';

export interface DirectionalPalette {
  isInternational: boolean;
  upColor: string;
  downColor: string;
  upLightColor: string;
  downLightColor: string;
  upRgb: string;
  downRgb: string;
  upGradient: string;
  downGradient: string;
  neutralColor: string;
}

/**
 * 依據色彩主題與市場類型解析漲跌極性色票 (Spec 0253 Noir Keynote SSOT)：
 * - taiwan: 紅漲 (#f43f5e / #fb7185) / 綠跌 (#10b981 / #34d399)
 * - international: 綠漲 (#10b981 / #34d399) / 紅跌 (#f43f5e / #fb7185)
 */
export function resolveDirectionalPalette(
  colorTheme?: ColorThemeMode,
  market?: MarketType
): DirectionalPalette {
  const isInternational =
    colorTheme === 'international' || (!colorTheme && market === 'US');

  return {
    isInternational,
    upColor: isInternational ? '#10b981' : '#f43f5e',
    downColor: isInternational ? '#f43f5e' : '#10b981',
    upLightColor: isInternational ? '#34d399' : '#fb7185',
    downLightColor: isInternational ? '#fb7185' : '#34d399',
    upRgb: isInternational ? '16, 185, 129' : '244, 63, 94',
    downRgb: isInternational ? '244, 63, 94' : '16, 185, 129',
    upGradient: isInternational
      ? 'linear-gradient(90deg, #10b981 0%, #34d399 100%)'
      : 'linear-gradient(90deg, #f43f5e 0%, #fb7185 100%)',
    downGradient: isInternational
      ? 'linear-gradient(90deg, #fb7185 0%, #f43f5e 100%)'
      : 'linear-gradient(90deg, #34d399 0%, #10b981 100%)',
    neutralColor: '#a1a1aa',
  };
}

export const OBSIDIAN_CARD_BORDER = '1px solid rgba(255, 255, 255, 0.08)';

export const OBSIDIAN_CARD_CONTAINER: Readonly<CSSProperties> = Object.freeze({
  background: '#111114',
  borderRadius: '10px',
  border: OBSIDIAN_CARD_BORDER,
  boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.05)',
});
