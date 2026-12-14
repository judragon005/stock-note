/**
 * on-demand-backfill-orchestrator.cjs
 * 單一標的按需補齊與 AbortController 逾時調度子模組 (Spec 0240 T04 & T06)
 * 自 vite-market-middleware.cjs 抽離，專責：
 * 1. 按需拉取台股歷史除權息、TDCC、月營收與美股基本面
 * 2. 失敗短冷卻 / 成功長冷卻與防重入鎖 (In-Flight Guard)
 * 3. 原生 AbortController 逾時中斷控制，避免放棄的 HTTP 請求洩漏連線
 */

const { initSqliteLakehouseDb } = require('./sqlite-db-core.cjs');
const { stripOtcSuffix } = require('./market-sync-core.cjs');
const { getOrFetchUsFundamentals } = require('./us-fundamentals-ingestion.cjs');

const ON_DEMAND_COOLDOWN_MS = 5 * 60 * 1000;
const ON_DEMAND_FAILURE_COOLDOWN_MS = 15 * 1000;
const ON_DEMAND_TIMEOUT_MS = 300;
const ON_DEMAND_BG_MAX_MS = 15 * 1000;

const onDemandBackfillInFlight = new Set();
const onDemandBackfillCooldown = new Map();

function isOnDemandBackfillInFlight(symbol) {
  return onDemandBackfillInFlight.has(symbol);
}

function clearOnDemandBackfillState() {
  onDemandBackfillInFlight.clear();
  onDemandBackfillCooldown.clear();
}

/**
 * 具備原生 AbortController 主動取消機制的逾時競速封裝 (Spec 0240 T04)
 * 逾時觸發時立即呼叫 controller.abort()，通知底層 fetch 與子任務中止 I/O。
 *
 * @template T
 * @param {(signal: AbortSignal) => Promise<T>} taskFn
 * @param {number} [timeoutMs=ON_DEMAND_TIMEOUT_MS]
 * @returns {Promise<{ timedOut: boolean; result?: T }>}
 */
