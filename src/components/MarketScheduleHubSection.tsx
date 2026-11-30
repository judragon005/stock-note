import React, { useState, useEffect, useRef } from 'react';
import {
  Clock, CheckCircle2, Copy, Check, Trash2, Terminal, RefreshCw,
  FolderGit2, Zap, Play, Database, ShieldAlert, Lock, HardDrive, AlertTriangle,
} from 'lucide-react';
import { MarketSyncStatusResponse, LAKEHOUSE_SYNCED_EVENT, fetchMarketSyncStatus } from '../hooks/useMarketCatchupSync';
import { getTwMarketStatus, getUsMarketStatus } from '../engine/marketStatusEngine';
import { unlockNasSession } from '../engine/financialProxyClient';
import { ConfirmActionModal } from './settings/ConfirmActionModal';
import { PassphraseModal } from './common/PassphraseModal';

export const fetchScheduleSyncStatus = fetchMarketSyncStatus;
export const LAKEHOUSE_SYNC_COMPLETED_EVENT = 'lakehouse-sync-completed';

export interface LegacyScheduleSummaryLike { date: string; totalSymbols: number; durationMs: number; }
export interface HealthzLatestBackup { fileName?: string; path?: string; sizeBytes?: number; updatedAt?: string; }
export interface LaneRetryEntry { isoDate?: string | null; retryCount: number; maxRetries: number; lastAttemptAt?: number | null; }

export interface BackfillStatus {
  isRunning: boolean; market: 'ALL' | 'TW' | 'US'; progressPct: number; globalProgressPct?: number;
  currentTask: string; currentDate: string | null; completedDays: number; totalDays: number;
  estimatedRemainingMs?: number | null; etaFormatted?: string | null;
  tw: { status: string; progressPct?: number; totalQuotes: number; totalChips: number };
  us: { status: string; progressPct?: number; totalQuotes: number; successCount: number; failCount: number; totalInLakehouse?: number };
  error: string | null; startedAt: number | null; updatedAt: number;
}

export interface HealthzResponse {
  status?: string; authRequired?: boolean; dbSizeBytes?: number; dbPath?: string;
  scheduler?: { enabled?: boolean; [key: string]: unknown };
  coordinator?: {
    lock?: { locked: boolean; owner: string | null; lane: string | null; startedAt: number | null };
    phase?: string; taipeiIsoDate?: string;
    retryBudgets?: Record<string, LaneRetryEntry>; laneRetry?: Record<string, LaneRetryEntry>;
    twGapSummary?: { anchorDate?: string | null; latestInDbDate?: string | null; missingCount?: number; incompleteCount?: number; hasGaps?: boolean } | null;
  };
  latestBackup?: HealthzLatestBackup | string | null;
}

export interface VacuumResult {
  ok: boolean; authLocked?: boolean; pages?: number;
  dbSizeBytesBefore?: number; dbSizeBytesAfter?: number; reclaimedBytes?: number; message: string;
}

export interface TelemetryControllerOptions {
  fetcher?: typeof fetch; pollIntervalMs?: number; isDocumentHidden?: () => boolean;
  onHealthz?: (data: HealthzResponse | null) => void;
  onSyncStatus?: (data: MarketSyncStatusResponse | null) => void;
  onBackfillStatus?: (data: BackfillStatus | null) => void;
  onAuthLocked?: (locked: boolean) => void; onError?: (msg: string | null) => void; onBackfillCompleted?: () => void;
}

export interface MarketScheduleHubSectionProps {
  initialSyncStatus?: MarketSyncStatusResponse | null; initialHealthz?: HealthzResponse | null;
  initialBackfillStatus?: BackfillStatus | null; initialAuthLocked?: boolean;
}

export const TW_SEVEN_PLANES: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'quotes', label: '日K行情' }, { key: 'chips', label: '三大法人' },
  { key: 'margin', label: '融資融券' }, { key: 'sbl', label: '借券餘額' },
  { key: 'day_trade', label: '當沖明細' }, { key: 'valuation', label: '本益比估值' },
  { key: 'etf_nav', label: 'ETF淨值' },
];

export const WINDOWS_SCHEDULE_COMMANDS = {
  SETUP_BAT_PATH: 'scripts\\market-sync\\setup-windows-task.bat',
  UNINSTALL: 'schtasks /delete /tn "StockTracker_TW_Sync" /f; schtasks /delete /tn "StockTracker_US_Sync" /f',
  UNINSTALL_TW: 'schtasks /delete /tn "StockTracker_TW_Sync" /f',
  UNINSTALL_US: 'schtasks /delete /tn "StockTracker_US_Sync" /f',
  TEST_TW_CMD: 'node scripts/market-sync/sync-tw-market.cjs',
  TEST_US_CMD: 'node scripts/market-sync/sync-us-market.cjs',
};

const BACKFILL_MARKETS: ReadonlyArray<['ALL' | 'TW' | 'US', string]> = [
  ['ALL', '台美雙軌全市場'], ['TW', '僅台股官方全市場'], ['US', '僅美股分級隊列'],
];
const BACKFILL_DAYS: ReadonlyArray<[string, string]> = [
  ['auto', '智慧自動補缺 (Smart Catch-up - 預設)'], ['5', '5 交易日 (約一週短天期)'],
  ['20', '20 交易日 (約一月月線級)'], ['60', '60 交易日 (約一季短波段)'],
  ['120', '120 交易日 (約半年中天期)'], ['250', '250 交易日 (約一年完整年線)'],
];

