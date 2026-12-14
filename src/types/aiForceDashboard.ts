import { MarketType } from './stock';

/**
 * 頂部行情 Bar 資料模型
 */
export interface MarketBarData {
  currentPrice?: number;
  change?: number;
  changePercent?: number;
  volumeShares?: number; // 成交量 (張)
  transactionCount?: number; // 成交筆數
  openPrice?: number;
  highPrice?: number;
  lowPrice?: number;
  latestTradingDate: string; // YYYY-MM-DD
  dataPointsCount: number; // 資料筆數，例如 98 日
  dataSourceText: string; // 例如: "日 K TWSE | 法人 TWSE | 融資券 FinMind"
  dataRangeText: string; // 例如: "2026-05-04 ~ 2026-09-18，共 98 個交易日，法人資料 20 日"

  isSettled?: boolean; // 是否已達正式收盤且盤後數據結算完畢
  anchorTradingDate?: string; // 量化分析基準日 (YYYY-MM-DD)
  settlementReason?: string; // 未結算之說明提示
  marketStatusTag?: 'NORMAL' | 'ATTENTION' | 'DISPOSITION'; // 注意股票或處置股票狀態標籤
  statusTag?: 'NORMAL' | 'ATTENTION' | 'DISPOSITION'; // 相容處置狀態標記別名
  currency?: 'TWD' | 'USD'; // 標的計價幣別
  volumeUnit?: '張' | '股'; // 成交量單位
  intradayQuote?: {
    price: number;
    change: number;
    changePercent: number;
    updatedAt?: string;
  };
  statusBadges: {
    aiScanActive: boolean;
    mainForceTracking: boolean;
    marketStatus: 'NORMAL' | 'VOLATILITY' | 'ALERT';
    volatilityAlert: boolean;
  };
}

/**
 * 主 K 線週期切片模式
 */
export type KlinePeriodMode = '30D' | '60D' | '120D' | '250D';

/**
 * 主 K 線副圖指標切換模式
 */
export type SubchartIndicatorMode = 'VOL' | 'KD' | 'MACD' | 'RSI';

/**
 * 01 主 K 線單根資料項 (含均線與副圖技術指標)
 */
export interface KlineCandleItem {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  transactions?: number;
  isIntraday?: boolean;
  ma5?: number;
  ma10?: number;
  ma20?: number;
  ma60?: number;
  ma250?: number; // MA250 (年線)
  k?: number; // KD 之 K 值 (0~100)
  d?: number; // KD 之 D 值 (0~100)
  j?: number; // KDJ 之 J 值 (3K - 2D，Spec 0245 T03)
  dif?: number; // MACD 快線 DIF
  macd?: number; // MACD 慢線 DEA
  macdHist?: number; // MACD 柱狀體
  rsi?: number; // RSI14 (0~100)
  rsi6?: number; // RSI6 短線速動 (0~100，Spec 0245 T03)
}

/**
 * 01 主 K 線與關鍵價位
 */
export interface KlineSystemData {
  candles: KlineCandleItem[];
  keyLevels: {
    highResistance: number; // 高檔壓力區
    mainForceCost: number; // 主力成本
    supportLevel: number; // 支撐區
  };
}

/**
 * 02 AI 決策核心 (9 大維度)
 */
export interface DecisionCoreData {
  warningBadgeText: string; // "AI WARNING"
  trendJudgement: string; // "中性偏多"
  shortTermState: string; // "區間震盪"
  mainForceAction: string; // "調節減碼"
  chipStructure: string; // "中性"
  dayTradeRiskPercent: number; // 53%
  chipHealthScore: number; // 55
  chipHealthLabel: string; // "普通"
  supportRange: [number, number]; // [1875.0, 1730.0]
  resistanceRange: [number, number]; // [2490.0, 2490.0]
  riskHorizonDays: string; // "1~4 個交易日"
  settlementNotice?: string; // 尚未收盤結算時之警示橫幅文案
  xaiExplanation?: string; // 白話文因果判讀文案 (XAI)
}

/**
 * 03 多維度判讀 (6 維雷達)
 */
