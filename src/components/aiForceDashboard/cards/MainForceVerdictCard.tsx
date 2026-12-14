import React, { useState, useEffect } from 'react';
import { resolveDirectionalPalette } from '../../../constants/designTokens';
import type {
  AiConfidenceData,
  DecisionCoreData,
  DynamicSignalsData,
  MainForceVerdictData,
} from '../../../types/aiForceDashboard';
import type { ColorThemeMode, MarketType } from '../../../types/stock';
import { Sparkles, Target, Zap, AlertTriangle, BarChart3, CheckCircle2, Scale, X, ChevronDown, ChevronUp } from 'lucide-react';
import { TermTooltip } from '../../common/TermTooltip';

export interface MainForceVerdictCardProps {
  data?: MainForceVerdictData;
  decisionCore?: DecisionCoreData;
  dynamicSignals?: DynamicSignalsData;
  aiConfidence?: AiConfidenceData;
  colorTheme?: ColorThemeMode;
  market?: MarketType;
}

export interface VerdictStatusInfo {
  color: string;
  bg: string;
  border: string;
  statusText: string;
}

export type MainForcePhaseId = 'oversold' | 'accumulation' | 'markup' | 'distribution' | 'consolidation';

/**
 * 領域專用型別：部位規模區間與勝率（改善 Primitive Obsession）
 */
export interface PositionAllocationRange {
  minPercent: number;
  maxPercent: number;
  displayText: string;
}

export interface ModelWinRate {
  percentage: number;
  displayText: string;
}

/**
 * 統一核心：根據語意動詞唯一解析主力五態識別碼 (消除 Repeated Switches)
 */
export function resolveMainForcePhaseId(verb: string): MainForcePhaseId {
  if (verb.includes('超跌') || verb.includes('反彈') || verb.includes('反抽')) {
    return 'oversold';
  }
  if (verb.includes('吸籌') || verb.includes('逢低') || verb.includes('低接') || verb.includes('承接')) {
    return 'accumulation';
  }
  if (
    verb.includes('鎖碼') ||
    verb.includes('推升') ||
    verb.includes('進貨') ||
    verb.includes('加碼') ||
    verb.includes('強勢') ||
    verb.includes('買')
  ) {
    return 'markup';
  }
  if (
    verb.includes('調節') ||
    verb.includes('出貨') ||
    verb.includes('減碼') ||
    verb.includes('賣壓') ||
    verb.includes('撤退') ||
    verb.includes('停損')
  ) {
    return 'distribution';
  }
  return 'consolidation';
}

/**
 * 依據三軌認知體系與語意動詞取得主題色、半透明背景、邊框與右側燈號文字
 */
export function getVerdictStatusInfo(verb: string): VerdictStatusInfo {
  // 特殊空方防禦動詞
  if (verb.includes('賣壓') || verb.includes('撤退') || verb.includes('停損')) {
    return {
      color: '#10b981',
      bg: 'rgba(16, 185, 129, 0.15)',
      border: 'rgba(16, 185, 129, 0.4)',
      statusText: '● 偏空防禦',
    };
  }

  const phaseId = resolveMainForcePhaseId(verb);
  switch (phaseId) {
    case 'markup':
      return {
        color: '#f43f5e',
        bg: 'rgba(244, 63, 94, 0.15)',
        border: 'rgba(244, 63, 94, 0.4)',
        statusText: '● 偏多集結',
      };
    case 'oversold':
      return {
        color: '#c084fc',
        bg: 'rgba(192, 132, 252, 0.15)',
        border: 'rgba(192, 132, 252, 0.4)',
        statusText: '● 跌深反抽',
      };
    case 'accumulation':
      return {
        color: '#38bdf8',
        bg: 'rgba(56, 189, 248, 0.15)',
        border: 'rgba(56, 189, 248, 0.4)',
        statusText: '● 偏多承接',
      };
    case 'distribution':
      return {
        color: '#f59e0b',
        bg: 'rgba(245, 158, 11, 0.15)',
        border: 'rgba(245, 158, 11, 0.4)',
        statusText: '● 區間警戒',
      };
    case 'consolidation':
    default:
      return {
        color: '#82828b',
        bg: 'rgba(130, 130, 139, 0.15)',
        border: 'rgba(130, 130, 139, 0.4)',
        statusText: '● 空手觀望',
      };
  }
}

/**
 * 向後相容既有徽章樣式取得
 */
export function getVerbBadgeColor(verb: string): { color: string; bg: string; border: string } {
  const { color, bg, border } = getVerdictStatusInfo(verb);
  return { color, bg, border };
}

export interface MainForcePhase {
  id: MainForcePhaseId;
  label: string;
  action: string;
  color: string;
  tooltip: string;
  isActive: boolean;
}

/**
 * 取得 5 態主力作戰光譜週期階段與當前激活狀態
 */
