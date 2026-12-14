export type AlphaResonanceType =
  | 'ALPHA_LEADER'
  | 'DIVERGENCE_RISK'
  | 'BULL_RESONANCE'
  | 'BEAR_DOWNTREND'
  | 'NEUTRAL_BALANCED';

export interface AlphaResonanceResult {
  type: AlphaResonanceType;
  label: string;
  color: string;
  bg: string;
  border: string;
}

/**
 * Alpha 共振仲裁演算法：
 * 依據個股多空力道比值 (bullBearRatio) 與大盤情緒指數 (marketScore)，
 * 判定個股相對於市場大環境的共振關係。
 */
export function calculateAlphaResonance(
  bullBearRatio: number,
  marketScore: number
): AlphaResonanceResult {
  if (!Number.isFinite(bullBearRatio) || !Number.isFinite(marketScore)) {
    return {
      type: 'NEUTRAL_BALANCED',
      label: '震盪平衡 (靜待表態)',
      color: '#fbbf24',
      bg: 'rgba(245, 158, 11, 0.16)',
      border: 'rgba(245, 158, 11, 0.35)',
    };
  }

  const isStockBull = bullBearRatio >= 1.15;
  const isStockBear = bullBearRatio <= 0.88;

  const isMarketFear = marketScore <= 35;
  const isMarketGreed = marketScore >= 65;

  if (isStockBull && isMarketFear) {
    return {
      type: 'ALPHA_LEADER',
      label: '逆勢抗跌 (Alpha 領頭羊)',
      color: '#10b981',
      bg: 'rgba(16, 185, 129, 0.16)',
      border: 'rgba(16, 185, 129, 0.35)',
    };
  }

  if (isStockBear && isMarketGreed) {
    return {
      type: 'DIVERGENCE_RISK',
      label: '拉指數出個股 (主力背離)',
      color: '#ff7a1a',
      bg: 'rgba(255, 122, 26, 0.16)',
      border: 'rgba(255, 122, 26, 0.35)',
    };
  }

  if (isStockBull && isMarketGreed) {
    return {
      type: 'BULL_RESONANCE',
      label: '順風主升 (共振多頭)',
      color: '#c084fc',
      bg: 'rgba(168, 85, 247, 0.16)',
      border: 'rgba(168, 85, 247, 0.35)',
    };
  }

  if (isStockBear && isMarketFear) {
    return {
      type: 'BEAR_DOWNTREND',
      label: '弱勢沉淪 (泥沙俱下)',
      color: '#f43f5e',
      bg: 'rgba(244, 63, 94, 0.16)',
      border: 'rgba(244, 63, 94, 0.35)',
    };
  }

  return {
    type: 'NEUTRAL_BALANCED',
    label: '震盪平衡 (靜待表態)',
    color: '#fbbf24',
    bg: 'rgba(245, 158, 11, 0.16)',
    border: 'rgba(245, 158, 11, 0.35)',
  };
}
