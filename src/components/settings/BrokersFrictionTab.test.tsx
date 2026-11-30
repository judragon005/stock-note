import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BrokersFrictionTab,
  parseBoundedNumber,
  buildBrokerAccountFromDraft,
  applyBrokerDeletion,
  computeFrictionDisplay,
  countUnsplitTaxTrades,
  BrokerFormDraft,
} from './BrokersFrictionTab';
import { BrokerAccount, FrictionSummary, TradeRecord } from '../../types/stock';
import { TaxComplianceStatus } from '../../types/dividend';

const mockAccounts: BrokerAccount[] = [
  {
    id: 'acc-tw-1',
    name: '國泰證券',
    market: 'TW',
    feeRate: 0.001425,
    discountRate: 0.28,
    minFee: 1,
    taxRate: 0.003,
    isDefault: true,
    color: '#10b981',
  },
  {
    id: 'acc-us-sub',
    name: '永豐美股複委託',
    market: 'US',
    feeRate: 0.001,
    discountRate: 1.0,
    minFee: 15,
    taxRate: 0,
    usFeeType: 'SUB_BROKERAGE',
    isDefault: false,
    color: '#38bdf8',
  },
];

const mockFriction: FrictionSummary = {
  totalBuyFee: 3200,
  totalSellFee: 1600,
  totalSellTax: 6400,
  totalRealizedFriction: 11200,
  totalFeeSavedByDiscount: 4800,
  totalEstimatedFutureFriction: 3200,
  totalEstimatedFutureTax: 2400,
  totalEstimatedFutureFee: 800,
  frictionImpactPercent: 2.45,
  totalTWDividendTax: 500,
  totalUSDividendTax: 30,
  totalUSDividendTaxInTWD: 960,
};

const mockTaxCompliance: TaxComplianceStatus = {
  usOverseasIncome: {
    taxYear: 2026,
    realizedCapitalGainsTWD: 900000,
    overseasDividendsTWD: 250000,
    totalOverseasIncomeTWD: 1150000,
    filingThresholdTWD: 1000000,
    amtExemptionTWD: 7500000,
    isFilingRequired: true,
    isAmtExceeded: false,
    filingProgressPercent: 100,
    amtProgressPercent: 15.3,
  },
  twNhiAlerts: [
    {
      symbol: '0056',
      name: '元大高股息',
      exDate: '2026-10-18',
      payDate: '2026-11-12',
      grossDividendTWD: 25000,
      triggersNhi: true,
      nhiFeeTWD: 528,
      thresholdAmount: 20000,
      description: '單筆股利達 2 萬元門檻，將扣繳 2.11% 二代健保補充保費。',
    },
  ],
};

const mockUnsplitSellTrade: TradeRecord = {
  id: 't-1',
  date: '2026-08-01',
  symbol: '2330',
  name: '台積電',
  market: 'TW',
  currency: 'TWD',
  type: 'SELL',
  shares: 1000,
  price: 900,
  fee: 3000,
  tax: 0,
  createdAt: 1700000000000,
};

