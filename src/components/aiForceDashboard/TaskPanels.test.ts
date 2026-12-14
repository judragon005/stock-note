import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  TechnicalAlertsView,
  RawDataView,
  generateTechnicalAlerts,
  paginateCandles,
} from './TaskPanels';
import { createDefaultAiForceReport } from '../../engine/aiForceDashboardEngine';
import type { KlineCandleItem } from '../../types/aiForceDashboard';

describe('TaskPanels 底部任務視圖真實資料動態連動 (Spec 0143 Ticket 3)', () => {
  const mockCandles: KlineCandleItem[] = Array.from({ length: 25 }, (_, i) => ({
    date: `2026-09-${String(i + 1).padStart(2, '0')}`,
    open: 1000 + i * 10,
    high: 1015 + i * 10,
    low: 995 + i * 10,
    close: 1010 + i * 10,
    volume: 5000 + i * 100,
    ma5: 1000 + i * 10,
    ma10: 990 + i * 10,
    ma20: 980 + i * 10,
    ma60: 950 + i * 10,
    k: Number((70 + (i % 15)).toFixed(1)),
    d: Number((65 + (i % 15)).toFixed(1)),
    dif: Number((15 + i * 0.5).toFixed(2)),
    macd: Number((10 + i * 0.4).toFixed(2)),
    macdHist: Number((5 + i * 0.1).toFixed(2)),
    rsi: Number((60 + (i % 20)).toFixed(1)),
  }));

  const baseReport = createDefaultAiForceReport('2330', '台積電', 'TW');
  const mockReport = {
    ...baseReport,
    symbol: '2330',
    name: '台積電',
    marketBar: {
      ...baseReport.marketBar,
      currentPrice: 1250,
    },
    klineSystem: {
      ...baseReport.klineSystem,
      candles: mockCandles,
      keyLevels: {
        highResistance: 1260,
        mainForceCost: 1180,
        supportLevel: 1100,
      },
    },
    vwapCostStructure: {
      ...baseReport.vwapCostStructure,
      mainForceVwap: 1180,
    },
  };

  describe('任務二：技術警示報告 (TechnicalAlertsView & generateTechnicalAlerts)', () => {
    it('generateTechnicalAlerts 應依據真實日 K 與指標動態計算警示項目', () => {
      const alerts = generateTechnicalAlerts(mockReport);
      expect(alerts.length).toBeGreaterThanOrEqual(3);

      // 檢查是否含有均線或 VWAP 警示項目
      const hasMaAlert = alerts.some((a) => a.title.includes('均線'));
      expect(hasMaAlert).toBe(true);

      // 均線警示訊息中應包含真實數值 ($1,240 或 $1,250 等)，而非寫死的 2345
      const maAlert = alerts.find((a) => a.title.includes('均線'));
      expect(maAlert?.message).not.toContain('2345');
      expect(maAlert?.message).not.toContain('2280');
    });

    it('TechnicalAlertsView 渲染時應動態呈現當前標的名稱與真實警示', () => {
      const html = renderToStaticMarkup(React.createElement(TechnicalAlertsView, { report: mockReport }));

      // 應呈現 2330 台積電
      expect(html).toContain('2330 台積電');

      // 絕不出現寫死的致茂舊版數值
      expect(html).not.toContain('2345');
      expect(html).not.toContain('2280');
    });

    it('Ticket 07: 應整合交易所處置股票預警、注意股票標記與信用維持率壓力測試看板', () => {
      // 測試處置狀態回報
      const dispositionReport = {
        ...mockReport,
        marketBar: {
          ...mockReport.marketBar,
          statusTag: 'DISPOSITION' as const,
        },
      };
      const alerts = generateTechnicalAlerts(dispositionReport);
      const hasDisposalAlert = alerts.some((a) => a.title.includes('處置') || a.message.includes('分盤撮合'));
      expect(hasDisposalAlert).toBe(true);

      const html = renderToStaticMarkup(React.createElement(TechnicalAlertsView, { report: dispositionReport }));
      // 應包含處置分盤撮合或預收款券相關描述
      expect(html).toMatch(/處置|分盤撮合|預收款券/);
      // 應包含信用維持率壓力測試矩陣（130% 追繳線與 140% 警戒線）
      expect(html).toContain('信用維持率');
      expect(html).toContain('130%');
      expect(html).toContain('140%');
    });

    it('Ticket 11: 無信用/大盤維持率資料時應回退顯示 --，絕不寫死 168.5% (安全)', () => {
      const html = renderToStaticMarkup(React.createElement(TechnicalAlertsView, { report: mockReport }));
      expect(html).not.toContain('168.5%');
      expect(html).toContain('--');
    });

    it('Ticket 11: 提供 holdings/loanRecords 或 macroMaintenanceRatio 時應動態計算維持率與 -10% 跌停壓力測試', () => {
      const htmlMacro = renderToStaticMarkup(
        React.createElement(TechnicalAlertsView, {
          report: mockReport,
          macroMaintenanceRatio: 175.0,
        })
      );
      expect(htmlMacro).toContain('175.0%');
      expect(htmlMacro).toContain('157.5%'); // 175 * 0.9 = 157.5% (-10% 壓力測試)
      expect(htmlMacro).not.toContain('168.5%');

      const mockHoldings = [
        {
          symbol: '2330',
          name: '台積電',
          market: 'TW' as const,
          currency: 'TWD' as const,
          shares: 1000,
          avgCost: 1000,
          totalCostBasis: 1000000,
          adjustedCostBasis: 1000000,
          currentPrice: 1000,
          marketValue: 1000000,
          grossMarketValue: 1000000,
          estimatedSellTax: 0,
          estimatedSellFee: 0,
          netMarketValue: 1000000,
          unrealizedPnL: 0,
          unrealizedPnLPercent: 0,
          unrealizedPnLBroker: 0,
          unrealizedPnLBrokerPercent: 0,
          realizedPnL: 0,
          totalDividends: 0,
          totalCapitalReturned: 0,
          totalStockDividendsShares: 0,
          totalReturnPnL: 0,
          totalReturnPercent: 0,
          yieldOnCostPercent: 0,
        },
      ];
      const mockLoans = [
        {
          id: 'loan-1',
          name: '台積電質押',
          principal: 500000,
          currency: 'TWD' as const,
          pledgedCollateral: [{ symbol: '2330', shares: 1000 }],
          createdAt: Date.now(),
        },
      ];
      const htmlDynamic = renderToStaticMarkup(
        React.createElement(TechnicalAlertsView, {
          report: mockReport,
          holdings: mockHoldings,
          loanRecords: mockLoans,
        })
      );
      // 1,000,000 / 500,000 = 200.0%, -10% 壓力測試 = 180.0%
      expect(htmlDynamic).toContain('200.0%');
      expect(htmlDynamic).toContain('180.0%');
    });
  });

  describe('任務五：原始資料總表 (RawDataView & paginateCandles)', () => {
    it('paginateCandles 應正確分頁計算歷史日 K 數列', () => {
      const page1 = paginateCandles(mockCandles, 1, 10);
      expect(page1.items.length).toBe(10);
      expect(page1.totalPages).toBe(3);
      expect(page1.currentPage).toBe(1);

      // 第一頁的第一筆應為最新日 K
      expect(page1.items[0].date).toBe(mockCandles[mockCandles.length - 1].date);

      const page3 = paginateCandles(mockCandles, 3, 10);
      expect(page3.items.length).toBe(5);
    });

    it('RawDataView 渲染時應顯示完整欄位與分頁指示器', () => {
      const html = renderToStaticMarkup(React.createElement(RawDataView, { report: mockReport }));

      // 最新日 K 出現於表格中
      const latestDate = mockCandles[mockCandles.length - 1].date;
      expect(html).toContain(latestDate);

      // 應包含分頁指示與首頁、末頁按鈕
      expect(html).toMatch(/第 .*1.* 頁/);
      expect(html).toContain('下一頁');
      expect(html).toContain('首頁');
      expect(html).toContain('末頁');
      expect(html).toContain('MA250');
    });

    it('Ticket 11: 250 筆長天期歷史日 K 應精確分為 25 頁且翻頁功能正確', () => {
      const candles250 = Array.from({ length: 250 }, (_, i) => ({
        date: `2025-01-${String(i + 1).padStart(3, '0')}`,
        open: 100 + i * 0.1,
        high: 102 + i * 0.1,
        low: 99 + i * 0.1,
        close: 101 + i * 0.1,
        volume: 5000,
        ma20: 100,
        ma60: 98,
        ma250: 95,
      }));

      const pageInfo = paginateCandles(candles250, 1, 10);
      expect(pageInfo.totalCount).toBe(250);
      expect(pageInfo.totalPages).toBe(25);
      expect(pageInfo.items.length).toBe(10);

      // 第 25 頁應包含最後 10 筆歷史日 K
      const page25 = paginateCandles(candles250, 25, 10);
      expect(page25.items.length).toBe(10);
      expect(page25.currentPage).toBe(25);
    });

    it('Spec 0170 / Ticket 09: 當含有 isIntraday 盤中縫合 K 棒時，日期旁應渲染「⚡ 即時」徽章', () => {
      const candlesWithIntraday: KlineCandleItem[] = [
        ...mockCandles,
        {
          date: '2026-10-08',
          open: 1260,
          high: 1280,
          low: 1255,
          close: 1275,
          volume: 25000,
          isIntraday: true,
        },
      ];

      const reportWithIntraday = {
        ...mockReport,
        klineSystem: {
          ...mockReport.klineSystem,
          candles: candlesWithIntraday,
        },
      };

      const html = renderToStaticMarkup(React.createElement(RawDataView, { report: reportWithIntraday }));
      expect(html).toContain('2026-10-08');
      expect(html).toContain('即時');
      expect(html).toContain('<svg');
    });
  });

  describe('Ticket 11 (Spec 0239): TaskPanels 字級底線與對比度驗收', () => {
    it('TaskPanels.tsx 不得含 #64748b 與 < 12px / SVG < 12 微字級', async () => {
      // @ts-expect-error 測試環境無 @types/node 型別定義
      const fs = await import('node:fs');
      // @ts-expect-error 測試環境無 @types/node 型別定義
      const path = await import('node:path');
      // @ts-expect-error 測試環境使用 Node __dirname
      const src = fs.readFileSync(path.resolve(__dirname, 'TaskPanels.tsx'), 'utf-8');

      expect(src).not.toMatch(/#64748b/i);

      const pxMatches = [...src.matchAll(/fontSize:\s*['"](\d+(?:\.\d+)?)px['"]/g)];
      for (const m of pxMatches) {
        expect(Number(m[1]), `發現過小 px 字級: ${m[0]}`).toBeGreaterThanOrEqual(12);
      }

      const svgFontMatches = [...src.matchAll(/fontSize=["'](\d+(?:\.\d+)?)["']/g)];
      for (const m of svgFontMatches) {
        expect(Number(m[1]), `發現過小 SVG 字級: ${m[0]}`).toBeGreaterThanOrEqual(12);
      }
    });

    it('Spec 0239 T15: 美股 generateTechnicalAlerts 切換 Reg T / Trading Halt 語意、MACD 負值底背離判定與 RawDataView (股)/(張) 表頭', () => {
      const usReport = {
        ...createDefaultAiForceReport('NVDA', 'NVIDIA', 'US'),
        klineSystem: mockReport.klineSystem,
      };
      const usAlerts = generateTechnicalAlerts(usReport);
      expect(usAlerts.some((a) => a.title.includes('美股無漲跌幅與跳空風控'))).toBe(true);
      expect(usAlerts.some((a) => a.message.includes('處置分盤撮合'))).toBe(false);

      const usAlertHtml = renderToStaticMarkup(React.createElement(TechnicalAlertsView, { report: usReport }));
      expect(usAlertHtml).toContain('LULD 價格帶熔斷機制');

      const rawTwHtml = renderToStaticMarkup(React.createElement(RawDataView, { report: mockReport }));
      expect(rawTwHtml).toContain('成交量 (張)');
      const rawUsHtml = renderToStaticMarkup(React.createElement(RawDataView, { report: usReport }));
      expect(rawUsHtml).toContain('成交量 (股)');
    });
  });
});

