import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  MarketScheduleHubSection,
  WINDOWS_SCHEDULE_COMMANDS,
  formatScheduleSummaryText,
  formatSqliteLaneSummaryText,
  fetchScheduleSyncStatus,
  createMarketScheduleTelemetryController,
  executeIncrementalVacuum,
  HealthzResponse,
  BackfillStatus,
} from './MarketScheduleHubSection';
import { MarketSyncStatusResponse } from '../hooks/useMarketCatchupSync';

const MOCK_SYNC_STATUS: MarketSyncStatusResponse = {
  source: 'SQLITE_SSOT',
  tw: {
    latestDate: '2026-11-23',
    anchorDate: '2026-11-23',
    isStale: false,
    symbolCount: 2350,
    gapCount: 0,
    gapDates: [],
    missingPlanes: ['sbl', 'etf_nav'],
  },
  us: {
    latestDate: '2026-11-23',
    anchorDate: '2026-11-23',
    isStale: false,
    symbolCount: 1445,
  },
  weekly: {
    tdccLatestDate: '2026-11-20',
    tdccAnchorDate: '2026-11-20',
    tdccIsStale: false,
    revenueLatestMonth: '2026-10',
    revenueAnchorMonth: '2026-10',
    revenueIsStale: false,
  },
  macro: {
    latestDate: '2026-11-23',
    anchorDate: '2026-11-23',
    isStale: false,
  },
  coordinator: {
    lock: {
      locked: true,
      owner: 'backfill-worker',
      lane: 'TW_DAILY',
      startedAt: 1_700_000_000_000,
    },
    retryBudgets: {
      twDaily: { isoDate: '2026-11-23', retryCount: 1, maxRetries: 3, lastAttemptAt: 1_700_000_000_000 },
      usDaily: { isoDate: '2026-11-23', retryCount: 0, maxRetries: 3, lastAttemptAt: null },
    },
  },
  isCatchingUp: false,
  lastCatchupTime: 0,
  timestamp: 1_700_000_000_000,
};

const MOCK_HEALTHZ: HealthzResponse = {
  status: 'ok',
  authRequired: true,
  dbSizeBytes: 12 * 1024 * 1024,
  scheduler: { enabled: true },
  latestBackup: {
    fileName: 'market_lakehouse.backup-20261130.db',
    sizeBytes: 11 * 1024 * 1024,
    updatedAt: '2026-11-30T02:00:00.000Z',
  },
  coordinator: {
    lock: {
      locked: true,
      owner: 'backfill-worker',
      lane: 'TW_DAILY',
      startedAt: 1_700_000_000_000,
    },
    retryBudgets: {
      twDaily: { isoDate: '2026-11-23', retryCount: 1, maxRetries: 3, lastAttemptAt: 1_700_000_000_000 },
    },
  },
};

const MOCK_BACKFILL_ERROR: BackfillStatus = {
  isRunning: false,
  market: 'ALL',
  progressPct: 40,
  currentTask: 'TW',
  currentDate: '2026-11-20',
  completedDays: 2,
  totalDays: 5,
  tw: { status: 'error', totalQuotes: 4500, totalChips: 4200 },
  us: { status: 'idle', totalQuotes: 0, successCount: 0, failCount: 0 },
  error: 'TWSE 上游連線逾時 (504)',
  startedAt: 1_700_000_000_000,
  updatedAt: 1_700_000_010_000,
};