export interface MultiDimensionRadarData {
  overallScore: number; // 56
  overallGrade: 'A' | 'B' | 'C' | 'D'; // "C"
  dimensions: {
    institutional: number; // 法人
    trend: number; // 動態/趨勢
    chips: number; // 籌碼
    liquidity: number; // 流動性
    volatility: number; // 波動
    momentum: number; // 動能
  };
}

/**
 * 04 AI 籌碼熱區圖 (Volume Profile)
 */
export interface VolumeProfileBucket {
  label: string; // "壓力區" | "大量成交區" | "密集成交區" | "橫平區" | "支撐區"
  priceMin: number;
  priceMax: number;
  percentage: number; // 4, 17, 9, 9, 87 等
  type: 'resistance' | 'heavy' | 'dense' | 'flat' | 'support';
}

export interface HeatmapColumn {
  id: string;
  label: string;
  cells: string[];
}

export interface VolumeProfileData {
  buckets: VolumeProfileBucket[];
  bullBearFooterTag: string; // "多多多多多"
  priceTicks?: number[]; // 自適應 5 階 Y 軸價格刻度 (由大到小)
  heatmapColumns?: HeatmapColumn[]; // 4 欄週期熱力數據 (5日/10日/20日/60日)
  currentPrice?: number; // 最新收盤價
  currentPriceYRatio?: number; // 最新現價落於熱區圖之相對高度比例 (0~1)
  isEmpty?: boolean;
}

/**
 * 05 風險雷達圖 (5 維蛛網)
 */
export interface RiskSpiderData {
  liquidityRisk: number; // 0-100
  volatilityRisk: number;
  trendRisk: number;
  institutionalRisk: number;
  chipRisk: number;
  mainForceRiskLevel: 'LOW' | 'MEDIUM' | 'MEDIUM_HIGH' | 'HIGH'; // "中高"
  mainForceRiskIndex: number; // 60%
}

/**
 * 06 累積型 AI 預測路徑圖 (60日統計機率路徑)
 */
export interface ForecastConeData {
  bullishProb: number; // 47%
  rangeProb: number; // 11%
  bearishProb: number; // 42%
  mainForceDirectionProb: number; // 多頭 52%
  annualizedDriftPercent: number; // +19.7%
  timeNodes: {
    dayOffset: number; // 0, 3, 5, 10
    label: string; // "今日", "3日後", "5日後", "10日後"
    upperPrice: number;
    medianPrice: number;
    lowerPrice: number;
  }[];
}

/**
 * 07 主力成本結構分佈圖 - 時序成本帶成交量節點 (Spec 0144)
 */
export interface CostBandTimeNode {
  dateLabel: string; // e.g. "06/25", "07/10", "08/10", "08/31"
  inventoryVol: number; // 倉儲區 (>5%)
  trappedVol: number; // 套牢區 (-2~-5%)
  costVol: number; // 主力成本區 (±2%)
  heavyVol: number; // 大量成交區 (±2~5%)
  totalVolume: number;
}

/**
 * 07 主力成本結構分佈圖 (VWAP 面積堆疊)
 */
export interface VwapCostStructureData {
  mainForceVwap: number; // 2131 (20日 VWAP)
  biasPercent: number; // +7.5%
  currentPrice?: number; // 最新收盤價或現價
  bands: {
    name: string;
    biasLabel: string;
    percentage: number;
    color: string;
  }[];
  mainForceAvgCost?: number;
  referenceVwapLabel?: string;
  timeNodes?: CostBandTimeNode[];
}


/**
 * 08 法人行為計量 (三大法人雙軸與明細)
 */
export interface InstitutionalFlowData {
  history: {
    date: string;
    foreignShares: number;
    trustShares: number;
    dealerShares: number;
    cumulativeTotalShares: number;
  }[];
  recentDaysTable: {
    date: string;
    foreignShares: number;
    trustShares: number;
    dealerShares: number;
    totalShares: number;
  }[];
  cumulative20DaysSummary: string; // "多頭 (20日 +1,621張)"
  recent5DaysSummary: string; // "偏空 (-64張)"
  isUsMarket?: boolean;
  usMicrostructure?: {
    score: number;
    sentimentLabel: string;
    mfi: number;
    obvTrend: 'UP' | 'DOWN' | 'FLAT';
    volumeRatio: number;
    note: string;
  };
  asOfDateText?: string;
}