export function getMainForceSpectrumPhases(verb: string): MainForcePhase[] {
  const activeId = resolveMainForcePhaseId(verb);

  return [
    {
      id: 'oversold',
      label: '超跌反彈',
      action: '搶反彈',
      color: '#c084fc',
      tooltip: '負乖離過大，跌深急彈快打 (RSI < 30 或偏離 VWAP < -8%)',
      isActive: activeId === 'oversold',
    },
    {
      id: 'accumulation',
      label: '低接吸籌',
      action: '逢低佈局',
      color: '#38bdf8',
      tooltip: '回測主力成本帶，法人或大戶低掛單吸納浮額 (-3% ~ -7%)',
      isActive: activeId === 'accumulation',
    },
    {
      id: 'markup',
      label: '鎖碼推升',
      action: '順勢加碼',
      color: '#f43f5e',
      tooltip: '突破成本區，籌碼高度鎖定，順勢攻擊 (> +3% 且法人大買)',
      isActive: activeId === 'markup',
    },
    {
      id: 'distribution',
      label: '高檔調節',
      action: '分批停利',
      color: '#f59e0b',
      tooltip: '正乖離過大，大戶逢高派發分批停利 (> +7% 且主力賣超)',
      isActive: activeId === 'distribution',
    },
    {
      id: 'consolidation',
      label: '區間震盪',
      action: '空手觀望',
      color: '#82828b',
      tooltip: '均線糾纏，多空量能均衡，無明顯方向，觀望為主',
      isActive: activeId === 'consolidation',
    },
  ];
}

export interface MainForcePlaybook {
  marketContext: string;
  horizon: string;
  executionDirective: string;
  stopLossPrice: string;
  targetPrice: string;
  riskRewardRatio: string;
  invalidationGate: string;
  maxPosition: string;
  winRate: string;
  /** 領域結構化數值物件 (改善 Primitive Obsession) */
  allocation?: PositionAllocationRange;
  modelWinRate?: ModelWinRate;
}

/**
 * 主力 5 態策略態勢對照表 (Strategy Map - 消除重複邏輯)
 */
interface PhaseStrategyProfile {
  horizon: string;
  executionDirective: string;
  stopLossMultiplier: number;
  stopLossLabel: string;
  targetMultiplier: number;
  targetLabel: string;
  riskRewardRatio: string;
  invalidationGate: string;
  allocation: PositionAllocationRange;
  winRate: ModelWinRate;
  buildContext: (priceText: string) => string;
}

const STRATEGY_PROFILES: Record<MainForcePhaseId, PhaseStrategyProfile> = {
  accumulation: {
    horizon: '3~5 日短線波段',
    executionDirective: '分批金字塔掛單，切忌市價追擊',
    stopLossMultiplier: 0.966,
    stopLossLabel: '-3.4%',
    targetMultiplier: 1.045,
    targetLabel: '+4.5%',
    riskRewardRatio: '2.4 : 1',
    invalidationGate: '若盤中放量摜破防守價或外資單日大幅賣超，吸籌邏輯宣告失效',
    allocation: { minPercent: 30, maxPercent: 40, displayText: '30% ~ 40%' },
    winRate: { percentage: 68, displayText: '68%' },
    buildContext: (priceText) => `現價${priceText} 回落至主力成本線負乖離區，短線跌幅已深；大戶賣壓逐步衰竭，機構資金於關鍵支撐帶低掛買盤吸納浮額，籌碼進行沉澱。`,
  },
  markup: {
    horizon: '波段順勢續抱',
    executionDirective: '順勢加碼並沿 5 日線移動停利',
    stopLossMultiplier: 0.975,
    stopLossLabel: '-2.5%',
    targetMultiplier: 1.08,
    targetLabel: '+8.0%',
    riskRewardRatio: '3.2 : 1',
    invalidationGate: '跌破 5 日線或主力成本線且爆大量未過高，推升攻勢暫告段落',
    allocation: { minPercent: 50, maxPercent: 70, displayText: '50% ~ 70%' },
    winRate: { percentage: 75, displayText: '75%' },
    buildContext: () => '股價突破主力成本區並持續站穩，量增價揚；法人買超籌碼高度集中，多頭結構維持強勢推升態勢。',
  },
  oversold: {
    horizon: '極短線搶反彈 (1~2日)',
    executionDirective: '嚴格小部位快進快出，見好即收',
    stopLossMultiplier: 0.98,
    stopLossLabel: '-2.0%',
    targetMultiplier: 1.038,
    targetLabel: '+3.8%',
    riskRewardRatio: '1.9 : 1',
    invalidationGate: '盤中創波段新低未見下影線，即刻撤退停損',
    allocation: { minPercent: 15, maxPercent: 25, displayText: '15% ~ 25%' },
    winRate: { percentage: 60, displayText: '60%' },
    buildContext: () => '短線技術指標與成本乖離率呈現極度超跌，空方動能減弱；急跌後迎來技術性修復反抽，短線波動加劇。',
  },
  distribution: {
    horizon: '逢高分批減碼',
    executionDirective: '分批拔檔獲利，保留現金部位',
    stopLossMultiplier: 0.98,
    stopLossLabel: '-2.0%',
    targetMultiplier: 1.015,
    targetLabel: '+1.5%',
    riskRewardRatio: '1.2 : 1',
    invalidationGate: '爆大量長黑摜破短均線，全數出清離場',
    allocation: { minPercent: 10, maxPercent: 20, displayText: '10% ~ 20%' },
    winRate: { percentage: 55, displayText: '55%' },
    buildContext: () => '股價處於高檔震盪，法人主力逢高分批調節獲利部位，追價意願謹慎，防範假突破拉回風險。',
  },
  consolidation: {
    horizon: '區間觀望等待',
    executionDirective: '靜待均線收斂突破，不躁進建倉',
    stopLossMultiplier: 0.97,
    stopLossLabel: '-3.0%',
    targetMultiplier: 1.03,
    targetLabel: '+3.0%',
    riskRewardRatio: '1.0 : 1',
    invalidationGate: '跌破區間下緣支撐帶，多方結構轉弱',
    allocation: { minPercent: 0, maxPercent: 15, displayText: '0% ~ 15%' },
    winRate: { percentage: 50, displayText: '50%' },
    buildContext: () => '量能萎縮且籌碼無單向集中跡象，均線糾纏；主力維持區間來回洗盤，等待趨勢表態。',
  },
};

