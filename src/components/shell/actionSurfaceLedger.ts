import type { ColorThemeMode } from '../../types/stock';
import { formatTaipeiClock } from '../RealtimeMarketClock';

export type WorkspaceTabKey =
  | 'portfolio'
  | 'aiforce'
  | 'analysis'
  | 'health'
  | 'warroom'
  | 'zavy'
  | 'musclebooker'
  | 'behavioral'
  | 'fire'
  | 'growth'
  | 'chips'
  | 'dividend'
  | 'cash'
  | 'ledger'
  | 'settings'
  | 'friction';

export function getColorThemeLabel(colorTheme: ColorThemeMode): string {
  return colorTheme === 'taiwan' ? '台股紅漲綠跌' : '國際綠漲紅跌';
}

export function getColorThemeTooltip(colorTheme: ColorThemeMode): string {
  return colorTheme === 'taiwan'
    ? '目前模式：台股習慣 (紅漲綠跌)\n點擊切換為：國際/美股習慣 (綠漲紅跌)'
    : '目前模式：國際/美股習慣 (綠漲紅跌)\n點擊切換為：台股習慣 (紅漲綠跌)';
}

export function formatQuoteUpdateTime(lastUpdated?: number | null): string {
  if (!lastUpdated) return '';
  return formatTaipeiClock(new Date(lastUpdated));
}

export type ActionSurfaceSlot = 'topbar' | 'rail-footer' | 'overflow-menu';

export const ACTION_SURFACE_IDS = [
  'market-filter',
  'account-filter',
  'accounting-view',
  'refresh-quotes',
  'quote-timestamp',
  'market-clock',
  'lakehouse-sync',
  'fx-rate',
  'color-theme',
  'privacy-mask',
  'command-palette',
  'new-trade',
  'scanner',
  'import',
  'export-json',
  'export-csv',
  'nav-brokers',
  'nav-friction',
] as const;

export type ActionSurfaceId = (typeof ACTION_SURFACE_IDS)[number];

export interface ActionSurfaceLedgerEntry {
  id: ActionSurfaceId;
  label: string;
  v10Slot: ActionSurfaceSlot;
  inCommandPalette: boolean;
}

export const ACTION_SURFACE_LEDGER: readonly ActionSurfaceLedgerEntry[] = [
  { id: 'market-filter', label: '市場同態切換 (ALL/TW/US)', v10Slot: 'topbar', inCommandPalette: true },
  { id: 'account-filter', label: '券商子帳戶篩選', v10Slot: 'topbar', inCommandPalette: true },
  { id: 'accounting-view', label: '券商核帳 / 總報酬切換', v10Slot: 'topbar', inCommandPalette: true },
  { id: 'refresh-quotes', label: '更新全場持股市價', v10Slot: 'topbar', inCommandPalette: true },
  { id: 'quote-timestamp', label: '最新市價更新時戳', v10Slot: 'topbar', inCommandPalette: false },
  { id: 'market-clock', label: '即時交易時段與台北時鐘', v10Slot: 'rail-footer', inCommandPalette: false },
  { id: 'lakehouse-sync', label: 'SQLite 湖倉同步狀態', v10Slot: 'rail-footer', inCommandPalette: true },
  { id: 'fx-rate', label: 'USD/TWD 匯率遙測', v10Slot: 'topbar', inCommandPalette: false },
  { id: 'color-theme', label: '台美漲跌色彩極性切換', v10Slot: 'topbar', inCommandPalette: true },
  { id: 'privacy-mask', label: '全域隱私金額遮罩切換', v10Slot: 'overflow-menu', inCommandPalette: true },
  { id: 'command-palette', label: '全站快速搜尋指令面板 (Cmd/Ctrl+K)', v10Slot: 'topbar', inCommandPalette: false },
  { id: 'new-trade', label: '新增交易紀錄', v10Slot: 'topbar', inCommandPalette: true },
  { id: 'scanner', label: '智慧掃描公司行動', v10Slot: 'overflow-menu', inCommandPalette: true },
  { id: 'import', label: '增強型 CSV / JSON 智慧匯入', v10Slot: 'overflow-menu', inCommandPalette: true },
  { id: 'export-json', label: '匯出全態 JSON 備份', v10Slot: 'overflow-menu', inCommandPalette: true },
  { id: 'export-csv', label: '匯出 CSV 試算表', v10Slot: 'overflow-menu', inCommandPalette: true },
  { id: 'nav-brokers', label: '券商帳戶與費率管理', v10Slot: 'overflow-menu', inCommandPalette: true },
  { id: 'nav-friction', label: '交易摩擦與稅務合規中心', v10Slot: 'overflow-menu', inCommandPalette: true },
] as const;

export type ActiveWorkspaceTabKey = Exclude<WorkspaceTabKey, 'health' | 'friction'>;

export interface WorkspaceNavItem {
  key: ActiveWorkspaceTabKey;
  label: string;
  clusterId: 'command' | 'analysis' | 'cashflow' | 'governance';
  clusterLabel: string;
  keywords: readonly string[];
}

export interface WorkspaceNavCluster {
  id: 'command' | 'analysis' | 'cashflow' | 'governance';
  label: string;
  items: readonly WorkspaceNavItem[];
}