/**
 * 09 隔日沖風險分析
 */
export interface DayTradeRiskData {
  abnormalSelling: number; // 49%
  turnoverRate: number; // 57%
  dayTradeRatio: number; // 53%
  pullbackRisk: number; // 45%
  intradayVolatility: number; // 62%
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH'; // "中"
  riskIndex: number; // 53%
  isUsMarket?: boolean;
  marginBalance?: number; // 融資餘額 (張)
  shortBalance?: number; // 融券餘額 (張)
  shortMarginRatio?: number; // 券資比 (%)
  dayTradeRate?: number; // 當沖率 (%)
  sblBalance?: number; // 借券賣出餘額 (張/股)
  marginBalanceChange?: number; // 融資餘額增減 (張)
  shortFloatRatio?: number; // 美股空單佔流通比 (%)
  rvol?: number; // 美股相對均量比
  atrPercent?: number; // 美股 14 日 ATR%
}

/**
 * 10 AI 多空能量儀
 */
export interface BullBearEnergyData {
  bullEnergyPercent: number; // 53%
  bearEnergyPercent: number; // 47%
  bullBearRatio: number; // 1.13
  bullBearConclusion: string; // "偏多"
  noteText: string; // "(20日紅K量/黑K量)"
  bullPercent?: number; // 相容別名
  bearPercent?: number; // 相容別名
  conclusion?: string; // 相容別名
  bullVolume?: number; // 輔助成交量
  bearVolume?: number; // 輔助成交量
}

/**
 * 11 健康度綜合評估表
 */
export interface HealthSummaryData {
  chipHealth: number; // 55%
  technicalStructure: number; // 80%
  capitalMomentum: number; // 58%
  liquidityRisk: number; // 5%
  institutionalSupport: number; // 50%
  overallRatingLabel: string; // "普通 (平均 50 分)"
}

/**
 * 12 AI 主力動態信號判斷
 */
export interface DynamicSignalsData {
  trendSignal: string; // "偏多偏強"
  chipSignal: string; // "籌碼中性"
  momentumSignal: string; // "動能偏強"
  riskSignal: string; // "波動高特偏高"
  verdictLight: 'GREEN' | 'YELLOW' | 'RED'; // 動態結論燈號
  verdictLabel: string; // "紅燈 (高風險)"
  compositeScore?: number; // 0~100 綜合量化分
  regulatoryBadge?: string; // 交易所監理標籤 (如：處置 5分盤)
  brokerMarginAlert?: string; // 券商融資/浮額警戒 (如：融資浮額沉重)
  vwapBiasStdText?: string; // 法人 VWAP 乖離 (如：-2.1σ 超跌)
  actionableAdvice?: string; // 白話情境化操作指引
  keySupportPrice?: number; // 關鍵防守支撐價
  keyPressurePrice?: number; // 轉強壓力價
}

/**
 * 美股宏觀情緒資料模型 (Spec 0195)
 */
export interface UsMacroSentimentData {
  cnnScore?: number; // CNN 恐懼貪婪分數 (0-100)
  cnnStateText?: string; // "極度恐懼" | "恐懼" | "中性" | "貪婪" | "極度貪婪"
  cnnRatingText?: string; // 相容英文評級 (e.g. "Greed")
  vixValue?: number; // VIX 恐慌指數 (e.g. 18.5)
  vix?: number; // 相容別名
  us10yYield?: number; // 10Y 美債殖利率 (e.g. 4.12%)
  tenYearTreasury?: number; // 相容別名
  asOfDateText?: string;
}

/**
 * 13 市場情緒儀表板 (支援台股與美股 CNN/VIX 宏觀情緒)
 */