type PendingDangerAction = 'cancel' | 'reset' | 'vacuum' | null;
const CONFIRM_MODAL_COPY: Record<Exclude<PendingDangerAction, null>, { title: string; description: string; confirmLabel: string; danger: boolean }> = {
  cancel: {
    title: '確認停止背景回補任務', confirmLabel: '確認停止', danger: true,
    description: '將發送中止信號給背景回補程序，已寫入 SQLite 的交易日資料會安全保留。',
  },
  reset: {
    title: '確認強制重設全域狀態鎖', confirmLabel: '強制重設鎖定', danger: true,
    description: '僅於背景任務異常中斷導致鎖定卡死時使用。強制釋放鎖定後將允許重新啟動同步任務。',
  },
  vacuum: {
    title: '執行 SQLite 增量空間壓縮', confirmLabel: '執行增量壓縮', danger: false,
    description: '將呼叫 POST /api/market/maintenance/vacuum（PRAGMA incremental_vacuum(500)）安全回收閒置磁碟頁，不鎖表且不影響資料完整性。',
  },
};

export function formatBytes(bytes: number | undefined | null): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${idx === 0 ? Math.round(val) : val.toFixed(2)} ${units[idx]}`;
}

export function formatScheduleSummaryText(summary: LegacyScheduleSummaryLike | null, market: 'TW' | 'US'): string {
  if (!summary) return `未偵測到排程執行數據 (每日 ${market === 'TW' ? '16:00' : '08:00'} 排程執行後將自動產出)`;
  return `已同步最新數據 (${summary.date}，涵蓋 ${summary.totalSymbols.toLocaleString()} 檔標的，耗時 ${(summary.durationMs / 1000).toFixed(1)} 秒)`;
}

export function formatSqliteLaneSummaryText(syncStatus: MarketSyncStatusResponse | null, market: 'TW' | 'US'): string {
  if (!syncStatus) return `未偵測到 SQLite 湖倉狀態 (排程時段 ${market === 'TW' ? '14:40 / 16:30' : '美東 17:00'} 自動執行)`;
  const lane = market === 'TW' ? syncStatus.tw : syncStatus.us;
  if (!lane?.latestDate) return `SQLite 湖倉尚無${market === 'TW' ? '台' : '美'}股資料 (應結算日 ${lane?.anchorDate || 'N/A'})`;
  const countText = lane.symbolCount ? `，涵蓋 ${lane.symbolCount.toLocaleString()} 檔標的` : '';
  const tail = market === 'TW'
    ? (typeof syncStatus.tw.gapCount === 'number' && syncStatus.tw.gapCount > 0 ? `，近 30 日缺 ${syncStatus.tw.gapCount} 日待補` : '，近 30 日零缺口')
    : `，${lane.isStale ? '待同步至 ' + lane.anchorDate : '已達最新結算日'}`;
  return `${lane.isStale ? '[待同步]' : '[最新]'} SQLite 最新在庫 (${lane.latestDate}${countText}${tail})`;
}

export async function executeIncrementalVacuum(options?: { fetcher?: typeof fetch; pages?: number; signal?: AbortSignal }): Promise<VacuumResult> {
  const fetcher = options?.fetcher ?? (typeof fetch === 'function' ? fetch : undefined);
  const pages = options?.pages ?? 500;
  if (typeof fetcher !== 'function') return { ok: false, message: '目前環境不支援網路請求' };
  try {
    const res = await fetcher('/api/market/maintenance/vacuum', {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pages }), signal: options?.signal,
    });
    if (res.status === 401) return { ok: false, authLocked: true, message: '需要 NAS 存取權杖認證 (HTTP 401)' };
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.ok === false) {
      return { ok: false, message: `增量空間壓縮失敗 (HTTP ${res.status})${data?.error ? `：${data.error}` : ''}` };
    }
    const reclaimed = typeof data?.reclaimedBytes === 'number' ? data.reclaimedBytes : 0;
    const afterSize = typeof data?.dbSizeBytesAfter === 'number' ? data.dbSizeBytesAfter : 0;
    return {
      ok: true, pages: data?.pages ?? pages, dbSizeBytesBefore: data?.dbSizeBytesBefore,
      dbSizeBytesAfter: afterSize, reclaimedBytes: reclaimed,
      message: `增量壓縮完成，釋放 ${formatBytes(reclaimed)}（目前資料庫 ${formatBytes(afterSize)}）`,
    };
  } catch (err: any) {
    return { ok: false, message: err?.name === 'AbortError' ? '增量壓縮請求已取消' : `增量壓縮連線異常：${err?.message || '未知錯誤'}` };
  }
}

export function createMarketScheduleTelemetryController(options: TelemetryControllerOptions = {}) {
  const fetcher = options.fetcher ?? (typeof fetch === 'function' ? fetch : undefined);
  const pollIntervalMs = options.pollIntervalMs ?? 3000;
  const isHidden = options.isDocumentHidden ?? (() => (typeof document !== 'undefined' ? Boolean(document.hidden) : false));

  let disposed = false;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let prevIsRunning = false;
  let currentIsRunning = false;
  let authLocked = false;
  const activeControllers = new Set<AbortController>();

  const stopPolling = () => { if (pollTimer !== null) { clearInterval(pollTimer); pollTimer = null; } };
  const trackedFetch = async (url: string, init: RequestInit = {}): Promise<Response | null> => {
    if (disposed || typeof fetcher !== 'function') return null;
    const ctrl = new AbortController();
    activeControllers.add(ctrl);
    try { return await fetcher(url, { credentials: 'same-origin', ...init, signal: ctrl.signal }); }
    finally { activeControllers.delete(ctrl); }
  };

  const checkProtected = (res: Response, failLabel: string): boolean => {
    if (res.status === 401) { authLocked = true; stopPolling(); options.onAuthLocked?.(true); return false; }
    if (!res.ok) { options.onError?.(`${failLabel} (HTTP ${res.status})`); return false; }
    return true;
  };

  const fetchHealthz = async (): Promise<HealthzResponse | null> => {
    try {
      const res = await trackedFetch('/healthz');
      if (disposed || !res?.ok) return null;
      const json = (await res.json()) as HealthzResponse;
      if (!disposed) options.onHealthz?.(json);
      return json;
    } catch { return null; }
  };

  const fetchSync = async (): Promise<MarketSyncStatusResponse | null> => {
    try {
      const res = await trackedFetch('/api/market/sync-status');
      if (disposed || !res || !checkProtected(res, '無法讀取湖倉同步狀態')) return null;
      authLocked = false; options.onAuthLocked?.(false); options.onError?.(null);
      const json = (await res.json()) as MarketSyncStatusResponse;
      if (!disposed) options.onSyncStatus?.(json);
      return json;
    } catch (err: any) {
      if (err?.name !== 'AbortError' && !disposed) options.onError?.(`湖倉遙測連線異常：${err?.message || '請確認後端服務狀態'}`);
      return null;
    }
  };

  const syncPollingTimer = () => {
    if (disposed || authLocked || !currentIsRunning || isHidden()) { stopPolling(); return; }
    if (pollTimer === null) pollTimer = setInterval(() => { void fetchBackfill(); }, pollIntervalMs);
  };

  const fetchBackfill = async (): Promise<BackfillStatus | null> => {
    try {
      const res = await trackedFetch('/api/market/backfill-status');
      if (disposed || !res || !checkProtected(res, '無法讀取背景回補狀態')) return null;
      const data = (await res.json()) as BackfillStatus;
      if (disposed) return null;
      const wasRunning = prevIsRunning;
      const nowRunning = Boolean(data?.isRunning);
      prevIsRunning = currentIsRunning = nowRunning;
      options.onBackfillStatus?.(data);
      if (wasRunning && !nowRunning) {
        stopPolling();
        await Promise.all([fetchHealthz(), fetchSync()]);
        if (!disposed) options.onBackfillCompleted?.();
      } else syncPollingTimer();
      return data;
    } catch (err: any) {
      if (err?.name !== 'AbortError' && !disposed) options.onError?.(`回補狀態連線異常：${err?.message || '請稍後再試'}`);
      return null;
    }
  };

  return {
    init: async () => { if (!disposed) await Promise.all([fetchHealthz(), fetchSync(), fetchBackfill()]); },
    refreshTelemetry: async () => { if (!disposed) await Promise.all([fetchHealthz(), fetchSync()]); },
    fetchBackfill,
    handleVisibilityChange: async () => {
      if (disposed) return;
      if (isHidden()) stopPolling();
      else if (currentIsRunning && !authLocked) await fetchBackfill();
    },
    dispose: () => {
      disposed = true;
      stopPolling();
      for (const ctrl of activeControllers) { try { ctrl.abort(); } catch {} }
      activeControllers.clear();
    },
  };
}

export const MarketScheduleHubSection: React.FC<MarketScheduleHubSectionProps> = ({
  initialSyncStatus = null,
  initialHealthz = null,
  initialBackfillStatus = null,
  initialAuthLocked = false,
}) => {
  const [syncStatus, setSyncStatus] = useState<MarketSyncStatusResponse | null>(initialSyncStatus);
  const [healthz, setHealthz] = useState<HealthzResponse | null>(initialHealthz);
  const [backfillStatus, setBackfillStatus] = useState<BackfillStatus | null>(initialBackfillStatus);
  const [isLoading, setIsLoading] = useState(false);
  const [isAuthLocked, setIsAuthLocked] = useState(initialAuthLocked);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [telemetryError, setTelemetryError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());
  const [backfillMarket, setBackfillMarket] = useState<'ALL' | 'TW' | 'US'>('ALL');
  const [backfillDays, setBackfillDays] = useState<number | 'auto'>('auto');
  const [isStartingBackfill, setIsStartingBackfill] = useState(false);
  const [isActionBusy, setIsActionBusy] = useState(false);
  const [backfillFeedback, setBackfillFeedback] = useState<string | null>(null);
  const [vacuumFeedback, setVacuumFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingDangerAction>(null);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controllerRef = useRef<ReturnType<typeof createMarketScheduleTelemetryController> | null>(null);
  const actionAbortRef = useRef<AbortController | null>(null);
  const suppressingSelfSyncRef = useRef(false);

  const isNasMode = Boolean(healthz && (healthz.status === 'ok' || typeof healthz.dbSizeBytes === 'number'));

  useEffect(() => {
    let clockTimer: ReturnType<typeof setInterval> | null = null;
    const isHidden = () => typeof document !== 'undefined' && document.hidden;
    const stopClock = () => { if (clockTimer) { clearInterval(clockTimer); clockTimer = null; } };
    const startClock = () => { if (!clockTimer && !isHidden()) clockTimer = setInterval(() => setCurrentTime(new Date()), 10000); };

    const controller = createMarketScheduleTelemetryController({
      pollIntervalMs: 3000,
      onHealthz: setHealthz, onSyncStatus: setSyncStatus, onBackfillStatus: setBackfillStatus,
      onAuthLocked: setIsAuthLocked, onError: setTelemetryError,
      onBackfillCompleted: () => {
        if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') return;
        window.dispatchEvent(new CustomEvent(LAKEHOUSE_SYNC_COMPLETED_EVENT));
        suppressingSelfSyncRef.current = true;
        try { window.dispatchEvent(new CustomEvent(LAKEHOUSE_SYNCED_EVENT)); }
        finally { suppressingSelfSyncRef.current = false; }
      },
    });
    controllerRef.current = controller;
    startClock();
    void controller.init();

    const onExternalSynced = () => { if (!suppressingSelfSyncRef.current) void controller.refreshTelemetry(); };
    const onVisibility = () => {
      if (isHidden()) stopClock();
      else { setCurrentTime(new Date()); startClock(); }
      void controller.handleVisibilityChange();
    };
    if (typeof window !== 'undefined') window.addEventListener(LAKEHOUSE_SYNCED_EVENT, onExternalSynced);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stopClock(); controller.dispose(); controllerRef.current = null;
      actionAbortRef.current?.abort(); actionAbortRef.current = null;
      if (typeof window !== 'undefined') window.removeEventListener(LAKEHOUSE_SYNCED_EVENT, onExternalSynced);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const twStatus = getTwMarketStatus(currentTime);
  const usStatus = getUsMarketStatus(currentTime);
  const createActionSignal = (): AbortSignal => {
    actionAbortRef.current?.abort();
    return (actionAbortRef.current = new AbortController()).signal;
  };

  const postBackfillEndpoint = async (url: string, okMsg: string, failLabel: string, afterOk: () => Promise<unknown> | undefined, signal: AbortSignal) => {
    const res = await fetch(url, { method: 'POST', credentials: 'same-origin', signal });
    if (res.status === 401) { setIsAuthLocked(true); setBackfillFeedback('需要 NAS 存取權杖認證 (HTTP 401)'); return; }
    const data = await res.json().catch(() => ({}));
    if (res.ok) { setBackfillFeedback(data.message || okMsg); await afterOk(); }
    else setBackfillFeedback(`${failLabel} (HTTP ${res.status})${data?.error ? `：${data.error}` : ''}`);
  };

  const handleManualRefresh = async () => {
    setIsLoading(true);
    try { await controllerRef.current?.init(); } finally { setIsLoading(false); }
  };

  const handleStartBackfill = async () => {
    if (isStartingBackfill || backfillStatus?.isRunning) return;
    setIsStartingBackfill(true);
    setBackfillFeedback(null);
    try {
      await postBackfillEndpoint(
        `/api/market/backfill-all?market=${backfillMarket}&days=${backfillDays}`,
        '回補任務已在背景啟動', '啟動失敗', () => controllerRef.current?.fetchBackfill(), createActionSignal()
      );
    } catch (err: any) {
      if (err?.name !== 'AbortError') setBackfillFeedback(`連線錯誤：${err?.message || '未知異常'}`);
    } finally { setIsStartingBackfill(false); }
  };

  const executeConfirmedAction = async () => {
    if (!pendingAction || isActionBusy) return;
    setIsActionBusy(true);
    const signal = createActionSignal();
    try {
      if (pendingAction === 'cancel') {
        setBackfillFeedback('正在發送取消信號...');
        await postBackfillEndpoint('/api/market/backfill-cancel', '任務已取消', '取消失敗', () => controllerRef.current?.fetchBackfill(), signal);
      } else if (pendingAction === 'reset') {
        setBackfillFeedback('正在強制重設鎖定狀態...');
        await postBackfillEndpoint('/api/market/backfill-reset', '狀態鎖已釋放', '重設失敗', () => controllerRef.current?.init(), signal);
      } else {
        setVacuumFeedback(null);
        const vacRes = await executeIncrementalVacuum({ pages: 500, signal });
        if (vacRes.authLocked) setIsAuthLocked(true);
        setVacuumFeedback({ ok: vacRes.ok, text: vacRes.message });
        if (vacRes.ok) await controllerRef.current?.refreshTelemetry();
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') setBackfillFeedback(`操作異常：${err?.message || '未知錯誤'}`);
    } finally { setIsActionBusy(false); setPendingAction(null); }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      if (navigator?.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else {
        const ta = Object.assign(document.createElement('textarea'), { value: text });
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
      }
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      setCopiedKey(key);
      copyTimerRef.current = setTimeout(() => { setCopiedKey(null); copyTimerRef.current = null; }, 2000);
    } catch { setTelemetryError(`瀏覽器拒絕自動複製，請手動複製指令：${text}`); }
  };

  const renderCopyBtn = (key: string, cmd: string, label: string, copiedLabel: string, aria: string, cls: string, size = 11) => (
    <button type="button" aria-label={aria} onClick={() => handleCopy(key, cmd)} className={cls}>
      {copiedKey === key ? <Check size={size} aria-hidden="true" /> : <Copy size={size} aria-hidden="true" />}
      <span>{copiedKey === key ? copiedLabel : label}</span>
    </button>
  );

  const missingPlanes = syncStatus?.tw?.missingPlanes ?? [];
  const coordinatorLock = syncStatus?.coordinator?.lock ?? healthz?.coordinator?.lock ?? null;
  const retryBudgets = syncStatus?.coordinator?.retryBudgets ?? healthz?.coordinator?.retryBudgets ?? healthz?.coordinator?.laneRetry ?? null;
  const lb = healthz?.latestBackup;
  const latestBackupLabel = !lb ? '尚未建立 VACUUM INTO 備份' : typeof lb === 'string' ? lb : `${lb.updatedAt ? lb.updatedAt.replace('T', ' ').slice(0, 19) : '時間未知'}${lb.fileName ? ` (${lb.fileName})` : ''}`;
  const confirmModalCopy = CONFIRM_MODAL_COPY[pendingAction ?? 'vacuum'];

  const healthKpis = [
    { id: 'coordinator-lock-status', label: '全域鎖定持有者', icon: <Lock size={13} aria-hidden="true" />, cls: 'cockpit-kpi__value cockpit-kpi__value--sm mono', val: coordinatorLock?.locked ? `${coordinatorLock.owner || 'unknown'} (${coordinatorLock.lane || 'GLOBAL'})` : '閒置無鎖' },
    { id: 'sqlite-db-size', label: 'SQLite 檔案體積', icon: <HardDrive size={13} aria-hidden="true" />, cls: 'cockpit-kpi__value cockpit-kpi__value--sm mono', val: healthz && typeof healthz.dbSizeBytes === 'number' ? formatBytes(healthz.dbSizeBytes) : '本機模式 / 未回報' },
    { id: 'latest-backup-time', label: '最近 VACUUM INTO 備份', icon: <Database size={13} aria-hidden="true" />, cls: 'cockpit-kpi__value cockpit-kpi__value--xs mono', val: latestBackupLabel },
    {
      id: 'lane-retry-budgets', label: '軌道重試額度', icon: <RefreshCw size={13} aria-hidden="true" />, cls: 'mono cockpit-kpi__value--xs',
      val: retryBudgets && Object.keys(retryBudgets).length > 0
        ? Object.entries(retryBudgets).map(([lane, e]) => <div key={lane}>{lane}: {e.retryCount} / {e.maxRetries}</div>)
        : <span className="cockpit-muted">尚無重試消耗</span>,
    },
  ];

  const marketCards = [
    { market: 'TW' as const, title: '台股盤後排程 (TWSE / TPEx)', color: '#34d399', badgeId: 'tw-market-status-badge', status: twStatus, schedule: '每日 16:00', task: 'StockTracker_TW_Sync', key: 'test_tw', aria: '複製台股手動測試命令', cmd: WINDOWS_SCHEDULE_COMMANDS.TEST_TW_CMD, gapDates: syncStatus?.tw?.gapDates ?? [] },
    { market: 'US' as const, title: '美股盤後排程 (NYSE / NASDAQ)', color: '#38bdf8', badgeId: 'us-market-status-badge', status: usStatus, schedule: '每日 08:00', task: 'StockTracker_US_Sync', key: 'test_us', aria: '複製美股手動測試命令', cmd: WINDOWS_SCHEDULE_COMMANDS.TEST_US_CMD, gapDates: [] as string[] },
  ];

  const usBackfillLabel = !backfillStatus ? '0 檔' : (backfillStatus.us.totalInLakehouse || 0) > 0
    ? `${(backfillStatus.us.totalInLakehouse || 0).toLocaleString()} 檔${backfillStatus.us.successCount > 0 ? ` (+${backfillStatus.us.successCount})` : ''}`
    : `${backfillStatus.us.successCount.toLocaleString()} 檔`;

  return (
    <div className="cockpit-list">
      {isAuthLocked && (
        <div data-testid="nas-auth-required-banner" className="cockpit-banner cockpit-banner--warn">
          <div className="cockpit-inline">
            <ShieldAlert size={16} aria-hidden="true" />
            <span>NAS 伺服器已啟用存取權杖保護 (HTTP 401)，請先解鎖存取權杖以檢視湖倉遙測與執行維運操作。</span>
          </div>
          <button type="button" className="cockpit-btn cockpit-btn--primary" onClick={() => { setAuthError(null); setIsAuthModalOpen(true); }}>解鎖 NAS 存取權杖</button>
        </div>
      )}

      {telemetryError && (
        <div data-testid="schedule-error-banner" className="cockpit-banner cockpit-banner--danger">
          <div className="cockpit-inline"><AlertTriangle size={15} aria-hidden="true" /><span>{telemetryError}</span></div>
          <button type="button" className="cockpit-btn cockpit-btn--ghost" onClick={() => setTelemetryError(null)}>關閉</button>
        </div>
      )}

      <div className="cockpit-card">
        <div className="cockpit-card__header">
          <div>
            <div className="cockpit-inline">
              <h3 className="cockpit-card__title">
                <Clock size={18} color="#38bdf8" aria-hidden="true" />
                <span>{isNasMode ? '湖倉排程與 NAS 維運遙測控制台' : '全市場每日盤後自動化與湖倉排程管理'}</span>
              </h3>
              <span className="settings-status-pill settings-status-pill--ok">{isNasMode ? 'NAS 內建排程引擎' : '靜默背景執行 · 本地離線快取'}</span>
            </div>
            <p className="cockpit-card__subtitle">整合 /healthz 與 /api/market/sync-status 單一遙測流，即時監控三市場水位線、7 維缺口矩陣、全域協調鎖定與 SQLite 儲存健康度。</p>
          </div>
          <div className="cockpit-inline">
            {syncStatus?.isCatchingUp && <span data-testid="catchup-in-progress-badge" className="settings-status-pill settings-status-pill--warn">背景缺口追趕同步中...</span>}
            <button type="button" onClick={handleManualRefresh} disabled={isLoading} className="cockpit-btn">
              <RefreshCw size={13} className={isLoading ? 'spin-animation' : ''} aria-hidden="true" />
              <span>{isLoading ? '重新整理中...' : '重新整理遙測'}</span>
            </button>
          </div>
        </div>

        <div className="cockpit-grid-4">
          {healthKpis.map((k) => (
            <div key={k.id} className="cockpit-kpi" data-testid={k.id}>
              <div className="cockpit-kpi__label"><span>{k.label}</span>{k.icon}</div>
              <div className={k.cls}>{k.val}</div>
            </div>
          ))}
        </div>

        <div className="cockpit-row">
          <div>
            <strong style={{ fontSize: '0.84rem' }}>SQLite 增量空間壓縮安全維護</strong>
            <div className="cockpit-card__subtitle">透過 PRAGMA incremental_vacuum(500) 回收閒置頁面，安全釋放磁碟體積且不中斷查詢。</div>
          </div>
          <div className="cockpit-inline">
            {vacuumFeedback && (
              <span data-testid="vacuum-feedback" className={`settings-status-pill ${vacuumFeedback.ok ? 'settings-status-pill--ok' : 'settings-status-pill--danger'}`}>{vacuumFeedback.text}</span>
            )}
            <button type="button" data-testid="btn-incremental-vacuum" className="cockpit-btn" disabled={isActionBusy} onClick={() => setPendingAction('vacuum')}>
              <Database size={13} aria-hidden="true" /><span>執行增量空間壓縮</span>
            </button>
          </div>
        </div>

        <div className="cockpit-card cockpit-card--elevated" data-testid="missing-planes-matrix">
          <div className="cockpit-card__header">
            <strong style={{ fontSize: '0.84rem' }}>台股近 5 日 7 維資料平面覆蓋矩陣</strong>
            <span className={`settings-status-pill ${missingPlanes.length > 0 ? 'settings-status-pill--danger' : syncStatus?.tw?.latestDate ? 'settings-status-pill--ok' : ''}`}>
              {missingPlanes.length > 0 ? `偵測到 ${missingPlanes.length} 個平面缺口` : syncStatus?.tw?.latestDate ? '7 維平面完整' : '待載入'}
            </span>
          </div>
          <div className="cockpit-plane-grid">
            {TW_SEVEN_PLANES.map((p) => {
              const isMissing = missingPlanes.includes(p.key);
              const hasBase = Boolean(syncStatus?.tw?.latestDate);
              return (
                <div key={p.key} className="cockpit-row cockpit-row--compact">
                  <span className="cockpit-inline cockpit-inline--tight">
                    <span className={`cockpit-dot ${isMissing ? 'cockpit-dot--danger' : hasBase ? 'cockpit-dot--ok' : 'cockpit-dot--idle'}`} aria-hidden="true" />
                    <span>{p.label}</span>
                  </span>
                  <span className="mono cockpit-secondary">{isMissing ? '缺口' : hasBase ? '完整' : '待測'}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="cockpit-grid-2">
          {marketCards.map((c) => (
            <div key={c.market} className="cockpit-card cockpit-card--elevated">
              <div className="cockpit-card__header">
                <div className="cockpit-card__title" style={{ fontSize: '0.9rem' }}>
                  <CheckCircle2 size={15} color={c.color} aria-hidden="true" /><span>{c.title}</span>
                </div>
                <div className="cockpit-inline cockpit-inline--tight">
                  <span data-testid={c.badgeId} className={`settings-status-pill ${c.status.isOpen ? 'settings-status-pill--ok' : c.status.isHoliday ? 'settings-status-pill--danger' : ''}`}>
                    {c.status.statusLabel}{c.status.isHoliday && c.status.holidayReason ? ` [${c.status.holidayReason}]` : ''}
                  </span>
                  <span className="cockpit-card__subtitle cockpit-sub-flat">{c.schedule}</span>
                </div>
              </div>
              <div style={{ fontSize: '0.8rem', lineHeight: 1.5 }}>{formatSqliteLaneSummaryText(syncStatus, c.market)}</div>
              {c.gapDates.length > 0 && (
                <div data-testid="tw-gap-dates-list" className="cockpit-banner cockpit-banner--warn">
                  <span>待補缺口 ({c.gapDates.length} 日)：{c.gapDates.slice(0, 8).join(', ')}{c.gapDates.length > 8 ? ` …(+${c.gapDates.length - 8})` : ''}</span>
                </div>
              )}
              <div className="cockpit-card__header">
                <span className="cockpit-card__subtitle cockpit-sub-flat">任務名稱: <code className="mono">{c.task}</code></span>
                {renderCopyBtn(c.key, c.cmd, '手動測試指令', '已複製測試指令', c.aria, 'cockpit-btn cockpit-btn--ghost')}
              </div>
            </div>
          ))}
        </div>

        <div className="cockpit-grid-2">
          <div data-testid="weekly-lane-status" className="cockpit-row cockpit-row--compact">
            <strong>每週湖倉軌道 (TDCC / 月營收)</strong>
            <span className="mono cockpit-secondary">
              {syncStatus?.weekly
                ? `集保 ${syncStatus.weekly.tdccLatestDate || '無'} (${syncStatus.weekly.tdccIsStale ? '待更新' : '最新'}) · 營收 ${syncStatus.weekly.revenueLatestMonth || '無'} (${syncStatus.weekly.revenueIsStale ? '待更新' : '最新'})`
                : '等待載入每週水位線'}
            </span>
          </div>
          <div data-testid="macro-lane-status" className="cockpit-row cockpit-row--compact">
            <strong>宏觀情緒軌道 (FRED / VIX)</strong>
            <span className="mono cockpit-secondary">
              {syncStatus?.macro?.latestDate ? `最新 ${syncStatus.macro.latestDate} (${syncStatus.macro.isStale ? '待更新' : '最新'})` : '尚無宏觀日線紀錄'}
            </span>
          </div>
        </div>
      </div>

      <div className="cockpit-card">
        <div className="cockpit-card__header">
          <div>
            <h4 className="cockpit-card__title">
              <Zap size={17} color="#38bdf8" aria-hidden="true" /><span>台美雙軌零 CSV 背景全歷史回補</span>
              <span className="cockpit-card__subtitle cockpit-sub-flat">(Zero-CSV Adaptive Backfill)</span>
            </h4>
            <p className="cockpit-card__subtitle">預設【智慧自動補缺】僅探測並補齊最新缺漏交易日（通常數秒內完成）；電腦不關機可隨時擴展歷史，支援 SQLite 斷點續傳。</p>
          </div>
          <span className={`settings-status-pill ${backfillStatus?.isRunning ? 'settings-status-pill--warn' : backfillStatus?.progressPct === 100 ? 'settings-status-pill--ok' : ''}`}>
            <Database size={12} aria-hidden="true" />
            {backfillStatus?.isRunning ? `背景回補運行中 (${backfillStatus.currentTask === 'TW' ? '台股' : '美股'})` : backfillStatus?.progressPct === 100 ? '全歷史回補已完成' : '待命就緒'}
          </span>
        </div>

        {backfillStatus?.error && (
          <div data-testid="backfill-error-banner" className="cockpit-banner cockpit-banner--danger">
            <div className="cockpit-inline"><AlertTriangle size={15} aria-hidden="true" /><span>背景回補錯誤：{backfillStatus.error}</span></div>
          </div>
        )}

        <div className="cockpit-row">
          <div className="cockpit-inline">
            <label htmlFor="backfill-market-select" className="cockpit-card__subtitle cockpit-sub-flat">目標市場：</label>
            <select id="backfill-market-select" className="cockpit-select cockpit-select--auto" value={backfillMarket} onChange={(e) => setBackfillMarket(e.target.value as 'ALL' | 'TW' | 'US')} disabled={backfillStatus?.isRunning}>
              {BACKFILL_MARKETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <label htmlFor="backfill-days-select" className="cockpit-card__subtitle cockpit-sub-flat">回補範圍：</label>
            <select id="backfill-days-select" className="cockpit-select cockpit-select--auto" value={backfillDays} onChange={(e) => setBackfillDays(e.target.value === 'auto' ? 'auto' : Number(e.target.value))} disabled={backfillStatus?.isRunning}>
              {BACKFILL_DAYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="cockpit-inline">
            {backfillFeedback && <span className="settings-status-pill">{backfillFeedback}</span>}
            <button type="button" onClick={handleStartBackfill} disabled={backfillStatus?.isRunning || isStartingBackfill || isActionBusy} className="cockpit-btn cockpit-btn--primary">
              {backfillStatus?.isRunning
                ? <><RefreshCw size={13} className="spin-animation" aria-hidden="true" /><span>背景回補運行中 (可隨時關閉網頁)...</span></>
                : <><Play size={13} aria-hidden="true" /><span>啟動背景全回補</span></>}
            </button>
            {backfillStatus?.isRunning && (
              <button type="button" data-testid="btn-cancel-backfill" onClick={() => setPendingAction('cancel')} disabled={isActionBusy} className="cockpit-btn cockpit-btn--danger" title="中止當前背景回補任務">停止任務</button>
            )}
            <button type="button" data-testid="btn-reset-backfill-lock" onClick={() => setPendingAction('reset')} disabled={isActionBusy} className="cockpit-btn" title="強制清除全域執行中鎖定">重設狀態鎖</button>
          </div>
        </div>

        {(backfillStatus?.isRunning || (backfillStatus && backfillStatus.completedDays > 0)) && (
          <div className="cockpit-card cockpit-card--elevated">
            <div className="cockpit-card__header">
              <span className="cockpit-card__subtitle cockpit-sub-flat">
                {backfillStatus.isRunning ? `正在回補 ${backfillStatus.currentTask === 'TW' ? '台股' : '美股'} (日期: ${backfillStatus.currentDate || '計算中...'})` : '歷史回補進度：'}
              </span>
              <div className="cockpit-inline">
                {backfillStatus.isRunning && backfillStatus.etaFormatted && <span className="settings-status-pill mono">ETA {backfillStatus.etaFormatted}</span>}
                <span className="mono" style={{ fontWeight: 700, color: '#38bdf8' }}>
                  {backfillStatus.market === 'ALL'
                    ? `總進度: ${backfillStatus.globalProgressPct ?? backfillStatus.progressPct}% | 台股階段: ${backfillStatus.tw?.progressPct ?? Math.round((backfillStatus.completedDays / (backfillStatus.totalDays || 1)) * 100)}% (${backfillStatus.completedDays}/${backfillStatus.totalDays}天)`
                    : `${backfillStatus.progressPct}% (${backfillStatus.completedDays} / ${backfillStatus.totalDays} 天)`}
                </span>
              </div>
            </div>
            <div className="cockpit-progress">
              <div className="cockpit-progress__bar" style={{ width: `${Math.min(100, Math.max(0, backfillStatus.progressPct))}%` }} />
            </div>
            <div className="cockpit-grid-4">
              {[
                ['台股收盤日 K 筆數', `${backfillStatus.tw.totalQuotes.toLocaleString()} 筆`, null],
                ['三大法人籌碼記錄', `${backfillStatus.tw.totalChips.toLocaleString()} 筆`, null],
                ['美股採集標的', usBackfillLabel, (backfillStatus.us.totalInLakehouse || 0) > 0 ? '斷點 / 快取在庫' : null],
              ].map(([label, val, sub]) => (
                <div key={label} className="cockpit-kpi">
                  <div className="cockpit-kpi__label">{label}</div>
                  <div className="cockpit-kpi__value mono">{val}</div>
                  {sub && <div className="cockpit-card__subtitle cockpit-sub-flat">{sub}</div>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {!isNasMode && (
        <details data-testid="windows-schedule-details" className="cockpit-card">
          <summary className="cockpit-details-summary">
            <Terminal size={16} color="#38bdf8" aria-hidden="true" /><span>本機 Windows 工作排程器安裝與卸載指引（選用）</span>
          </summary>
          <div className="cockpit-list" style={{ marginTop: '12px' }}>
            <div className="cockpit-card cockpit-card--danger">
              <div className="cockpit-card__header">
                <div className="cockpit-card__title" style={{ fontSize: '0.86rem', color: '#fca5a5' }}>
                  <Trash2 size={15} aria-hidden="true" /><span>一鍵卸載與停用 Windows 定時排程</span>
                </div>
                {renderCopyBtn('uninstall_all', WINDOWS_SCHEDULE_COMMANDS.UNINSTALL, '複製完整卸載指令 (PowerShell)', '已複製卸載指令', '一鍵複製完整卸載排程指令', 'cockpit-btn cockpit-btn--danger', 13)}
              </div>
              <p className="cockpit-card__subtitle cockpit-sub-flat">在 PowerShell 貼上以下指令並按下 Enter 即可清除台美雙市場排程：</p>
              <code className="mono cockpit-code-block">{WINDOWS_SCHEDULE_COMMANDS.UNINSTALL}</code>
            </div>
            <div className="cockpit-row">
              <div>
                <strong style={{ fontSize: '0.84rem' }}>初次安裝或重新啟用排程</strong>
                <div className="cockpit-card__subtitle">執行專案目錄下 <code className="mono">{WINDOWS_SCHEDULE_COMMANDS.SETUP_BAT_PATH}</code> 並選擇 [1] 安裝 / 更新排程任務。</div>
              </div>
              {renderCopyBtn('bat_path', WINDOWS_SCHEDULE_COMMANDS.SETUP_BAT_PATH, '複製批次檔路徑', '已複製批次檔路徑', '複製安裝批次檔相對路徑', 'cockpit-btn', 12)}
            </div>
            <div className="cockpit-banner cockpit-banner--warn">
              <div className="cockpit-inline">
                <FolderGit2 size={15} aria-hidden="true" />
                <span>專案目錄搬遷注意事項：若變更本專案資料夾路徑，請先執行上方卸載指令並於新目錄重新執行 <code className="mono">setup-windows-task.bat</code> 完成重綁定。</span>
              </div>
            </div>
          </div>
        </details>
      )}

      <ConfirmActionModal
        isOpen={pendingAction !== null} title={confirmModalCopy.title} description={confirmModalCopy.description}
        confirmLabel={confirmModalCopy.confirmLabel} danger={confirmModalCopy.danger} busy={isActionBusy}
        onConfirm={executeConfirmedAction} onCancel={() => setPendingAction(null)}
      />

      <PassphraseModal
        isOpen={isAuthModalOpen} mode="unlock" externalError={authError}
        title="輸入 NAS 存取權杖 (NAS_ACCESS_TOKEN)"
        description="伺服器已啟用存取權杖防護，通過驗證後將核發 HttpOnly 安全工作階段 Cookie。"
        onCancel={() => setIsAuthModalOpen(false)}
        onSubmit={async (token) => {
          const ok = await unlockNasSession(token);
          if (!ok) { setAuthError('存取權杖驗證失敗，請確認後重試'); return; }
          setAuthError(null); setIsAuthLocked(false); setIsAuthModalOpen(false);
          await controllerRef.current?.init();
        }}
      />
    </div>
  );
};
