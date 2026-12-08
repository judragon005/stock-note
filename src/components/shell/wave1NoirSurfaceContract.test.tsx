import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SummaryCards } from '../SummaryCards';
import { AllocationChart } from '../AllocationChart';
import { HoldingsTable } from '../HoldingsTable';
import { TradeModal } from '../TradeModal';
import { MarginStressModal } from '../MarginStressModal';
import { LotsBreakdownModal } from '../LotsBreakdownModal';
import type { HoldingPosition, PortfolioSummary } from '../../types/stock';

declare const require: (id: string) => any;
declare const __dirname: string;
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../../..');
const BLUR_RE = /backdropFilter|backdrop-filter/i;
const SLATE_RE = /#0f172a|#1e293b|#080c14|15,\s*23,\s*42|30,\s*41,\s*59/i;
const MICRO_FONT_RE =
  /fontSize\s*[:=]\s*['"`]?(?:0\.[0-6]\d*rem|0\.7(?:[0-4]\d*)?rem|[1-9](?:\.\d+)?px|1[01](?:\.\d+)?px)/;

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

function scanFilesForNoirDebt(relPaths: string[]): {
  blur: string[];
  slate: string[];
  micro: string[];
} {
  const blur: string[] = [];
  const slate: string[] = [];
  const micro: string[] = [];

  for (const rel of relPaths) {
    const abs = path.join(ROOT, rel);
    const lines: string[] = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
    lines.forEach((line: string, idx: number) => {
      const loc = `${rel}:${idx + 1}`;
      if (BLUR_RE.test(line)) blur.push(loc);
      if (SLATE_RE.test(line)) slate.push(loc);
      if (MICRO_FONT_RE.test(line)) micro.push(loc);
    });
  }

  return { blur, slate, micro };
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

const EMPTY_SLICE = {
  totalCost: 0,
  marketValue: 0,
  grossMarketValue: 0,
  netMarketValue: 0,
  estimatedSellTax: 0,
  estimatedSellFee: 0,
  unrealizedPnL: 0,
  unrealizedPnLPercent: 0,
  realizedPnL: 0,
  totalDividends: 0,
  totalCapitalReturned: 0,
  totalReturnPnL: 0,
  totalReturnPercent: 0,
};

const TW_SLICE = {
  totalCost: 900000,
  marketValue: 1050000,
  grossMarketValue: 1050000,
  netMarketValue: 1045354,
  estimatedSellTax: 3150,
  estimatedSellFee: 1496,
  unrealizedPnL: 150000,
  unrealizedPnLPercent: 16.67,
  realizedPnL: 0,
  totalDividends: 15000,
  totalCapitalReturned: 0,
  totalReturnPnL: 165000,
  totalReturnPercent: 18.33,
};

const SAMPLE_SUMMARY: PortfolioSummary = {
  twd: TW_SLICE,
  usd: EMPTY_SLICE,
  combinedTWD: { ...TW_SLICE, netAssetValue: 1150000 },
  usdToTwdRate: 32.5,
};

describe('Spec 0253 Wave 1 — Noir Keynote 表面零債與渲染契約 (T05 / T06 / T07)', () => {
  describe('T05 (#626): S01 投資組合與庫存炭黑化', () => {
    const T05_FILES = [
      'src/components/AllocationChart.tsx',
      'src/components/SummaryCards.tsx',
      'src/components/HoldingsTable.tsx',
      'src/components/PendingSettlementCard.tsx',
      'src/components/TreemapChart.tsx',
      'src/components/RebalancingView.tsx',
      'src/components/common/HoldingSignalCapsules.tsx',
    ];

    it('S01 工作區所有元件達成零模糊、零硬編碼暗藍底色、零 <12px 微字', () => {
      const debt = scanFilesForNoirDebt(T05_FILES);
      expect(debt.blur).toEqual([]);
      expect(debt.slate).toEqual([]);
      expect(debt.micro).toEqual([]);
    });

    it('SummaryCards、AllocationChart、HoldingsTable 在真實持倉資料下無拋錯渲染且支援隱私遮罩', () => {
      const unmaskedHtml = renderToStaticMarkup(
        <div>
          <SummaryCards summary={SAMPLE_SUMMARY} currentMarket="ALL" isPrivacyMasked={false} />
          <AllocationChart holdings={[SAMPLE_HOLDING]} usdToTwdRate={32.5} cashBalanceTwd={100000} />
          <HoldingsTable
            holdings={[SAMPLE_HOLDING]}
            onUpdatePrice={vi.fn()}
            onQuickTrade={vi.fn()}
            isPrivacyMasked={false}
            onTogglePrivacyMask={vi.fn()}
          />
        </div>
      );

      expect(unmaskedHtml).toContain('2330');
      expect(unmaskedHtml).toContain('1,050,000');

      const maskedHtml = renderToStaticMarkup(
        <div>
          <SummaryCards summary={SAMPLE_SUMMARY} currentMarket="ALL" isPrivacyMasked={true} />
          <AllocationChart holdings={[SAMPLE_HOLDING]} usdToTwdRate={32.5} cashBalanceTwd={100000} />
          <HoldingsTable
            holdings={[SAMPLE_HOLDING]}
            onUpdatePrice={vi.fn()}
            onQuickTrade={vi.fn()}
            isPrivacyMasked={true}
            onTogglePrivacyMask={vi.fn()}
          />
        </div>
      );

      expect(maskedHtml).toContain('2330');
      expect(maskedHtml).toContain('****');
    });
  });

  describe('T06 (#627): S02–S04 主力戰情室、宏觀戰情室與肌肉書僮炭黑化', () => {
    const T06_FILES = [
      ...collectRelFiles('src/components/aiForceDashboard'),
      'src/components/WarRoomWorkspace.tsx',
      ...collectRelFiles('src/components/warRoom'),
      'src/components/MuscleBookerWorkspace.tsx',
      ...collectRelFiles('src/components/muscleBooker'),
    ];

    it('S02–S04 三大戰情工作區所有元件達成零模糊、零硬編碼暗藍底色、零 <12px 微字', () => {
      expect(T06_FILES.length).toBeGreaterThanOrEqual(50);
      const debt = scanFilesForNoirDebt(T06_FILES);
      expect(debt.blur).toEqual([]);
      expect(debt.slate).toEqual([]);
      expect(debt.micro).toEqual([]);
    });

    it('主力戰情室維持 Layer 6 雙欄大視野門檻 minmax(440px, 1fr)', () => {
      const src = fs.readFileSync(
        path.join(ROOT, 'src/components/aiForceDashboard/AiForceDashboardView.tsx'),
        'utf8'
      );
      expect(src).toContain('data-layer="6-energy-sentiment"');
      expect(src).toContain('minmax(440px, 1fr)');
    });
  });

  describe('T07 (#628): 高頻核心彈窗內容區炭黑化', () => {
    const T07_FILES = [
      'src/components/TradeModal.tsx',
      'src/components/MarginStressModal.tsx',
      'src/components/LotsBreakdownModal.tsx',
      'src/components/OmniTechnicalInspectorModal.tsx',
    ];

    it('四顆高頻核心彈窗達成零模糊、零硬編碼暗藍底色、零 <12px 微字', () => {
      const debt = scanFilesForNoirDebt(T07_FILES);
      expect(debt.blur).toEqual([]);
      expect(debt.slate).toEqual([]);
      expect(debt.micro).toEqual([]);
    });

    it('TradeModal、MarginStressModal、LotsBreakdownModal 在開啟狀態下無拋錯渲染', () => {
      const tradeHtml = renderToStaticMarkup(
        <TradeModal
          isOpen={true}
          onClose={vi.fn()}
          onSaveTrade={vi.fn()}
          initialSymbol="2330"
          initialMarket="TW"
        />
      );
      expect(tradeHtml).toContain('2330');

      const marginHtml = renderToStaticMarkup(
        <MarginStressModal
          isOpen={true}
          onClose={vi.fn()}
          holdings={[SAMPLE_HOLDING]}
          loans={[]}
          usdToTwdRate={32.5}
        />
      );
      expect(marginHtml.length).toBeGreaterThan(50);

      const lotsHtml = renderToStaticMarkup(
        <LotsBreakdownModal
          isOpen={true}
          onClose={vi.fn()}
          holding={SAMPLE_HOLDING}
          trades={[]}
          currentMethod="FIFO"
        />
      );
      expect(lotsHtml).toContain('2330');
    });
  });
});