export interface MarketSentimentData {
  overallSentimentIndex: number; // 50
  sentimentState: 'FEAR' | 'NEUTRAL' | 'GREED'; // "中性"
  retailSentimentPercent: number; // 59%
  institutionalSentimentPercent: number; // 55%
  mainForceSentimentPercent: number; // 58%
  isUsMarket?: boolean;
  usMacroData?: UsMacroSentimentData;
  twMacroData?: {
    putCallRatio?: number;
    foreignFuturesOi?: number;
    trustFuturesOi?: number;
    asOfDateText?: string;
  };
}

/**
 * 14 AI 信心維度
 */
export interface AiConfidenceData {
  overallConfidence: number; // 47%
  modelAccuracy: number; // 32%
  dataCompleteness: number; // 100%
  signalStability: number; // 80%
  strategyApplicability: number; // 44%
}

/**
 * 美股微觀量價模型 (Spec 0195)
 */
export interface UsMicroMetricsData {
  rvol?: number; // 相對均量比 (e.g. 1.45x)
  vwapBiasPct?: number; // VWAP 偏離幅 (%)
  mfiScore?: number; // MFI 機構量能評分 (0-100)
  atrValue?: number; // ATR 日振幅
  conclusionLabel?: string; // "機構量價增溫"
}

/**
 * 15 籌碼具體摘要
 */
export interface ChipsSummaryData {
  foreignNetShares: number; // -166
  trustNetShares: number; // +89
  dealerNetShares: number; // +82
  threeInstitutionsTotal: number; // +5
  verdictNote: string; // "2026-09-18 短線偏空 | 追價風險可控"
  conclusionBadge: string; // "偏空震盪"
  sparklineHistory: number[]; // 近 10 日累計籌碼走勢
  isUsMarket?: boolean;
  usMicroNote?: string; // "美股無三大法人日報，已切換為機構量價評分"
  usMicroMetrics?: UsMicroMetricsData; // 美股微觀量價 (Spec 0195)
  asOfDateText?: string;
  // 相容歷史與擴充欄位別名
  foreignInvestorsNetBuyShares?: number;
  investmentTrustNetBuyShares?: number;
  dealerNetBuyShares?: number;
  marginBalance?: number;
  shortBalance?: number;
  foreignConsecutiveDays?: number;
  trustConsecutiveDays?: number;
  sblBalance?: number;
}

/**
 * 16 買賣力分布圖
 */
export interface ForceDistributionData {
  largePlayerBuyPercent: number; // 65%
  retailBuyPercent: number; // 35%
  retailSellPressurePercent: number; // 36%
  asOfDateText: string; // "2026-09-18 (法人買進/賣出佔成交量比例，依 20 日平均)"
  isUsMarket?: boolean;
}

/**
 * 17 多空強度分布
 */
export interface BullBearStrengthData {
  bullStrengthPercent: number; // 58%
  bearStrengthPercent: number; // 42%
  volumeStrengthPercent: number; // 53%
  signalTierLevel: number; // 2 (1~5 級區)
  compositeScore: number; // 70
}

/**
 * 18 主力追蹤總評判 (MLP-AI)
 */
export interface MainForceVerdictData {
  primaryVerb: string; // "調節減碼"
  semanticTag: string; // "法人動作"
  fullVerdictText: string;
  stopLossPrice?: number;
  takeProfitPrice?: number;
  riskRewardRatio?: string;
  avgVolume5Lots?: number;
  isUsMarket?: boolean;
}

/**
 * 19 TDCC 集保千張大戶趨勢卡資料模型 (Card 19, Spec 0169)
 */
export interface TdccDistributionItem {
  date: string; // YYYY-MM-DD
  totalShareholders: number; // 總股東人數
  over1000Ratio: number; // 持股 > 1000 張大戶比率 (%)
  over400Ratio?: number; // 持股 > 400 張大戶比率 (%)
  under10Ratio?: number; // 持股 < 10 張散戶比率 (%)
}

/**
 * 美股 13F 機構與放空籌碼資料模型 (Spec 0195)
 */
