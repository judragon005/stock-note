import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CashLedgerWorkspace } from '../CashLedgerWorkspace';
import { CashTransactionModal } from '../CashTransactionModal';
import { LoanModal } from '../LoanModal';
import { DividendLogView } from '../DividendLogView';
import { FirePlanningWorkspace } from '../FirePlanningWorkspace';
import { TradeHistoryTable } from '../TradeHistoryTable';
import { EnhancedImportModal } from '../EnhancedImportModal';
import type {
  BrokerAccount,
  CashTransaction,
  HoldingPosition,
  LoanRecord,
  TradeRecord,
} from '../../types/stock';

declare const require: (id: string) => any;
declare const __dirname: string;
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../../..');
const BLUR_RE = /backdropFilter|backdrop-filter/i;
const SLATE_RE =
  /#0f172a|#1e293b|#334155|#080c14|15,\s*23,\s*42|30,\s*41,\s*59|51,\s*65,\s*85/i;
const DARK_BLUE_RE =
  /rgba\(\s*(?:10\s*,\s*15\s*,\s*29|8\s*,\s*12\s*,\s*20|8\s*,\s*10\s*,\s*16|10\s*,\s*16\s*,\s*30|19\s*,\s*29\s*,\s*49)\s*,|#040711|#0a0f1d|#0b1120/i;
const MUTED_SLATE_RE = /#64748b/i;
const LEGACY_RED_RE = /#ef4444/i;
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

function scanWave3Files(relPaths: string[]): {
  blur: string[];
  slate: string[];
  darkBlue: string[];
  mutedSlate: string[];
  legacyRed: string[];
  micro: string[];
  svgSmallFont: string[];
  nonUniformSvg: string[];
} {
  const blur: string[] = [];
  const slate: string[] = [];
  const darkBlue: string[] = [];
  const mutedSlate: string[] = [];
  const legacyRed: string[] = [];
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
      if (LEGACY_RED_RE.test(line)) legacyRed.push(loc);
      if (MICRO_FONT_RE.test(line)) micro.push(loc);
      if (SVG_SMALL_FONT_RE.test(line)) svgSmallFont.push(loc);
      if (SVG_NON_UNIFORM_RE.test(line)) nonUniformSvg.push(loc);
    });
  }

  return { blur, slate, darkBlue, mutedSlate, legacyRed, micro, svgSmallFont, nonUniformSvg };
}

const SAMPLE_ACCOUNTS: BrokerAccount[] = [
  {
    id: 'broker-tw-default',
    name: '國泰證券 (2.8折)',
    market: 'TW',
    feeRate: 0.001425,
    discountRate: 0.28,
    minFee: 1,
    taxRate: 0.003,
    isDefault: true,
    createdAt: 1,
  },
];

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

const SAMPLE_CASH_TRANSACTIONS: CashTransaction[] = [
  {
    id: 'cash-dep-1',
    accountId: 'broker-tw-default',
    currency: 'TWD',
    type: 'DEPOSIT',
    amount: 500000,
    date: '2026-02-05',
    settlementStatus: 'SETTLED',
    createdAt: 1,
    note: '測試入金',
  },
];

const SAMPLE_LOANS: LoanRecord[] = [
  {
    id: 'loan-1',
    accountId: 'broker-tw-default',
    name: '元大股票質押',
    loanType: 'PLEDGE',
    principal: 200000,
    initialPrincipal: 200000,
    annualInterestRate: 2.35,
    currency: 'TWD',
    startDate: '2026-01-15',
    pledgedCollateral: [{ symbol: '2330', shares: 500 }],
    createdAt: 1,
  },
];

const SAMPLE_TRADES: TradeRecord[] = [
  {
    id: 't-1',
    date: '2026-01-01',
    symbol: '2330',
    name: '台積電',
    market: 'TW',
    currency: 'TWD',
    type: 'BUY',
    shares: 1000,
    price: 900,
    fee: 359,
    tax: 0,
    accountId: 'broker-tw-default',
    createdAt: 1,
  },
  {
    id: 't-div-1',
    date: '2026-03-18',
    symbol: '2330',
    name: '台積電',
    market: 'TW',
    currency: 'TWD',
    type: 'DIVIDEND',
    shares: 1000,
    price: 4.5,
    fee: 0,
    tax: 0,
    accountId: 'broker-tw-default',
    createdAt: 2,
  },
];

