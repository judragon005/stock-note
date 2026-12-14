import { describe, it, expect } from 'vitest';
import { calculateAlphaResonance } from './alphaResonanceEngine';

describe('alphaResonanceEngine (Spec 0255 S3 Seam)', () => {
  it('個股強勢 (>=1.15) 且大盤恐慌 (<=35) 應判定為 ALPHA_LEADER', () => {
    const res = calculateAlphaResonance(1.3, 28);
    expect(res.type).toBe('ALPHA_LEADER');
    expect(res.label).toContain('逆勢抗跌');
  });

  it('個股弱勢 (<=0.88) 且大盤貪婪 (>=65) 應判定為 DIVERGENCE_RISK', () => {
    const res = calculateAlphaResonance(0.8, 72);
    expect(res.type).toBe('DIVERGENCE_RISK');
    expect(res.label).toContain('主力背離');
  });

  it('個股強勢且大盤貪婪應判定為 BULL_RESONANCE', () => {
    const res = calculateAlphaResonance(1.25, 70);
    expect(res.type).toBe('BULL_RESONANCE');
    expect(res.label).toContain('共振多頭');
  });

  it('個股弱勢且大盤恐慌應判定為 BEAR_DOWNTREND', () => {
    const res = calculateAlphaResonance(0.75, 30);
    expect(res.type).toBe('BEAR_DOWNTREND');
    expect(res.label).toContain('弱勢沉淪');
  });

  it('其餘中性或非有限數值應安全回退至 NEUTRAL_BALANCED', () => {
    expect(calculateAlphaResonance(1.0, 50).type).toBe('NEUTRAL_BALANCED');
    expect(calculateAlphaResonance(Number.NaN, Number.NaN).type).toBe('NEUTRAL_BALANCED');
  });
});