export interface Us13fChipData {
  institutionalRatio?: number; // 機構持股比 (%)
  shortFloatRatio?: number; // 空單佔流通比 (Short Float %，>10% 警示)
  insiderRatio?: number; // 內部人持股比 (%)
  publicFloatRatio?: number; // 公眾流通比 (%)
  isSqueezeRisk?: boolean; // 軋空警戒 (shortFloatRatio > 10)
  asOfQuarterText?: string; // "SEC 13F / FINRA 放空結算"
}

export interface TdccDistributionData {
  symbol?: string; // 標的代碼確認 (Spec 0195)
  isUsMarket?: boolean; // 是否為美股市場 (Spec 0195)
  us13fData?: Us13fChipData; // 美股 13F 機構與放空籌碼 (Spec 0195)
  history: TdccDistributionItem[];
  latestOver1000Ratio?: number;
  latestUnder10Ratio?: number; // 最新散戶 (<10張) 持股比率 (%)
  latestShareholders?: number;
  change4WeeksRatio?: number; // 近 4 週千張大戶持股比例變化率 (%，如 +1.25%)
  change4WeeksUnder10Ratio?: number; // 近 4 週散戶持股比例變化率 (%)
  change4WeeksShareholders?: number; // 近 4 週股東人數變化 (如 -3210 人)
  compareSpanWeeks?: number; // 實際比較跨度週數 (Spec 0245 T10)
  compareLabel?: string; // 動態變動標題，如 "近 4 週大戶變動" 或 "近 11 週大戶變動"
  hasDateGaps?: boolean; // 是否存在相鄰週距 > 11 天之斷層
  missingWeekDates?: string[]; // 推算之缺漏週基準日 (Spec 0254 T2，絕不內插假數據)
  isBackfilling?: boolean; // 背景或手動補齊進行中狀態 (Spec 0254 T2)
  retailScissorsText?: string; // 散戶剪刀差狀態，如 "大戶增持·散戶退場 (籌碼集中)"
  concentrationBadge: string; // '籌碼高度集中 (波段起漲)' | '散戶接刀警戒' | '大戶持續增持' | '大戶明顯調節' | '籌碼中性整理' | '美股不適用' | '機構高度控盤' | '軋空警戒 (Squeeze Alert)'
  asOfDateText: string; // e.g. "集保基準日: 2026-10-02"
  isEmpty: boolean;
  emptyMessage?: string; // "美股無集保機制" | "集保數據累積中 (週五盤後結算)"
}

/**
 * 20 月營收與成長趨勢卡資料模型 (Card 20, Spec 0169 - 含 ETF 智慧自適應)
 */
export interface MonthlyRevenueItem {
  yearMonth: string; // YYYY-MM
  revenue: number; // 單月營業收入 (千元)
  lastYearRevenue?: number; // 去年同期營收 (千元)
  yoyRate?: number; // 營收年增率 YoY (%)
  momRate?: number; // 營收月增率 MoM (%)
  isAllTimeHigh?: boolean; // 是否創歷史新高
}

export interface EtfYieldItem {
  quarter: string; // e.g. "2026 Q3"
  amount: number; // 配息金額 (元)
  yieldRate: number; // 年化殖利率 (%)
}

export interface MonthlyRevenueData {
  isEtf: boolean;
  isQuarterly?: boolean; // 美股 10-Q/10-K 季營收模式 (Spec 0239 T07)
  isUsMarket?: boolean;
  currency?: 'TWD' | 'USD';
  history: MonthlyRevenueItem[];
  latestRevenueText?: string; // "2,548 億元" 或 "5,620 萬元"
  latestYoyRate?: number; // +32.4%
  growthStreakMonths?: number; // 連續年月雙增月數
  athCount?: number; // 創歷史新高次數
  growthBadge: string; // '連續 3 個月年月雙增' | '創歷史新高 (ATH)' | '營收強勁雙位數成長' | '營收穩健成長' | '營收年減衰退' | 'ETF 規模穩健'
  asOfDateText: string; // e.g. "營收基準: 2026-09"
  etfData?: {
    aumBillion?: number; // 資產規模 (十億 TWD 或 USD)
    dividendYield?: number; // 平均殖利率 (%)
    beneficiaries?: number; // 受益人人數 (人)
    quarterlyDividends: EtfYieldItem[];
  };
  isEmpty: boolean;
  emptyMessage?: string;
}