describe('Spec 0253 Wave 3a — Noir Keynote 表面零債與渲染契約 (T10 / T11)', () => {
  describe('T10 (#631): S10–S11 股利日誌、現金帳本與質押借貸炭黑化', () => {
    const T10_FILES = [
      'src/components/CashLedgerWorkspace.tsx',
      'src/components/CashTransactionModal.tsx',
      'src/components/LoanModal.tsx',
      'src/components/DividendLogView.tsx',
      ...collectRelFiles('src/components/dividend'),
    ];

    it('S10–S11 全部 10 支元件達成零模糊、零硬編碼暗藍底色、零未收斂靜音藍灰、零舊紅 #ef4444 與零 <12px 微字', () => {
      expect(T10_FILES.length).toBe(10);
      const debt = scanWave3Files(T10_FILES);
      expect(debt.blur).toEqual([]);
      expect(debt.slate).toEqual([]);
      expect(debt.darkBlue).toEqual([]);
      expect(debt.mutedSlate).toEqual([]);
      expect(debt.legacyRed).toEqual([]);
      expect(debt.micro).toEqual([]);
      expect(debt.svgSmallFont).toEqual([]);
      expect(debt.nonUniformSvg).toEqual([]);
    });

    it('CashLedgerWorkspace、DividendLogView、CashTransactionModal 與 LoanModal 在真實資料下無拋錯渲染', () => {
      const cashHtml = renderToStaticMarkup(
        <CashLedgerWorkspace
          accounts={SAMPLE_ACCOUNTS}
          transactions={SAMPLE_CASH_TRANSACTIONS}
          onSaveTransactions={vi.fn()}
          loans={SAMPLE_LOANS}
          onSaveLoans={vi.fn()}
          holdings={[SAMPLE_HOLDING]}
          quotes={{
            '2330': {
              symbol: '2330',
              price: 1050,
              market: 'TW',
              currency: 'TWD',
              status: 'REALTIME',
              source: 'MANUAL',
              updatedAt: 1,
            },
          }}
          usdToTwdRate={32.5}
          trades={SAMPLE_TRADES}
          currentMarket="ALL"
          selectedAccountId="ALL"
        />
      );
      expect(cashHtml).toContain('元大股票質押');
      expect(cashHtml).not.toContain('NaN');

      const divHtml = renderToStaticMarkup(
        <DividendLogView
          trades={SAMPLE_TRADES}
          holdings={[SAMPLE_HOLDING]}
          receivableDividends={[
            {
              id: 'rec-1',
              symbol: '2330',
              name: '台積電',
              market: 'TW',
              currency: 'TWD',
              accountId: 'broker-tw-default',
              exDate: '2026-06-18',
              payDate: '2026-07-16',
              sharesHeldOnExDate: 1000,
              cashDividendPerShare: 4.5,
              estimatedGrossDividend: 4500,
              estimatedTaxOrFee: 0,
              estimatedNetDividend: 4500,
              estimatedNetDividendInTWD: 4500,
              status: 'PENDING_PAYMENT',
              dateSource: 'OFFICIAL',
            },
          ]}
          usdToTwdRate={32.5}
          market="ALL"
          selectedAccountId="ALL"
        />
      );
      expect(divHtml).toContain('2330');
      expect(divHtml).not.toContain('NaN');

      const cashModalHtml = renderToStaticMarkup(
        <CashTransactionModal
          isOpen={true}
          onClose={vi.fn()}
          accounts={SAMPLE_ACCOUNTS}
          onSaveTransaction={vi.fn()}
          usdToTwdRate={32.5}
        />
      );
      expect(cashModalHtml.length).toBeGreaterThan(50);

      const loanModalHtml = renderToStaticMarkup(
        <LoanModal
          isOpen={true}
          onClose={vi.fn()}
          accounts={SAMPLE_ACCOUNTS}
          holdings={[SAMPLE_HOLDING]}
          onSaveLoan={vi.fn()}
        />
      );
      expect(loanModalHtml.length).toBeGreaterThan(50);
    });
  });

  describe('T11 (#632): S12–S13 退休複利飛輪、歷史交易帳本與增強型匯入精靈炭黑化', () => {
    const T11_FILES = [
      'src/components/FirePlanningWorkspace.tsx',
      ...collectRelFiles('src/components/fire'),
      'src/components/TradeHistoryTable.tsx',
      'src/components/EnhancedImportModal.tsx',
    ];

    it('S12–S13 全部 5 支元件達成零模糊、零硬編碼暗藍底色、零未收斂靜音藍灰、零舊紅 #ef4444、零 <12px 微字與 SVG 等比規範', () => {
      expect(T11_FILES.length).toBe(5);
      const debt = scanWave3Files(T11_FILES);
      expect(debt.blur).toEqual([]);
      expect(debt.slate).toEqual([]);
      expect(debt.darkBlue).toEqual([]);
      expect(debt.mutedSlate).toEqual([]);
      expect(debt.legacyRed).toEqual([]);
      expect(debt.micro).toEqual([]);
      expect(debt.svgSmallFont).toEqual([]);
      expect(debt.nonUniformSvg).toEqual([]);
    });

    it('FirePlanningWorkspace、TradeHistoryTable 與 EnhancedImportModal 在真實資料下無拋錯渲染', () => {
      const fireHtml = renderToStaticMarkup(
        <FirePlanningWorkspace
          holdings={[SAMPLE_HOLDING]}
          accounts={SAMPLE_ACCOUNTS}
          totalNavTwd={1550000}
          portfolioAnnualVolatility={18}
          portfolioWeightedYield={3.5}
        />
      );
      expect(fireHtml.length).toBeGreaterThan(100);
      expect(fireHtml).not.toContain('NaN');

      const ledgerHtml = renderToStaticMarkup(
        <TradeHistoryTable
          trades={SAMPLE_TRADES}
          totalTradesCount={SAMPLE_TRADES.length}
          onDeleteTrade={vi.fn()}
        />
      );
      expect(ledgerHtml).toContain('2330');
      expect(ledgerHtml).not.toContain('NaN');

      const importHtml = renderToStaticMarkup(
        <EnhancedImportModal
          isOpen={true}
          onClose={vi.fn()}
          accounts={SAMPLE_ACCOUNTS}
          existingTrades={SAMPLE_TRADES}
          onConfirmImport={vi.fn()}
        />
      );
      expect(importHtml.length).toBeGreaterThan(50);
    });
  });
});
