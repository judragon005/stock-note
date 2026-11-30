import React, { useState, useEffect, useRef } from 'react';
import {
  Clock,
  CheckCircle2,
  Copy,
  Check,
  Trash2,
  Terminal,
  RefreshCw,
  FolderGit2,
  Zap,
  Play,
  Database,
  ShieldAlert,
  Lock,
  HardDrive,
  AlertTriangle,
} from 'lucide-react';
import {
  MarketSyncStatusResponse,
  LAKEHOUSE_SYNCED_EVENT,
  fetchMarketSyncStatus,
} from '../hooks/useMarketCatchupSync';
import { getTwMarketStatus, getUsMarketStatus } from '../engine/marketStatusEngine';
import { unlockNasSession } from '../engine/financialProxyClient';
import { ConfirmActionModal } from './settings/ConfirmActionModal';
import { PassphraseModal } from './common/PassphraseModal';

export const fetchScheduleSyncStatus = fetchMarketSyncStatus;

export const LAKEHOUSE_SYNC_COMPLETED_EVENT = 'lakehouse-sync-completed';

export interface LegacyScheduleSummaryLike {
  date: string;
  totalSymbols: number;
  durationMs: number;
}

export interface BackfillStatus {
  isRunning: boolean;
  market: 'ALL' | 'TW' | 'US';
  progressPct: number;
  globalProgressPct?: number;
  currentTask: string;
  currentDate: string | null;
  completedDays: number;
  totalDays: number;
  estimatedRemainingMs?: number | null;
  etaFormatted?: string | null;
  tw: { status: string; progressPct?: number; totalQuotes: number; totalChips: number };
  us: {
    status: string;
    progressPct?: number;
    totalQuotes: number;
    successCount: number;
    failCount: number;
    totalInLakehouse?: number;
  };
  error: string | null;
  startedAt: number | null;
  updatedAt: number;
}

export interface HealthzLatestBackup {
  fileName?: string;
  path?: string;
  sizeBytes?: number;
  updatedAt?: string;
}

export interface LaneRetryEntry {
  isoDate?: string | null;
  retryCount: number;
  maxRetries: number;
  lastAttemptAt?: number | null;
}

export interface HealthzResponse {
  status?: string;
  authRequired?: boolean;
  dbSizeBytes?: number;
  dbPath?: string;
  scheduler?: { enabled?: boolean; [key: string]: unknown };
  coordinator?: {
    lock?: {
      locked: boolean;
      owner: string | null;
      lane: string | null;
      startedAt: number | null;
    };
    phase?: string;
    taipeiIsoDate?: string;
    retryBudgets?: Record<string, LaneRetryEntry>;
    laneRetry?: Record<string, LaneRetryEntry>;
    twGapSummary?: {
      anchorDate?: string | null;
      latestInDbDate?: string | null;
      missingCount?: number;
      incompleteCount?: number;
      hasGaps?: boolean;
    } | null;
  };
  latestBackup?: HealthzLatestBackup | string | null;
}

export const TW_SEVEN_PLANES: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'quotes', label: '日K行情' },
  { key: 'chips', label: '三大法人' },
  { key: 'margin', label: '融資融券' },
  { key: 'sbl', label: '借券餘額' },
  { key: 'day_trade', label: '當沖明細' },
  { key: 'valuation', label: '本益比估值' },
  { key: 'etf_nav', label: 'ETF淨值' },
];

// 系統命令與腳本路徑常數 (Spec 0133 / Spec 0252 PowerShell 語法修正)
export const WINDOWS_SCHEDULE_COMMANDS = {
  SETUP_BAT_PATH: 'scripts\\market-sync\\setup-windows-task.bat',
  UNINSTALL:
    'schtasks /delete /tn "StockTracker_TW_Sync" /f; schtasks /delete /tn "StockTracker_US_Sync" /f',
  UNINSTALL_TW: 'schtasks /delete /tn "StockTracker_TW_Sync" /f',
  UNINSTALL_US: 'schtasks /delete /tn "StockTracker_US_Sync" /f',
  TEST_TW_CMD: 'node scripts/market-sync/sync-tw-market.cjs',
  TEST_US_CMD: 'node scripts/market-sync/sync-us-market.cjs',
};

