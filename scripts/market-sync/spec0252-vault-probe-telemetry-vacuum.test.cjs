/**
 * spec0252-vault-probe-telemetry-vacuum.test.cjs
 * Spec 0252 PR-1 後端契約測試：
 * - Ticket 05: Vault 摘要 cooldownUntil + PATCH /api/vault/keys/:id（含邊界守衛）
 * - Ticket 06: 後端探針拒絕 4xx/5xx 與 HTTP 200 業務錯誤 JSON、FMP /stable/、/api/market/probe-key 4,096 截斷
 * - Ticket 07: /api/market/sync-status 真實讀取 SQLite scheduler_lane_state、回補歸零與美股真實筆數、協調器過期鎖釋放、SSOT 門檻與 POST /api/market/maintenance/vacuum
 */

process.env.NODE_ENV = 'test';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createNasServer } = require('../nas-server.cjs');
const { createVaultStore } = require('./vault-db-core.cjs');
const { PROVIDER_CONFIGS } = require('./vault-proxy-mesh.cjs');
const { upsertSchedulerLaneState, closeSqliteDb } = require('./sqlite-db-core.cjs');
const {
  getTaipeiClock,
  getLaneRetrySnapshot,
  withGlobalSyncLock,
  getCoordinatorLockState,
  releaseStaleGlobalSyncLock,
  resetCoordinatorStateForTest,
} = require('./lakehouse-sync-coordinator.cjs');
const {
  getBackfillGlobalStatus,
  resetBackfillGlobalStatus,
  resetBackfillStateForTest,
  runFullMarketHistoryBackfill,
} = require('./backfill-full-market-history.cjs');
const { MARKET_HEALTH_THRESHOLDS } = require('./sync-thresholds.cjs');