describe('MarketScheduleHubSection - 湖倉排程與維運遙測 (Spec 0252 PR-2 Ticket 11)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('1. 真實元件渲染：/healthz 遙測、7 維缺口矩陣、NAS 自適應與零 Emoji', () => {
    it('NAS 模式應呈現 /healthz 遙測、7 維缺口矩陣、鎖定持有者、重試額度、增量 Vacuum 按鈕，且隱藏 Windows .bat 教學', () => {
      const html = renderToStaticMarkup(
        <MarketScheduleHubSection
          initialSyncStatus={MOCK_SYNC_STATUS}
          initialHealthz={MOCK_HEALTHZ}
          initialBackfillStatus={MOCK_BACKFILL_ERROR}
        />
      );

      // 7 維缺口矩陣與缺口項目
      expect(html).toContain('data-testid="missing-planes-matrix"');
      expect(html).toContain('借券餘額');
      expect(html).toContain('ETF淨值');
      expect(html).toContain('cockpit-dot--danger');

      // 全局鎖定持有者、重試額度、SQLite 體積與最近備份
      expect(html).toContain('data-testid="coordinator-lock-status"');
      expect(html).toContain('backfill-worker');
      expect(html).toContain('data-testid="lane-retry-budgets"');
      expect(html).toContain('1 / 3');
      expect(html).toContain('data-testid="sqlite-db-size"');
      expect(html).toContain('12.00 MB');
      expect(html).toContain('data-testid="latest-backup-time"');
      expect(html).toContain('market_lakehouse.backup-20261130.db');

      // 增量壓縮安全維護按鈕
      expect(html).toContain('data-testid="btn-incremental-vacuum"');

      // backfillStatus.error 明確呈現
      expect(html).toContain('data-testid="backfill-error-banner"');
      expect(html).toContain('TWSE 上游連線逾時 (504)');

      // NAS 模式隱藏 Windows .bat 教學
      expect(html).not.toContain('data-testid="windows-schedule-details"');
      expect(html).not.toContain('setup-windows-task.bat');

      // 0 功能性 Emoji 與 0 animate-spin / 孤立 spin
      expect(html).not.toMatch(/[⚪✔🟡⚡🇹🇼🇺🇸📅🌐⏱️🏛️]/u);
      expect(html).not.toContain('animate-spin');
      expect(html).not.toContain('class="spin"');
    });

    it('本機模式應以 <details> 摺疊提供 Windows 排程指引且 PowerShell 指令無錯誤 &', () => {
      const html = renderToStaticMarkup(
        <MarketScheduleHubSection initialSyncStatus={MOCK_SYNC_STATUS} initialHealthz={null} />
      );

      expect(html).toContain('<details');
      expect(html).toContain('data-testid="windows-schedule-details"');
      expect(WINDOWS_SCHEDULE_COMMANDS.UNINSTALL).toContain('schtasks /delete /tn "StockTracker_TW_Sync" /f');
      expect(WINDOWS_SCHEDULE_COMMANDS.UNINSTALL).toContain('schtasks /delete /tn "StockTracker_US_Sync" /f');
      expect(WINDOWS_SCHEDULE_COMMANDS.UNINSTALL).not.toContain(' & ');
      expect(WINDOWS_SCHEDULE_COMMANDS.SETUP_BAT_PATH).toBe('scripts\\market-sync\\setup-windows-task.bat');
    });

    it('401 鎖定狀態應呈現 NAS 認證解鎖引導，且執行中旋轉圖示使用 .spin-animation', () => {
      const runningStatus: BackfillStatus = {
        ...MOCK_BACKFILL_ERROR,
        isRunning: true,
        error: null,
      };
      const html = renderToStaticMarkup(
        <MarketScheduleHubSection
          initialSyncStatus={MOCK_SYNC_STATUS}
          initialHealthz={MOCK_HEALTHZ}
          initialBackfillStatus={runningStatus}
          initialAuthLocked={true}
        />
      );

      expect(html).toContain('data-testid="nas-auth-required-banner"');
      expect(html).toContain('解鎖 NAS 存取權杖');
      expect(html).toContain('spin-animation');
      expect(html).not.toContain('animate-spin');
      expect(html).not.toContain('class="spin"');
    });
  });

  describe('2. 輪詢生命週期、AbortController 卸載清理、401 處置與完成廣播', () => {
    it('閒置 (!isRunning) 時掛載只抓一次初始遙測，後續 0 輪詢', async () => {
      vi.useFakeTimers();
      const mockFetch = vi.fn().mockImplementation(async (url: string) => {
        if (url === '/healthz') {
          return { ok: true, status: 200, json: async () => MOCK_HEALTHZ };
        }
        if (url === '/api/market/sync-status') {
          return { ok: true, status: 200, json: async () => MOCK_SYNC_STATUS };
        }
        if (url === '/api/market/backfill-status') {
          return {
            ok: true,
            status: 200,
            json: async () => ({ ...MOCK_BACKFILL_ERROR, isRunning: false, error: null }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      });

      const controller = createMarketScheduleTelemetryController({
        fetcher: mockFetch as any,
        isDocumentHidden: () => false,
        pollIntervalMs: 3000,
      });

      await controller.init();
      expect(mockFetch).toHaveBeenCalledTimes(3);

      // 所有初始 fetch 皆攜帶 AbortSignal
      for (const call of mockFetch.mock.calls) {
        expect(call[1]?.signal).toBeInstanceOf(AbortSignal);
      }

      // 推進 30 秒：閒置狀態必須 0 輪詢
      await vi.advanceTimersByTimeAsync(30000);
      expect(mockFetch).toHaveBeenCalledTimes(3);

      controller.dispose();
    });

    it('執行中且頁籤可見時啟動輪詢；頁籤隱藏時停止輪詢；完成時自動刷新遙測並廣播事件', async () => {
      vi.useFakeTimers();
      let hidden = false;
      let pollCount = 0;
      const completedSpy = vi.fn();

      const mockFetch = vi.fn().mockImplementation(async (url: string) => {
        if (url === '/healthz') {
          return { ok: true, status: 200, json: async () => MOCK_HEALTHZ };
        }
        if (url === '/api/market/sync-status') {
          return { ok: true, status: 200, json: async () => MOCK_SYNC_STATUS };
        }
        if (url === '/api/market/backfill-status') {
          pollCount += 1;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              ...MOCK_BACKFILL_ERROR,
              isRunning: pollCount < 2,
              progressPct: pollCount < 2 ? 50 : 100,
              error: null,
            }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      });

      const controller = createMarketScheduleTelemetryController({
        fetcher: mockFetch as any,
        isDocumentHidden: () => hidden,
        pollIntervalMs: 3000,
        onBackfillCompleted: completedSpy,
      });

      await controller.init();
      expect(pollCount).toBe(1);

      // 切換為背景頁籤：推進時間應 0 輪詢
      hidden = true;
      controller.handleVisibilityChange();
      await vi.advanceTimersByTimeAsync(9000);
      expect(pollCount).toBe(1);

      // 恢復前景頁籤：立即拉取一次，收到 isRunning: false -> 觸發完成回調與遙測刷新
      hidden = false;
      await controller.handleVisibilityChange();
      expect(pollCount).toBe(2);
      expect(completedSpy).toHaveBeenCalledTimes(1);

      // 完成後回到閒置：再推進 15 秒應 0 輪詢
      const callsAfterDone = mockFetch.mock.calls.length;
      await vi.advanceTimersByTimeAsync(15000);
      expect(mockFetch.mock.calls.length).toBe(callsAfterDone);

      controller.dispose();
    });

    it('卸載 (dispose) 時必須完整 abort 所有飛行中的 AbortController', async () => {
      const capturedSignals: AbortSignal[] = [];
      const mockFetch = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
        if (init?.signal) capturedSignals.push(init.signal);
        return new Promise(() => {
          // 模擬飛行中請求
        });
      });

      const controller = createMarketScheduleTelemetryController({
        fetcher: mockFetch as any,
        isDocumentHidden: () => false,
      });

      void controller.init();
      expect(capturedSignals.length).toBeGreaterThanOrEqual(1);
      expect(capturedSignals.every((s) => !s.aborted)).toBe(true);

      controller.dispose();
      expect(capturedSignals.every((s) => s.aborted)).toBe(true);
    });

    it('遭遇 401 時應觸發認證鎖定回調且不卡死；遭遇 500 應回報明確錯誤', async () => {
      const onAuthLocked = vi.fn();
      const onError = vi.fn();

      const mock401Fetch = vi.fn().mockImplementation(async (url: string) => {
        if (url === '/healthz') {
          return { ok: true, status: 200, json: async () => MOCK_HEALTHZ };
        }
        return { ok: false, status: 401, json: async () => ({ error: 'UNAUTHORIZED' }) };
      });

      const ctrl401 = createMarketScheduleTelemetryController({
        fetcher: mock401Fetch as any,
        onAuthLocked,
        onError,
      });
      await ctrl401.init();
      expect(onAuthLocked).toHaveBeenCalledWith(true);
      ctrl401.dispose();

      const mock500Fetch = vi.fn().mockImplementation(async (url: string) => {
        if (url === '/healthz') {
          return { ok: true, status: 200, json: async () => MOCK_HEALTHZ };
        }
        return { ok: false, status: 500, json: async () => ({ error: 'DB_BUSY' }) };
      });
      const ctrl500 = createMarketScheduleTelemetryController({
        fetcher: mock500Fetch as any,
        onAuthLocked,
        onError,
      });
      await ctrl500.init();
      expect(onError).toHaveBeenCalledWith(expect.stringContaining('500'));
      ctrl500.dispose();
    });
  });

  describe('3. 增量空間壓縮安全維護端點 (POST /api/market/maintenance/vacuum)', () => {
    it('executeIncrementalVacuum 應呼叫 POST /api/market/maintenance/vacuum 並回傳釋放空間摘要', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          pages: 500,
          dbSizeBytesBefore: 12 * 1024 * 1024,
          dbSizeBytesAfter: 10 * 1024 * 1024,
          reclaimedBytes: 2 * 1024 * 1024,
        }),
      });

      const res = await executeIncrementalVacuum({ fetcher: mockFetch as any, pages: 500 });
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/market/maintenance/vacuum',
        expect.objectContaining({
          method: 'POST',
          credentials: 'same-origin',
        })
      );
      expect(res.ok).toBe(true);
      expect(res.reclaimedBytes).toBe(2 * 1024 * 1024);
    });
  });

  describe('4. 向後相容水線格式化輔助函式', () => {
    it('formatScheduleSummaryText 與 formatSqliteLaneSummaryText 應正確格式化且無功能性 Emoji', () => {
      const emptyText = formatScheduleSummaryText(null, 'TW');
      expect(emptyText).toContain('未偵測到排程執行數據');
      expect(emptyText).toContain('16:00');
      expect(emptyText).not.toMatch(/[⚪✔🟡]/u);

      const okText = formatSqliteLaneSummaryText(MOCK_SYNC_STATUS, 'TW');
      expect(okText).toContain('2026-11-23');
      expect(okText).toContain('2,350');
      expect(okText).toContain('零缺口');
      expect(okText).not.toMatch(/[⚪✔🟡]/u);
    });

    it('fetchScheduleSyncStatus 應請求 /api/market/sync-status 且離線時安全回傳 null', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => MOCK_SYNC_STATUS,
      });
      const res = await fetchScheduleSyncStatus(mockFetch as any);
      expect(mockFetch).toHaveBeenCalledWith('/api/market/sync-status');
      expect(res?.us.symbolCount).toBe(1445);

      const errFetch = vi.fn().mockRejectedValue(new Error('network down'));
      expect(await fetchScheduleSyncStatus(errFetch as any)).toBeNull();
    });
  });
});