describe('BrokersFrictionTab — Spec 0252 PR-2 Ticket 09', () => {
  describe('1. 數值邊界解析與券商表單建構（保留合法 0）', () => {
    it('parseBoundedNumber 應完整保留合法 0，並阻擋 NaN 與越界值', () => {
      expect(parseBoundedNumber('0', 0, 1)).toEqual({ ok: true, value: 0 });
      expect(parseBoundedNumber('0.28', 0, 1)).toEqual({ ok: true, value: 0.28 });
      expect(parseBoundedNumber('', 0, 1).ok).toBe(false);
      expect(parseBoundedNumber('-0.1', 0, 1).ok).toBe(false);
      expect(parseBoundedNumber('1.5', 0, 1).ok).toBe(false);
      expect(parseBoundedNumber('abc', 0, 1).ok).toBe(false);
    });

    it('buildBrokerAccountFromDraft 應完整保留美股 $0 手續費、0 折讓率、0 稅率與 0 最低手續費', () => {
      const usZeroDraft: BrokerFormDraft = {
        name: 'Firstrade 免手續費',
        market: 'US',
        feeRate: '0',
        discountRate: '0',
        minFee: '0',
        taxRate: '0',
        usFeeType: 'ZERO_COMMISSION',
        color: '#38bdf8',
        isDefault: true,
      };
      const result = buildBrokerAccountFromDraft(usZeroDraft, null, mockAccounts);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.account.feeRate).toBe(0);
        expect(result.account.discountRate).toBe(0);
        expect(result.account.minFee).toBe(0);
        expect(result.account.taxRate).toBe(0);
        expect(result.account.usFeeType).toBe('ZERO_COMMISSION');
        expect(result.account.isDefault).toBe(true);
      }
    });

    it('buildBrokerAccountFromDraft 應支援台股 0 折讓/0 低消/0 稅率與美股複委託 minFee', () => {
      const twZeroDraft: BrokerFormDraft = {
        name: '零摩擦測試台股',
        market: 'TW',
        feeRate: '0.001425',
        discountRate: '0',
        minFee: '0',
        taxRate: '0',
        usFeeType: 'ZERO_COMMISSION',
        color: '#10b981',
        isDefault: true,
      };
      const twRes = buildBrokerAccountFromDraft(twZeroDraft, null, mockAccounts);
      expect(twRes.ok).toBe(true);
      if (twRes.ok) {
        expect(twRes.account.discountRate).toBe(0);
        expect(twRes.account.minFee).toBe(0);
        expect(twRes.account.taxRate).toBe(0);
        // 設定新台股預設帳戶時，原台股預設帳戶應取消 isDefault
        const prevTw = twRes.nextAccounts.find((a) => a.id === 'acc-tw-1');
        expect(prevTw?.isDefault).toBe(false);
      }

      const usSubDraft: BrokerFormDraft = {
        name: '複委託帳戶',
        market: 'US',
        feeRate: '0.0015',
        discountRate: '1',
        minFee: '15',
        taxRate: '0',
        usFeeType: 'SUB_BROKERAGE',
        color: '#8b5cf6',
        isDefault: false,
      };
      const usRes = buildBrokerAccountFromDraft(usSubDraft, 'acc-us-sub', mockAccounts);
      expect(usRes.ok).toBe(true);
      if (usRes.ok) {
        expect(usRes.account.feeRate).toBe(0.0015);
        expect(usRes.account.minFee).toBe(15);
        expect(usRes.account.usFeeType).toBe('SUB_BROKERAGE');
      }
    });
  });

  describe('2. 刪除券商與篩選重置邏輯', () => {
    it('僅剩最後一個帳戶時應拒絕刪除且不呼叫 onSaveAccounts', () => {
      const onSave = vi.fn();
      const onSelect = vi.fn();
      const res = applyBrokerDeletion([mockAccounts[0]], 'acc-tw-1', 'acc-tw-1', onSave, onSelect);
      expect(res.ok).toBe(false);
      expect(onSave).not.toHaveBeenCalled();
      expect(onSelect).not.toHaveBeenCalled();
    });

    it('刪除當前篩選中帳戶時應自動呼叫 onSelectAccount("ALL")', () => {
      const onSave = vi.fn();
      const onSelect = vi.fn();
      const res = applyBrokerDeletion(mockAccounts, 'acc-tw-1', 'acc-tw-1', onSave, onSelect);
      expect(res.ok).toBe(true);
      expect(onSave).toHaveBeenCalledWith([mockAccounts[1]]);
      expect(onSelect).toHaveBeenCalledWith('ALL');
    });

    it('刪除非篩選中帳戶時不應重置篩選', () => {
      const onSave = vi.fn();
      const onSelect = vi.fn();
      const res = applyBrokerDeletion(mockAccounts, 'acc-us-sub', 'acc-tw-1', onSave, onSelect);
      expect(res.ok).toBe(true);
      expect(onSave).toHaveBeenCalledWith([mockAccounts[0]]);
      expect(onSelect).not.toHaveBeenCalled();
    });
  });

  describe('3. 摩擦帳本幣別換算與未拆分稅費偵測', () => {
    it('US 市場應依 usdRate 換算並顯示 $ / USD，TW 與 ALL 應顯示 NT$', () => {
      const usDisplay = computeFrictionDisplay(mockFriction, 'US', 32);
      expect(usDisplay.currencyCode).toBe('USD');
      expect(usDisplay.buyFeeText).toContain('$');
      expect(usDisplay.buyFeeText).toContain('100');

      const twDisplay = computeFrictionDisplay(mockFriction, 'TW', 32);
      expect(twDisplay.currencyCode).toBe('TWD');
      expect(twDisplay.buyFeeText).toContain('NT$');
      expect(twDisplay.buyFeeText).toContain('3,200');
    });

    it('countUnsplitTaxTrades 應偵測台股非債券 ETF 之 tax=0 賣出交易', () => {
      expect(countUnsplitTaxTrades([mockUnsplitSellTrade])).toBe(1);
      expect(
        countUnsplitTaxTrades([{ ...mockUnsplitSellTrade, symbol: '00679B' }])
      ).toBe(0);
      expect(
        countUnsplitTaxTrades([{ ...mockUnsplitSellTrade, tax: 2700 }])
      ).toBe(0);
    });
  });

  describe('4. SSR DOM 渲染驗證（KPI、稅務合規、表單無障礙、0 Emoji）', () => {
    it('應渲染 5 大摩擦 KPI、US 幣別切換、一鍵拆分按鈕、AMT 與二代健保警示', () => {
      const html = renderToStaticMarkup(
        <BrokersFrictionTab
          accounts={mockAccounts}
          onSaveAccounts={vi.fn()}
          frictionSummary={mockFriction}
          selectedAccountId="acc-tw-1"
          onSelectAccount={vi.fn()}
          trades={[mockUnsplitSellTrade]}
          onRepairTaxAndFee={vi.fn()}
          currentMarket="US"
          usdRate={32}
          taxComplianceStatus={mockTaxCompliance}
        />
      );

      // 5 大摩擦 KPI 卡片
      expect(html).toContain('買進手續費');
      expect(html).toContain('賣出手續費');
      expect(html).toContain('證交稅');
      expect(html).toContain('總摩擦成本');
      expect(html).toContain('摩擦衝擊率');
      expect(html).toContain('USD');
      expect(html).toContain('2.45%');
      expect(html).toContain('class="cockpit-kpi__value mono"');

      // 一鍵稅費拆分按鈕
      expect(html).toContain('一鍵智慧拆分');

      // AMT 海外所得與二代健保合規合流
      expect(html).toContain('2026 年度海外所得與二代健保合規進度');
      expect(html).toContain('達 100 萬需於 5 月綜所稅申報基本所得額');
      expect(html).toContain('0056');
      expect(html).toContain('二代健保 (2.11%)');

      // 不應出現右側重複券商清單，且 0 功能性 Emoji
      expect(html).not.toContain('各券商費率與省費效益配置');
      expect(html).not.toMatch(/[🏛️🇹🇼🇺🇸💸🟢🟡🔴🛠️⚠️✏️✨]/u);

      // 圖示按鈕具 aria-label
      expect(html).toContain('aria-label="編輯 國泰證券"');
      expect(html).toContain('aria-label="刪除 國泰證券"');
    });

    it('新增表單應包含範本按鈕、htmlFor/id 綁定、2.8 折（輸入 0.28）標示、色點與預設開關', () => {
      const html = renderToStaticMarkup(
        <BrokersFrictionTab
          accounts={mockAccounts}
          onSaveAccounts={vi.fn()}
          initialFormMode="add"
        />
      );

      expect(html).toContain('2.8 折（輸入 0.28）');
      expect(html).toContain('for="broker-name"');
      expect(html).toContain('id="broker-name"');
      expect(html).toContain('for="broker-discount-rate"');
      expect(html).toContain('id="broker-discount-rate"');
      expect(html).toContain('for="broker-is-default"');
      expect(html).toContain('國泰證券');
      expect(html).toContain('設為此市場預設帳戶');
      expect(html).toContain('aria-label="選擇代表色');
    });

    it('編輯美股複委託帳戶時應同時提供費率與最低手續費 (minFee) 輸入欄', () => {
      const html = renderToStaticMarkup(
        <BrokersFrictionTab
          accounts={mockAccounts}
          onSaveAccounts={vi.fn()}
          initialFormMode="edit"
          initialEditingAccountId="acc-us-sub"
        />
      );

      expect(html).toContain('id="broker-us-fee-type"');
      expect(html).toContain('id="broker-fee-rate"');
      expect(html).toContain('id="broker-min-fee"');
      expect(html).toContain('最低手續費 (USD)');
    });
  });
});