export type AiForceTaskTabKey =
  | 'TASK_1_COMPREHENSIVE'
  | 'TASK_2_TECHNICAL_ALERTS'
  | 'TASK_3_KD_MA'
  | 'TASK_4_MACD'
  | 'TASK_5_RAW_DATA';

/**
 * 全量聚合報表模型 (Single Source of Truth)
 */
export interface AiForceDashboardReport {
  symbol: string;
  name: string;
  market: MarketType;
  updatedAt: string;
  activeTaskTab: AiForceTaskTabKey;
  isDataPending?: boolean; // 是否處於無足夠歷史日 K 或數據回補中之待命狀態

  marketBar: MarketBarData;

  klineSystem: KlineSystemData;
  decisionCore: DecisionCoreData;
  multiDimensionRadar: MultiDimensionRadarData;
  volumeProfile: VolumeProfileData;
  riskSpider: RiskSpiderData;
  forecastCone: ForecastConeData;
  vwapCostStructure: VwapCostStructureData;
  institutionalFlow: InstitutionalFlowData;
  dayTradeRisk: DayTradeRiskData;
  bullBearEnergy: BullBearEnergyData;
  healthSummary: HealthSummaryData;
  dynamicSignals: DynamicSignalsData;
  marketSentiment: MarketSentimentData;
  aiConfidence: AiConfidenceData;
  chipsSummary: ChipsSummaryData;
  forceDistribution: ForceDistributionData;
  bullBearStrength: BullBearStrengthData;
  mainForceVerdict: MainForceVerdictData;

  // Spec 0169 新增 Card 19 & Card 20
  tdccDistribution: TdccDistributionData;
  monthlyRevenue: MonthlyRevenueData;

  // Spec 0195 新增 Card 21 估值與殖利率量化矩陣卡
  valuationMetrics?: ValuationMetricsData;
}

/**
 * 21 估值與殖利率量化卡資料模型 (Card 21, Spec 0195)
 */
export interface ValuationMetricsData {
  isEtf: boolean;
  isUsMarket?: boolean;
  // 一般個股欄位
  pe?: number;
  forwardPe?: number;
  pb?: number;
  psRatio?: number;
  dividendYield?: number;
  netDividendYieldUs?: number; // 美股扣除 30% 稅後實質殖利率
  valuationTier?: 'UNDERVALUED' | 'FAIR' | 'OVERVALUED'; // 便宜 / 合理 / 偏高
  valuationTierText?: string;
  isLossMaking?: boolean; // 是否處於虧損轉機期
  // 機構級歷史倍數分位數 (Spec 0199 Ticket 03)
  pePercentile?: number; // 0 ~ 100%
  peMin?: number;
  peMedian?: number;
  peMax?: number;
  pbPercentile?: number; // 0 ~ 100%
  pbMin?: number;
  pbMedian?: number;
  pbMax?: number;
  historySampleSize?: number;
  // 單季財報串接欄位 (Spec 0196 Ticket 03)
  latestQuarterEps?: number;
  latestQuarterName?: string;
  grossMargin?: number;
  operatingMargin?: number;
  directorPledgeRatio?: number; // 董監質押比例 (%) (Spec 0224 Ticket 08)
  // ETF 自適應欄位
  etfPremiumDiscountRate?: number; // 折溢價率 (%)
  etfNavStats?: {
    minPremiumDiscount?: number;
    maxPremiumDiscount?: number;
    avgPremiumDiscount?: number;
    sampleDays?: number;
    latestNav?: number;
    latestMarketPrice?: number;
    unitChange?: number;
    annualAvgYield?: number;
  };
  etfExpenseRatio?: number; // 總費用率 (%)
  asOfDateText?: string;
  isEmpty?: boolean;
}
