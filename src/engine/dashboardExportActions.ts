import type { AiForceDashboardReport } from '../types/aiForceDashboard';
import {
  triggerCsvDownload,
  triggerHtmlDownload,
  triggerPrintPdf,
  triggerAllChartsDownload,
} from './exportReportPipeline';
import { triggerDashboardCanvasPngDownload } from './dashboardCanvasExporter';
import { getInvestmentMemo } from '../utils/investmentMemoStorage';

export interface ExportActionItem {
  id: 'DASHBOARD_PNG' | 'ALL_CHARTS_PNG' | 'CSV' | 'HTML' | 'PDF';
  label: string;
  icon: 'download' | 'printer';
}

export const EXPORT_ACTIONS_CONFIG: ExportActionItem[] = [
  { id: 'DASHBOARD_PNG', label: '下載儀表板 PNG', icon: 'download' },
  { id: 'ALL_CHARTS_PNG', label: '下載全部圖表 PNG', icon: 'download' },
  { id: 'CSV', label: '下載資料 CSV', icon: 'download' },
  { id: 'HTML', label: '下載總結報告 HTML', icon: 'download' },
  { id: 'PDF', label: '列印 / PDF', icon: 'printer' },
];

export function resolveExportBarTexts(
  report: AiForceDashboardReport,
  customSources?: string,
  customRange?: string
): { sourcesText: string; rangeText: string } {
  const defaultSources =
    report.market === 'US'
      ? '資料來源：日 K Yahoo Finance | SEC EDGAR'
      : '資料來源：日 K TWSE | 法人 TWSE | 融資券 FinMind';
  const sourcesText =
    customSources || report.marketBar?.dataSourceText || defaultSources;

  const rangeText =
    customRange || report.marketBar?.dataRangeText || '歷史行情資料';

  return { sourcesText, rangeText };
}

export function executeDashboardExportAction(
  id: ExportActionItem['id'],
  report: AiForceDashboardReport,
  onFeedback: (msg: string) => void
): void {
  switch (id) {
    case 'CSV':
      triggerCsvDownload(report);
      onFeedback('已匯出安全 CSV 數據報表');
      break;
    case 'HTML':
      triggerHtmlDownload(report);
      onFeedback('已生成並下載獨立 HTML 總結報告');
      break;
    case 'PDF':
      triggerPrintPdf();
      break;
    case 'DASHBOARD_PNG': {
      const memo = getInvestmentMemo(report.symbol);
      Promise.resolve(triggerDashboardCanvasPngDownload(report, memo || undefined)).then((ok) => {
        onFeedback(
          ok !== false
            ? '已生成並下載高解析度 1920x1080 決策快照圖檔 (PNG)'
            : '快照生成失敗，請稍後再試'
        );
      });
      break;
    }
    case 'ALL_CHARTS_PNG': {
      onFeedback('正在為您掃描並打包所有圖表快照...');
      triggerAllChartsDownload(report.symbol).then((count) => {
        onFeedback(
          count > 0 ? `已成功匯出 ${count} 張圖表 PNG 圖檔` : '未偵測到可匯出之圖表元素'
        );
      });
      break;
    }
  }
}