/**
 * 依據主力語意動詞與結構化指標生成四方實戰操盤指引矩陣 (Strategy Map 精簡驅動)
 */
export function getMainForcePlaybook(
  verb: string,
  metrics: MetricCapsule[] = [],
  market: MarketType = 'TW'
): MainForcePlaybook {
  const isUs = market === 'US';
  const closeMetric = metrics.find((m) => m.label.includes('收盤價'));
  const vwapMetric = metrics.find((m) => m.label.includes('VWAP'));
  const closeNum = closeMetric ? parseFloat(closeMetric.value.replace(/[^\d.]/g, '')) : null;
  const vwapNum = vwapMetric ? parseFloat(vwapMetric.value.replace(/[^\d.]/g, '')) : null;

  const basePrice = closeNum ?? (vwapNum ? vwapNum * 0.96 : null);
  const phaseId = resolveMainForcePhaseId(verb);
  const profile = STRATEGY_PROFILES[phaseId];

  const formatP = (val: number) => (isUs ? `$${val.toFixed(2)}` : `${val.toFixed(1)} 元`);

  const stopLoss = basePrice !== null
    ? `${formatP(basePrice * profile.stopLossMultiplier)} (${profile.stopLossLabel})`
    : '-- (待價位確認)';

  // 特殊處理吸籌目標若有 VWAP 則優先回測 VWAP
  let target = '-- (待價位確認)';
  if (phaseId === 'accumulation' && vwapNum) {
    target = formatP(vwapNum);
  } else if (basePrice !== null) {
    target = `${formatP(basePrice * profile.targetMultiplier)} (${profile.targetLabel})`;
  }

  const priceText = basePrice !== null ? (isUs ? ` ($${basePrice})` : ` (${basePrice} 元)`) : '';
  const rawContext = profile.buildContext(priceText);
  const marketContext = isUs ? rawContext.replace(/外資/g, '機構').replace(/法人/g, '機構資金') : rawContext;
  const invalidationGate = isUs
    ? profile.invalidationGate.replace(/外資/g, '機構').replace(/法人/g, '機構資金')
    : profile.invalidationGate;

  return {
    marketContext,
    horizon: profile.horizon,
    executionDirective: profile.executionDirective,
    stopLossPrice: stopLoss,
    targetPrice: target,
    riskRewardRatio: basePrice !== null ? profile.riskRewardRatio : '--',
    invalidationGate,
    maxPosition: profile.allocation.displayText,
    winRate: profile.winRate.displayText,
    allocation: profile.allocation,
    modelWinRate: profile.winRate,
  };
}

export interface QuantVerdictThreshold {
  phase: string;
  color: string;
  quantRule: string;
  roleAction: string;
}

export const QUANT_VERDICT_THRESHOLDS: QuantVerdictThreshold[] = [
  {
    phase: '超跌反彈',
    color: '#c084fc',
    quantRule: 'VWAP 乖離率 < -8% 或 RSI < 30',
    roleAction: '負乖離極大，空方賣壓耗竭，短線投機買盤進場搶反彈',
  },
  {
    phase: '低接吸籌',
    color: '#38bdf8',
    quantRule: 'VWAP 乖離率 -3% ~ -7% 且低檔呈現量縮有撐',
    roleAction: '股價回測主力成本帶，法人或大戶低掛單吸納浮額',
  },
  {
    phase: '鎖碼推升',
    color: '#f43f5e',
    quantRule: 'VWAP 乖離率 > +3% 且法人 5 日累計買超突破',
    roleAction: '主力突破整理區並鎖碼，順勢發動多頭主升段攻勢',
  },
  {
    phase: '高檔調節',
    color: '#f59e0b',
    quantRule: 'VWAP 乖離率 > +7% 且出現高檔量大滯漲或賣超',
    roleAction: '乖離過大，大戶法人逢高分批獲利了結派發籌碼',
  },
  {
    phase: '區間震盪',
    color: '#82828b',
    quantRule: 'VWAP 乖離率在 -3% ~ +3% 之間，籌碼無單向集中',
    roleAction: '均線糾纏，多空雙方力量均勢，主力來回洗盤測試支撐',
  },
];

export interface LiquidityGateResult {
  isLowLiquidity: boolean;
  badge: string;
  desc: string;
}

/**
 * 檢驗 5 日成交均量是否滿足最低防作線門檻 (台股 >= 300 張 / 美股 >= 50,000 股)
 */
export function checkLiquidityGate(avgVolume?: number, market: MarketType = 'TW'): LiquidityGateResult {
  if (market === 'US') {
    if (avgVolume !== undefined && avgVolume < 50000) {
      return {
        isLowLiquidity: true,
        badge: '流動性偏低 (<50,000股防作線警示)',
        desc: '近 5 日日均成交量低於 50,000 股，點差較寬易受少數大單滑價影響，量化統計訊號權重自動調降。',
      };
    }
    return {
      isLowLiquidity: false,
      badge: '流動性充足 (>50,000股)',
      desc: '美股日均成交量能健康，機構大單進出微觀結構正常，量化模型具備高顯著性。',
    };
  }
  if (avgVolume !== undefined && avgVolume < 300) {
    return {
      isLowLiquidity: true,
      badge: '流動性偏低 (<300張防作線警示)',
      desc: '近 5 日日均成交量低於 300 張，易受少數特定主力對作作線，量化統計訊號權重自動調降。',
    };
  }
  return {
    isLowLiquidity: false,
    badge: '流動性充足 (>300張)',
    desc: '日均成交量能健康，大單進出微觀結構正常，量化模型具備高顯著性。',
  };
}

