import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CashLedgerWorkspace } from '../CashLedgerWorkspace';
import { CashTransactionModal } from '../CashTransactionModal';
import { LoanModal } from '../LoanModal';
import { PendingSettlementCard } from '../PendingSettlementCard';
import { DividendLogView } from '../DividendLogView';
import { FirePlanningWorkspace } from '../FirePlanningWorkspace';
import { DRIPCompoundingChart } from '../fire/DRIPCompoundingChart';
import { MonteCarloFanChart } from '../fire/MonteCarloFanChart';
import { TradeHistoryTable } from '../TradeHistoryTable';
import { EnhancedImportModal } from '../EnhancedImportModal';
import { SettingsWorkspace } from '../SettingsWorkspace';
import type {
  BrokerAccount,
  CashTransaction,
  LoanRecord,
  TradeRecord,
} from '../../types/stock';
import {
  REPO_ROOT,
  SAMPLE_HOLDING,
  collectRelFiles,
  scanNoirSurfaceFiles,
} from './noirSurfaceAuditTestHelper';

declare const require: (id: string) => any;
const fs = require('node:fs');
const path = require('node:path');

const scanWave3Files = (relPaths: string[]) =>
  scanNoirSurfaceFiles(relPaths, {
    strictSlate: true,
    strictMutedSlate: true,
    ignoreEmojiMatchers: [(line) => line.includes('🎯 生活費線')],
  });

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
  {
    id: 'cash-pending-1',
    accountId: 'broker-tw-default',
    currency: 'TWD',
    type: 'STOCK_SELL',
    category: 'STOCK_SELL',
    amount: 105000,
    date: '2099-12-28',
    settlementDate: '2099-12-30',
    settlementStatus: 'PENDING',
    createdAt: 2,
    note: '在途賣出交割款',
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
  {
    id: 'loan-closed-1',
    accountId: 'broker-tw-default',
    name: '已結清永豐質押',
    loanType: 'PLEDGE',
    principal: 0,
    initialPrincipal: 150000,
    annualInterestRate: 2.2,
    currency: 'TWD',
    startDate: '2025-05-01',
    closedDate: '2025-11-01',
    createdAt: 2,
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
    id: 't-sell-unsplit',
    date: '2026-02-10',
    symbol: '2330',
    name: '台積電',
    market: 'TW',
    currency: 'TWD',
    type: 'SELL',
    shares: 1000,
    price: 1050,
    fee: 3500,
    tax: 0,
    accountId: 'broker-tw-default',
    createdAt: 2,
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
    createdAt: 3,
  },
];