export function formatBytes(bytes: number | undefined | null): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${idx === 0 ? Math.round(val) : val.toFixed(2)} ${units[idx]}`;
}

export function formatScheduleSummaryText(
  summary: LegacyScheduleSummaryLike | null,
  market: 'TW' | 'US'
): string {
  const scheduleTime = market === 'TW' ? '16:00' : '08:00';
  if (!summary) {
    return `未偵測到排程執行數據 (每日 ${scheduleTime} 排程執行後將自動產出)`;
  }
  const durationSec = (summary.durationMs / 1000).toFixed(1);
  return `已同步最新數據 (${summary.date}，涵蓋 ${summary.totalSymbols.toLocaleString()} 檔標的，耗時 ${durationSec} 秒)`;
}

export function formatSqliteLaneSummaryText(
  syncStatus: MarketSyncStatusResponse | null,
  market: 'TW' | 'US'
): string {
  const scheduleTime = market === 'TW' ? '14:40 / 16:30' : '美東 17:00';
  if (!syncStatus) {
    return `未偵測到 SQLite 湖倉狀態 (排程時段 ${scheduleTime} 自動執行)`;
  }
  if (market === 'TW') {
    const tw = syncStatus.tw;
    if (!tw?.latestDate) {
      return `SQLite 湖倉尚無台股資料 (應結算日 ${tw?.anchorDate || 'N/A'})`;
    }
    const countText = tw.symbolCount ? `，涵蓋 ${tw.symbolCount.toLocaleString()} 檔標的` : '';
    const gapText =
      typeof tw.gapCount === 'number' && tw.gapCount > 0
        ? `，近 30 日缺 ${tw.gapCount} 日待補`
        : '，近 30 日零缺口';
    return `${tw.isStale ? '[待同步]' : '[最新]'} SQLite 最新在庫 (${tw.latestDate}${countText}${gapText})`;
  }
  const us = syncStatus.us;
  if (!us?.latestDate) {
    return `SQLite 湖倉尚無美股資料 (應結算日 ${us?.anchorDate || 'N/A'})`;
  }
  const countText = us.symbolCount ? `，涵蓋 ${us.symbolCount.toLocaleString()} 檔標的` : '';
  return `${us.isStale ? '[待同步]' : '[最新]'} SQLite 最新在庫 (${us.latestDate}${countText}，${
    us.isStale ? '待同步至 ' + us.anchorDate : '已達最新結算日'
  })`;
}

export interface VacuumResult {
  ok: boolean;
  authLocked?: boolean;
  pages?: number;
  dbSizeBytesBefore?: number;
  dbSizeBytesAfter?: number;
  reclaimedBytes?: number;
  message: string;
}

export async function executeIncrementalVacuum(options?: {
  fetcher?: typeof fetch;
  pages?: number;
  signal?: AbortSignal;
}): Promise<VacuumResult> {
  const fetcher = options?.fetcher ?? (typeof fetch === 'function' ? fetch : undefined);
  const pages = options?.pages ?? 500;
  if (typeof fetcher !== 'function') {
    return { ok: false, message: '目前環境不支援網路請求' };
  }
  try {
    const res = await fetcher('/api/market/maintenance/vacuum', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pages }),
      signal: options?.signal,
    });
    if (res.status === 401) {
      return { ok: false, authLocked: true, message: '需要 NAS 存取權杖認證 (HTTP 401)' };
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.ok === false) {
      return {
        ok: false,
        message: `增量空間壓縮失敗 (HTTP ${res.status})${data?.error ? `：${data.error}` : ''}`,
      };
    }
    const reclaimed = typeof data?.reclaimedBytes === 'number' ? data.reclaimedBytes : 0;
    const afterSize = typeof data?.dbSizeBytesAfter === 'number' ? data.dbSizeBytesAfter : 0;
    return {
      ok: true,
      pages: data?.pages ?? pages,
      dbSizeBytesBefore: data?.dbSizeBytesBefore,
      dbSizeBytesAfter: afterSize,
      reclaimedBytes: reclaimed,
      message: `增量壓縮完成，釋放 ${formatBytes(reclaimed)}（目前資料庫 ${formatBytes(afterSize)}）`,
    };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return { ok: false, message: '增量壓縮請求已取消' };
    }
    return { ok: false, message: `增量壓縮連線異常：${err?.message || '未知錯誤'}` };
  }
}

export interface TelemetryControllerOptions {
  fetcher?: typeof fetch;
  pollIntervalMs?: number;
  isDocumentHidden?: () => boolean;
  onHealthz?: (data: HealthzResponse | null) => void;
  onSyncStatus?: (data: MarketSyncStatusResponse | null) => void;
  onBackfillStatus?: (data: BackfillStatus | null) => void;
  onAuthLocked?: (locked: boolean) => void;
  onError?: (msg: string | null) => void;
  onBackfillCompleted?: () => void;
}

/**
 * 單一遙測與自適應輪詢控制器 (Spec 0252 PR-2 Ticket 11)
 * - 掛載僅抓取一次初始遙測 (/healthz + /api/market/sync-status + /api/market/backfill-status)
 * - 閒置 (!isRunning) 或 document.hidden === true 時 0 輪詢
 * - 所有 fetch 攜帶 AbortController，dispose() 完整 abort()
 * - 明確處理 401 與 !res.ok，並於 isRunning: true -> false 時自動刷新遙測與廣播完成事件
 */
export function createMarketScheduleTelemetryController(options: TelemetryControllerOptions = {}) {
  const fetcher = options.fetcher ?? (typeof fetch === 'function' ? fetch : undefined);
  const pollIntervalMs = options.pollIntervalMs ?? 3000;
  const isHidden =
    options.isDocumentHidden ??
    (() => (typeof document !== 'undefined' ? Boolean(document.hidden) : false));

  let disposed = false;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let prevIsRunning = false;
  let currentIsRunning = false;
  let authLocked = false;
  const activeControllers = new Set<AbortController>();

  const stopPolling = () => {
    if (pollTimer !== null) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  const trackedFetch = async (url: string, init: RequestInit = {}): Promise<Response | null> => {
    if (disposed || typeof fetcher !== 'function') return null;
    const ctrl = new AbortController();
    activeControllers.add(ctrl);
    try {
      const res = await fetcher(url, {
        credentials: 'same-origin',
        ...init,
        signal: ctrl.signal,
      });
      return res;
    } finally {
      activeControllers.delete(ctrl);
    }
  };

  const fetchHealthz = async (): Promise<HealthzResponse | null> => {
    try {
      const res = await trackedFetch('/healthz');
      if (disposed || !res) return null;
      if (res.ok) {
        const json = (await res.json()) as HealthzResponse;
        if (!disposed) options.onHealthz?.(json);
        return json;
      }
      return null;
    } catch {
      return null;
    }
  };

  const fetchSync = async (): Promise<MarketSyncStatusResponse | null> => {
    try {
      const res = await trackedFetch('/api/market/sync-status');
      if (disposed || !res) return null;
      if (res.status === 401) {
        authLocked = true;
        stopPolling();
        options.onAuthLocked?.(true);
        return null;
      }
      if (!res.ok) {
        options.onError?.(`無法讀取湖倉同步狀態 (HTTP ${res.status})`);
        return null;
      }
      authLocked = false;
      options.onAuthLocked?.(false);
      options.onError?.(null);
      const json = (await res.json()) as MarketSyncStatusResponse;
      if (!disposed) options.onSyncStatus?.(json);
      return json;
    } catch (err: any) {
      if (err?.name !== 'AbortError' && !disposed) {
        options.onError?.(`湖倉遙測連線異常：${err?.message || '請確認後端服務狀態'}`);
      }
      return null;
    }
  };

  const syncPollingTimer = () => {
    if (disposed || authLocked || !currentIsRunning || isHidden()) {
      stopPolling();
      return;
    }
    if (pollTimer === null) {
      pollTimer = setInterval(() => {
        void fetchBackfill();
      }, pollIntervalMs);
    }
  };

  const fetchBackfill = async (): Promise<BackfillStatus | null> => {
    try {
      const res = await trackedFetch('/api/market/backfill-status');
      if (disposed || !res) return null;
      if (res.status === 401) {
        authLocked = true;
        stopPolling();
        options.onAuthLocked?.(true);
        return null;
      }
      if (!res.ok) {
        options.onError?.(`無法讀取背景回補狀態 (HTTP ${res.status})`);
        return null;
      }
      const data = (await res.json()) as BackfillStatus;
      if (disposed) return null;

      const wasRunning = prevIsRunning;
      const nowRunning = Boolean(data?.isRunning);
      prevIsRunning = nowRunning;
      currentIsRunning = nowRunning;

      options.onBackfillStatus?.(data);

      if (wasRunning && !nowRunning) {
        stopPolling();
        await Promise.all([fetchHealthz(), fetchSync()]);
        if (!disposed) {
          options.onBackfillCompleted?.();
        }
      } else {
        syncPollingTimer();
      }
      return data;
    } catch (err: any) {
      if (err?.name !== 'AbortError' && !disposed) {
        options.onError?.(`回補狀態連線異常：${err?.message || '請稍後再試'}`);
      }
      return null;
    }
  };

  const refreshTelemetry = async () => {
    if (disposed) return;
    await Promise.all([fetchHealthz(), fetchSync()]);
  };

  const init = async () => {
    if (disposed) return;
    await Promise.all([fetchHealthz(), fetchSync(), fetchBackfill()]);
  };

  const handleVisibilityChange = async () => {
    if (disposed) return;
    if (isHidden()) {
      stopPolling();
    } else if (currentIsRunning && !authLocked) {
      await fetchBackfill();
    }
  };

  const dispose = () => {
    disposed = true;
    stopPolling();
    for (const ctrl of activeControllers) {
      try {
        ctrl.abort();
      } catch {}
    }
    activeControllers.clear();
  };

  return {
    init,
    refreshTelemetry,
    fetchBackfill,
    handleVisibilityChange,
    dispose,
  };
}

export interface MarketScheduleHubSectionProps {
  initialSyncStatus?: MarketSyncStatusResponse | null;
  initialHealthz?: HealthzResponse | null;
  initialBackfillStatus?: BackfillStatus | null;
  initialAuthLocked?: boolean;
}

type PendingDangerAction = 'cancel' | 'reset' | 'vacuum' | null;

export const MarketScheduleHubSection: React.FC<MarketScheduleHubSectionProps> = ({
  initialSyncStatus = null,
  initialHealthz = null,
  initialBackfillStatus = null,
  initialAuthLocked = false,
}) => {
  const [syncStatus, setSyncStatus] = useState<MarketSyncStatusResponse | null>(initialSyncStatus);
  const [healthz, setHealthz] = useState<HealthzResponse | null>(initialHealthz);
  const [backfillStatus, setBackfillStatus] = useState<BackfillStatus | null>(initialBackfillStatus);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isAuthLocked, setIsAuthLocked] = useState<boolean>(initialAuthLocked);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [telemetryError, setTelemetryError] = useState<string | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  const [backfillMarket, setBackfillMarket] = useState<'ALL' | 'TW' | 'US'>('ALL');
  const [backfillDays, setBackfillDays] = useState<number | 'auto'>('auto');
  const [isStartingBackfill, setIsStartingBackfill] = useState<boolean>(false);
  const [isActionBusy, setIsActionBusy] = useState<boolean>(false);
  const [backfillFeedback, setBackfillFeedback] = useState<string | null>(null);
  const [vacuumFeedback, setVacuumFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingDangerAction>(null);

  const controllerRef = useRef<ReturnType<typeof createMarketScheduleTelemetryController> | null>(null);
  const actionAbortRef = useRef<AbortController | null>(null);
  const suppressingSelfSyncEventRef = useRef<boolean>(false);

  const isNasMode = Boolean(
    healthz && (healthz.status === 'ok' || typeof healthz.dbSizeBytes === 'number')
  );

  // 市場開休市時鐘（隱藏頁籤自動停止）
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const startClock = () => {
      if (!timer && !(typeof document !== 'undefined' && document.hidden)) {
        timer = setInterval(() => setCurrentTime(new Date()), 10000);
      }
    };
    const stopClock = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    const onVis = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        stopClock();
      } else {
        setCurrentTime(new Date());
        startClock();
      }
    };
    startClock();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVis);
    }
    return () => {
      stopClock();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVis);
      }
    };
  }, []);

  // 單一遙測流與自適應輪詢生命週期
  useEffect(() => {
    const controller = createMarketScheduleTelemetryController({
      pollIntervalMs: 3000,
      onHealthz: (data) => setHealthz(data),
      onSyncStatus: (data) => setSyncStatus(data),
      onBackfillStatus: (data) => setBackfillStatus(data),
      onAuthLocked: (locked) => setIsAuthLocked(locked),
      onError: (msg) => setTelemetryError(msg),
      onBackfillCompleted: () => {
        if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
          window.dispatchEvent(new CustomEvent(LAKEHOUSE_SYNC_COMPLETED_EVENT));
          suppressingSelfSyncEventRef.current = true;
          try {
            window.dispatchEvent(new CustomEvent(LAKEHOUSE_SYNCED_EVENT));
          } finally {
            suppressingSelfSyncEventRef.current = false;
          }
        }
      },
    });
    controllerRef.current = controller;

    void controller.init();

    const handleExternalSynced = () => {
      if (suppressingSelfSyncEventRef.current) return;
      void controller.refreshTelemetry();
    };
    const handleVisibility = () => {
      void controller.handleVisibilityChange();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(LAKEHOUSE_SYNCED_EVENT, handleExternalSynced);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      controller.dispose();
      controllerRef.current = null;
      if (actionAbortRef.current) {
        actionAbortRef.current.abort();
        actionAbortRef.current = null;
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener(LAKEHOUSE_SYNCED_EVENT, handleExternalSynced);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const twStatus = getTwMarketStatus(currentTime);
  const usStatus = getUsMarketStatus(currentTime);

  const handleManualRefresh = async () => {
    setIsLoading(true);
    try {
      await controllerRef.current?.init();
    } finally {
      setIsLoading(false);
    }
  };

  const createActionSignal = (): AbortSignal => {
    if (actionAbortRef.current) {
      actionAbortRef.current.abort();
    }
    const ctrl = new AbortController();
    actionAbortRef.current = ctrl;
    return ctrl.signal;
  };

  const handleStartBackfill = async () => {
    if (isStartingBackfill || backfillStatus?.isRunning) return;
    setIsStartingBackfill(true);
    setBackfillFeedback(null);
    try {
      const res = await fetch(
        `/api/market/backfill-all?market=${backfillMarket}&days=${backfillDays}`,
        {
          method: 'POST',
          credentials: 'same-origin',
          signal: createActionSignal(),
        }
      );
      if (res.status === 401) {
        setIsAuthLocked(true);
        setBackfillFeedback('需要 NAS 存取權杖認證 (HTTP 401)');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setBackfillFeedback(data.message || '回補任務已在背景啟動');
        await controllerRef.current?.fetchBackfill();
      } else {
        setBackfillFeedback(`啟動失敗 (HTTP ${res.status})${data?.error ? `：${data.error}` : ''}`);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setBackfillFeedback(`連線錯誤：${err?.message || '未知異常'}`);
      }
    } finally {
      setIsStartingBackfill(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!pendingAction || isActionBusy) return;
    setIsActionBusy(true);
    const signal = createActionSignal();

    try {
      if (pendingAction === 'cancel') {
        setBackfillFeedback('正在發送取消信號...');
        const res = await fetch('/api/market/backfill-cancel', {
          method: 'POST',
          credentials: 'same-origin',
          signal,
        });
        if (res.status === 401) {
          setIsAuthLocked(true);
          setBackfillFeedback('需要 NAS 存取權杖認證 (HTTP 401)');
        } else if (res.ok) {
          const data = await res.json().catch(() => ({}));
          setBackfillFeedback(data.message || '任務已取消');
          await controllerRef.current?.fetchBackfill();
        } else {
          setBackfillFeedback(`取消失敗 (HTTP ${res.status})`);
        }
      } else if (pendingAction === 'reset') {
        setBackfillFeedback('正在強制重設鎖定狀態...');
        const res = await fetch('/api/market/backfill-reset', {
          method: 'POST',
          credentials: 'same-origin',
          signal,
        });
        if (res.status === 401) {
          setIsAuthLocked(true);
          setBackfillFeedback('需要 NAS 存取權杖認證 (HTTP 401)');
        } else if (res.ok) {
          const data = await res.json().catch(() => ({}));
          setBackfillFeedback(data.message || '狀態鎖已釋放');
          await controllerRef.current?.init();
        } else {
          setBackfillFeedback(`重設失敗 (HTTP ${res.status})`);
        }
      } else if (pendingAction === 'vacuum') {
        setVacuumFeedback(null);
        const vacRes = await executeIncrementalVacuum({ pages: 500, signal });
        if (vacRes.authLocked) {
          setIsAuthLocked(true);
        }
        setVacuumFeedback({ ok: vacRes.ok, text: vacRes.message });
        if (vacRes.ok) {
          await controllerRef.current?.refreshTelemetry();
        }
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setBackfillFeedback(`操作異常：${err?.message || '未知錯誤'}`);
      }
    } finally {
      setIsActionBusy(false);
      setPendingAction(null);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      setCopiedKey(key);
      copyTimerRef.current = setTimeout(() => {
        setCopiedKey(null);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      setTelemetryError(`瀏覽器拒絕自動複製，請手動複製指令：${text}`);
    }
  };

  // 聚合遙測衍生指標
  const missingPlanes = syncStatus?.tw?.missingPlanes ?? [];
  const coordinatorLock = syncStatus?.coordinator?.lock ?? healthz?.coordinator?.lock ?? null;
  const retryBudgets =
    syncStatus?.coordinator?.retryBudgets ??
    healthz?.coordinator?.retryBudgets ??
    healthz?.coordinator?.laneRetry ??
    null;

  const latestBackupLabel = (() => {
    const lb = healthz?.latestBackup;
    if (!lb) return '尚未建立 VACUUM INTO 備份';
    if (typeof lb === 'string') return lb;
    const timeStr = lb.updatedAt ? lb.updatedAt.replace('T', ' ').slice(0, 19) : '時間未知';
    const nameStr = lb.fileName ? ` (${lb.fileName})` : '';
    return `${timeStr}${nameStr}`;
  })();

  const confirmModalCopy =
    pendingAction === 'cancel'
      ? {
          title: '確認停止背景回補任務',
          description: '將發送中止信號給背景回補程序，已寫入 SQLite 的交易日資料會安全保留。',
          confirmLabel: '確認停止',
          danger: true,
        }
      : pendingAction === 'reset'
      ? {
          title: '確認強制重設全域狀態鎖',
          description:
            '僅於背景任務異常中斷導致鎖定卡死時使用。強制釋放鎖定後將允許重新啟動同步任務。',
          confirmLabel: '強制重設鎖定',
          danger: true,
        }
      : {
          title: '執行 SQLite 增量空間壓縮',
          description:
            '將呼叫 POST /api/market/maintenance/vacuum（PRAGMA incremental_vacuum(500)）安全回收閒置磁碟頁，不鎖表且不影響資料完整性。',
          confirmLabel: '執行增量壓縮',
          danger: false,
        };

  return (
    <div className="cockpit-list">
      {/* 401 認證鎖定引導橫幅 */}
      {isAuthLocked && (
        <div
          data-testid="nas-auth-required-banner"
          className="cockpit-banner cockpit-banner--warn"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldAlert size={16} aria-hidden="true" />
            <span>
              NAS 伺服器已啟用存取權杖保護 (HTTP 401)，請先解鎖存取權杖以檢視湖倉遙測與執行維運操作。
            </span>
          </div>
          <button
            type="button"
            className="cockpit-btn cockpit-btn--primary"
            onClick={() => {
              setAuthError(null);
              setIsAuthModalOpen(true);
            }}
          >
            解鎖 NAS 存取權杖
          </button>
        </div>
      )}

      {/* 一般遙測 / 連線錯誤橫幅 */}
      {telemetryError && (
        <div
          data-testid="schedule-error-banner"
          className="cockpit-banner cockpit-banner--danger"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={15} aria-hidden="true" />
            <span>{telemetryError}</span>
          </div>
          <button
            type="button"
            className="cockpit-btn cockpit-btn--ghost"
            onClick={() => setTelemetryError(null)}
          >
            關閉
          </button>
        </div>
      )}

      {/* 主卡片：湖倉排程與維運遙測總覽 */}
      <div className="cockpit-card">
        <div className="cockpit-card__header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 className="cockpit-card__title">
                <Clock size={18} color="#38bdf8" aria-hidden="true" />
                <span>
                  {isNasMode ? '湖倉排程與 NAS 維運遙測控制台' : '全市場每日盤後自動化與湖倉排程管理'}
                </span>
              </h3>
              <span className="settings-status-pill settings-status-pill--ok">
                {isNasMode ? 'NAS 內建排程引擎' : '靜默背景執行 · 本地離線快取'}
              </span>
            </div>
            <p className="cockpit-card__subtitle">
              整合 /healthz 與 /api/market/sync-status 單一遙測流，即時監控三市場水位線、7 維缺口矩陣、全域協調鎖定與 SQLite 儲存健康度。
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {syncStatus?.isCatchingUp && (
              <span
                data-testid="catchup-in-progress-badge"
                className="settings-status-pill settings-status-pill--warn"
              >
                背景缺口追趕同步中...
              </span>
            )}
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isLoading}
              className="cockpit-btn"
            >
              <RefreshCw
                size={13}
                className={isLoading ? 'spin-animation' : ''}
                aria-hidden="true"
              />
              <span>{isLoading ? '重新整理中...' : '重新整理遙測'}</span>
            </button>
          </div>
        </div>

        {/* /healthz 基礎設施遙測 KPI 列 */}
        <div className="cockpit-grid-4">
          <div className="cockpit-kpi" data-testid="coordinator-lock-status">
            <div className="cockpit-kpi__label">
              <span>全域鎖定持有者</span>
              <Lock size={13} aria-hidden="true" />
            </div>
            <div className="cockpit-kpi__value mono" style={{ fontSize: '0.9rem' }}>
              {coordinatorLock?.locked
                ? `${coordinatorLock.owner || 'unknown'} (${coordinatorLock.lane || 'GLOBAL'})`
                : '閒置無鎖'}
            </div>
          </div>

          <div className="cockpit-kpi" data-testid="sqlite-db-size">
            <div className="cockpit-kpi__label">
              <span>SQLite 檔案體積</span>
              <HardDrive size={13} aria-hidden="true" />
            </div>
            <div className="cockpit-kpi__value mono" style={{ fontSize: '0.9rem' }}>
              {healthz && typeof healthz.dbSizeBytes === 'number'
                ? formatBytes(healthz.dbSizeBytes)
                : '本機模式 / 未回報'}
            </div>
          </div>

          <div className="cockpit-kpi" data-testid="latest-backup-time">
            <div className="cockpit-kpi__label">
              <span>最近 VACUUM INTO 備份</span>
              <Database size={13} aria-hidden="true" />
            </div>
            <div
              className="cockpit-kpi__value mono"
              style={{ fontSize: '0.78rem', wordBreak: 'break-all' }}
            >
              {latestBackupLabel}
            </div>
          </div>

          <div className="cockpit-kpi" data-testid="lane-retry-budgets">
            <div className="cockpit-kpi__label">
              <span>軌道重試額度</span>
              <RefreshCw size={13} aria-hidden="true" />
            </div>
            <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--cockpit-text-primary)' }}>
              {retryBudgets && Object.keys(retryBudgets).length > 0 ? (
                Object.entries(retryBudgets).map(([lane, entry]) => (
                  <div key={lane}>
                    {lane}: {entry.retryCount} / {entry.maxRetries}
                  </div>
                ))
              ) : (
                <span style={{ color: 'var(--cockpit-text-muted)' }}>尚無重試消耗</span>
              )}
            </div>
          </div>
        </div>

        {/* 增量空間壓縮安全維護操作列 */}
        <div className="cockpit-row">
          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>SQLite 增量空間壓縮安全維護</div>
            <div className="cockpit-card__subtitle" style={{ margin: '2px 0 0' }}>
              透過 PRAGMA incremental_vacuum(500) 回收閒置頁面，安全釋放磁碟體積且不中斷查詢。
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {vacuumFeedback && (
              <span
                data-testid="vacuum-feedback"
                className={`settings-status-pill ${
                  vacuumFeedback.ok ? 'settings-status-pill--ok' : 'settings-status-pill--danger'
                }`}
              >
                {vacuumFeedback.text}
              </span>
            )}
            <button
              type="button"
              data-testid="btn-incremental-vacuum"
              className="cockpit-btn"
              disabled={isActionBusy}
              onClick={() => setPendingAction('vacuum')}
            >
              <Database size={13} aria-hidden="true" />
              <span>執行增量空間壓縮</span>
            </button>
          </div>
        </div>

        {/* 7 維缺口矩陣 (missingPlanes) */}
        <div className="cockpit-card cockpit-card--elevated" data-testid="missing-planes-matrix">
          <div className="cockpit-card__header">
            <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>
              台股近 5 日 7 維資料平面覆蓋矩陣
            </span>
            <span
              className={`settings-status-pill ${
                missingPlanes.length > 0
                  ? 'settings-status-pill--danger'
                  : syncStatus?.tw?.latestDate
                  ? 'settings-status-pill--ok'
                  : ''
              }`}
            >
              {missingPlanes.length > 0
                ? `偵測到 ${missingPlanes.length} 個平面缺口`
                : syncStatus?.tw?.latestDate
                ? '7 維平面完整'
                : '待載入'}
            </span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: '8px',
            }}
          >
            {TW_SEVEN_PLANES.map((plane) => {
              const isMissing = missingPlanes.includes(plane.key);
              const hasBase = Boolean(syncStatus?.tw?.latestDate);
              const dotClass = isMissing
                ? 'cockpit-dot--danger'
                : hasBase
                ? 'cockpit-dot--ok'
                : 'cockpit-dot--idle';
              return (
                <div key={plane.key} className="cockpit-row" style={{ padding: '7px 10px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem' }}>
                    <span className={`cockpit-dot ${dotClass}`} aria-hidden="true" />
                    <span>{plane.label}</span>
                  </span>
                  <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--cockpit-text-secondary)' }}>
                    {isMissing ? '缺口' : hasBase ? '完整' : '待測'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 三市場 / 四軌水位線監控卡片 */}
        <div className="cockpit-grid-2">
          {/* 台股排程卡片 */}
          <div className="cockpit-card cockpit-card--elevated">
            <div className="cockpit-card__header">
              <div className="cockpit-card__title" style={{ fontSize: '0.9rem' }}>
                <CheckCircle2 size={15} color="#34d399" aria-hidden="true" />
                <span>台股盤後排程 (TWSE / TPEx)</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span
                  data-testid="tw-market-status-badge"
                  className={`settings-status-pill ${
                    twStatus.isOpen
                      ? 'settings-status-pill--ok'
                      : twStatus.isHoliday
                      ? 'settings-status-pill--danger'
                      : ''
                  }`}
                >
                  {twStatus.statusLabel}
                  {twStatus.isHoliday && twStatus.holidayReason ? ` [${twStatus.holidayReason}]` : ''}
                </span>
                <span className="cockpit-card__subtitle" style={{ margin: 0 }}>每日 16:00</span>
              </div>
            </div>
            <div style={{ fontSize: '0.8rem', lineHeight: 1.5 }}>
              {formatSqliteLaneSummaryText(syncStatus, 'TW')}
            </div>
            {syncStatus?.tw?.gapDates && syncStatus.tw.gapDates.length > 0 && (
              <div data-testid="tw-gap-dates-list" className="cockpit-banner cockpit-banner--warn">
                <span>
                  待補缺口 ({syncStatus.tw.gapDates.length} 日)：
                  {syncStatus.tw.gapDates.slice(0, 8).join(', ')}
                  {syncStatus.tw.gapDates.length > 8
                    ? ` …(+${syncStatus.tw.gapDates.length - 8})`
                    : ''}
                </span>
              </div>
            )}
            <div className="cockpit-card__header" style={{ fontSize: '0.72rem' }}>
              <span className="cockpit-card__subtitle" style={{ margin: 0 }}>
                任務名稱: <code className="mono">StockTracker_TW_Sync</code>
              </span>
              <button
                type="button"
                aria-label="複製台股手動測試命令"
                onClick={() => handleCopy('test_tw', WINDOWS_SCHEDULE_COMMANDS.TEST_TW_CMD)}
                className="cockpit-btn cockpit-btn--ghost"
              >
                {copiedKey === 'test_tw' ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
                <span>{copiedKey === 'test_tw' ? '已複製測試指令' : '手動測試指令'}</span>
              </button>
            </div>
          </div>

          {/* 美股排程卡片 */}
          <div className="cockpit-card cockpit-card--elevated">
            <div className="cockpit-card__header">
              <div className="cockpit-card__title" style={{ fontSize: '0.9rem' }}>
                <CheckCircle2 size={15} color="#38bdf8" aria-hidden="true" />
                <span>美股盤後排程 (NYSE / NASDAQ)</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span
                  data-testid="us-market-status-badge"
                  className={`settings-status-pill ${
                    usStatus.isOpen
                      ? 'settings-status-pill--ok'
                      : usStatus.isHoliday
                      ? 'settings-status-pill--danger'
                      : ''
                  }`}
                >
                  {usStatus.statusLabel}
                  {usStatus.isHoliday && usStatus.holidayReason ? ` [${usStatus.holidayReason}]` : ''}
                </span>
                <span className="cockpit-card__subtitle" style={{ margin: 0 }}>每日 08:00</span>
              </div>
            </div>
            <div style={{ fontSize: '0.8rem', lineHeight: 1.5 }}>
              {formatSqliteLaneSummaryText(syncStatus, 'US')}
            </div>
            <div className="cockpit-card__header" style={{ fontSize: '0.72rem' }}>
              <span className="cockpit-card__subtitle" style={{ margin: 0 }}>
                任務名稱: <code className="mono">StockTracker_US_Sync</code>
              </span>
              <button
                type="button"
                aria-label="複製美股手動測試命令"
                onClick={() => handleCopy('test_us', WINDOWS_SCHEDULE_COMMANDS.TEST_US_CMD)}
                className="cockpit-btn cockpit-btn--ghost"
              >
                {copiedKey === 'test_us' ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
                <span>{copiedKey === 'test_us' ? '已複製測試指令' : '手動測試指令'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* 每週與宏觀雙軌水位線摘要 */}
        <div className="cockpit-grid-2">
          <div data-testid="weekly-lane-status" className="cockpit-row" style={{ fontSize: '0.78rem' }}>
            <strong>每週湖倉軌道 (TDCC / 月營收)</strong>
            <span className="mono" style={{ color: 'var(--cockpit-text-secondary)' }}>
              {syncStatus?.weekly
                ? `集保 ${syncStatus.weekly.tdccLatestDate || '無'} (${
                    syncStatus.weekly.tdccIsStale ? '待更新' : '最新'
                  }) · 營收 ${syncStatus.weekly.revenueLatestMonth || '無'} (${
                    syncStatus.weekly.revenueIsStale ? '待更新' : '最新'
                  })`
                : '等待載入每週水位線'}
            </span>
          </div>
          <div data-testid="macro-lane-status" className="cockpit-row" style={{ fontSize: '0.78rem' }}>
            <strong>宏觀情緒軌道 (FRED / VIX)</strong>
            <span className="mono" style={{ color: 'var(--cockpit-text-secondary)' }}>
              {syncStatus?.macro?.latestDate
                ? `最新 ${syncStatus.macro.latestDate} (${syncStatus.macro.isStale ? '待更新' : '最新'})`
                : '尚無宏觀日線紀錄'}
            </span>
          </div>
        </div>
      </div>

      {/* 台美雙軌零 CSV 背景全歷史回補控制台 */}
      <div className="cockpit-card">
        <div className="cockpit-card__header">
          <div>
            <h4 className="cockpit-card__title">
              <Zap size={17} color="#38bdf8" aria-hidden="true" />
              <span>台美雙軌零 CSV 背景全歷史回補</span>
              <span className="cockpit-card__subtitle" style={{ margin: 0 }}>
                (Zero-CSV Adaptive Backfill)
              </span>
            </h4>
            <p className="cockpit-card__subtitle">
              預設【智慧自動補缺】僅探測並補齊最新缺漏交易日（通常數秒內完成）；電腦不關機可隨時擴展歷史，支援 SQLite 斷點續傳。
            </p>
          </div>
          <span
            className={`settings-status-pill ${
              backfillStatus?.isRunning
                ? 'settings-status-pill--warn'
                : backfillStatus?.progressPct === 100
                ? 'settings-status-pill--ok'
                : ''
            }`}
          >
            <Database size={12} aria-hidden="true" />
            {backfillStatus?.isRunning
              ? `背景回補運行中 (${backfillStatus.currentTask === 'TW' ? '台股' : '美股'})`
              : backfillStatus?.progressPct === 100
              ? '全歷史回補已完成'
              : '待命就緒'}
          </span>
        </div>

        {/* 明確呈現 backfillStatus.error */}
        {backfillStatus?.error && (
          <div
            data-testid="backfill-error-banner"
            className="cockpit-banner cockpit-banner--danger"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={15} aria-hidden="true" />
              <span>背景回補錯誤：{backfillStatus.error}</span>
            </div>
          </div>
        )}

        {/* 控制設定列 */}
        <div className="cockpit-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label htmlFor="backfill-market-select" className="cockpit-card__subtitle" style={{ margin: 0 }}>
                目標市場：
              </label>
              <select
                id="backfill-market-select"
                className="cockpit-select"
                style={{ width: 'auto' }}
                value={backfillMarket}
                onChange={(e) => setBackfillMarket(e.target.value as 'ALL' | 'TW' | 'US')}
                disabled={backfillStatus?.isRunning}
              >
                <option value="ALL">台美雙軌全市場</option>
                <option value="TW">僅台股官方全市場</option>
                <option value="US">僅美股分級隊列</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label htmlFor="backfill-days-select" className="cockpit-card__subtitle" style={{ margin: 0 }}>
                回補範圍：
              </label>
              <select
                id="backfill-days-select"
                className="cockpit-select"
                style={{ width: 'auto' }}
                value={backfillDays}
                onChange={(e) => {
                  const val = e.target.value;
                  setBackfillDays(val === 'auto' ? 'auto' : Number(val));
                }}
                disabled={backfillStatus?.isRunning}
              >
                <option value="auto">智慧自動補缺 (Smart Catch-up - 預設)</option>
                <option value="5">5 交易日 (約一週短天期)</option>
                <option value="20">20 交易日 (約一月月線級)</option>
                <option value="60">60 交易日 (約一季短波段)</option>
                <option value="120">120 交易日 (約半年中天期)</option>
                <option value="250">250 交易日 (約一年完整年線)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {backfillFeedback && (
              <span className="settings-status-pill">{backfillFeedback}</span>
            )}
            <button
              type="button"
              onClick={handleStartBackfill}
              disabled={backfillStatus?.isRunning || isStartingBackfill || isActionBusy}
              className="cockpit-btn cockpit-btn--primary"
            >
              {backfillStatus?.isRunning ? (
                <>
                  <RefreshCw size={13} className="spin-animation" aria-hidden="true" />
                  <span>背景回補運行中 (可隨時關閉網頁)...</span>
                </>
              ) : (
                <>
                  <Play size={13} aria-hidden="true" />
                  <span>啟動背景全回補</span>
                </>
              )}
            </button>

            {backfillStatus?.isRunning && (
              <button
                type="button"
                data-testid="btn-cancel-backfill"
                onClick={() => setPendingAction('cancel')}
                disabled={isActionBusy}
                className="cockpit-btn cockpit-btn--danger"
                title="中止當前背景回補任務"
              >
                <span>停止任務</span>
              </button>
            )}

            <button
              type="button"
              data-testid="btn-reset-backfill-lock"
              onClick={() => setPendingAction('reset')}
              disabled={isActionBusy}
              className="cockpit-btn"
              title="強制清除全域執行中鎖定"
            >
              <span>重設狀態鎖</span>
            </button>
          </div>
        </div>

        {/* 即時進度條與指標數據 */}
        {(backfillStatus?.isRunning || (backfillStatus && backfillStatus.completedDays > 0)) && (
          <div className="cockpit-card cockpit-card--elevated">
            <div className="cockpit-card__header" style={{ fontSize: '0.78rem' }}>
              <span className="cockpit-card__subtitle" style={{ margin: 0 }}>
                {backfillStatus.isRunning
                  ? `正在回補 ${backfillStatus.currentTask === 'TW' ? '台股' : '美股'} (日期: ${
                      backfillStatus.currentDate || '計算中...'
                    })`
                  : '歷史回補進度：'}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {backfillStatus.isRunning && backfillStatus.etaFormatted && (
                  <span className="settings-status-pill mono">ETA {backfillStatus.etaFormatted}</span>
                )}
                <span className="mono" style={{ fontWeight: 700, color: '#38bdf8' }}>
                  {backfillStatus.market === 'ALL'
                    ? `總進度: ${backfillStatus.globalProgressPct ?? backfillStatus.progressPct}% | 台股階段: ${
                        backfillStatus.tw?.progressPct ??
                        Math.round((backfillStatus.completedDays / (backfillStatus.totalDays || 1)) * 100)
                      }% (${backfillStatus.completedDays}/${backfillStatus.totalDays}天)`
                    : `${backfillStatus.progressPct}% (${backfillStatus.completedDays} / ${backfillStatus.totalDays} 天)`}
                </span>
              </div>
            </div>

            <div
              style={{
                width: '100%',
                height: '8px',
                background: 'rgba(148, 163, 184, 0.16)',
                borderRadius: '4px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, Math.max(0, backfillStatus.progressPct))}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #38bdf8 0%, #10b981 100%)',
                  borderRadius: '4px',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>

            <div className="cockpit-grid-4">
              <div className="cockpit-kpi">
                <div className="cockpit-kpi__label">台股收盤日 K 筆數</div>
                <div className="cockpit-kpi__value mono">
                  {backfillStatus.tw.totalQuotes.toLocaleString()} 筆
                </div>
              </div>
              <div className="cockpit-kpi">
                <div className="cockpit-kpi__label">三大法人籌碼記錄</div>
                <div className="cockpit-kpi__value mono">
                  {backfillStatus.tw.totalChips.toLocaleString()} 筆
                </div>
              </div>
              <div className="cockpit-kpi">
                <div className="cockpit-kpi__label">美股採集標的</div>
                <div className="cockpit-kpi__value mono">
                  {(() => {
                    const lakehouseCount = backfillStatus.us.totalInLakehouse || 0;
                    const deltaCount = backfillStatus.us.successCount;
                    if (lakehouseCount > 0) {
                      return `${lakehouseCount.toLocaleString()} 檔${
                        deltaCount > 0 ? ` (+${deltaCount})` : ''
                      }`;
                    }
                    return `${deltaCount.toLocaleString()} 檔`;
                  })()}
                </div>
                {(backfillStatus.us.totalInLakehouse || 0) > 0 && (
                  <div className="cockpit-card__subtitle" style={{ margin: 0 }}>
                    斷點 / 快取在庫
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 本機模式限定：以 <details> 摺疊呈現 Windows Task Scheduler 安裝與卸載指引（NAS 模式完全隱藏） */}
      {!isNasMode && (
        <details data-testid="windows-schedule-details" className="cockpit-card">
          <summary
            style={{
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Terminal size={16} color="#38bdf8" aria-hidden="true" />
            <span>本機 Windows 工作排程器安裝與卸載指引（選用）</span>
          </summary>

          <div className="cockpit-list" style={{ marginTop: '12px' }}>
            {/* 卸載專區 */}
            <div className="cockpit-card cockpit-card--danger">
              <div className="cockpit-card__header">
                <div className="cockpit-card__title" style={{ fontSize: '0.86rem', color: '#fca5a5' }}>
                  <Trash2 size={15} aria-hidden="true" />
                  <span>一鍵卸載與停用 Windows 定時排程</span>
                </div>
                <button
                  type="button"
                  aria-label="一鍵複製完整卸載排程指令"
                  onClick={() => handleCopy('uninstall_all', WINDOWS_SCHEDULE_COMMANDS.UNINSTALL)}
                  className="cockpit-btn cockpit-btn--danger"
                >
                  {copiedKey === 'uninstall_all' ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                  <span>
                    {copiedKey === 'uninstall_all'
                      ? '已複製卸載指令'
                      : '複製完整卸載指令 (PowerShell)'}
                  </span>
                </button>
              </div>
              <p className="cockpit-card__subtitle" style={{ margin: 0 }}>
                在 PowerShell 貼上以下指令並按下 Enter 即可清除台美雙市場排程：
              </p>
              <code
                className="mono"
                style={{
                  display: 'block',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: 'var(--cockpit-bg-0)',
                  fontSize: '0.75rem',
                  overflowX: 'auto',
                }}
              >
                {WINDOWS_SCHEDULE_COMMANDS.UNINSTALL}
              </code>
            </div>

            {/* 安裝與重置排程 */}
            <div className="cockpit-row">
              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>初次安裝或重新啟用排程</div>
                <div className="cockpit-card__subtitle" style={{ margin: '2px 0 0' }}>
                  執行專案目錄下 <code className="mono">{WINDOWS_SCHEDULE_COMMANDS.SETUP_BAT_PATH}</code> 並選擇 [1] 安裝 / 更新排程任務。
                </div>
              </div>
              <button
                type="button"
                aria-label="複製安裝批次檔相對路徑"
                onClick={() => handleCopy('bat_path', WINDOWS_SCHEDULE_COMMANDS.SETUP_BAT_PATH)}
                className="cockpit-btn"
              >
                {copiedKey === 'bat_path' ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                <span>{copiedKey === 'bat_path' ? '已複製批次檔路徑' : '複製批次檔路徑'}</span>
              </button>
            </div>

            {/* 路徑搬遷提醒 */}
            <div className="cockpit-banner cockpit-banner--warn">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                <FolderGit2 size={15} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  專案目錄搬遷注意事項：若變更本專案資料夾路徑，請先執行上方卸載指令並於新目錄重新執行{' '}
                  <code className="mono">setup-windows-task.bat</code> 完成重綁定。
                </span>
              </div>
            </div>
          </div>
        </details>
      )}

      {/* 危險與維護動作二次確認彈窗（零原生 confirm/alert） */}
      <ConfirmActionModal
        isOpen={pendingAction !== null}
        title={confirmModalCopy.title}
        description={confirmModalCopy.description}
        confirmLabel={confirmModalCopy.confirmLabel}
        danger={confirmModalCopy.danger}
        busy={isActionBusy}
        onConfirm={executeConfirmedAction}
        onCancel={() => setPendingAction(null)}
      />

      {/* NAS 存取權杖解鎖彈窗 */}
      <PassphraseModal
        isOpen={isAuthModalOpen}
        mode="unlock"
        externalError={authError}
        title="輸入 NAS 存取權杖 (NAS_ACCESS_TOKEN)"
        description="伺服器已啟用存取權杖防護，通過驗證後將核發 HttpOnly 安全工作階段 Cookie。"
        onCancel={() => setIsAuthModalOpen(false)}
        onSubmit={async (token) => {
          const ok = await unlockNasSession(token);
          if (!ok) {
            setAuthError('存取權杖驗證失敗，請確認後重試');
            return;
          }
          setAuthError(null);
          setIsAuthLocked(false);
          setIsAuthModalOpen(false);
          await controllerRef.current?.init();
        }}
      />
    </div>
  );
};