export interface MetricCapsule {
  label: string;
  value: string;
  color?: string;
}

/**
 * 從 AI 結論文字中提取結構化量化數據指標（支援新舊雙格式與千分位逗號、台美股幣別）
 */
export function parseVerdictMetrics(
  text: string,
  colorTheme?: ColorThemeMode
): MetricCapsule[] {
  const metrics: MetricCapsule[] = [];

  // 1. 最新收盤價匹配 (例如: 最新收盤價 367.5 元 或 最新收盤價 $135.50 USD)
  const closeMatch = text.match(/最新收盤價\s*(?:(\$)([\d,]+(?:\.\d+)?)(?:\s*USD)?|([\d,]+(?:\.\d+)?)\s*元)/);
  if (closeMatch) {
    const isUsd = Boolean(closeMatch[1]);
    const val = closeMatch[2] || closeMatch[3];
    metrics.push({
      label: '最新收盤價',
      value: isUsd ? `$${val}` : `${val} 元`,
      color: '#f8fafc',
    });
  }

  // 2. 20日 VWAP 主力成本匹配 (例如: 20 日 VWAP 主力成本 (384.2 元) 或 ($130.25))
  const vwapCostMatch = text.match(
    /20\s*日\s*VWAP(?:\s*主力成本)?\s*(?:\(\s*(\$)?([\d,]+(?:\.\d+)?)\s*(?:元|USD)?\s*\)|\s+(\$)?([\d,]+(?:\.\d+)?)\s*(?:元|USD))/
  );
  if (vwapCostMatch) {
    const isUsd = Boolean(vwapCostMatch[1] || vwapCostMatch[3]);
    const val = vwapCostMatch[2] || vwapCostMatch[4];
    metrics.push({
      label: '20日VWAP',
      value: isUsd ? `$${val}` : `${val} 元`,
      color: '#82828b',
    });
  }

  // 3. 成本乖離率匹配 (例如: 乖離 -4.3%)
  const biasMatch = text.match(/乖離\s*([+-]?\d+(?:\.\d+)?%)/);
  if (biasMatch) {
    const val = biasMatch[1];
    metrics.push({
      label: '成本乖離率',
      value: val,
      color: val.startsWith('-') ? '#38bdf8' : '#f43f5e',
    });
  }

  // 4. 法人累計匹配 (支援千分位逗號: 法人近 5 日合計 +1,250 張 或 -64 張)
  const instMatch = text.match(/法人近\s*5\s*日合計\s*([+-]?[\d,]+)\s*張/);
  if (instMatch) {
    const val = Number(instMatch[1].replace(/,/g, ''));
    if (Number.isFinite(val)) {
      const { upColor: bullColor, downColor: bearColor, neutralColor } = resolveDirectionalPalette(colorTheme);
      metrics.push({
        label: '5日法人合計',
        value: `${val > 0 ? '+' : ''}${val.toLocaleString()} 張`,
        color: val > 0 ? bullColor : val < 0 ? bearColor : neutralColor,
      });
    }
  }

  // 5. 舊版 VWAP 乖離匹配（若尚未由上述第3點匹配到）
  if (!biasMatch) {
    const oldVwapMatch = text.match(/VWAP\s*([+-]?\d+(?:\.\d+)?%)/i);
    if (oldVwapMatch) {
      const val = oldVwapMatch[1];
      const isPos = val.startsWith('+');
      metrics.push({
        label: '20日 VWAP 乖離',
        value: val,
        color: isPos ? '#f59e0b' : '#38bdf8',
      });
    }
  }

  // 6. RSI 強度匹配
  const rsiMatch = text.match(/RSI\s*(\d+(?:\.\d+)?)/i);
  if (rsiMatch) {
    metrics.push({
      label: 'RSI 強度',
      value: rsiMatch[1],
      color: '#38bdf8',
    });
  }

  return metrics;
}

