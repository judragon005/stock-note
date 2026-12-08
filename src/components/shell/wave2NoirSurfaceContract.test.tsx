import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StockAnalysisWorkspace } from '../analysis/StockAnalysisWorkspace';
import { EightQuarterStatementTable } from '../analysis/EightQuarterStatementTable';
import { AnalysisMetricView } from '../analysis/AnalysisMetricView';
import { ZavySlowWealthWorkspace } from '../zavy/ZavySlowWealthWorkspace';
import { ChipsWorkspace } from '../ChipsWorkspace';
import { PortfolioGrowthChart } from '../PortfolioGrowthChart';
import { BehavioralAuditWorkspace } from '../BehavioralAuditWorkspace';
import type {
  CashTransaction,
  HoldingPosition,
  PortfolioDailySnapshot,
  TradeRecord,
} from '../../types/stock';
import type { QuarterlyFinancialRecord } from '../../types/financialForensic';

declare const require: (id: string) => any;
declare const __dirname: string;
const fs = require('node:fs');
const path = require('node:path');

vi.mock('../../engine/financialReportService', () => ({
  loadOrFetchFinancialReport: vi.fn().mockResolvedValue({
    symbol: '2330',
    historicalRecords: [],
    industryAttribute: 'STANDARD',
  }),
}));

vi.mock('../../engine/dividendService', () => ({
  fetchCompanyDividendHistory: vi.fn().mockResolvedValue([]),
}));

const ROOT = path.resolve(__dirname, '../../..');
const BLUR_RE = /backdropFilter|backdrop-filter/i;
const SLATE_RE =
  /#0f172a|#1e293b|#334155|#080c14|15,\s*23,\s*42|30,\s*41,\s*59|51,\s*65,\s*85/i;
const DARK_BLUE_RE =
  /rgba\(\s*(?:10\s*,\s*15\s*,\s*29|8\s*,\s*12\s*,\s*20|8\s*,\s*10\s*,\s*16|10\s*,\s*16\s*,\s*30|19\s*,\s*29\s*,\s*49)\s*,|#040711|#0a0f1d|#0b1120/i;
const MUTED_SLATE_RE = /#64748b/i;
const MICRO_FONT_RE =
  /fontSize\s*[:=]\s*['"`]?(?:0\.[0-6]\d*rem|0\.7(?:[0-4]\d*)?rem|[1-9](?:\.\d+)?px|1[01](?:\.\d+)?px)/;
const SVG_SMALL_FONT_RE =
  /fontSize\s*=\s*(?:['"`](?:[1-9]|1[01])['"`]|\{[^}\n]*['"`](?:[1-9]|1[01])['"`][^}\n]*\})/;
const SVG_NON_UNIFORM_RE = /preserveAspectRatio\s*=\s*['"]none['"]/;

function collectRelFiles(relDir: string): string[] {
  const absDir = path.join(ROOT, relDir);
  const out: string[] = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const rel = path.join(relDir, entry.name).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      out.push(...collectRelFiles(rel));
    } else if (/\.(tsx|ts)$/.test(entry.name) && !/\.test\./.test(entry.name)) {
      out.push(rel);
    }
  }
  return out;
}

function scanWave2Files(relPaths: string[]): {
  blur: string[];
  slate: string[];
  darkBlue: string[];
  mutedSlate: string[];
  micro: string[];
  svgSmallFont: string[];
  nonUniformSvg: string[];
} {
  const blur: string[] = [];
  const slate: string[] = [];
  const darkBlue: string[] = [];
  const mutedSlate: string[] = [];
  const micro: string[] = [];
  const svgSmallFont: string[] = [];
  const nonUniformSvg: string[] = [];

  for (const rel of relPaths) {
    const abs = path.join(ROOT, rel);
    const lines: string[] = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
    lines.forEach((line: string, idx: number) => {
      const loc = `${rel}:${idx + 1}`;
      if (BLUR_RE.test(line)) blur.push(loc);
      if (SLATE_RE.test(line)) slate.push(loc);
      if (DARK_BLUE_RE.test(line)) darkBlue.push(loc);
      if (MUTED_SLATE_RE.test(line)) mutedSlate.push(loc);
      if (MICRO_FONT_RE.test(line)) micro.push(loc);
      if (SVG_SMALL_FONT_RE.test(line)) svgSmallFont.push(loc);
      if (SVG_NON_UNIFORM_RE.test(line)) nonUniformSvg.push(loc);
    });
  }

  return { blur, slate, darkBlue, mutedSlate, micro, svgSmallFont, nonUniformSvg };
}