async function runWithAbortTimeout(taskFn, timeoutMs = ON_DEMAND_TIMEOUT_MS) {
  const controller = new AbortController();
  let timer = null;
  let settled = false;

  const taskPromise = Promise.resolve()
    .then(() => taskFn(controller.signal))
    .then((result) => {
      settled = true;
      return { timedOut: false, result };
    })
    .catch((err) => {
      settled = true;
      if (err && err.name === 'AbortError') {
        return { timedOut: true };
      }
      return { timedOut: false, result: undefined };
    });

  const timeoutPromise = new Promise((resolve) => {
    timer = setTimeout(() => {
      if (!settled) {
        controller.abort();
      }
      resolve({ timedOut: true });
    }, timeoutMs);
  });

  try {
    return await Promise.race([taskPromise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * 非阻塞首屏競速封裝 (Spec 0242)：
 * - 若任務在 waitMs (預設 300ms) 內完成，立刻回傳結果；
 * - 若超過 waitMs，立即回傳 { timedOut: true } 讓首屏不阻塞，但【不中止】背景任務，
 *   改由獨立的 bgMaxMs (預設 15 秒) AbortController 守護，確保 TDCC/配息補齊能真正寫庫。
 *
 * @template T
 * @param {(signal: AbortSignal) => Promise<T>} taskFn
 * @param {number} [waitMs=ON_DEMAND_TIMEOUT_MS]
 * @param {number} [bgMaxMs=ON_DEMAND_BG_MAX_MS]
 * @returns {Promise<{ timedOut: boolean; result?: T; bgPromise: Promise<void> }>}
 */
async function runWithNonBlockingTimeout(
  taskFn,
  waitMs = ON_DEMAND_TIMEOUT_MS,
  bgMaxMs = ON_DEMAND_BG_MAX_MS
) {
  const bgController = new AbortController();
  let bgTimer = null;
  let waitTimer = null;

  bgTimer = setTimeout(() => {
    bgController.abort();
  }, bgMaxMs);

  const bgPromise = Promise.resolve()
    .then(() => taskFn(bgController.signal))
    .then((result) => ({ timedOut: false, result }))
    .catch(() => ({ timedOut: false, result: undefined }))
    .finally(() => {
      if (bgTimer) clearTimeout(bgTimer);
    });

  const waitPromise = new Promise((resolve) => {
    waitTimer = setTimeout(() => {
      resolve({ timedOut: true });
    }, waitMs);
  });

  try {
    const raced = await Promise.race([bgPromise, waitPromise]);
    return { ...raced, bgPromise: bgPromise.then(() => undefined) };
  } finally {
    if (waitTimer) clearTimeout(waitTimer);
  }
}

/**
 * 判斷標的代碼是否為美股代碼 (非台股 4~6 碼數字/債券/主動 ETF)
 */
function isUsMarketSymbol(symbol) {
  const clean = String(symbol || '').trim().toUpperCase();
  if (!clean) return false;
  if (/^\d{4,6}[A-Z]?$/.test(clean) || clean.endsWith('.TW') || clean.endsWith('.TWO')) {
    return false;
  }
  return /^[A-Z][A-Z0-9.-]{0,9}$/.test(clean);
}

/**
 * 共用 Yahoo Finance Chart API 除息事件抓取與正規化輔助函式 (Spec 0249 Review DRY)
 */
async function fetchYahooDividendEvents(yahooTicker, range, market, canonicalSymbol, fetcher, signal) {
  const actions = [];
  const yhUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooTicker)}?range=${range}&interval=1d&events=div%2Csplit`;
  const res = await fetcher(yhUrl, {
    headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
    ...(signal ? { signal } : {}),
  });
  if (res && res.ok) {
    const json = await res.json();
    const divs = json?.chart?.result?.[0]?.events?.dividends || {};
    for (const item of Object.values(divs)) {
      if (!item || !item.date) continue;
      const exDate = new Date(item.date * 1000).toISOString().slice(0, 10);
      const cashDiv = Number(item.amount) || 0;
      if (cashDiv > 0) {
        actions.push({
          symbol: canonicalSymbol,
          market,
          action_type: 'DIVIDEND',
          ex_date: exDate,
          payment_date: null,
          cash_dividend_per_share: Number(cashDiv.toFixed(4)),
          stock_dividend_ratio: 0,
        });
      }
    }
  }
  return actions;
}

/**
 * 按需拉取台股或美股歷史除權息紀錄 (Spec 0249 T07)
 * - 美股：Yahoo Finance Chart API (range=2y, events=div,split) 冪等寫入 corporate_action_calendar
 * - 台股：FinMind TaiwanStockDividend -> fallback Yahoo Chart (.TW / .TWO)
 */
async function backfillSymbolDividendsFromRemote(
  symbol,
  customDbPath,
  fetcher = globalThis.fetch,
  signal = undefined
) {
  if (!symbol || typeof fetcher !== 'function') return 0;
  if (signal?.aborted) return 0;

  const cleanSymbol = String(symbol).trim().toUpperCase();
  const isUs = isUsMarketSymbol(cleanSymbol);
  const querySym = isUs ? cleanSymbol : stripOtcSuffix(cleanSymbol);
  const startDate = new Date(Date.now() - 5 * 365 * 86400000).toISOString().slice(0, 10);

  const actions = [];
  if (isUs) {
    try {
      actions.push(...(await fetchYahooDividendEvents(querySym, '2y', 'US', cleanSymbol, fetcher, signal)));
    } catch (err) {
      if (err && err.name === 'AbortError') return 0;
    }
  } else {
    try {
      const fmUrl = `https://api.finmindtrade.com/api/v4/data?dataset=TaiwanStockDividend&data_id=${encodeURIComponent(querySym)}&start_date=${startDate}`;
      const res = await fetcher(fmUrl, {
        headers: { Accept: 'application/json', 'User-Agent': 'StockTracker/1.0 (local-sync)' },
        ...(signal ? { signal } : {}),
      });
      if (res && res.ok) {
        const json = await res.json();
        const rows = Array.isArray(json?.data) ? json.data : [];
        for (const r of rows) {
          const exDate = r.CashExDividendTradingDate || r.StockExDividendTradingDate;
          if (!exDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(exDate).slice(0, 10))) continue;
          const cashDiv = Number(r.CashEarningsDistribution || 0) + Number(r.CashStatutorySurplus || 0);
          const stockDiv = Number(r.StockEarningsDistribution || 0) + Number(r.StockStatutorySurplus || 0);
          actions.push({
            symbol: cleanSymbol,
            market: 'TW',
            action_type: 'DIVIDEND',
            ex_date: String(exDate).slice(0, 10),
            payment_date: r.CashDividendPaymentDate ? String(r.CashDividendPaymentDate).slice(0, 10) : null,
            cash_dividend_per_share: Number.isFinite(cashDiv) ? Number(cashDiv.toFixed(4)) : 0,
            stock_dividend_ratio: Number.isFinite(stockDiv) ? Number(stockDiv.toFixed(4)) : 0,
          });
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return 0;
    }

    if (actions.length === 0 && !signal?.aborted) {
      // 支援上市 (.TW) 與上櫃 (.TWO) 雙試探 (Spec 0239 T03)
      for (const suffix of ['.TW', '.TWO']) {
        if (signal?.aborted) break;
        try {
          const yahooActions = await fetchYahooDividendEvents(
            `${querySym}${suffix}`,
            '5y',
            'TW',
            cleanSymbol,
            fetcher,
            signal
          );
          actions.push(...yahooActions);
          if (actions.length > 0) break;
        } catch (err) {
          if (err && err.name === 'AbortError') break;
        }
      }
    }
  }

  if (actions.length === 0) return 0;

  try {
    const db = initSqliteLakehouseDb(customDbPath);
    const stmt = db.prepare(`
      INSERT INTO corporate_action_calendar (
        symbol, market, action_type, ex_date, payment_date, cash_dividend_per_share, stock_dividend_ratio, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(symbol, action_type, ex_date) DO UPDATE SET
        payment_date = COALESCE(excluded.payment_date, corporate_action_calendar.payment_date),
        cash_dividend_per_share = COALESCE(excluded.cash_dividend_per_share, corporate_action_calendar.cash_dividend_per_share),
        stock_dividend_ratio = COALESCE(excluded.stock_dividend_ratio, corporate_action_calendar.stock_dividend_ratio),
        updated_at = excluded.updated_at
    `);
    const now = Date.now();
    db.exec('BEGIN TRANSACTION;');
    try {
      for (const a of actions) {
        stmt.run(a.symbol, a.market, a.action_type, a.ex_date, a.payment_date, a.cash_dividend_per_share, a.stock_dividend_ratio, now);
      }
      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    }
    return actions.length;
  } catch {
    return 0;
  }
}

/**
 * 觸發單一標的 TDCC / 月營收 / 歷史除權息 / 美股基本面按需補齊 (Spec 0239 T05 & Spec 0240 T04/T06)
 * - 成功入庫採 5 分鐘冷卻；全失敗或無新增僅採 15 秒短退避，絕不鎖死 5 分鐘。
 */
async function runOnDemandSymbolBackfill(
  symbol,
  { needTdcc, needRevenue, needDividend, needUsFundamentals, needTwEtfMeta, customDbPath, signal }
) {
  const now = Date.now();
  const prevState = onDemandBackfillCooldown.get(symbol);
  const lastAt = prevState?.at || 0;
  const cooldownMs =
    prevState?.succeeded === false
      ? ON_DEMAND_FAILURE_COOLDOWN_MS
      : ON_DEMAND_COOLDOWN_MS;
  if (onDemandBackfillInFlight.has(symbol) || now - lastAt < cooldownMs) {
    return { skipped: true, succeeded: false };
  }

  onDemandBackfillInFlight.add(symbol);

  let anyFulfilledWithData = false;
  try {
    const tasks = [];
    if (needTdcc && !signal?.aborted) {
      const { backfillSymbolTdccHistory } = require('./ingest-tw-tdcc.cjs');
      tasks.push(backfillSymbolTdccHistory(symbol, 12, customDbPath, globalThis.fetch, signal));
    }
    if (needRevenue && !signal?.aborted) {
      const { backfillSymbolMonthlyRevenue } = require('./ingest-tw-monthly-revenue.cjs');
      tasks.push(backfillSymbolMonthlyRevenue(symbol, 12, customDbPath, globalThis.fetch, signal));
    }
    if (needDividend && !signal?.aborted) {
      tasks.push(backfillSymbolDividendsFromRemote(symbol, customDbPath, globalThis.fetch, signal));
    }
    if (needUsFundamentals && !signal?.aborted) {
      const db = initSqliteLakehouseDb(customDbPath);
      tasks.push(getOrFetchUsFundamentals(db, symbol, { includeDividends: true, signal }));
    }
    if (needTwEtfMeta && !signal?.aborted) {
      const { getOrFetchTwEtfMeta } = require('./ingest-tw-etf-meta.cjs');
      const db = initSqliteLakehouseDb(customDbPath);
      tasks.push(getOrFetchTwEtfMeta(db, symbol, { signal }));
    }
    const results = await Promise.allSettled(tasks);
    anyFulfilledWithData = results.some(
      (r) => r.status === 'fulfilled' && r.value !== null && r.value !== 0 && r.value !== false
    );
    onDemandBackfillCooldown.set(symbol, { at: Date.now(), succeeded: anyFulfilledWithData });
    return { skipped: false, succeeded: anyFulfilledWithData };
  } catch {
    onDemandBackfillCooldown.set(symbol, { at: Date.now(), succeeded: false });
    return { skipped: false, succeeded: false };
  } finally {
    onDemandBackfillInFlight.delete(symbol);
  }
}

/**
 * 批次針對在席持倉美股按需同步近 2 年真實現金股利至 corporate_action_calendar (Spec 0249 T07)
 */
async function backfillUsHoldingsDividends(
  symbols = [],
  customDbPath,
  fetcher = globalThis.fetch,
  signal = undefined
) {
  const uniqueUs = Array.from(
    new Set(
      (symbols || [])
        .map((s) => String(s || '').trim().toUpperCase())
        .filter((s) => isUsMarketSymbol(s))
    )
  );
  let totalSaved = 0;
  const perSymbol = {};
  for (const sym of uniqueUs) {
    if (signal?.aborted) break;
    const saved = await backfillSymbolDividendsFromRemote(sym, customDbPath, fetcher, signal);
    perSymbol[sym] = saved;
    totalSaved += saved;
  }
  return { totalSaved, perSymbol, syncedSymbols: uniqueUs };
}

/**
 * 批次查詢 SQLite corporate_action_calendar 之 TTM (近 12 個月) 真實每股配息與慣性月份 (Spec 0249 T07)
 * 嚴守 Causal Horizon Wall (ex_date <= todayStr)，不允許未來未到期公告倒灌歷史 TTM。
 */
function queryTtmDividendProfiles(symbols = [], customDbPath, todayStr) {
  const cleanSymbols = Array.from(
    new Set((symbols || []).map((s) => String(s || '').trim().toUpperCase()).filter(Boolean))
  );
  if (cleanSymbols.length === 0) return {};

  const effectiveToday =
    typeof todayStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(todayStr)
      ? todayStr
      : new Date().toISOString().slice(0, 10);
  const cutoffStr = new Date(Date.parse(`${effectiveToday}T00:00:00Z`) - 365 * 86400000)
    .toISOString()
    .slice(0, 10);

  const db = initSqliteLakehouseDb(customDbPath);
  const placeholders = cleanSymbols.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT symbol, ex_date, payment_date, cash_dividend_per_share
       FROM corporate_action_calendar
       WHERE symbol IN (${placeholders})
         AND action_type = 'DIVIDEND'
         AND ex_date <= ?
         AND ex_date >= ?
         AND cash_dividend_per_share > 0
       ORDER BY ex_date ASC`
    )
    .all(...cleanSymbols, effectiveToday, cutoffStr);

  const grouped = {};
  for (const row of rows) {
    const sym = String(row.symbol || '').toUpperCase();
    const dateForMonth = row.payment_date || row.ex_date;
    if (!dateForMonth || dateForMonth.length < 7) continue;
    const monthNum = parseInt(dateForMonth.slice(5, 7), 10);
    if (monthNum < 1 || monthNum > 12) continue;

    if (!grouped[sym]) grouped[sym] = { months: new Set(), annualPerShare: 0 };
    grouped[sym].months.add(monthNum);
    grouped[sym].annualPerShare += Number(row.cash_dividend_per_share) || 0;
  }

  const profiles = {};
  for (const [sym, data] of Object.entries(grouped)) {
    if (data.annualPerShare > 0 && data.months.size > 0) {
      profiles[sym] = {
        payoutMonths: Array.from(data.months).sort((a, b) => a - b),
        annualPerShareDividend: Number(data.annualPerShare.toFixed(4)),
        source: 'LAKEHOUSE_TTM',
      };
    }
  }
  return profiles;
}

/**
 * 手動觸發單一標的 TDCC 集保歷史補齊 (Spec 0254 T1)
 * 維持 onDemandBackfillInFlight 並發互斥鎖，但允許使用者顯式點擊「立即補齊」時繞過冷卻立即執行。
 */
async function triggerManualTdccBackfill(
  symbol,
  { customDbPath, signal, weeks = 12, backfillFn } = {}
) {
  const cleanSym = String(symbol || '').trim().toUpperCase();
  if (!cleanSym || isUsMarketSymbol(cleanSym)) {
    return { savedCount: 0, skipped: true, rateLimited: false, inFlight: false };
  }
  if (onDemandBackfillInFlight.has(cleanSym)) {
    return { savedCount: 0, skipped: true, rateLimited: false, inFlight: true };
  }

  onDemandBackfillInFlight.add(cleanSym);
  try {
    const runner = backfillFn || require('./ingest-tw-tdcc.cjs').backfillSymbolTdccHistory;
    const res = await runner(cleanSym, weeks, customDbPath, globalThis.fetch, signal);
    const savedCount = Number(res?.savedCount || 0);
    const rateLimited = Boolean(res?.rateLimited);
    const skipped = Boolean(res?.skipped);
    onDemandBackfillCooldown.set(cleanSym, {
      at: Date.now(),
      succeeded: savedCount > 0 || skipped,
    });
    return { savedCount, skipped, rateLimited, inFlight: false };
  } catch {
    onDemandBackfillCooldown.set(cleanSym, { at: Date.now(), succeeded: false });
    return { savedCount: 0, skipped: false, rateLimited: false, inFlight: false };
  } finally {
    onDemandBackfillInFlight.delete(cleanSym);
  }
}

module.exports = {
  ON_DEMAND_COOLDOWN_MS,
  ON_DEMAND_FAILURE_COOLDOWN_MS,
  ON_DEMAND_TIMEOUT_MS,
  ON_DEMAND_BG_MAX_MS,
  isUsMarketSymbol,
  isOnDemandBackfillInFlight,
  clearOnDemandBackfillState,
  runWithAbortTimeout,
  runWithNonBlockingTimeout,
  backfillSymbolDividendsFromRemote,
  backfillUsHoldingsDividends,
  queryTtmDividendProfiles,
  runOnDemandSymbolBackfill,
  triggerManualTdccBackfill,
};
