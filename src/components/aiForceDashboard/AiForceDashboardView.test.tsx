import React from 'react';
// @ts-expect-error 測試環境為 Node，無全域 @types/node 型別定義
import fs from 'node:fs';
// @ts-expect-error 測試環境為 Node，無全域 @types/node 型別定義
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AiForceDashboardView,
  createSymbolRequestGuard,
  ENRICHMENT_POLL_DELAYS_MS,
  startEnrichmentPolling,
} from './AiForceDashboardView';
import { TaskViewsSwitcher } from './TaskViewsSwitcher';
import { WAR_ROOM_TYPOGRAPHY_FLOOR } from './typographyFloor';
import { createDefaultAiForceReport } from '../../engine/aiForceDashboardEngine';
import type { HoldingPosition } from '../../types/stock';
import * as marketCacheLoader from '../../engine/marketCacheLoader';
import * as priceFetcher from '../../engine/priceFetcher';

describe('Ticket 08: 主力戰情室 7 層 Bento-Grid 專業動線架構驗收 (Spec 0172 Story 3)', () => {
  const readyReport = { ...createDefaultAiForceReport('2330', '台積電', 'TW', 1000), isDataPending: false };

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(marketCacheLoader, 'loadSymbolFullLakehouseData').mockResolvedValue(null);
    vi.spyOn(marketCacheLoader, 'loadSymbolDispositionStatus').mockResolvedValue('NORMAL');
    vi.spyOn(priceFetcher, 'fetchStockQuote').mockResolvedValue(null);
  });

  it('應呈現 Spec 0254 正交作戰座艙階層架構 (ZONE 01 M1/M2 -> ZONE 02 M3~M6 -> ZONE 03 M7~M10 -> ZONE 04 折疊抽屜)', () => {
    const html = renderToStaticMarkup(
      React.createElement(AiForceDashboardView, {
        initialSymbol: '2330',
        initialMarket: 'TW',
        initialReport: readyReport,
      })
    );

    expect(html).toContain('data-testid="war-room-command-bar"');
    expect(html).toContain('data-testid="lakehouse-freshness-pill"');
    expect(html).toContain('data-testid="btn-quick-prompt"');
    expect(html).toContain('data-testid="btn-export-dropdown"');
    expect(html).toContain('data-layer="8-main-force-verdict-deck"');
    expect(html).toContain('data-layer="1-kline"');
    expect(html).toContain('data-layer="zone02-chips-cost"');
    expect(html).toContain('data-layer="zone03-fundamental-quant"');
    expect(html).toContain('data-layer="zone04-advanced-drawer"');
    expect(html).toContain('data-module="M1"');
    expect(html).toContain('data-module="M2"');
    expect(html).toContain('data-module="M3"');
    expect(html).toContain('data-module="M4"');
    expect(html).toContain('data-module="M5"');
    expect(html).toContain('data-module="M6"');
    expect(html).toContain('data-module="M7"');
    expect(html).toContain('data-module="M8"');
    expect(html).toContain('data-module="M9"');
    expect(html).toContain('data-module="M10"');

    const idxM1 = html.indexOf('data-module="M1"');
    const idxM2 = html.indexOf('data-module="M2"');
    const idxZ2 = html.indexOf('data-layer="zone02-chips-cost"');
    const idxZ3 = html.indexOf('data-layer="zone03-fundamental-quant"');
    const idxZ4 = html.indexOf('data-layer="zone04-advanced-drawer"');

    expect(idxM1).toBeLessThan(idxM2);
    expect(idxM2).toBeLessThan(idxZ2);
    expect(idxZ2).toBeLessThan(idxZ3);
    expect(idxZ3).toBeLessThan(idxZ4);
    expect(html).toContain('18 主力追蹤總評判');
  });

  it('M9 雙雷達與健康度模組應露出多維度判讀、風險雷達與健康評級關鍵指標', () => {
    const html = renderToStaticMarkup(
      React.createElement(AiForceDashboardView, {
        initialSymbol: '2330',
        initialMarket: 'TW',
        initialReport: readyReport,
      })
    );

    expect(html).toContain('data-testid="m9-dual-radar-health-card"');
    expect(html).toContain('多維度判讀');
    expect(html).toContain('風險雷達圖');
    expect(html).toContain('data-testid="m9-health-summary-strip"');
  });

  it('Ticket 01 (Spec 0179): 美股標的之 Card 19 TDCC 集保趨勢應呈現 Honest Empty State 與 13F 提示', () => {
    const usReport = { ...createDefaultAiForceReport('AAPL', '蘋果公司', 'US', 230), isDataPending: false };
    const html = renderToStaticMarkup(
      React.createElement(AiForceDashboardView, {
        initialSymbol: 'AAPL',
        initialMarket: 'US',
        initialReport: usReport,
      })
    );

    expect(html).toContain('data-testid="tdcc-empty-state"');
    expect(html).toContain('美股無集保機制 (採 13F 機構申報)');
  });

  describe('Spec 0254: ZONE 04 進階抽屜預設收合與 Top Bar 戰情 Prompt 入口', () => {
    it('預設主畫布應顯示 ZONE 04 進階折疊抽屜按鈕且預設收合，減少底部干擾', () => {
      const html = renderToStaticMarkup(
        React.createElement(AiForceDashboardView, {
          initialSymbol: '2330',
          initialMarket: 'TW',
          initialReport: readyReport,
        })
      );

      expect(html).toContain('data-layer="zone04-advanced-drawer"');
      expect(html).toContain('data-testid="btn-toggle-advanced-drawer"');
      expect(html).toContain('點擊展開');
      expect(html).not.toContain('data-layer="war-room-prompt-hub"');
    });

    it('ENRICHMENT_POLL_DELAYS_MS 總退避時窗應 >= 15000ms 以覆蓋後端 15 秒背景補齊上限', () => {
      const totalMs = ENRICHMENT_POLL_DELAYS_MS.reduce((acc, ms) => acc + ms, 0);
      expect(totalMs).toBeGreaterThanOrEqual(15000);
    });

    it('startEnrichmentPolling 應於 6 秒寫庫完成後自動停止輪詢並觸發 onComplete，切換標的時立即取消舊計時器', async () => {
      vi.useFakeTimers();
      try {
        const guard = createSymbolRequestGuard();
        const req1 = guard.next();
        const ticks: number[] = [];
        let completedCount = 0;

        startEnrichmentPolling({
          isActive: () => guard.isCurrent(req1),
          onTick: async (attemptIdx) => {
            ticks.push(attemptIdx);
            // 1.5s (idx 0) -> pending, 4.0s (idx 1) -> pending, 7.5s (idx 2) -> 已完成補齊
            return attemptIdx < 2;
          },
          onComplete: () => {
            completedCount += 1;
          },
        });

        await vi.advanceTimersByTimeAsync(1500);
        expect(ticks).toEqual([0]);
        expect(completedCount).toBe(0);

        await vi.advanceTimersByTimeAsync(2500);
        expect(ticks).toEqual([0, 1]);
        expect(completedCount).toBe(0);

        await vi.advanceTimersByTimeAsync(3500);
        expect(ticks).toEqual([0, 1, 2]);
        expect(completedCount).toBe(1);

        // 確認不會再觸發後續排程
        await vi.advanceTimersByTimeAsync(10000);
        expect(ticks).toEqual([0, 1, 2]);

        // 測試切換標的 (guard.next() + cancel) 立即取消舊輪詢
        const req2 = guard.next();
        const staleTicks: number[] = [];
        const cancelStale = startEnrichmentPolling({
          isActive: () => guard.isCurrent(req2),
          onTick: async (attemptIdx) => {
            staleTicks.push(attemptIdx);
            return true;
          },
          onComplete: () => {
            completedCount += 1;
          },
        });
        guard.next();
        cancelStale();
        await vi.advanceTimersByTimeAsync(20000);
        expect(staleTicks).toEqual([]);
        expect(completedCount).toBe(1);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('Spec 0254 T5: 正交雙子矩陣 M1 / M3 / M10 零流失收斂驗收', () => {
    it('M1 / M3 / M10 應完整保留原 Card 02/12/15/13/16/17 關鍵量化欄位且無英文 Tier 文案', () => {
      const richReport = {
        ...readyReport,
        decisionCore: {
          ...readyReport.decisionCore,
          trendJudgement: '多頭排列',
          shortTermState: '突破創高',
          chipStructure: '法人集中',
          mainForceAction: '積極拉抬',
          riskHorizonDays: '3~5 個交易日',
          settlementNotice: '盤中試算僅供參考',
        },
        dynamicSignals: {
          ...readyReport.dynamicSignals,
          compositeScore: 84,
          verdictLabel: '綠燈 (偏多)',
          vwapBiasStdText: '+1.2σ',
          keySupportPrice: 960,
          keyPressurePrice: 1050,
        },
        chipsSummary: {
          ...readyReport.chipsSummary,
          foreignConsecutiveDays: 4,
          trustConsecutiveDays: -2,
          marginBalance: 12345,
          shortBalance: 678,
          verdictNote: '外資連買支撐強勁',
        },
        forceDistribution: {
          ...readyReport.forceDistribution,
          retailSellPressurePercent: 28,
        },
        bullBearStrength: {
          ...readyReport.bullBearStrength,
          bullStrengthPercent: 64,
          bearStrengthPercent: 36,
          volumeStrengthPercent: 72,
          signalTierLevel: 4,
          compositeScore: 78,
        },
        marketSentiment: {
          ...readyReport.marketSentiment,
          twMacroData: {
            putCallRatio: 1.18,
            foreignFuturesOi: -28500,
            trustFuturesOi: 4200,
          },
        },
      };

      const html = renderToStaticMarkup(
        React.createElement(AiForceDashboardView, {
          initialSymbol: '2330',
          initialMarket: 'TW',
          initialReport: richReport,
        })
      );

      // M1 零流失欄位
      expect(html).toContain('data-testid="m1-zero-loss-signals"');
      expect(html).toContain('盤中試算僅供參考');
      expect(html).toContain('多頭排列');
      expect(html).toContain('突破創高');
      expect(html).toContain('+1.2σ');
      expect(html).toContain('綠燈 (偏多)');

      // M3 零流失欄位
      expect(html).toContain('data-testid="m3-institutional-chips-deck"');
      expect(html).toContain('data-testid="m3-chips-summary-strip"');
      expect(html).toContain('連買4日');
      expect(html).toContain('連賣2日');
      expect(html).toContain('12,345');
      expect(html).toContain('外資連買支撐強勁');

      // M10 零流失欄位與 100% 繁中
      expect(html).toContain('data-testid="m10-momentum-daytrade-card"');
      expect(html).toContain('data-testid="m10-unified-momentum-panel"');
      expect(html).toContain('data-testid="m10-macro-sentiment-strip"');
      expect(html).toContain('多空動能與市場情緒總覽');
      expect(html).toContain('賣壓 28%');
      expect(html).toContain('等級 4');
      expect(html).not.toContain('(Tier 4)');
      expect(html).toContain('1.18');
      expect(html).toContain('-28,500');
    });
  });

  describe('Spec 0237 Wave 3A: 競態防護、持倉 HUD、Obsidian De-Slop 與 4 大戰術區驗收', () => {
    it('非同步競態防護 (activeRequestIdRef)：較慢的舊標的請求回傳時不得覆蓋較新的標的選擇', async () => {
      const guard = createSymbolRequestGuard();
      const committed: string[] = [];

      const req1 = guard.next();
      const req2 = guard.next();

      // 模擬 req2 先完成，req1 較慢後完成
      await Promise.resolve().then(() => {
        if (guard.isCurrent(req2)) {
          committed.push('2330');
        }
      });
      await new Promise((r) => setTimeout(r, 10)).then(() => {
        if (guard.isCurrent(req1)) {
          committed.push('0050');
        }
      });

      expect(committed).toEqual(['2330']);
    });

    it('Portfolio Position HUD：當 holdings 持有當前標的 (shares > 0) 時，HeaderMarketBar 應顯示持股數與均價 vs VWAP 對比', () => {
      const reportWithVwap = {
        ...readyReport,
        vwapCostStructure: {
          ...readyReport.vwapCostStructure,
          mainForceVwap: 980,
        },
      };
      const mockHoldings: HoldingPosition[] = [
        {
          symbol: '2330',
          name: '台積電',
          market: 'TW',
          currency: 'TWD',
          shares: 1000,
          avgCost: 950,
          totalCostBasis: 950000,
          adjustedCostBasis: 950000,
          currentPrice: 1000,
          marketValue: 1000000,
          grossMarketValue: 1000000,
          estimatedSellTax: 3000,
          estimatedSellFee: 1425,
          netMarketValue: 995575,
          unrealizedPnL: 50000,
          unrealizedPnLPercent: 5.26,
          unrealizedPnLBroker: 45575,
          unrealizedPnLBrokerPercent: 4.8,
          realizedPnL: 0,
          totalDividends: 0,
          totalCapitalReturned: 0,
          totalStockDividendsShares: 0,
          totalReturnPnL: 50000,
          totalReturnPercent: 5.26,
          yieldOnCostPercent: 0,
        },
      ];

      const html = renderToStaticMarkup(
        React.createElement(AiForceDashboardView, {
          initialSymbol: '2330',
          initialMarket: 'TW',
          initialReport: reportWithVwap,
          holdings: mockHoldings,
        })
      );

      expect(html).toContain('data-testid="portfolio-position-hud"');
      expect(html).toContain('1,000');
      expect(html).toContain('950.00');
      expect(html).toContain('980.00');
    });

    it('TaskViewsSwitcher 應顯示「10 模組」徽章且全面改用 lucide-react SVG 圖示 (零 Emoji)', () => {
      const html = renderToStaticMarkup(
        React.createElement(TaskViewsSwitcher, {
          activeTab: 'TASK_1_COMPREHENSIVE',
          onChangeTab: () => { },
        })
      );

      expect(html).toContain('10 模組');
      expect(html).not.toContain('21 模組');
      expect(html).not.toContain('18 卡片');
      expect(html).toContain('<svg');
      expect(html).not.toContain('📊');
      expect(html).not.toContain('⚠️');
      expect(html).not.toContain('📈');
      expect(html).not.toContain('📉');
      expect(html).not.toContain('📑');
    });

    it('AiForceDashboardView 應渲染零 Emoji SVG 圖示、4 大戰術區標題 (ZONE 01 ~ ZONE 04) 與首屏決策摘要帶', () => {
      const reportWithXai = {
        ...readyReport,
        decisionCore: {
          ...readyReport.decisionCore,
          xaiExplanation: '外資連買且站上 20 日均線，短線動能偏多。',
        },
      };

      const html = renderToStaticMarkup(
        React.createElement(AiForceDashboardView, {
          initialSymbol: '2330',
          initialMarket: 'TW',
          initialReport: reportWithXai,
        })
      );

      expect(html).toContain('<svg');
      expect(html).toContain('ZONE 01');
      expect(html).toContain('ZONE 02');
      expect(html).toContain('ZONE 03');
      expect(html).toContain('ZONE 04');
      expect(html).toContain('data-testid="executive-verdict-strip"');
      expect(html).toContain(reportWithXai.mainForceVerdict.primaryVerb);
      expect(html).toContain('外資連買且站上 20 日均線，短線動能偏多。');
    });
  });

  describe('Ticket 06: 戰情室字級底線、對比度與 Layer 6 / DayTradeRate 補齊驗收', () => {
    it('應匯出 WAR_ROOM_TYPOGRAPHY_FLOOR 規範常數', () => {
      expect(WAR_ROOM_TYPOGRAPHY_FLOOR).toEqual({
        captionMinRem: '0.75rem',
        labelMinRem: '0.8125rem',
        bodyMinRem: '0.875rem',
        kpiMinRem: '1.125rem',
        minContrastSecondary: '#82828b',
      });
    });

    it('ZONE 02 與 ZONE 03 應採用雙欄大視野矩陣 minmax(440px, 1fr) 且絕不回退 260px', () => {
      const html = renderToStaticMarkup(
        React.createElement(AiForceDashboardView, {
          initialSymbol: '2330',
          initialMarket: 'TW',
          initialReport: readyReport,
        })
      );

      const zone02Start = html.indexOf('data-layer="zone02-chips-cost"');
      const zone03Start = html.indexOf('data-layer="zone03-fundamental-quant"');
      expect(zone02Start).toBeGreaterThan(-1);
      expect(zone03Start).toBeGreaterThan(zone02Start);
      const zone02Html = html.slice(zone02Start, zone03Start);
      expect(zone02Html).toContain('minmax(440px, 1fr)');
      expect(zone02Html).not.toContain('minmax(260px, 1fr)');
    });

    it('View 與頂部模組 (AiForceDashboardView / HeaderMarketBar / TaskViewsSwitcher / WarRoomPromptCard) 不得含 #64748b 與 < 12px / < 0.75rem 微字級', () => {
      const files = [
        'AiForceDashboardView.tsx',
        'HeaderMarketBar.tsx',
        'TaskViewsSwitcher.tsx',
        'WarRoomPromptCard.tsx',
      ];
      // @ts-expect-error 測試環境使用 Node __dirname
      const baseDir = path.resolve(__dirname);
      for (const file of files) {
        const src = fs.readFileSync(path.join(baseDir, file), 'utf-8');
        expect(src, `${file} 不應含 #64748b`).not.toMatch(/#64748b/i);

        const pxMatches = [...src.matchAll(/fontSize:\s*['"](\d+(?:\.\d+)?)px['"]/g)];
        for (const m of pxMatches) {
          expect(Number(m[1]), `${file} 發現過小 px 字級: ${m[0]}`).toBeGreaterThanOrEqual(12);
        }

        const remMatches = [...src.matchAll(/fontSize:\s*['"](\d+(?:\.\d+)?)rem['"]/g)];
        for (const m of remMatches) {
          expect(Number(m[1]), `${file} 發現過小 rem 字級: ${m[0]}`).toBeGreaterThanOrEqual(0.75);
        }
      }
    });

    it('AiForceDashboardView 應包含 lakehouseData.dayTradeRate !== undefined 判斷條件', () => {
      // @ts-expect-error 測試環境使用 Node __dirname
      const src = fs.readFileSync(path.resolve(__dirname, 'AiForceDashboardView.tsx'), 'utf-8');
      expect(src).toContain('lakehouseData.dayTradeRate !== undefined');
    });
  });

  describe('Spec 0245 T07: ZONE 01 Card 01B 四維量價動能共鳴解碼卡落點與 Zero-Mock 閘門', () => {
    it('ZONE 01 有效 K 線 >= 5 根時應依序渲染 M1 -> M2 (1-kline -> 1b-technical-resonance)，且位於 ZONE 02 之前', () => {
      const reportWithCandles = {
        ...readyReport,
        klineSystem: {
          ...readyReport.klineSystem,
          candles: Array.from({ length: 6 }, (_, i) => ({
            date: `2026-11-${String(10 + i).padStart(2, '0')}`,
            open: 100 + i,
            high: 102 + i,
            low: 99 + i,
            close: 101 + i,
            volume: 1000000,
          })),
        },
      };
      const html = renderToStaticMarkup(
        React.createElement(AiForceDashboardView, {
          initialSymbol: '2330',
          initialMarket: 'TW',
          initialReport: reportWithCandles,
        })
      );

      const idx18 = html.indexOf('data-layer="8-main-force-verdict-deck"');
      const idx01 = html.indexOf('data-layer="1-kline"');
      const idx01B = html.indexOf('data-layer="1b-technical-resonance"');
      const idxZone02 = html.indexOf('data-layer="zone02-chips-cost"');

      expect(idx18).toBeGreaterThan(-1);
      expect(idx01).toBeGreaterThan(idx18);
      expect(idx01B).toBeGreaterThan(idx01);
      expect(idxZone02).toBeGreaterThan(idx01B);
      expect(html).toContain('data-testid="technical-resonance-grid"');
      expect(html).toContain('data-testid="executive-verdict-strip"');
    });

    it('有效 K 線不足 5 根時嚴格隱藏 Card 01B (technical-resonance-grid)，防止 Zero-Mock 誤導', () => {
      const sparseReport = {
        ...readyReport,
        klineSystem: {
          ...readyReport.klineSystem,
          candles: Array.from({ length: 4 }, (_, i) => ({
            date: `2026-11-${String(10 + i).padStart(2, '0')}`,
            open: 100 + i,
            high: 101 + i,
            low: 99 + i,
            close: 100.5 + i,
            volume: 500000,
          })),
        },
      };
      const html = renderToStaticMarkup(
        React.createElement(AiForceDashboardView, {
          initialSymbol: '2330',
          initialMarket: 'TW',
          initialReport: sparseReport,
        })
      );
      expect(html).not.toContain('data-layer="1b-technical-resonance"');
      expect(html).not.toContain('data-testid="technical-resonance-grid"');
    });

    it('isDataPending=true 時嚴格隱藏 Card 01B，貫徹 Zero-Mock 保護閘門', () => {
      const pendingReport = { ...createDefaultAiForceReport('9999', '測試', 'TW'), isDataPending: true };
      const html = renderToStaticMarkup(
        React.createElement(AiForceDashboardView, {
          initialSymbol: '9999',
          initialMarket: 'TW',
          initialReport: pendingReport,
        })
      );
      expect(html).not.toContain('data-layer="1b-technical-resonance"');
    });
  });

  describe('Spec 0255 T3 (#649): M1 / M3 / M10 次要量化欄位精簡內嵌常駐 (S1 Seam)', () => {
    it('M1 / M3 / M10 應內嵌籌碼健康分與四維信號、10日迷你圖與借券餘額、Alpha共振標籤與三類情緒分項及基準日', () => {
      const enrichedReport = {
        ...readyReport,
        decisionCore: {
          ...readyReport.decisionCore,
          chipHealthScore: 78,
          chipHealthLabel: '籌碼集中偏多',
        },
        dynamicSignals: {
          ...readyReport.dynamicSignals,
          trendSignal: '多頭排列',
          chipSignal: '外資鎖碼',
          momentumSignal: '動能加速',
          riskSignal: '波動溫和',
        },
        chipsSummary: {
          ...readyReport.chipsSummary,
          sparklineHistory: [100, 120, 115, 140, 160, 155, 180, 195, 210, 230],
          sblBalance: 12450,
        },
        bullBearEnergy: {
          ...readyReport.bullBearEnergy,
          bullBearRatio: 1.35,
        },
        marketSentiment: {
          ...readyReport.marketSentiment,
          overallSentimentIndex: 28,
          retailSentimentPercent: 42,
          institutionalSentimentPercent: 68,
          mainForceSentimentPercent: 74,
        },
        forceDistribution: {
          ...readyReport.forceDistribution,
          asOfDateText: '基準日 2026-12-14',
        },
      };

      const html = renderToStaticMarkup(
        React.createElement(AiForceDashboardView, {
          initialSymbol: '2330',
          initialMarket: 'TW',
          initialReport: enrichedReport,
        })
      );

      // M1: 籌碼健康分 + 四維信號
      expect(html).toContain('data-testid="m1-chip-health-badge"');
      expect(html).toContain('78');
      expect(html).toContain('籌碼集中偏多');
      expect(html).toContain('data-testid="m1-four-dim-signals"');
      expect(html).toContain('多頭排列');
      expect(html).toContain('外資鎖碼');
      expect(html).toContain('動能加速');
      expect(html).toContain('波動溫和');

      // M3: 10日迷你 SVG 圖 + 借券餘額
      expect(html).toContain('data-testid="m3-sparkline-svg"');
      expect(html).toContain('data-testid="m3-sbl-balance"');
      expect(html).toContain('12,450');

      // M10: Alpha 共振標籤 + 三類情緒分項 + 基準日
      const plainText = html.replace(/<[^>]+>/g, '');
      expect(html).toContain('data-testid="m10-alpha-resonance-badge"');
      expect(html).toContain('逆勢抗跌 (Alpha 領頭羊)');
      expect(html).toContain('data-testid="m10-sentiment-breakdown"');
      expect(plainText).toContain('散戶 42%');
      expect(plainText).toContain('法人 68%');
      expect(plainText).toContain('主力 74%');
      expect(html).toContain('data-testid="m10-sentiment-bar-散戶"');
      expect(html).toContain('data-testid="m10-sentiment-bar-法人"');
      expect(html).toContain('data-testid="m10-sentiment-bar-主力"');
      expect(html).toContain('data-testid="m10-asof-date"');
      expect(html).toContain('基準日 2026-12-14');

      // Zero-Mock 缺值誠實空狀態驗證（不得偽造 0%）
      const missingSentimentReport = {
        ...enrichedReport,
        marketSentiment: {
          ...enrichedReport.marketSentiment,
          retailSentimentPercent: undefined as unknown as number,
          institutionalSentimentPercent: Number.NaN,
          mainForceSentimentPercent: undefined as unknown as number,
        },
      };
      const emptyPlain = renderToStaticMarkup(
        React.createElement(AiForceDashboardView, {
          initialSymbol: '2330',
          initialMarket: 'TW',
          initialReport: missingSentimentReport,
        })
      ).replace(/<[^>]+>/g, '');
      expect(emptyPlain).toContain('散戶 --');
      expect(emptyPlain).toContain('法人 --');
      expect(emptyPlain).toContain('主力 --');
    });
  });
});