const SAMPLE_HOLDING: HoldingPosition = {
  symbol: '2330',
  name: '台積電',
  market: 'TW',
  currency: 'TWD',
  shares: 1000,
  avgCost: 900,
  totalCostBasis: 900000,
  adjustedCostBasis: 885000,
  currentPrice: 1050,
  marketValue: 1050000,
  grossMarketValue: 1050000,
  estimatedSellTax: 3150,
  estimatedSellFee: 1496,
  netMarketValue: 1045354,
  unrealizedPnL: 150000,
  unrealizedPnLPercent: 16.67,
  unrealizedPnLBroker: 145354,
  unrealizedPnLBrokerPercent: 16.15,
  realizedPnL: 0,
  totalDividends: 15000,
  totalCapitalReturned: 0,
  totalStockDividendsShares: 0,
  totalReturnPnL: 165000,
  totalReturnPercent: 18.33,
  yieldOnCostPercent: 1.67,
};

const SAMPLE_QUARTERLY_RECORDS: QuarterlyFinancialRecord[] = [
  {
    symbol: '2330',
    market: 'TW',
    year: 2025,
    quarter: 3,
    periodDate: '2025-09-30',
    updatedAt: 1760000000000,
    income: {
      revenue: 500000000,
      grossProfit: 250000000,
      operatingIncome: 150000000,
      netIncome: 120000000,
      eps: 4.5,
    },
    balanceSheet: {
      totalAssets: 2000000000,
      totalLiabilities: 800000000,
      totalEquity: 1200000000,
      accountsReceivable: 100000000,
      inventory: 150000000,
      cashAndEquivalents: 400000000,
    },
    cashFlow: {
      operatingCashFlow: 180000000,
      capitalExpenditure: 80000000,
    },
  },
  {
    symbol: '2330',
    market: 'TW',
    year: 2025,
    quarter: 4,
    periodDate: '2025-12-31',
    updatedAt: 1767000000000,
    income: {
      revenue: 550000000,
      grossProfit: 280000000,
      operatingIncome: 170000000,
      netIncome: 140000000,
      eps: 5.2,
    },
    balanceSheet: {
      totalAssets: 2100000000,
      totalLiabilities: 820000000,
      totalEquity: 1280000000,
      accountsReceivable: 110000000,
      inventory: 160000000,
      cashAndEquivalents: 450000000,
    },
    cashFlow: {
      operatingCashFlow: 200000000,
      capitalExpenditure: 80000000,
    },
  },
];

const SAMPLE_NAV_SERIES: PortfolioDailySnapshot[] = [
  {
    date: '2026-01-01',
    totalNAV: 1000000,
    unitNAV: 100.0,
    units: 10000,
    stockMarketValue: 600000,
    cashBalance: 400000,
    loanBalance: 0,
    netCostBasis: 1000000,
    cumulativeReturnPnL: 0,
    cumulativeReturnPercent: 0,
    dailyPnL: 0,
    dailyReturnPercent: 0,
    events: [],
  },
  {
    date: '2026-02-05',
    totalNAV: 1080000,
    unitNAV: 108.0,
    units: 10000,
    stockMarketValue: 680000,
    cashBalance: 400000,
    loanBalance: 0,
    netCostBasis: 1000000,
    cumulativeReturnPnL: 80000,
    cumulativeReturnPercent: 8.0,
    dailyPnL: 80000,
    dailyReturnPercent: 8.0,
    events: [],
  },
];

const SAMPLE_CASH_TRANSACTIONS: CashTransaction[] = [
  {
    id: 'cash-dep-1',
    date: '2026-02-05',
    type: 'DEPOSIT',
    amount: 100000,
    currency: 'TWD',
    accountId: 'default',
    createdAt: 1,
    note: '測試入金',
  },
];

const SAMPLE_TRADES: TradeRecord[] = [
  {
    id: 't-1',
    date: '2026-01-01',
    symbol: '2330',
    market: 'TW',
    currency: 'TWD',
    type: 'BUY',
    shares: 1000,
    price: 900,
    fee: 200,
    tax: 0,
    createdAt: 1,
  },
  {
    id: 't-2',
    date: '2026-01-10',
    symbol: '2330',
    market: 'TW',
    currency: 'TWD',
    type: 'SELL',
    shares: 1000,
    price: 1050,
    fee: 200,
    tax: 3150,
    createdAt: 2,
  },
];