export const WORKSPACE_NAV_CLUSTERS: readonly WorkspaceNavCluster[] = [
  {
    id: 'command',
    label: '指揮中心',
    items: [
      {
        key: 'portfolio',
        label: '投資組合與庫存',
        clusterId: 'command',
        clusterLabel: '指揮中心',
        keywords: ['portfolio', 'holdings', '庫存', '持股', '總覽', '資產'],
      },
      {
        key: 'aiforce',
        label: '主力戰情室',
        clusterId: 'command',
        clusterLabel: '指揮中心',
        keywords: ['aiforce', 'war', '主力', '籌碼', 'K線', 'AI'],
      },
      {
        key: 'warroom',
        label: '宏觀戰情室',
        clusterId: 'command',
        clusterLabel: '指揮中心',
        keywords: ['warroom', 'macro', '宏觀', '總經', '水溫計', 'VIX'],
      },
      {
        key: 'musclebooker',
        label: '肌肉書僮動能',
        clusterId: 'command',
        clusterLabel: '指揮中心',
        keywords: ['musclebooker', 'momentum', '動能', '箱子', '短線', '肌肉書僮'],
      },
    ],
  },
  {
    id: 'analysis',
    label: '深度分析',
    items: [
      {
        key: 'analysis',
        label: '個股深度財報',
        clusterId: 'analysis',
        clusterLabel: '深度分析',
        keywords: ['analysis', 'health', '財報', '個股', '估值', '排雷'],
      },
      {
        key: 'zavy',
        label: '慢富週期配置',
        clusterId: 'analysis',
        clusterLabel: '深度分析',
        keywords: ['zavy', 'rebalance', '慢富', '景氣循環', '再平衡'],
      },
      {
        key: 'chips',
        label: '籌碼動態星圖',
        clusterId: 'analysis',
        clusterLabel: '深度分析',
        keywords: ['chips', 'bubble', '籌碼', '星圖', '聰明錢'],
      },
      {
        key: 'growth',
        label: '資產成長 NAV',
        clusterId: 'analysis',
        clusterLabel: '深度分析',
        keywords: ['growth', 'nav', '淨值', '績效', '折線', 'XIRR'],
      },
      {
        key: 'behavioral',
        label: '交易心理覆盤',
        clusterId: 'analysis',
        clusterLabel: '深度分析',
        keywords: ['behavioral', 'audit', '心理', '覆盤', '偏誤', '紀律'],
      },
    ],
  },
  {
    id: 'cashflow',
    label: '現金流與帳本',
    items: [
      {
        key: 'dividend',
        label: '股利日誌現金流',
        clusterId: 'cashflow',
        clusterLabel: '現金流與帳本',
        keywords: ['dividend', 'cashflow', '股利', '配息', '填息', '日誌'],
      },
      {
        key: 'cash',
        label: '現金與質押借貸',
        clusterId: 'cashflow',
        clusterLabel: '現金流與帳本',
        keywords: ['cash', 'loan', '質押', '借貸', '維持率', '現金帳本'],
      },
      {
        key: 'fire',
        label: '退休複利飛輪',
        clusterId: 'cashflow',
        clusterLabel: '現金流與帳本',
        keywords: ['fire', 'dca', '退休', '定投', '複利'],
      },
      {
        key: 'ledger',
        label: '歷史交易帳本',
        clusterId: 'cashflow',
        clusterLabel: '現金流與帳本',
        keywords: ['ledger', 'history', '交易', '帳本', '明細'],
      },
    ],
  },
  {
    id: 'governance',
    label: '系統治理',
    items: [
      {
        key: 'settings',
        label: '設定與湖倉金鑰',
        clusterId: 'governance',
        clusterLabel: '系統治理',
        keywords: ['settings', 'friction', 'vault', '設定', '券商', '金鑰', '備份', '湖倉'],
      },
    ],
  },
] as const;

export const LAZY_MODAL_SURFACE_IDS = [
  'trade-modal',
  'enhanced-import-modal',
  'corporate-action-scanner-modal',
  'xirr-detail-modal',
  'omni-technical-inspector-modal',
  'financial-forensic-modal',
  'equity-deep-dive-modal',
  'margin-stress-modal',
  'reconciliation-modal',
  'market-sync-status-modal',
  'confirm-action-modal',
  'command-palette-modal',
] as const;

export function normalizeWorkspaceTabKey(tab: WorkspaceTabKey): ActiveWorkspaceTabKey {
  if (tab === 'friction') return 'settings';
  if (tab === 'health') return 'analysis';
  return tab;
}

export function getAllWorkspaceNavItems(): WorkspaceNavItem[] {
  return WORKSPACE_NAV_CLUSTERS.flatMap((cluster) => [...cluster.items]);
}

export function findWorkspaceNavItem(tab: WorkspaceTabKey): WorkspaceNavItem | undefined {
  const normalized = normalizeWorkspaceTabKey(tab);
  return getAllWorkspaceNavItems().find((item) => item.key === normalized);
}

export function assertActionSurfaceCoverage(presentIds: Iterable<string>): {
  complete: boolean;
  missing: ActionSurfaceId[];
} {
  const presentSet = new Set(presentIds);
  const missing = ACTION_SURFACE_IDS.filter((id) => !presentSet.has(id));
  return {
    complete: missing.length === 0,
    missing,
  };
}
