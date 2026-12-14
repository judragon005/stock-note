import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  EXPORT_ACTIONS_CONFIG,
  resolveExportBarTexts,
  executeDashboardExportAction,
} from './dashboardExportActions';
import type { AiForceDashboardReport } from '../types/aiForceDashboard';

vi.mock('./exportReportPipeline', () => ({
  triggerCsvDownload: vi.fn(),
  triggerHtmlDownload: vi.fn(),
  triggerPrintPdf: vi.fn(),
  triggerAllChartsDownload: vi.fn().mockResolvedValue(4),
}));

vi.mock('./dashboardCanvasExporter', () => ({
  triggerDashboardCanvasPngDownload: vi.fn().mockResolvedValue(true),
}));

vi.mock('../utils/investmentMemoStorage', () => ({
  getInvestmentMemo: vi.fn().mockReturnValue(null),
}));

const mockReport = {
  symbol: '2330',
  name: '台積電',
  market: 'TW',
  marketBar: {
    dataSourceText: '資料來源：TWSE Lakehouse',
    dataRangeText: '2026-01-01 ~ 2026-12-14',
  },
} as unknown as AiForceDashboardReport;

describe('dashboardExportActions (Spec 0255 S3 Seam)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('應定義 5 種完整戰情室匯出動作設定', () => {
    expect(EXPORT_ACTIONS_CONFIG.map((item) => item.id)).toEqual([
      'DASHBOARD_PNG',
      'ALL_CHARTS_PNG',
      'CSV',
      'HTML',
      'PDF',
    ]);
  });

  it('resolveExportBarTexts 應依序採用自訂文案、report.marketBar 與市場預設文案', () => {
    expect(resolveExportBarTexts(mockReport)).toEqual({
      sourcesText: '資料來源：TWSE Lakehouse',
      rangeText: '2026-01-01 ~ 2026-12-14',
    });

    const usFallback = resolveExportBarTexts({
      symbol: 'NVDA',
      market: 'US',
    } as unknown as AiForceDashboardReport);
    expect(usFallback.sourcesText).toContain('Yahoo Finance');
    expect(usFallback.rangeText).toBe('歷史行情資料');
  });

  it('executeDashboardExportAction 應觸發 CSV / HTML / PDF 並回報回饋訊息', () => {
    const onFeedback = vi.fn();
    executeDashboardExportAction('CSV', mockReport, onFeedback);
    expect(onFeedback).toHaveBeenCalledWith(expect.stringContaining('CSV'));

    executeDashboardExportAction('HTML', mockReport, onFeedback);
    expect(onFeedback).toHaveBeenCalledWith(expect.stringContaining('HTML'));

    executeDashboardExportAction('PDF', mockReport, onFeedback);
    expect(onFeedback).toHaveBeenCalledTimes(2);
  });
});