describe('Spec 0253 Wave 2 — Noir Keynote 表面零債與渲染契約 (T08 / T09)', () => {
  describe('T08 (#629): S05–S07 個股深度財報、慢富週期配置與籌碼星圖炭黑化', () => {
    const T08_FILES = [
      ...collectRelFiles('src/components/analysis'),
      ...collectRelFiles('src/components/zavy'),
      'src/components/ChipsWorkspace.tsx',
      'src/components/SmartMoneyBubbleChart.tsx',
    ];

    it('S05–S07 工作區元件達成零模糊、零硬編碼暗藍底色、零未收斂靜音藍灰、零 <12px 微字與 SVG 等比規範', () => {
      expect(T08_FILES).toContain('src/components/analysis/StockAnalysisWorkspace.tsx');
      expect(T08_FILES).toContain('src/components/zavy/ZavySlowWealthWorkspace.tsx');
      expect(T08_FILES).toContain('src/components/ChipsWorkspace.tsx');
      expect(T08_FILES).toContain('src/components/SmartMoneyBubbleChart.tsx');

      const debt = scanWave2Files(T08_FILES);
      expect(debt.blur).toEqual([]);
      expect(debt.slate).toEqual([]);
      expect(debt.darkBlue).toEqual([]);
      expect(debt.mutedSlate).toEqual([]);
      expect(debt.micro).toEqual([]);
      expect(debt.svgSmallFont).toEqual([]);
      expect(debt.nonUniformSvg).toEqual([]);
    });

    it('StockAnalysisWorkspace、八季表與河流圖、ZavySlowWealthWorkspace、ChipsWorkspace 在真實資料下無拋錯渲染', () => {
      const analysisHtml = renderToStaticMarkup(
        <StockAnalysisWorkspace
          holdings={[SAMPLE_HOLDING]}
          trades={SAMPLE_TRADES}
          currentPrices={{ '2330': 1050 }}
          initialSymbol="2330"
        />
      );
      expect(analysisHtml).toContain('2330');

      const statementHtml = renderToStaticMarkup(
        <EightQuarterStatementTable
          records={SAMPLE_QUARTERLY_RECORDS}
          stockName="台積電"
          symbol="2330"
        />
      );
      expect(statementHtml).toContain('營業收入');
      expect(statementHtml).toContain('每股盈餘 EPS (元)');
      expect(statementHtml).toContain('自由現金流 (FCF)');

      const riverHtml = renderToStaticMarkup(
        <AnalysisMetricView
          primaryTab="valuation"
          subTab="pe_river"
          records={SAMPLE_QUARTERLY_RECORDS}
          currentPrice={1050}
          annualDividends={[]}
          stockName="台積電"
          symbol="2330"
        />
      );
      expect(riverHtml).toContain('本益比河流圖');
      expect(riverHtml).not.toContain('NaN');

      const zavyHtml = renderToStaticMarkup(
        <ZavySlowWealthWorkspace
          holdings={[SAMPLE_HOLDING]}
          accounts={[]}
          totalNavTwd={1150000}
        />
      );
      expect(zavyHtml).toContain('10 秒快速校準');

      const chipsHtml = renderToStaticMarkup(
        <ChipsWorkspace
          holdings={[SAMPLE_HOLDING]}
          colorTheme="taiwan"
          usdToTwdRate={32.5}
        />
      );
      expect(chipsHtml).toContain('我的在庫持倉 (1)');
      expect(chipsHtml).toContain('聰明錢動態決策快報');
    });
  });

  describe('T09 (#630): S08–S09 資產成長 NAV 與交易心理覆盤炭黑化', () => {
    const T09_FILES = [
      'src/components/PortfolioGrowthChart.tsx',
      'src/components/BehavioralAuditWorkspace.tsx',
    ];

    it('S08–S09 兩大工作區元件達成零模糊、零硬編碼暗藍底色、零未收斂靜音藍灰、零 <12px 微字與 SVG 等比規範', () => {
      const debt = scanWave2Files(T09_FILES);
      expect(debt.blur).toEqual([]);
      expect(debt.slate).toEqual([]);
      expect(debt.darkBlue).toEqual([]);
      expect(debt.mutedSlate).toEqual([]);
      expect(debt.micro).toEqual([]);
      expect(debt.svgSmallFont).toEqual([]);
      expect(debt.nonUniformSvg).toEqual([]);
    });

    it('PortfolioGrowthChart (AUM / UNIT_NAV / 出入金標記 / XIRR) 與 BehavioralAuditWorkspace 在真實資料下無拋錯渲染', () => {
      const aumHtml = renderToStaticMarkup(
        <PortfolioGrowthChart
          series={SAMPLE_NAV_SERIES}
          cashTransactions={SAMPLE_CASH_TRANSACTIONS}
          baseCurrency="TWD"
        />
      );
      expect(aumHtml).toContain('資產金額 (AUM)');
      expect(aumHtml).toContain('💵 入金');
      expect(aumHtml).toContain('XIRR:');
      expect(aumHtml).not.toContain('NaN');

      const navHtml = renderToStaticMarkup(
        <PortfolioGrowthChart
          series={SAMPLE_NAV_SERIES}
          cashTransactions={SAMPLE_CASH_TRANSACTIONS}
          baseCurrency="TWD"
          initialChartMode="UNIT_NAV"
        />
      );
      expect(navHtml).toContain('+8.00%');
      expect(navHtml).not.toContain('NaN');

      const behavioralHtml = renderToStaticMarkup(
        <BehavioralAuditWorkspace
          trades={SAMPLE_TRADES}
          holdings={[SAMPLE_HOLDING]}
          averageNAV={1000000}
        />
      );
      expect(behavioralHtml).toContain('交易行為心理學與情緒偏誤量化覆盤');
      expect(behavioralHtml).toContain('換手摩擦稅費侵蝕');
    });
  });
});