async function startTestServer(options = {}) {
  const { server, gracefulShutdown } = createNasServer({
    enableScheduler: false,
    ...options,
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    port,
    close: async () => {
      await gracefulShutdown('TEST', { timeoutMs: 2000 });
    },
  };
}

async function runTests() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'spec0252-backend-test-'));
  const marketDbPath = path.join(tmpRoot, 'market-cache', 'market_history.db');
  const distDir = path.join(tmpRoot, 'dist');
  fs.mkdirSync(path.dirname(marketDbPath), { recursive: true });
  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><html><body>ok</body></html>', 'utf8');

  try {
    // =========================================================================
    // 1. Ticket 05 後端：Vault 摘要 cooldownUntil + PATCH /api/vault/keys/:id
    // =========================================================================
    {
      const vaultDir = path.join(tmpRoot, 'vault-t05');
      const store = createVaultStore({ vaultDir });
      let created;
      let cooldownTarget;
      try {
        created = store.upsertKey({
          provider: 'finmind',
          label: 'Primary',
          secret: 'fm_secret_0252_abcd',
        });
        assert.equal(created.cooldownUntil, null, '新建金鑰摘要 cooldownUntil 應為 null');

        cooldownTarget = Date.now() + 60_000;
        store.updateKeyStatus(created.id, 'COOLDOWN', cooldownTarget);
        const listAfterCooldown = store.listKeySummaries();
        assert.equal(listAfterCooldown.length, 1);
        assert.equal(listAfterCooldown[0].cooldownUntil, cooldownTarget, 'COOLDOWN 狀態應回傳 Unix ms cooldownUntil');
      } finally {
        store.close();
      }

      // 啟動帶 NAS_ACCESS_TOKEN 的伺服器驗證 PATCH /api/vault/keys/:id 與邊界守衛
      const TOKEN = 'spec0252-secret-token';
      const srv = await startTestServer({
        distDir,
        customDbPath: marketDbPath,
        vaultDir,
        accessToken: TOKEN,
      });

      try {
        // 1a. 未認證 PATCH 回 401
        const unauthPatch = await fetch(`${srv.baseUrl}/api/vault/keys/${encodeURIComponent(created.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
          body: JSON.stringify({ enabled: false }),
        });
        assert.equal(unauthPatch.status, 401, '未認證 PATCH /api/vault/keys/:id 必須回 401');

        // 1b. 跨站惡意 Origin PATCH 回 403
        const evilPatch = await fetch(`${srv.baseUrl}/api/vault/keys/${encodeURIComponent(created.id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Origin: 'https://evil.attacker.example',
            Authorization: `Bearer ${TOKEN}`,
          },
          body: JSON.stringify({ enabled: false }),
        });
        assert.equal(evilPatch.status, 403, '跨站 Origin PATCH /api/vault/keys/:id 必須回 403');

        // 1c. 合法 PATCH 停用金鑰 -> 200 { ok: true, id, enabled: false }
        const disableRes = await fetch(`${srv.baseUrl}/api/vault/keys/${encodeURIComponent(created.id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Origin: srv.baseUrl,
            Authorization: `Bearer ${TOKEN}`,
          },
          body: JSON.stringify({ enabled: false }),
        });
        assert.equal(disableRes.status, 200, '合法 PATCH /api/vault/keys/:id 必須回 200');
        const disableJson = await disableRes.json();
        assert.deepEqual(disableJson, { ok: true, id: created.id, enabled: false });

        // 驗證 GET /api/vault/keys 反映 enabled: false 與 cooldownUntil
        const listRes = await fetch(`${srv.baseUrl}/api/vault/keys`, {
          headers: { Authorization: `Bearer ${TOKEN}` },
        });
        const listJson = await listRes.json();
        assert.equal(listJson.keys[0].enabled, false);
        assert.equal(listJson.keys[0].cooldownUntil, cooldownTarget);

        // 1d. 查無金鑰 PATCH 回 404
        const notFoundRes = await fetch(`${srv.baseUrl}/api/vault/keys/non-existent-id`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Origin: srv.baseUrl,
            Authorization: `Bearer ${TOKEN}`,
          },
          body: JSON.stringify({ enabled: true }),
        });
        assert.equal(notFoundRes.status, 404, '查無金鑰 PATCH 必須回 404');

        // 1e. 非 boolean enabled 回 400
        const badPayloadRes = await fetch(`${srv.baseUrl}/api/vault/keys/${encodeURIComponent(created.id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Origin: srv.baseUrl,
            Authorization: `Bearer ${TOKEN}`,
          },
          body: JSON.stringify({ enabled: 'yes' }),
        });
        assert.equal(badPayloadRes.status, 400, 'enabled 非 boolean 必須回 400');

        console.log('  ✅ T05 Vault cooldownUntil & PATCH /api/vault/keys/:id passed');
      } finally {
        await srv.close();
      }
    }

    // =========================================================================
    // 2. Ticket 06 後端：真實探針健康判定、FMP /stable/ 與 probe-key 4,096 截斷
    // =========================================================================
    {
      // 2a. FMP 探針設定必須使用 /stable/ 端點
      assert.ok(
        PROVIDER_CONFIGS.fmp.probePath.startsWith('/stable/'),
        `FMP probePath 必須使用 /stable/ 端點，實際: ${PROVIDER_CONFIGS.fmp.probePath}`
      );

      const vaultDir = path.join(tmpRoot, 'vault-t06');
      const capturedUrls = [];
      let nextMockResponse = () => new Response(JSON.stringify({ status: 200, data: [] }), { status: 200 });

      const srv = await startTestServer({
        distDir,
        customDbPath: marketDbPath,
        vaultDir,
        upstreamFetcher: async (url) => {
          capturedUrls.push(url);
          return nextMockResponse(url);
        },
      });

      try {
        // 先新增 FinMind 與 FMP 金鑰
        const fmAdd = await (
          await fetch(`${srv.baseUrl}/api/vault/keys`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
            body: JSON.stringify({ provider: 'finmind', label: 'FM', secret: 'fm_probe_key_1234' }),
          })
        ).json();
        const fmpAdd = await (
          await fetch(`${srv.baseUrl}/api/vault/keys`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
            body: JSON.stringify({ provider: 'fmp', label: 'FMP', secret: 'fmp_probe_key_5678' }),
          })
        ).json();

        // 2b. HTTP 404 / 500 / 502 / 503 一律判定 ok: false
        for (const errCode of [404, 500, 502, 503]) {
          nextMockResponse = () => new Response('upstream error', { status: errCode });
          const pRes = await (
            await fetch(`${srv.baseUrl}/api/vault/probe`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
              body: JSON.stringify({ keyId: fmAdd.key.id }),
            })
          ).json();
          assert.equal(pRes.ok, false, `HTTP ${errCode} 探針絕不可回報 ok: true`);
          assert.equal(pRes.httpStatus, errCode);
        }

        // 2c. FinMind HTTP 200 但業務錯誤 JSON (status: 402) 必須判定 ok: false 且標記 INVALID
        nextMockResponse = () =>
          new Response(JSON.stringify({ msg: 'Your token is invalid or expired', status: 402, data: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        const fmBizErr = await (
          await fetch(`${srv.baseUrl}/api/vault/probe`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
            body: JSON.stringify({ keyId: fmAdd.key.id }),
          })
        ).json();
        assert.equal(fmBizErr.ok, false, 'FinMind HTTP 200 業務錯誤 JSON 必須回報 ok: false');
        const keysAfterFmErr = (await (await fetch(`${srv.baseUrl}/api/vault/keys`)).json()).keys;
        assert.equal(
          keysAfterFmErr.find((k) => k.id === fmAdd.key.id)?.status,
          'INVALID',
          'FinMind 402 業務錯誤應將金鑰標記為 INVALID'
        );

        // 2d. FMP HTTP 200 業務錯誤 JSON ({ "Error Message": "Invalid API KEY" }) 必須判定 ok: false 且走 /stable/
        nextMockResponse = () =>
          new Response(JSON.stringify({ 'Error Message': 'Invalid API KEY. Please retry or visit our documentation.' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        const fmpBizErr = await (
          await fetch(`${srv.baseUrl}/api/vault/probe`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
            body: JSON.stringify({ keyId: fmpAdd.key.id }),
          })
        ).json();
        assert.equal(fmpBizErr.ok, false, 'FMP HTTP 200 Error Message 必須回報 ok: false');
        assert.ok(
          capturedUrls.some((u) => u.includes('financialmodelingprep.com/stable/')),
          `FMP 探針必須呼叫 /stable/ 端點，實際呼叫: ${capturedUrls.join(', ')}`
        );

        // 2e. 本地 POST /api/market/probe-key 回應 body 截斷上限對齊 4,096 字元
        const origFetch = globalThis.fetch;
        globalThis.fetch = async (targetUrl, opts) => {
          if (String(targetUrl).includes('api.stlouisfed.org')) {
            return new Response('X'.repeat(10_000), {
              status: 200,
              headers: { 'Content-Type': 'text/plain' },
            });
          }
          return origFetch(targetUrl, opts);
        };
        try {
          const localProbe = await (
            await origFetch(`${srv.baseUrl}/api/market/probe-key`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
              body: JSON.stringify({ targetUrl: 'https://api.stlouisfed.org/fred/series?series_id=DGS10' }),
            })
          ).json();
          assert.equal(localProbe.ok, true);
          assert.equal(localProbe.body.length, 4096, `/api/market/probe-key body 必須截斷於 4,096 字元，實際: ${localProbe.body.length}`);
        } finally {
          globalThis.fetch = origFetch;
        }

        console.log('  ✅ T06 Honest Probe, FMP /stable/ & 4096 truncation passed');
      } finally {
        await srv.close();
      }
    }

    // =========================================================================
    // 3. Ticket 07-A & 07-D: /api/market/sync-status 真實 SQLite 重試與錯誤狀態 + POST /api/market/maintenance/vacuum
    // =========================================================================
    {
      const telemetryDbPath = path.join(tmpRoot, 'market-cache', 'telemetry_test.db');
      const vaultDir = path.join(tmpRoot, 'vault-t07');
      const todayTpe = getTaipeiClock().isoDate;

      upsertSchedulerLaneState(
        'twDaily',
        {
          watermarkDate: '2026-11-27',
          lastRunIsoDate: todayTpe,
          retryCount: 3,
          lastAttemptAt: Date.now() - 5000,
          status: 'failed',
          phase: 'PHASE_2_FULL',
          lastError: 'TWSE_TIMEOUT',
        },
        telemetryDbPath
      );
      upsertSchedulerLaneState(
        'usDaily',
        {
          watermarkDate: '2026-11-26',
          lastRunIsoDate: todayTpe,
          retryCount: 1,
          lastAttemptAt: Date.now() - 3000,
          status: 'failed',
          lastError: 'YAHOO_429',
        },
        telemetryDbPath
      );

      // 刻意清空記憶體狀態，驗證必須真實讀取 SQLite scheduler_lane_state
      resetCoordinatorStateForTest({ clearMemoryOnly: true });

      // 驗證 getLaneRetrySnapshot(dbPath) 單參數相容路徑呼叫
      const directSnap = getLaneRetrySnapshot(telemetryDbPath);
      assert.equal(directSnap.twDaily.retryCount, 3, 'getLaneRetrySnapshot(dbPath) 應讀到 SQLite twDaily retryCount=3');
      assert.equal(directSnap.twDaily.lastError, 'TWSE_TIMEOUT', 'getLaneRetrySnapshot(dbPath) 應回傳真實 lastError');
      assert.equal(directSnap.twDaily.status, 'failed', 'getLaneRetrySnapshot(dbPath) 應回傳真實 status');

      const TOKEN = 'spec0252-vacuum-token';
      const srv = await startTestServer({
        distDir,
        customDbPath: telemetryDbPath,
        vaultDir,
        accessToken: TOKEN,
      });

      try {
        // 3a. GET /api/market/sync-status 必須從 SQLite 讀出真實重試與錯誤狀態
        const statusRes = await fetch(`${srv.baseUrl}/api/market/sync-status`, {
          headers: { Authorization: `Bearer ${TOKEN}` },
        });
        assert.equal(statusRes.status, 200);
        const statusJson = await statusRes.json();
        assert.equal(
          statusJson.coordinator?.retryBudgets?.twDaily?.retryCount,
          3,
          '/api/market/sync-status 必須讀取 SQLite scheduler_lane_state twDaily retryCount=3'
        );
        assert.equal(
          statusJson.coordinator?.retryBudgets?.twDaily?.lastError,
          'TWSE_TIMEOUT',
          '/api/market/sync-status 必須回傳真實 twDaily lastError'
        );
        assert.equal(
          statusJson.coordinator?.retryBudgets?.usDaily?.retryCount,
          1,
          '/api/market/sync-status 必須讀取 SQLite scheduler_lane_state usDaily retryCount=1'
        );
        assert.equal(
          statusJson.coordinator?.retryBudgets?.usDaily?.lastError,
          'YAHOO_429',
          '/api/market/sync-status 必須回傳真實 usDaily lastError'
        );

        // 3b. POST /api/market/maintenance/vacuum 邊界守衛測試
        // GET 回 405
        const vacGet = await fetch(`${srv.baseUrl}/api/market/maintenance/vacuum`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${TOKEN}` },
        });
        assert.equal(vacGet.status, 405, 'GET /api/market/maintenance/vacuum 必須回 405');

        // 未認證 POST 回 401
        const vacUnauth = await fetch(`${srv.baseUrl}/api/market/maintenance/vacuum`, {
          method: 'POST',
          headers: { Origin: srv.baseUrl },
        });
        assert.equal(vacUnauth.status, 401, '未認證 POST /api/market/maintenance/vacuum 必須回 401');

        // 跨站惡意 Origin POST 回 403
        const vacEvil = await fetch(`${srv.baseUrl}/api/market/maintenance/vacuum`, {
          method: 'POST',
          headers: { Origin: 'https://evil.attacker.example', Authorization: `Bearer ${TOKEN}` },
        });
        assert.equal(vacEvil.status, 403, '跨站 POST /api/market/maintenance/vacuum 必須回 403');

        // 合法 POST 回 200 並回傳 pages 與大小指標
        const vacOk = await fetch(`${srv.baseUrl}/api/market/maintenance/vacuum`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Origin: srv.baseUrl,
            Authorization: `Bearer ${TOKEN}`,
          },
          body: JSON.stringify({ pages: 200 }),
        });
        assert.equal(vacOk.status, 200, '合法 POST /api/market/maintenance/vacuum 必須回 200');
        const vacJson = await vacOk.json();
        assert.equal(vacJson.ok, true);
        assert.equal(vacJson.success, true);
        assert.equal(vacJson.pages, 200);
        assert.equal(typeof vacJson.dbSizeBytesBefore, 'number');
        assert.equal(typeof vacJson.dbSizeBytesAfter, 'number');

        console.log('  ✅ T07-A/D /api/market/sync-status SQLite telemetry & POST /api/market/maintenance/vacuum passed');
      } finally {
        await srv.close();
        closeSqliteDb();
      }
    }

    // =========================================================================
    // 4. Ticket 07-B: 回補計數歸零、美股真實寫入筆數與分階段進度、協調器過期鎖釋放
    // =========================================================================
    {
      const backfillDbPath = path.join(tmpRoot, 'market-cache', 'backfill_t07.db');
      resetBackfillStateForTest();
      resetCoordinatorStateForTest();

      const usProgressSnapshots = [];
      const mockTwRunner = async (opts) => {
        if (typeof opts.onProgress === 'function') {
          opts.onProgress({ index: 1, total: 1, date: '2026-11-27', quotesCount: 120, chipsCount: 80 });
        }
        return { totalQuotesIngested: 120, totalChipsIngested: 80 };
      };
      const mockUsRunner = async (cfg) => {
        // 模擬兩檔美股分別寫入 3 根與 5 根真實日 K（總計 8 筆，絕非 2 * 250 = 500）
        if (typeof cfg.onProgress === 'function') {
          cfg.onProgress({ index: 1, total: 2, symbol: 'AAPL', successCount: 1, failCount: 0, candlesWritten: 3, totalCandlesWritten: 3 });
          usProgressSnapshots.push(getBackfillGlobalStatus().us.progressPct);
          cfg.onProgress({ index: 2, total: 2, symbol: 'MSFT', successCount: 2, failCount: 0, candlesWritten: 5, totalCandlesWritten: 8 });
          usProgressSnapshots.push(getBackfillGlobalStatus().us.progressPct);
        }
        return {
          ok: true,
          successCount: 2,
          failCount: 0,
          totalCandlesWritten: 8,
        };
      };

      // 第一次執行（days=250 固定模式）
      await runFullMarketHistoryBackfill({
        market: 'ALL',
        days: 250,
        throttleMs: 0,
        dbPath: backfillDbPath,
        handlers: {
          runTwDateDrivenBackfill: mockTwRunner,
          runUsMarketSync: mockUsRunner,
        },
      });

      const afterFirst = getBackfillGlobalStatus();
      assert.equal(afterFirst.tw.totalQuotes, 120, '第一次回補台股日 K 應為 120');
      assert.equal(afterFirst.tw.totalChips, 80, '第一次回補台股籌碼應為 80');
      assert.equal(afterFirst.us.totalQuotes, 8, '美股 totalQuotes 必須為真實寫入筆數 8，嚴禁 successCount * days 合成假筆數');
      assert.deepEqual(usProgressSnapshots, [50, 100], '美股回補必須支援分階段進度回報');

      // 第二次直接再執行（未手動 reset）：啟動時必須自動歸零，不可累計成 240 / 160
      await runFullMarketHistoryBackfill({
        market: 'ALL',
        days: 250,
        throttleMs: 0,
        dbPath: backfillDbPath,
        handlers: {
          runTwDateDrivenBackfill: mockTwRunner,
          runUsMarketSync: mockUsRunner,
        },
      });
      const afterSecond = getBackfillGlobalStatus();
      assert.equal(afterSecond.tw.totalQuotes, 120, '二次執行啟動時必須歸零 tw.totalQuotes，不可膨脹至 240');
      assert.equal(afterSecond.tw.totalChips, 80, '二次執行啟動時必須歸零 tw.totalChips，不可膨脹至 160');
      assert.equal(afterSecond.us.totalQuotes, 8, '二次執行美股 totalQuotes 必須維持真實 8 筆');

      // 驗證 resetBackfillGlobalStatus() 完整歸零 tw / us 子計數器與進度
      const resetRes = resetBackfillGlobalStatus();
      const afterReset = getBackfillGlobalStatus();
      assert.equal(afterReset.tw.totalQuotes, 0);
      assert.equal(afterReset.tw.totalChips, 0);
      assert.equal(afterReset.tw.progressPct, 0);
      assert.equal(afterReset.tw.status, 'idle');
      assert.equal(afterReset.us.totalQuotes, 0);
      assert.equal(afterReset.us.successCount, 0);
      assert.equal(afterReset.us.failCount, 0);
      assert.equal(afterReset.us.progressPct, 0);
      assert.equal(afterReset.us.status, 'idle');
      assert.equal(resetRes.lock?.locked, false, '無協調器鎖時 reset 應回報 lock.locked=false');

      // 驗證協調器持鎖時：未過期鎖不說謊，過期鎖可被釋放
      let releaseHolder;
      const holderDone = withGlobalSyncLock('external-scheduler', () => new Promise((r) => { releaseHolder = r; }));
      assert.equal(getCoordinatorLockState().locked, true);

      const resetDuringActiveLock = resetBackfillGlobalStatus();
      assert.equal(resetDuringActiveLock.lock?.locked, true, '其他未過期任務持鎖時，reset 必須誠實回報 locked=true');
      assert.equal(resetDuringActiveLock.lock?.owner, 'external-scheduler');

      // 模擬鎖已過期 -> releaseStaleGlobalSyncLock 必須成功釋放
      assert.equal(typeof releaseStaleGlobalSyncLock, 'function', 'coordinator 必須匯出 releaseStaleGlobalSyncLock');
      const staleRelease = releaseStaleGlobalSyncLock({ maxAgeMs: 1000, nowMs: Date.now() + 5000 });
      assert.equal(staleRelease.released, true, '過期鎖必須被真實釋放');
      assert.equal(staleRelease.lock.locked, false, '釋放過期鎖後鎖定狀態必須為 false');

      releaseHolder();
      await holderDone;
      closeSqliteDb();
      console.log('  ✅ T07-B Backfill counter reset, real US candle count, staged progress & stale lock release passed');
    }

    // =========================================================================
    // 5. Ticket 07-C: 硬編碼筆數門檻全面收斂至 sync-thresholds.cjs SSOT
    // =========================================================================
    {
      assert.equal(MARKET_HEALTH_THRESHOLDS.CHIPS_SIDE_MIN, 500);
      assert.equal(MARKET_HEALTH_THRESHOLDS.REVENUE_COUNT_MIN, 500);
      assert.equal(MARKET_HEALTH_THRESHOLDS.CHIPS_SNAPSHOT_MIN_SYMBOLS, 1500);
      assert.equal(MARKET_HEALTH_THRESHOLDS.US_UNIVERSE_HEALTHY_MIN, 1500);
      assert.equal(MARKET_HEALTH_THRESHOLDS.TW_SEEDS_MIN, 500);

      const filesToAudit = [
        ['sqlite-db-core.cjs', /HAVING\s+(?:COUNT\(\*\)|count)\s*>=\s*(?:1800|500)/i],
        ['backfill-tw-history-web.cjs', /twseChipsCount\s*<=\s*500/],
        ['sync-tw-market.cjs', /minPerExchange\s*=\s*500\b/],
        ['vite-market-middleware.cjs', /parseInt\(query\.minSymbols,\s*10\)\s*\|\|\s*1500/],
        ['audit-verifier.cjs', /totalUsRegistered\s*>=\s*1500/],
        ['seed-symbols-universe.cjs', /twSeedsCount\s*<\s*500/],
      ];
      for (const [fname, forbiddenRe] of filesToAudit) {
        const content = fs.readFileSync(path.join(__dirname, fname), 'utf8');
        assert.equal(
          forbiddenRe.test(content),
          false,
          `${fname} 不可殘留硬編碼門檻（應收斂至 sync-thresholds.cjs SSOT）`
        );
      }
      console.log('  ✅ T07-C Threshold SSOT convergence passed');
    }

    console.log('✅ All Spec 0252 backend slice tests passed!');
  } finally {
    closeSqliteDb();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('❌ Spec 0252 backend test failed:', err);
  process.exit(1);
});