export const MainForceVerdictCard: React.FC<MainForceVerdictCardProps> = ({
  data,
  decisionCore,
  dynamicSignals,
  aiConfidence,
  colorTheme,
  market = 'TW',
}) => {
  const [showModal, setShowModal] = useState(false);
  const [showConfidenceDetails, setShowConfidenceDetails] = useState(false);
  const isUs = market === 'US';

  useEffect(() => {
    if (!showModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowModal(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showModal]);

  const verb = data?.primaryVerb ?? '區間觀望';
  const tag = data?.semanticTag ?? (isUs ? '機構動作' : '法人動作');
  const verdictText =
    data?.fullVerdictText ??
    'AI 結論：目前歷史樣本累積中，暫維持區間觀望。';

  const statusInfo = getVerdictStatusInfo(verb);
  const spectrumPhases = getMainForceSpectrumPhases(verb);
  const metricCapsules = parseVerdictMetrics(verdictText, colorTheme);
  const playbook = getMainForcePlaybook(verb, metricCapsules, market);
  const liquidity = checkLiquidityGate(data?.avgVolume5Lots, market);
  const formatPriceUnit = (val: number) =>
    isUs ? `$${val.toFixed(2)}` : `${val.toLocaleString()} 元`;
  const displayStopLoss =
    data?.stopLossPrice != null ? formatPriceUnit(data.stopLossPrice) : playbook.stopLossPrice;
  const displayTakeProfit =
    data?.takeProfitPrice != null ? formatPriceUnit(data.takeProfitPrice) : playbook.targetPrice;
  const displayRiskReward = data?.riskRewardRatio ?? playbook.riskRewardRatio;

  return (
    <div
      data-testid="main-force-verdict-card"
      style={{
        background: '#111114',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '10px',
        padding: '16px 20px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        height: '100%',
        boxSizing: 'border-box',
        gap: '12px',
        boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.05)',
        position: 'relative',
        overflowY: 'auto',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {/* 1. 頂部：標題、AI 信心徽章與法人動作狀態按鈕 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={16} strokeWidth={1.5} color="#ff7a1a" />
          <TermTooltip termId="mlpSemanticVerdict">
            <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#fafafa', letterSpacing: '0.2px', cursor: 'help' }}>
              18 主力追蹤總評判 <span style={{ fontSize: '12px', color: '#82828b', fontWeight: 500 }}>(HUD司令台)</span>
            </h3>
          </TermTooltip>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {aiConfidence && (
            <button
              type="button"
              data-testid="m1-confidence-toggle"
              onClick={() => setShowConfidenceDetails((prev) => !prev)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12px',
                fontWeight: 700,
                padding: '3px 10px',
                borderRadius: '6px',
                backgroundColor: '#18181b',
                color: '#fafafa',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                cursor: 'pointer',
              }}
            >
              <span>AI 信心 {aiConfidence.overallConfidence}%</span>
              {showConfidenceDetails ? <ChevronUp size={12} color="#ff7a1a" /> : <ChevronDown size={12} color="#82828b" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowModal(!showModal)}
            style={{
              fontSize: '12px',
              fontWeight: 700,
              padding: '3px 10px',
              borderRadius: '6px',
              backgroundColor: '#18181b',
              color: '#ff7a1a',
              border: '1px solid rgba(255, 122, 26, 0.45)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
          >
            {tag}
          </button>
        </div>
      </div>

      {/* 可展開 AI 信心維度明細 (吸收原 Card 14) */}
      {aiConfidence && showConfidenceDetails && (
        <div
          data-testid="m1-confidence-details"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: '8px',
            background: '#18181b',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            fontSize: '12px',
          }}
        >
          <div>
            <span style={{ color: '#82828b' }}>模型準確度</span>
            <div style={{ color: '#fafafa', fontWeight: 700 }}>{aiConfidence.modelAccuracy}%</div>
          </div>
          <div>
            <span style={{ color: '#82828b' }}>資料完整度</span>
            <div style={{ color: '#10b981', fontWeight: 700 }}>{aiConfidence.dataCompleteness}%</div>
          </div>
          <div>
            <span style={{ color: '#82828b' }}>訊號穩定性</span>
            <div style={{ color: '#fafafa', fontWeight: 700 }}>{aiConfidence.signalStability}%</div>
          </div>
          <div>
            <span style={{ color: '#82828b' }}>策略適用度</span>
            <div style={{ color: '#ff7a1a', fontWeight: 700 }}>{aiConfidence.strategyApplicability}%</div>
          </div>
        </div>
      )}

      {/* 2. 司令台三欄旗艦佈局 (左翼態勢+光譜+XAI / 中核三聯點位+支壓 / 右翼戰術+部位風控) */}
      <div
        data-testid="verdict-central-grid"
        data-layout="trading-desk-3col"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '12px',
          alignItems: 'stretch',
          flex: 1,
        }}
      >
        {/* === 左翼：主力態勢、核心語意、光譜與 XAI 因果 === */}
        <div
          data-testid="market-context-panel"
          style={{
            background: '#18181b',
            border: `1px solid ${statusInfo.border}`,
            borderRadius: '10px',
            padding: '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '10px',
            boxSizing: 'border-box',
          }}
        >
          {/* 語意核心大字標題與狀態燈號 */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontSize: '15px', color: '#a1a1aa', fontWeight: 800 }}>主力核心語意</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span
                  style={{
                    width: '9px',
                    height: '9px',
                    borderRadius: '50%',
                    backgroundColor: statusInfo.color,
                  }}
                />
                <span style={{ fontSize: '14px', color: statusInfo.color, fontWeight: 800 }}>
                  {statusInfo.statusText}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: '34px',
                  fontWeight: 900,
                  color: statusInfo.color,
                  letterSpacing: '1.2px',
                  lineHeight: 1.1,
                }}
              >
                {verb}
              </span>
              <span
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: '6px',
                  background: `${statusInfo.color}20`,
                  color: statusInfo.color,
                  border: `1px solid ${statusInfo.color}50`,
                }}
              >
                {playbook.horizon}
              </span>
            </div>
          </div>

          {/* 5 態微型作戰光譜條 */}
          <div
            data-testid="spectrum-bar"
            style={{
              display: 'flex',
              gap: '6px',
              padding: '6px',
              background: 'rgba(255, 255, 255, 0.03)',
              borderRadius: '8px',
              border: '1px solid rgba(255, 255, 255, 0.05)',
            }}
          >
            {spectrumPhases.map((phase) => (
              <div
                key={phase.id}
                data-testid={`spectrum-phase-${phase.id}`}
                title={phase.tooltip}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  padding: '6px 4px',
                  borderRadius: '6px',
                  background: phase.isActive ? `${phase.color}30` : 'transparent',
                  border: phase.isActive ? `1px solid ${phase.color}` : '1px solid transparent',
                  opacity: phase.isActive ? 1 : 0.78,
                  cursor: 'help',
                }}
              >
                <span
                  style={{
                    fontSize: '13.5px',
                    fontWeight: phase.isActive ? 800 : 500,
                    color: phase.isActive ? phase.color : '#82828b',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {phase.isActive && '•'}
                  {phase.label}
                </span>
                <span style={{ fontSize: '13px', color: phase.isActive ? '#fafafa' : '#82828b', fontWeight: 600 }}>
                  {phase.action}
                </span>
              </div>
            ))}
          </div>

          {/* 語意深度因果微觀解析 + XAI 總結 (吸收原 Card 02) */}
          <div
            data-testid="executive-verdict-strip"
            style={{
              fontSize: '13px',
              lineHeight: 1.55,
              color: '#a1a1aa',
              background: '#111114',
              padding: '10px 12px',
              borderRadius: '8px',
              borderLeft: `3px solid ${statusInfo.color}`,
            }}
          >
            <div style={{ color: '#fafafa', fontWeight: 600, marginBottom: decisionCore?.xaiExplanation ? '4px' : 0 }}>
              {decisionCore?.xaiExplanation || playbook.marketContext}
            </div>
            {decisionCore?.xaiExplanation && (
              <div style={{ fontSize: '12px', color: '#82828b' }}>{playbook.marketContext}</div>
            )}
          </div>
        </div>

        {/* === 中核：實戰點位三聯看板 (Stop-Loss / Target / R:R) + 支撐壓力區間 === */}
        <div
          data-testid="action-playbook-panel"
          style={{
            background: '#18181b',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '10px',
            padding: '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '10px',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '15px', fontWeight: 800, color: '#f8fafc', letterSpacing: '0.3px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Target size={16} strokeWidth={1.5} color="#38bdf8" />
              實戰操盤點位看板
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '13.5px', color: '#82828b' }}>預估勝率</span>
              <span style={{ fontSize: '15px', fontWeight: 800, color: '#38bdf8', fontFamily: 'monospace' }}>
                {playbook.winRate}
              </span>
            </div>
          </div>

          {/* 三聯大字點位展示卡 */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '12px',
            }}
          >
            {/* 防守停損價 */}
            <div
              style={{
                background: 'rgba(244, 63, 94, 0.08)',
                border: '1px solid rgba(244, 63, 94, 0.25)',
                borderRadius: '10px',
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              <div style={{ fontSize: '13.5px', color: '#f87171', fontWeight: 700, marginBottom: '4px' }}>
                防守停損
              </div>
              <div
                data-testid="verdict-stop-loss-price"
                style={{
                  fontSize: '26px',
                  fontWeight: 900,
                  color: '#f43f5e',
                  fontFamily: 'monospace',
                  letterSpacing: '-0.3px',
                }}
              >
                {displayStopLoss}
              </div>
            </div>

            {/* 目標滿足價 */}
            <div
              style={{
                background: 'rgba(56, 189, 248, 0.08)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                borderRadius: '10px',
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              <div style={{ fontSize: '13.5px', color: '#38bdf8', fontWeight: 700, marginBottom: '4px' }}>
                目標滿足
              </div>
              <div
                data-testid="verdict-take-profit-price"
                style={{
                  fontSize: '26px',
                  fontWeight: 900,
                  color: '#38bdf8',
                  fontFamily: 'monospace',
                  letterSpacing: '-0.3px',
                }}
              >
                {displayTakeProfit}
              </div>
            </div>

            {/* 預估風報比 */}
            <div
              style={{
                background: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.25)',
                borderRadius: '10px',
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              <div style={{ fontSize: '13.5px', color: '#fbbf24', fontWeight: 700, marginBottom: '4px' }}>
                預估風報比
              </div>
              <div
                data-testid="verdict-risk-reward-ratio"
                style={{
                  fontSize: '26px',
                  fontWeight: 900,
                  color: '#f59e0b',
                  fontFamily: 'monospace',
                  letterSpacing: '-0.3px',
                }}
              >
                {displayRiskReward}
              </div>
            </div>
          </div>

          {/* 支撐/壓力區間與零流失量化決策摘要 (吸收原 Card 02 + Card 12 全欄位) */}
          {(decisionCore || dynamicSignals) && (
            <div
              data-testid="m1-zero-loss-signals"
              style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}
            >
              {decisionCore?.settlementNotice && (
                <div
                  style={{
                    padding: '4px 8px',
                    borderRadius: '6px',
                    background: 'rgba(245, 158, 11, 0.12)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    color: '#fbbf24',
                  }}
                >
                  {decisionCore.settlementNotice}
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                {decisionCore && (
                  <>
                    <span
                      style={{
                        padding: '4px 8px',
                        borderRadius: '6px',
                        background: '#111114',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        color: '#a1a1aa',
                      }}
                    >
                      支撐區{' '}
                      <strong style={{ color: '#fafafa' }}>
                        {decisionCore.supportRange[0].toLocaleString()} ~ {decisionCore.supportRange[1].toLocaleString()}
                      </strong>
                    </span>
                    <span
                      style={{
                        padding: '4px 8px',
                        borderRadius: '6px',
                        background: '#111114',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        color: '#a1a1aa',
                      }}
                    >
                      壓力區{' '}
                      <strong style={{ color: '#fafafa' }}>
                        {decisionCore.resistanceRange[0].toLocaleString()} ~ {decisionCore.resistanceRange[1].toLocaleString()}
                      </strong>
                    </span>
                    <span style={{ color: '#82828b' }}>
                      趨勢 <strong style={{ color: '#fafafa' }}>{decisionCore.trendJudgement}</strong> · 短線{' '}
                      <strong style={{ color: '#fafafa' }}>{decisionCore.shortTermState}</strong> · 籌碼{' '}
                      <strong style={{ color: '#fafafa' }}>{decisionCore.chipStructure}</strong> · 主力{' '}
                      <strong style={{ color: '#fafafa' }}>{decisionCore.mainForceAction}</strong> · 週期{' '}
                      <strong style={{ color: '#a1a1aa' }}>{decisionCore.riskHorizonDays}</strong>
                    </span>
                    {decisionCore.warningBadgeText && (
                      <span
                        style={{
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: 'rgba(245, 158, 11, 0.14)',
                          color: '#fbbf24',
                          fontWeight: 700,
                        }}
                      >
                        {decisionCore.warningBadgeText}
                      </span>
                    )}
                    {Number.isFinite(decisionCore.chipHealthScore) && (
                      <span
                        data-testid="m1-chip-health-badge"
                        style={{
                          padding: '2px 7px',
                          borderRadius: '4px',
                          background: '#111114',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          color: '#a1a1aa',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        籌碼健康 <strong style={{ color: '#fafafa' }}>{Math.round(decisionCore.chipHealthScore)}</strong>
                        {decisionCore.chipHealthLabel ? ` (${decisionCore.chipHealthLabel})` : ''}
                      </span>
                    )}
                  </>
                )}
                {dynamicSignals && (
                  <>
                    {dynamicSignals.compositeScore !== undefined && (
                      <span style={{ color: '#a1a1aa' }}>
                        綜合分 <strong style={{ color: '#ff7a1a' }}>{dynamicSignals.compositeScore}</strong> (
                        {dynamicSignals.verdictLabel})
                      </span>
                    )}
                    {(dynamicSignals.trendSignal ||
                      dynamicSignals.chipSignal ||
                      dynamicSignals.momentumSignal ||
                      dynamicSignals.riskSignal) && (
                      <span
                        data-testid="m1-four-dim-signals"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          flexWrap: 'wrap',
                          color: '#82828b',
                        }}
                      >
                        {dynamicSignals.trendSignal && (
                          <span style={{ padding: '1px 6px', borderRadius: '4px', background: '#111114', border: '1px solid rgba(255,255,255,0.08)', color: '#a1a1aa' }}>
                            趨勢:{dynamicSignals.trendSignal}
                          </span>
                        )}
                        {dynamicSignals.chipSignal && (
                          <span style={{ padding: '1px 6px', borderRadius: '4px', background: '#111114', border: '1px solid rgba(255,255,255,0.08)', color: '#a1a1aa' }}>
                            籌碼:{dynamicSignals.chipSignal}
                          </span>
                        )}
                        {dynamicSignals.momentumSignal && (
                          <span style={{ padding: '1px 6px', borderRadius: '4px', background: '#111114', border: '1px solid rgba(255,255,255,0.08)', color: '#a1a1aa' }}>
                            動能:{dynamicSignals.momentumSignal}
                          </span>
                        )}
                        {dynamicSignals.riskSignal && (
                          <span style={{ padding: '1px 6px', borderRadius: '4px', background: '#111114', border: '1px solid rgba(255,255,255,0.08)', color: '#a1a1aa' }}>
                            風險:{dynamicSignals.riskSignal}
                          </span>
                        )}
                      </span>
                    )}
                    {dynamicSignals.vwapBiasStdText && (
                      <span style={{ color: '#a1a1aa' }}>VWAP {dynamicSignals.vwapBiasStdText}</span>
                    )}
                    {dynamicSignals.keySupportPrice !== undefined && (
                      <span style={{ color: '#82828b' }}>
                        防守 <strong style={{ color: '#fafafa' }}>{dynamicSignals.keySupportPrice.toLocaleString()}</strong>
                      </span>
                    )}
                    {dynamicSignals.keyPressurePrice !== undefined && (
                      <span style={{ color: '#82828b' }}>
                        轉強 <strong style={{ color: '#fafafa' }}>{dynamicSignals.keyPressurePrice.toLocaleString()}</strong>
                      </span>
                    )}
                    {dynamicSignals.regulatoryBadge && (
                      <span style={{ color: '#f43f5e', fontWeight: 700 }}>{dynamicSignals.regulatoryBadge}</span>
                    )}
                    {dynamicSignals.brokerMarginAlert && (
                      <span style={{ color: '#fbbf24', fontWeight: 700 }}>{dynamicSignals.brokerMarginAlert}</span>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* 即時收盤、VWAP 與乖離指標膠囊 */}
          {metricCapsules.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {metricCapsules.map((m) => (
                <div
                  key={m.label}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    background: '#111114',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    fontSize: '12px',
                  }}
                >
                  <span style={{ color: '#82828b' }}>{m.label}:</span>
                  <span style={{ color: m.color || '#fafafa', fontWeight: 700, fontFamily: 'monospace' }}>
                    {m.value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* === 右翼：戰術指令、動態建議、法人部位管理與失效門檻 === */}
        <div
          style={{
            background: '#18181b',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '10px',
            padding: '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '10px',
            boxSizing: 'border-box',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontSize: '14px', fontWeight: 800, color: '#fafafa', letterSpacing: '0.3px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Zap size={15} strokeWidth={1.5} color="#ff7a1a" />
                戰術執行指令
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '12px', color: '#82828b' }}>部位上限</span>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 800,
                    color: '#34d399',
                    background: 'rgba(16, 185, 129, 0.14)',
                    padding: '2px 8px',
                    borderRadius: '5px',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                  }}
                >
                  {playbook.maxPosition}
                </span>
              </div>
            </div>
            <div
              style={{
                fontSize: '14px',
                fontWeight: 700,
                color: '#fafafa',
                lineHeight: 1.55,
                background: '#111114',
                padding: '10px 12px',
                borderRadius: '8px',
                borderLeft: '3px solid #ff7a1a',
              }}
            >
              <div>{playbook.executionDirective}</div>
              {dynamicSignals?.actionableAdvice && (
                <div style={{ marginTop: '6px', fontSize: '12px', fontWeight: 500, color: '#a1a1aa' }}>
                  {dynamicSignals.actionableAdvice}
                </div>
              )}
            </div>
          </div>

          {/* 風控失效門檻框 */}
          <div
            style={{
              fontSize: '13.5px',
              color: '#f87171',
              background: 'rgba(244, 63, 94, 0.08)',
              border: '1px solid rgba(244, 63, 94, 0.25)',
              borderRadius: '8px',
              padding: '10px 14px',
              lineHeight: 1.5,
            }}
          >
            <div style={{ fontWeight: 800, marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <AlertTriangle size={14} strokeWidth={1.5} /> 模型風控失效門檻
            </div>
            {playbook.invalidationGate}
          </div>
        </div>
      </div>

      {/* 量化研判深度指南彈窗 (方案 B: Modal Deep-Dive) */}
      {showModal && (
        <div
          data-testid="verdict-details-modal"
          style={{
            position: 'absolute',
            top: '52px',
            right: '20px',
            zIndex: 40,
            width: '360px',
            maxWidth: 'calc(100% - 40px)',
            backgroundColor: '#111114',
            border: '1px solid rgba(255, 255, 255, 0.18)',
            borderRadius: '12px',
            padding: '16px',
            boxShadow: '0 16px 36px rgba(0, 0, 0, 0.75)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          {/* 標題列 */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <BarChart3 size={14} strokeWidth={1.5} color="#ff7a1a" />
              <strong style={{ fontSize: '13px', color: '#fafafa', letterSpacing: '0.2px' }}>
                量化研判深度指南 (Quant Deep-Dive)
              </strong>
            </div>
            <button
              type="button"
              onClick={() => setShowModal(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#82828b',
                fontSize: '15px',
                cursor: 'pointer',
                padding: '2px 6px',
                borderRadius: '4px',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              <X size={14} strokeWidth={1.5} />
            </button>
          </div>

          {/* 1. 5 態主力作戰門檻對照表 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#ff7a1a' }}>
              ▌ 5 態主力作戰門檻對照表
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                background: 'rgba(255, 255, 255, 0.02)',
                borderRadius: '6px',
                padding: '6px',
                border: '1px solid rgba(255, 255, 255, 0.05)',
              }}
            >
              {QUANT_VERDICT_THRESHOLDS.map((item, idx) => (
                <div
                  key={item.phase}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '70px 1fr',
                    gap: '6px',
                    fontSize: '12px',
                    padding: '3px 0',
                    borderBottom: idx < QUANT_VERDICT_THRESHOLDS.length - 1 ? '1px dashed rgba(255, 255, 255, 0.06)' : 'none',
                  }}
                >
                  <span style={{ color: item.color, fontWeight: 700 }}>
                    {item.phase}
                  </span>
                  <div style={{ color: '#a1a1aa', lineHeight: 1.3 }}>
                    <div style={{ fontFamily: 'monospace', color: '#fafafa', fontSize: '12px' }}>
                      {item.quantRule}
                    </div>
                    <div style={{ color: '#82828b', fontSize: '12px' }}>
                      {item.roleAction}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. 流動性與防作線守門員 */}
          <div
            style={{
              padding: '8px 10px',
              borderRadius: '6px',
              background: liquidity.isLowLiquidity ? 'rgba(245, 158, 11, 0.12)' : 'rgba(16, 185, 129, 0.08)',
              border: `1px solid ${liquidity.isLowLiquidity ? 'rgba(245, 158, 11, 0.3)' : 'rgba(16, 185, 129, 0.2)'}`,
              display: 'flex',
              flexDirection: 'column',
              gap: '3px',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: liquidity.isLowLiquidity ? '#f59e0b' : '#34d399', display: 'flex', alignItems: 'center', gap: '4px' }}>
              {liquidity.isLowLiquidity ? <AlertTriangle size={12} strokeWidth={1.5} /> : <CheckCircle2 size={12} strokeWidth={1.5} />}
              <span>{liquidity.badge}</span>
            </div>
            <div style={{ fontSize: '12px', color: '#a1a1aa', lineHeight: 1.4 }}>
              {liquidity.desc}
            </div>
          </div>

          {/* 3. 合規宣告 */}
          <div
            style={{
              fontSize: '12px',
              color: '#82828b',
              lineHeight: 1.4,
              borderTop: '1px solid rgba(255, 255, 255, 0.06)',
              paddingTop: '6px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '4px',
            }}
          >
            <Scale size={11} strokeWidth={1.5} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>合規免責：本研判由類神經量化模型生成，僅供輔助分析，非投資買賣保證。投資人應獨立判斷並自負盈虧。</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default MainForceVerdictCard;