describe('Spec 0253 Wave 3a — Noir Keynote 表面零債與渲染契約 (T10 / T11)', () => {
  describe('T10 (#631): S10–S11 股利日誌、現金帳本與質押借貸炭黑化', () => {
    const T10_FILES = [
      'src/components/CashLedgerWorkspace.tsx',
      'src/components/CashTransactionModal.tsx',
      'src/components/LoanModal.tsx',
      'src/components/PendingSettlementCard.tsx',
      'src/components/DividendLogView.tsx',
      ...collectRelFiles('src/components/dividend'),
    ];

    it('S10–S11 全部 11 支元件達成零模糊、零暗藍/藍灰底色與邊框、零舊紅 RGB 與零 <12px 微字', () => {
      expect(T10_FILES.length).toBe(11);
      const debt = scanWave3Files(T10_FILES);
      expect(debt.blur).toEqual([]);
      expect(debt.slate).toEqual([]);
      expect(debt.darkBlue).toEqual([]);
      expect(debt.mutedSlate).toEqual([]);
      expect(debt.legacyRed).toEqual([]);
      expect(debt.uiEmoji).toEqual([]);
      expect(debt.micro).toEqual([]);
      expect(debt.svgSmallFont).toEqual([]);
      expect(debt.nonUniformSvg).toEqual([]);
    });

    it('CashLedgerWorkspace、PendingSettlementCard、DividendLogView、CashTransactionModal 與 LoanModal 在真實資料下完整渲染領域指標', () => {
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
      expect(cashHtml).toContain('500,000');
      expect(cashHtml).toContain('105,000');
      expect(cashHtml).toContain('歷史借貸與質押已結清紀錄');
      expect(cashHtml).not.toContain('NaN');

      const pendingCardHtml = renderToStaticMarkup(
        <PendingSettlementCard
          item={{
            transactionId: 'cash-pending-1',
            accountId: 'broker-tw-default',
            accountName: '國泰證券 (2.8折)',
            currency: 'TWD',
            type: 'STOCK_SELL',
            category: 'STOCK_SELL',
            amount: 105000,
            date: '2026-08-28',
            settlementDate: '2026-08-30',
            daysUntilSettlement: 2,
            settlementStatus: 'PENDING',
            note: '賣出交割',
          }}
          onToggleStatus={vi.fn()}
        />
      );
      expect(pendingCardHtml).toContain('股票賣出');
      expect(pendingCardHtml).toContain('105,000');
      expect(pendingCardHtml).toContain('一鍵核銷');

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
              payDate: '2099-07-16',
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
      expect(divHtml).toContain('4,500');
      expect(divHtml).toContain('除息待入帳行事曆');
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
      expect(cashModalHtml).toContain('記錄現金收支 / 換匯調撥');
      expect(cashModalHtml).toContain('買進扣款');
      expect(cashModalHtml).toContain('跨帳戶換匯/調撥');

      const loanModalHtml = renderToStaticMarkup(
        <LoanModal
          isOpen={true}
          onClose={vi.fn()}
          accounts={SAMPLE_ACCOUNTS}
          holdings={[SAMPLE_HOLDING]}
          onSaveLoan={vi.fn()}
        />
      );
      expect(loanModalHtml).toContain('新增借貸 / 股票質押');
      expect(loanModalHtml).toContain('股票質押三大規費明細');
    });
  });

  describe('T11 (#632): S12–S13 退休複利飛輪、歷史交易帳本與增強型匯入精靈炭黑化', () => {
    const T11_FILES = [
      'src/components/FirePlanningWorkspace.tsx',
      ...collectRelFiles('src/components/fire'),
      'src/components/TradeHistoryTable.tsx',
      'src/components/EnhancedImportModal.tsx',
    ];

    it('S12–S13 全部 5 支元件達成零模糊、零暗藍/藍灰底色與邊框、零舊紅 RGB、零 <12px 微字與 SVG 等比規範', () => {
      expect(T11_FILES.length).toBe(5);
      const debt = scanWave3Files(T11_FILES);
      expect(debt.blur).toEqual([]);
      expect(debt.slate).toEqual([]);
      expect(debt.darkBlue).toEqual([]);
      expect(debt.mutedSlate).toEqual([]);
      expect(debt.legacyRed).toEqual([]);
      expect(debt.uiEmoji).toEqual([]);
      expect(debt.micro).toEqual([]);
      expect(debt.svgSmallFont).toEqual([]);
      expect(debt.nonUniformSvg).toEqual([]);
    });

    it('FirePlanningWorkspace、DRIPCompoundingChart、MonteCarloFanChart、TradeHistoryTable 與 EnhancedImportModal 在真實資料下完整渲染領域指標', () => {
      const fireHtml = renderToStaticMarkup(
        <FirePlanningWorkspace
          holdings={[SAMPLE_HOLDING]}
          accounts={SAMPLE_ACCOUNTS}
          totalNavTwd={1550000}
          portfolioAnnualVolatility={0.18}
          portfolioWeightedYield={0.035}
        />
      );
      expect(fireHtml).toContain('DRIP 複利滾雪球');
      expect(fireHtml).toContain('30 年退休存續成功率');
      expect(fireHtml).not.toContain('NaN');

      const dripChartHtml = renderToStaticMarkup(
        <DRIPCompoundingChart
          data={[
            {
              year: 0,
              cashOutPortfolioValue: 1500000,
              cashOutAnnualDividendGross: 53631,
              cashOutAnnualDividendNet: 52500,
              cashOutMonthlyIncomeNet: 4375,
              cashOutCumulativeDividend: 52500,
              dripPortfolioValue: 1500000,
              dripAnnualDividendGross: 53631,
              dripAnnualDividendNet: 52500,
              dripMonthlyIncomeNet: 4375,
              dripSharesMultiplier: 1,
              compoundingMultiplier: 1,
              wealthDeltaTwd: 0,
            },
            {
              year: 10,
              cashOutPortfolioValue: 2600000,
              cashOutAnnualDividendGross: 92961,
              cashOutAnnualDividendNet: 91000,
              cashOutMonthlyIncomeNet: 7583,
              cashOutCumulativeDividend: 720000,
              dripPortfolioValue: 3400000,
              dripAnnualDividendGross: 121565,
              dripAnnualDividendNet: 119000,
              dripMonthlyIncomeNet: 9916,
              dripSharesMultiplier: 1.31,
              compoundingMultiplier: 1.31,
              wealthDeltaTwd: 800000,
            },
          ]}
        />
      );
      expect(dripChartHtml).toContain('<svg');
      expect(dripChartHtml).toContain('第 0 年');
      expect(dripChartHtml).not.toContain('NaN');

      const fanChartHtml = renderToStaticMarkup(
        <MonteCarloFanChart
          initialValue={1500000}
          tracks={[
            { year: 0, p10: 1500000, p25: 1500000, p50: 1500000, p75: 1500000, p90: 1500000 },
            { year: 10, p10: 900000, p25: 1400000, p50: 2100000, p75: 2900000, p90: 3800000 },
          ]}
        />
      );
      expect(fanChartHtml).toContain('<svg');
      expect(fanChartHtml).toContain('破產線 (0)');
      expect(fanChartHtml).not.toContain('NaN');

      const ledgerHtml = renderToStaticMarkup(
        <TradeHistoryTable
          trades={SAMPLE_TRADES}
          totalTradesCount={5}
          onResetGlobalFilters={vi.fn()}
          onRepairTaxAndFee={vi.fn()}
          onDeleteTrade={vi.fn()}
        />
      );
      expect(ledgerHtml).toContain('2330');
      expect(ledgerHtml).toContain('稅費未拆分');
      expect(ledgerHtml).toContain('顯示全部 5 筆');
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
      expect(importHtml).toContain('步驟 1: 上傳與自動辨識');
      expect(importHtml).toContain('步驟 3: 逐行預覽與去重入庫');
      expect(importHtml).toContain('點擊此處或拖曳 CSV / JSON 檔案至此');
    });
  });

  describe('T12 (#633): S14 設定中心單軌收斂、殘留頁面清零與全域終局零債契約', () => {
    const T12_FILES = [
      'src/components/common/ModalShell.tsx',
      'src/components/common/TermTooltip.tsx',
      'src/components/common/Tooltip.tsx',
      'src/components/MarketSyncStatusBadge.tsx',
      'src/components/GlobalProxyConfigCard.tsx',
      'src/components/settings/ConfirmActionModal.tsx',
      'src/components/CorporateActionScannerModal.tsx',
      'src/components/LookThroughDetailModal.tsx',
      'src/components/ReconciliationModal.tsx',
      'src/components/XirrDetailModal.tsx',
      ...collectRelFiles('src/components/equityDeepDive'),
      ...collectRelFiles('src/components/financial'),
      ...collectRelFiles('src/components/health'),
      'src/engine/dashboardCanvasExporter.ts',
      'src/engine/exportReportPipeline.ts',
      'src/engine/volumeProfileEngine.ts',
    ];

    it('全部殘餘對話層、財務排雷、健康檢查與引擎匯出檔案達成零模糊、零暗藍/藍灰、零舊紅與零 <12px 微字', () => {
      const debt = scanNoirSurfaceFiles(T12_FILES, {
        strictSlate: true,
        strictMutedSlate: true,
      });
      expect(debt.blur).toEqual([]);
      expect(debt.slate).toEqual([]);
      expect(debt.darkBlue).toEqual([]);
      expect(debt.mutedSlate).toEqual([]);
      expect(debt.legacyRed).toEqual([]);
      expect(debt.micro).toEqual([]);
      expect(debt.svgSmallFont).toEqual([]);
      expect(debt.nonUniformSvg).toEqual([]);
    });

    it('S14 設定中心僅呈現單一頂部橫向四域膠囊（無雙重 220px 左軌與冗餘 --cockpit-* 變數）', () => {
      const settingsCss = fs.readFileSync(path.join(REPO_ROOT, 'src/styles/settings.css'), 'utf8');
      expect(settingsCss).not.toMatch(/220px/);
      expect(settingsCss).not.toMatch(/--cockpit-/);
      expect(settingsCss).not.toMatch(/148,\s*163,\s*184/);

      const html = renderToStaticMarkup(
        <SettingsWorkspace
          trades={SAMPLE_TRADES}
          accounts={SAMPLE_ACCOUNTS}
          apiKeys={{}}
          onSaveAccounts={vi.fn()}
          onSaveApiKeys={vi.fn()}
        />
      );
      expect(html).toContain('role="tablist"');
      expect(html).toContain('data-testid="settings-rail-brokers"');
      expect(html).toContain('data-testid="settings-rail-credentials"');
      expect(html).toContain('data-testid="settings-rail-lakehouse"');
      expect(html).toContain('data-testid="settings-rail-vault"');
    });
  });
});
