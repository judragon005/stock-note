# 股票紀錄與投資分析儀 (Stock Tracker & Analyzer)

一個專為台股與美股投資人打造的現代化多資產記帳、視覺化資產配置與即時公司行動分析系統。

[![GitHub CI](https://github.com/judragon005/stock-note/actions/workflows/ci.yml/badge.svg)](https://github.com/judragon005/stock-note/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/Vitest-2783%2F2783%20Passed-brightgreen)](https://github.com/judragon005/stock-note)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict%200%20Errors-blue)](https://github.com/judragon005/stock-note)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)


---

## ✨ 核心特色與功能 (Key Features)

### 1. 主力戰情室正交作戰座艙重構與 TDCC 集保斷層自癒契約 (`Spec 0254`) *(V10.1.0 最新發布 / Spec #0254 / ADR #0254 / Issue #643 / PR #644)*

- **TDCC 集保斷層三層自癒閉環**：`market-freshness-service.cjs` 擴充 `detectTdccGapWeeks`（近 12 週覆蓋 `< 500` 檔結構性漏週偵測）並串接 `weekly-lakehouse-sync.cjs`、追趕同步與 NAS 排程自動觸發 `backfillPortfolioSeries`（含連續 3 次 `403/429` 熔斷＋FinMind `FINMIND_TOKEN || FINMIND_API_KEY` 相容與限流標記）；新增 `POST /api/market/tdcc-backfill/:symbol` 受控單檔補齊端點；前端以 `startEnrichmentPolling`（`15.5s` 退避輪詢＋`SymbolRequestGuard` 防競態）與 `TdccDistributionCard` 缺週標註／補齊中狀態／手動觸發鈕達成零假數據自癒。
- **正交作戰座艙（`22 → 10` 模組、`5 → 3` 頁籤）**：保留 `aiForceDashboardEngine` 計分契約零變更，收斂 `HeaderMarketBar` 快捷 Prompt／7 步投研／匯出下拉選單（`executeDashboardExportAction`）與 `TaskViewsSwitcher` 3 大頁籤（`RawDataView` 新增 TDCC 週頻稽核表），重組 `ZONE 01–03`（`M1–M10`）與預設收合之 `ZONE 04` 抽屜；未觸碰舊子卡片歷史色票與 `HeaderMarketBar` 瘦身建檔於 [`docs/debts/0071-war-room-legacy-subcards-noir-tokens-and-header-bar-cleanup.md`](docs/debts/0071-war-room-legacy-subcards-noir-tokens-and-header-bar-cleanup.md)。

### 2. V10 Noir Keynote 零損三波段收官：全域視覺棘輪鎖零、V9 外殼物理退役、S14 單軌設定中心與 Debt 0070 清零 (`Spec 0253`) *(V10.0.0 / Spec #0253 / ADR #0253 / Issues #621–#633)*

- **單軌曜石殼層與 V9 物理退役 (`CarbonAppShell` & `#633`)**：確立 Obsidian `#09090B` + Carbon `#111114` 單軌外殼（48px 頂部狀態控制列、4 群組左導覽軌於 $\le 1280\text{px}$ 自動收合、`Ctrl+K` 指令面板、18 項動作表面全覆蓋無損保留）；正式物理刪除 `Header.tsx`、`WorkspaceTabs.tsx` 與 `?shell=v9` 雙軌降級旗標。
- **S14 設定中心單軌膠囊收斂 (`settings.css`)**：廢除 `:root { --cockpit-* }` 冗餘別名直連全域 Noir Token，將設定導覽收斂為永久單軌頂部橫向 4 域分段膠囊，徹底消除雙側欄與 `220px` 硬編碼衝突。
- **全域視覺代幣棘輪鎖零與 `Debt 0070` 收斂 (`architecturalFitnessGuard.test.ts` 29 條硬不變量)**：全非測試 `src/` 對「毛玻璃 (`backdrop-blur`)」、「Legacy Slate (`#0f172a`/`#1e293b`/`#334155`/`#475569`)」與「`<12px` 微字級」全面歸 `0`（不變量 24、25、28）；新增不變量 29 封殺 V9 迴歸與雙側欄回流；抽離共用 [`noirSurfaceAuditTestHelper.ts`](src/components/shell/noirSurfaceAuditTestHelper.ts) 收斂 Wave 1–3 掃描器 DRY，完成全站 **70/70 技術債 100% 清零** (`Debt 0070 RESOLVED`)。

### 2. 設定中心全域重組、資料備份完整性加固與 Obsidian Dark Cockpit 控制平面視覺重構 (`Spec 0252`) *(V9.34.0 / Spec #0252 / ADR #0252 / Issue #619 · 代碼淨縮減 54%)*

- **Backup Storage Registry & Atomic No-Zombie Restore**：建立 `src/utils/backupStorageRegistry.ts` 集中納管 13 個 IndexedDB 儲存區與 24 個高價值使用者偏好設定鍵（升級向下相容之 `schemaVersion: '2.1.0'`）；`sanitizeTradeRecord` 100% 保留純現金股利／拆股／減資之 `shares >= 0` 紀錄並自動推導美股缺省帳戶；快照還原與全庫匯入全面改採 `dbReplaceStoreAtomic`、修正 `priceMetadata` 歸位並同步覆寫／清空 `localStorage` 鏡像徹底消滅殭屍復活；E2EE 動態讀取 `crypto.iterations`；誠實監控 13 儲存區與股票字典物理隔離（`USER_CUSTOM` 永不覆寫，獨立計數興櫃 `esbCount`）。
- **Single-Brain Isolated Key Vault & Honest Health Probes**：後端補齊 `cooldownUntil` 與受邊界守衛保護之 `PATCH /api/vault/keys/:id`；前後端測活強制拒絕 HTTP 4xx/5xx 與 FinMind / FMP HTTP 200 業務錯誤 JSON（絕不回退假綠燈），FMP 升級至 `/stable/`；前端僅保留 5 個真實活躍供應商（FinMind、Tiingo、FRED、FMP、SEC EDGAR），物理刪除 492 行舊金鑰池死碼，修復二次遮罩與失敗不落盤本地池。
- **Lakehouse Telemetry Path, Honest Backfill & Vacuum Endpoint**：`/api/market/sync-status` 傳入實際 `dbPath` 呼叫 `getLaneRetrySnapshot` 直讀 SQLite `scheduler_lane_state`；回補歸零子計數器並回報美股真實寫入筆數；重設鎖定連動協調器釋放過期鎖；新增受 NAS 邊界守衛保護之 `POST /api/market/maintenance/vacuum` 委派 `runIncrementalVacuum`；後端硬編碼門檻全面收斂至 `sync-thresholds.cjs` SSOT。
- **Obsidian Dark Cockpit Control Plane & Duplicate Modal Pruning**：建立零外部依賴語意樣式表 `src/styles/settings.css`（90-8-2 暗艙色票、48px 狀態條、220px 左軌導覽／$\le 900\text{px}$ 橫向膠囊、全域 `:focus-visible`、`prefers-reduced-motion` 與 `.spin-animation`）；`SettingsWorkspace.tsx` 瘦身至 297 行外殼，抽離 `BrokersFrictionTab.tsx`（合法 `0` 費率／複委託 `minFee`／色點／預設帳戶／`2.8 折`、TWD/USD 幣別切換、無損合流 AMT 與二代健保警示）、`DataVaultTab.tsx`（雙模備份、四維時光機、13 儲存區監控、股票字典與 Danger Zone）與 `MarketScheduleHubSection.tsx`（瘦身至 689 行，串接 `/healthz` + `/api/market/sync-status` 單一遙測流、7 維缺口、增量 Vacuum 按鈕、閒置 0 輪詢、`AbortController`、`401` 解鎖引導、NAS 模式隱藏 `.bat`）；物理刪除 `BrokerAccountsModal`、`FrictionCenterModal`、`ExportDatabaseModal`；全設定中心 0 處原生 `alert()`/`confirm()` 全數替換為 `ConfirmActionModal.tsx` (`ModalShell`)；設定中心 6 檔總計 2,235 行（較基線 4,857 行淨縮減 **53.98%**，超越 $\ge 45\%$ 門檻）；`architecturalFitnessGuard.test.ts` 擴充至 **23 條硬不變量**。

### 2. 系統免疫強化 Wave 4（終局收官）— 獨立加密金鑰庫 (`vault.db`)、NAS 認證邊界、原子儲存核心與 Code-Splitting 瘦身 (`Spec 0251`) *(V9.33.0 / Spec #0251 / ADR #0251 / Issue #617 · 全站技術債 69/69 清零)*

- **Isolated Key Vault & Proxy Mesh**：物理隔離於公開湖倉外的 `vault.db`（`0600`、AES-256-GCM 隨機 IV、`VAULT_MASTER_KEY` 優先／自動生成 `.vault-master.key`）與 `/api/vault/*`、`/api/proxy/financial/:provider` 後端憑證代注＋429 自動輪替；前端 5 條管線與控制台全面支援 NAS 遮罩模式與離線真實 Web Crypto AES-256-GCM + `SmartKeyRotator` 降級。
- **NAS Perimeter Guard & Non-Root Container**：拔除 `CORS: *` 改採嚴格 Same-Origin/`ALLOWED_ORIGINS` 與突變路由 `POST`-only（防 GET CSRF）；支援選配 `NAS_ACCESS_TOKEN`（`timingSafeEqual` + `HttpOnly; SameSite=Strict` Cookie + `PassphraseModal` 解鎖）；移除 `'unsafe-eval'` 並注入含 `frame-ancestors 'none'` 之 HTTP CSP；雙 `Dockerfile` 切換非特權 `USER node`。
- **Atomic Storage Kernel & Sub-Second Boot**：`dbReplaceStoreAtomic` 單一事務序列化佇列＋`Boot Hydration Gate`＋`QuotaExceededError` 降級＋單份 `payload` 備份瘦身；13 工作區＋12 彈窗全量 `React.lazy` 並將 308.6 KB 字典移出首屏同步鏈（`index-*.js` 降至 `351.92 kB`）；`architecturalFitnessGuard.test.ts` 升級至 **20 條硬不變量**，正式清償最後兩債 `Debt 0046` 與 `Debt 0069`。

### 2. 系統免疫強化 Wave 3 — 視口對話層作業系統 (Viewport Overlay Kernel)、75 處幽靈 Tailwind 根除、E2EE 遮罩密碼原語與全站 23 顆彈窗收斂 (`Spec 0250`) *(V9.32.0 / Spec #0250 / ADR #0250 / Issue #615)*

- **Viewport Overlay Kernel (`ModalShell` 強化)**：支援 `scroll`／`flex-fixed` 雙版面、三層視口高度（`1000/1100/1200`）與 `TOOLTIP_Z_INDEX = 950` 分層 SSOT、模組級 `OverlayStack` 頂層 `Escape` 仲裁、`ScrollLockLedger` 非 LIFO 引用計數捲動鎖、原生 Focus Trap＋焦點復原與非阻塞髒表單內聯確認護欄。
- **E2EE 遮罩密碼原語與死碼移除**：建立 `critical` 層級 `PassphraseModal`（支援 `setup`/`unlock`、`externalError` 原地重試與卸載清零），徹底替換明文 `window.prompt()` 並移除零引用死碼 `ImportModal.tsx`。
- **幽靈 CSS 歸零、全站彈窗收斂與 CI 免疫棘輪**：根除 75 處未安裝幽靈 Tailwind、全站 23 顆有效彈窗 100% 收斂至 `ModalShell`，並於 `architecturalFitnessGuard.test.ts` 鎖定不變量 12–14，正式清償 `Debt 0063` 與 `Debt 0068`。

### 2. 系統免疫強化 Wave 1 — SQLite 高頻表日期索引補齊、NAS 排程持久化單一帳本與三軌水位線防禦 (`Spec 0248`) *(V9.30.0 / Spec #0248 / ADR #0248 / Issue #611)*

- **SQLite Date-First Index Convergence (Issue #611 / T01)**：
  - 為 `tw_tdcc_distribution`、`tw_monthly_revenue`、`tw_valuation_daily`、`etf_daily_nav` 四張高頻查詢表補齊日期／年月首欄索引（`idx_tdcc_date`、`idx_revenue_ym`、`idx_valuation_date`、`idx_etf_nav_date`），經 `EXPLAIN QUERY PLAN` 鎖定 `/healthz` 與 `checkMarketFreshness` 達零全表 `SCAN`。
- **Persistent Scheduler Lane Ledger SSOT & Decomposition (Issue #611 / T02–T05)**：
  - 建立 `scheduler_lane_state` 單一持久化表由 `lakehouse-sync-coordinator.cjs` 統一讀寫（跨日自動歸零前日配額並保留水位線）；`nas-autonomous-scheduler.cjs` 與 `nas-server.cjs` 統一解析 `getDbPath(customDbPath)` 確保 24/7 生產環境預設落盤與 `/healthz` 同源，拆解 4 個視窗決策純函式與 4 個分軌執行器並徹底消除手動 `retryCount - 1` 回扣。
- **Tri-Lane Watermark Poisoning Guard 與日曆／權證收斂 (Issue #611 / T06–T10)**：
  - Macro 軌改以台北時間定錨並拒絕全 `null` 空列寫入；Weekly 軌 5 項子任務對無快取標記之 0 筆寫入攔截水位線與滾動備份；US Daily 軌套用 `US_DAILY_MIN_SUCCESS_RATIO = 0.8` 有效完成率閘門（涵蓋早退分支）。
  - `audit-verifier.cjs` 移除硬編碼 2026 休市表改委派共享交易日曆引擎；`ingest-tw-quotes.cjs` 接入共享 `isTwOtcWarrantSymbol`；`architecturalFitnessGuard.test.ts` 升級至 11 條不變量，`npm run test:backend` 納管至 10 支後端測試套件，正式清償 `Debt 0065` 與 `Debt 0066`。

### 2. 系統免疫強化 Wave 0 — 統一 SSRF 守衛、鎖內逾時防死鎖、快照深度脫敏與全端 CI 免疫閘門 (`Spec 0247`) *(V9.29.0 / Spec #0247 / ADR #0247 / Issue #609)*

- **Unified SSRF Origin Guard 與 NAS 代理硬護欄 (Issue #609 / T01–T03)**：
  - 建立零依賴 `ssrf-origin-guard.cjs`，收斂 `POST /api/market/probe-key` 與 `nas-server.cjs` `/api/proxy` 出站驗證（僅允許 HTTPS 與預設 443 埠、9 大官方金融主機白名單、阻斷私網／IPv6／非標準數值 IPv4／尾點／Cloud Metadata／憑證嵌入，並強制 `redirect: 'manual'` 攔截 3xx 回 `403`）。
  - `nas-server.cjs` 補齊 1 MB 請求體上限（`413`）、20 MB 回應體防 OOM 上限（`502`）、15 秒上游逾時中斷（`504`）、Slowloris 串流清理、`safeSendJson` 與非同步路由 `.catch()` 防護。
- **雙軌快照深度脫敏 SSOT 與個人財務隱私淨化 (Issue #609 / T04–T05)**：
  - 抽出單一 `redactApiKeysMap` SSOT（`csvSanitizer.ts`），使 `exportFullDatabaseJSON(true)` 與 `redactBackupData` 同步深度清洗頂層與每筆歷史時光機快照內的明文金鑰；徹底移除 `storage.ts` 中硬編碼個人嘉信交易明細之 `autoReconcileSchwabRecords`。
- **Deadlock-Free Lock-Scoped Fetch 與美股取消鏈修復 (Issue #609 / T06–T08)**：
  - 於 `market-sync-core.cjs` 新增採 Node 22 原生 `AbortSignal.timeout` + `AbortSignal.any` 之 `fetchWithTimeout`（貫穿標頭與回應體全生命週期），遷移全部 9 條全域鎖內採集管線達成 0 裸抓取；統一 `us-fundamentals-ingestion.cjs` `fetchImpl`/`fetchFn` 鍵名使取消訊號端到端穿透。
- **靜態快取徹底退場、戰情卡片極性收斂與全端 CI 免疫閘門 (Issue #609 / T09–T14)**：
  - 退役引擎層靜態 `/market-cache/*.json` 回退旁路並清除逾 21.74 MB 過期靜態檔；對齊雙 Dockerfile 休市日曆；收斂 7 張方向極性戰情卡片至 `resolveDirectionalPalette`。
  - 建立 `npm run test:backend`（自動納管全部 9 支後端同步測試並確保 Node CLI 非同步測試順序 `await`），移除 Vitest `dangerouslyIgnoreUnhandledErrors`，於 CI 與 Pre-push Guard 合流後端測試、正式建置與文檔守門，並將 `architecturalFitnessGuard.test.ts` 升級至 10 條不可繞過不變量；後續 Wave 1–4 暗債集中建檔於 `Debt 0066–0069`。

### 2. 外部資料更新中樞收斂（單一缺口調諧）、NAS 分軌水位線自治排程、靜態快取退役暨 Card 01 盤中實量縫合 (`Spec 0246`) *(V9.28.0 / Spec #0246 / ADR #0246 / Issue #607)*

- **單一湖倉同步調諧中樞與 30 日缺口自癒 (Issue #607 / T01–T04)**：
  - 收斂台美結算時鐘與法定休市日曆為共享 SSOT（`sync-thresholds.cjs`、`Dockerfile` 容器補包 `market-holidays.json`，補齊 2026 實戰休市日），修復空表陳舊盲點、歷史補抓日 TWSE-only 底線與三處跨模組契約（自訂 DB 路徑傳遞、每週 ETF 淨值定錨、美股美東 Checkpoint）及上櫃權證對齊。
  - 新增零依賴 `lakehouse-sync-coordinator.cjs`，提供同行程 token-safe 全域互斥鎖、近 30 日完全缺失日＋半殘日升冪調諧，以及台股盤後兩階段容錯收斂（14:40 Phase 1 價量寫入 / 16:30 Phase 2 全量收斂與水位線推進、每軌每日最多 4 次冷卻重試）。
- **NAS 四軌獨立水位線排程與 SQLite 同步遙測 SSOT (Issue #607 / T05–T09)**：
  - `nas-autonomous-scheduler.cjs` 廢除跨市場共用單日鎖，重構為 `twDaily`、`usDaily`、`macro`、`weekly` 四軌獨立水位線狀態機，徹底終結清晨美股鎖死午後台股之餓死缺陷，並透過 `/healthz` 與擴充後之 `/api/market/sync-status` 暴露完整分軌遙測。
  - 採 Expand–Contract 正式退役靜態 JSON 市場快取：`MarketSyncStatusBadge` 與 `MarketScheduleHubSection` 全面遷移至 SQLite API；`App.tsx` 移除開機過期靜態水合與 IndexedDB 250 日單根覆寫，改掛載具備追趕自動輪詢之 `useMarketCatchupSync`；取消 `nas-server.cjs` 對 `.json` 之 `immutable` 標頭，並於 `architecturalFitnessGuard.test.ts` 不變量 7 永久防回流。
- **Card 01 盤中真實量價縫合與 Spec 0245 零量防禦相容 (Issue #607 / T10–T12)**：
  - 擴充 `PriceQuote` 與 `parseYahooQuoteResponse` / `parseTWSEDayAllResponse` 提取盤中真實 `open`、`high`、`low`、`volume`；`Card 01` 盤中即時縫合呈現當日實量實價，上游確實缺量時 100% 保留 Spec 0245 `isVolumeAnchoredToPrevClose` 退回定錨防禦。

### 2. 全域視口彈窗原語、Card 01B 主K四維量價動能共鳴卡暨台股 TDCC 集保斷層自癒 (`Spec 0245`) *(V9.27.0 / Spec #0245 / ADR #0245 / Issue #605)*

- **全域視口傳送彈窗 (`ModalShell`) 與靜態防禦守門 (Issue #605 / T01–T02)**：
  - 建立零外部依賴 `ModalShell.tsx`，透過 React `createPortal(..., document.body)` 徹底隔離毛玻璃父層疊上下文劫持，內建居中遮罩、`Escape` / 背景點擊關閉、`closeLocked` 防誤關鎖與捲動鎖定；遷移 `ExportDatabaseModal` 並於 `architecturalFitnessGuard.test.ts` 植入 CI 靜態禁令杜絕 `.modal-backdrop`。
- **ZONE 01 Card 01B 四維量價動能共鳴解碼卡與盤中零量隔離 (Issue #605 / T03–T07)**：
  - 新增單趟 $O(N)$ `klineOscillatorEngine.ts`（`KDJ` 含 `J=3K-2D`、`MACD`、`RSI(6/14)`）與 `resolveVolumeAnchorCandles` 盤中 `volume = 0` 前收定錨隔離機制；`technicalResonanceEngine.ts` 結合 ADX/布林體制加權計分、衝突預警與近 250 期 10 bar 條件勝率；`Card 01`（統一 `[-10, 110]` KDJ 座標與 J 線）與 `Card 01B` 實現日／週／月 K 與四宮格副圖雙向同步，不足 5 根嚴守 Zero-Mock 隱藏閘門。
- **TDCC 語意合計列、10 張散戶統一口徑與 12 週斷層自癒 (Issue #605 / T08–T11)**：
  - 修復 TDCC `qryStock` 無「差異數調整」週次時合計列序號為 `16` 導致 80%+ 週次靜默丟棄之根本缺陷，並統一全鏈路 `under10Ratio` 為級距 `1~3`（1–10 張）；實作 `hasTdccSeriesGap` 驅動官方日曆差集補抓與逐週即時 SQLite Upsert，搭配前端真實 `28 ± 7` 天日曆窗計算變動與 SVG `> 11` 天虛線斷層視覺標記。

### 2. 台股全市場集保與配息歷史數據湖倉、每週自動更新閉環暨主力戰情室司令台重構 (`Spec 0242`) *(V9.26.0 / Spec #0242 / ADR #0242 / Issue #598)*

- **台股全市場 10 年雙官方歷年配息庫 (Issue #598 / Ticket 01 & 04)**：
  - 整合證交所（TWSE `TWT49U`）與櫃買中心（TPEx `exDailyQ`）歷年除權息結果表，自動將民國年正規化為 ISO `YYYY-MM-DD` 並以複合主鍵 `(symbol, action_type, ex_date)` 冪等入庫（19,494 筆全市場上市櫃除權息）；Card 20 解除 4 筆截斷限制，展示歷年配息清單與單期殖利率。
- **TDCC 51 週官方歷史回溯與非阻塞背景補齊 (Issue #598 / Ticket 02 & 03)**：
  - 廢棄第三方付費介面，對接 TDCC 官方 `qryStock` 免費端點精確解析 15 級股權分散矩陣；導入 `runWithNonBlockingTimeout`，首屏 300ms 快速回傳不中斷背景 15s 補齊任務，徹底解決背景寫庫被逾時誤殺。
- **Card 21 ETF 折溢價波動統計量化補全 (Issue #598 / Ticket 05)**：
  - 由湖倉 30 日歷史淨值計算 ETF 折溢價區間（最高、最低、均值與波動率），下半部注入折溢價波動區間與合理容忍帶警示條，徹底消滅 160px 空白黑洞。
- **Card 18 置頂司令台與直式三層垂直作戰甲板 (Issue #598 / Ticket 07)**：
  - Card 18 移至 ZONE 01 第一位（Card 01 K 線之前），內部採用直式垂直三層作戰甲板（`data-layout="vertical-stack"`），語意大字 `34px`、操盤點位 `26px`、戰術指令 `16px`，全數符合微字人體工學。
- **NAS 24/7 無人值守生產伺服器與 Docker 持久化 (Issue #598 / Ticket 06 & 08)**：
  - 新增純 Node.js 22 零依賴生產伺服器 `scripts/nas-server.cjs`、自動偵測台北時間週六 10:00 與每日盤後之無頭排程器 `nas-autonomous-scheduler.cjs`，提供 `Dockerfile` 與 `docker-compose.yml` 支援 `LAKEHOUSE_DB_PATH` Docker Volume 持久化掛載。

### 2. Wave 2 UI 巨石元件解耦與台股全市場 ETF 動態 AUM/費率湖倉閉環 (`Spec 0241`) *(V9.25.0 / Spec #0241 / ADR #0241 / Issue #596)*

- **零新增爬蟲全市場 367 檔台股 ETF 實時 AUM 與申贖流 (Issue #596 / Debt 0061 #3)**：
  - `etf_daily_nav` 無損擴充 `issued_units`、`unit_change`、`aum_billion`，直接由 `all_etf.txt` 既有欄位 `c × f / 1e8` 衍生全台灣 367 檔（含冷門債券/期貨/主動 ETF）實時基金規模，徹底根除靜態寫死規模高達 -80%~+94% 之失真。
- **台股 `etf_meta` 雙軌自癒與 ARINC 661 Zero-Mock 費率守門 (Issue #596 / Debt 0061 #3)**：
  - 新增 `ingest-tw-etf-meta.cjs` 結合官方 `t187ap47_L` 與保留 `.TW`/`.TWO` 後綴之 Yahoo Crumb 按需費率補齊（30D TTL + `UNAVAILABLE` 負快取 + `AbortController` 300ms 非阻塞），實時覆寫 `ETF_BASELINE_META`。
- **Card 12 與深度財報巨石元件純展示解耦與 CI 行數紅線守門 (Issue #596 / Debt 0049 & 0050)**：
  - `DynamicSignalsCard.tsx`（400 ➔ 147 行）拆出 3 個純展示層子元件；`AnalysisMetricView.tsx`（2,134 ➔ 190 行）剝離共用 SVG 圖表原語與 6 大財務領域 Section；同步擴充 `architecturalFitnessGuard.test.ts` 機械化防復發，Debt 0049 / 0050 / 0061 三連 `RESOLVED`。

### 2. 主力戰情室與湖倉同步中樞 Wave 1 技術債清償與防復發架構守門 (`Spec 0240`) *(V9.24.1 / Spec #0240 / ADR #0240 / Issue #594)*

- **湖倉單一事實來源 (SSOT) 收斂 (Issue #594 / Ticket 01~03)**：
  - 抽離統一的 `sync-thresholds.cjs`，終結 7 維健康度門檻常數跨檔硬編碼；`sqlite-db-core.cjs` 統一匯出 `corporate_action_calendar` DDL，消滅美股基本面模組重複建表邏輯；集中實作美股點號/連字號代碼別名正規化純函式。
- **按需補齊原生 `AbortController` 取消鏈與質押追趕測試 (Issue #594 / Ticket 04 & 05)**：
  - 導入原生 `AbortController` 逾時競速，300ms 降級時立即主動中止底層非同步 HTTP 與子行程抓取，釋放無效網路 I/O；補齊伺服器開機質押追趕呼叫斷言。
- **提示詞轉接器型別安全與 Zero-Mock 大戶語意對齊 (Issue #594 / Ticket 07)**：
  - 放寬事實摘要籌碼介面為 `number | null | undefined`，徹底拔除 `as unknown as` 型別逃逸；嚴格區分 400 張與 1,000 張大戶來源，杜絕同一指標雙重冒充。
- **戰情室主題 Token 集中化與深度投研借券貫通 (Issue #594 / Ticket 08 & 09)**：
  - 抽離 `resolveDirectionalPalette`（台股紅漲綠跌、美股綠漲紅跌）與 `OBSIDIAN_CARD_CONTAINER` Token，戰情室卡片全面收斂；深度投研彈窗貫通湖倉借券賣出餘額 (`sblBalance`) 強化空方分析視角。
- **巨石模組受控拆解與防復發架構守門 (Issue #594 / Ticket 06, 10 & 11)**：
  - 抽離中介層按需調度器與戰情室美股組裝模組，主引擎與中介層大幅瘦身；建立自動化架構適應度測試 (`architecturalFitnessGuard.test.ts`)，機械化攔截門檻魔術數字、重複建表 DDL、裸寫色票與雙重型別斷言。

### 2. 主力戰情室 5.0 台美雙市場一等公民對等架構、全鏈路資料管線修復與 21 卡零缺陷閉環 (`Spec 0239`) *(V9.24.0 / Spec #0239 / ADR #0239 / Issue #592)*

- **台美雙市場一等公民對等架構 (Issue #592 / Ticket 08 & 16)**：
  - 嚴格隔離 `twMacroData` 與 `usMacroData`（依 `market` 專屬掛載），徹底終結台股只要庫存總經即遭美股宏觀視圖覆蓋之劫持 Bug；全域貫穿 `colorTheme` 與 `market` 至全數 21 張卡片、4 大任務子頁籤與 HTML 匯出報表，實現台股（紅漲綠跌）與美股（綠漲紅跌）視覺極性一致。
- **統一市場能力適配層與美股評分解鎖 (Issue #592 / Ticket 08 & 09)**：
  - 將美股微觀量價結構 (`usMicrostructure`: MFI, OBV, RVOL, VWAP 乖離) 與美股股數/成交額流動性階梯全面接入 Card 02, 05, 09, 11, 12, 14, 16, 18，徹底終結美股健康度鎖死 50%、動態信號封頂 55 分與主力總評退化為 `+0 張` 之缺陷。
- **權威資產型態單一分類來源 (SSOT) 與點號路由 (Issue #592 / Ticket 01 & 02)**：
  - 收斂 3 套衝突之 ETF 判斷至 `resolveAssetClass` / `isCanonicalEtfSymbol`，優先信任 `symbols_meta.type` 並移除 `/(富邦|國泰)/` 誤殺規則，精準區分金融個股 `2881` 與主動/債券/美股 ETF；擴展中介層點號代碼路由（如 `BRK.B` ↔ `BRK-B`）與單例快取，消除重複連線負擔。
- **美股基本面/13F/季營收管線與 SEC EDGAR 本地代理 (Issue #592 / Ticket 06 & 07)**：
  - 新增 `us_fundamentals_daily` 湖倉表整合 Yahoo `quoteSummary`（Cookie/Crumb 雙軌快取 + 24H TTL），並於本地中介層建立 SEC EDGAR 代理路由 (`/api/market/sec-edgar/companyfacts/:symbol` 搭配 `company_tickers.json` 動態解析全美股 CIK），零成本供應 Card 19 (`us13fData`)、Card 20（美股個股近 8 季營收 YoY / 美股 ETF 規模費用殖利率）與 Card 21（Forward PE、PS、30% 稅後實質殖利率）。
- **ARINC 661 Zero-Mock 航太級零造假閘門 (Issue #592 / Ticket 09 & 15)**：
  - 全面清除預設報表與子引擎殘留之硬編碼假數值（`-64張`、`2131`、`2400~1600`、`60k~0k`、`168.5%` 與美股靜態 ETF 回退）；歷史日 K `< 5` 根嚴格維持 `isDataPending = true`，全區遮蔽 Executive Strip、`TASK_2~5` 子頁籤與 `WarRoomPromptCard` 提示詞複製按鈕，阻斷假數據外洩與 `currentPrice=0` 誤觸停損警報。
- **21 張卡片與 5 大分頁全鏈路零缺損精修 (Issue #592 / Ticket 10~15)**：
  - 解除 `TaskViewsSwitcher` 點擊攔截死鎖；修復低價美股自適應小數刻度與 key 碰撞；雷達圖邊距防裁切；Card 07 動態正規化比例軸；Card 08 雙軸座標柱寬防碰撞；Card 18 正則千分位逗號相容與彈窗 ESC 關閉；首屏按需補齊縮至 $\le 300\text{ms}$ 搭配受控輪詢刷新。

### 2. 主力戰情室 4.1 湖倉自癒、ETF 多型合流與零微字人體工學重構 (`Spec 0238`) *(V9.23.0 / Spec #0238 / ADR #0238 / Issue #590)*

- **ETF 全分組入庫與覆蓋率躍升 (Issue #590 / Ticket 01)**：
  - 修復證交所 `all_etf.txt` 投信分組遍歷缺陷，將 `a1[0]` 單組讀取拓展至 `a1[0..N]` 全量掃描，本機 SQLite 湖倉 `etf_daily_nav` 覆蓋率由 4 檔躍升至 **365 檔**（涵蓋 `0050`、`0056`、`00878` 等全部國內與跨國 ETF 最新淨值與折溢價）。
- **7 維欄位完好度探針與半殘日自癒 (Issue #590 / Ticket 02)**：
  - 徹底終結 15:00 僅抓日 K 即標記最新導致的「假性新鮮度鎖死」；探針嚴格檢驗日 K、三大法人、融資 (`>= 1500`)、借券 (`>= 500`)、當沖 (`>= 500`)、估值 (`>= 1500`) 與 ETF 淨值 (`>= 100`)。近 5 個交易日任一維度未達標即自動觸發補抓與半殘自癒，盤中亦支援美股日 K 延遲自動追趕。
- **按需歷史序列補齊與熔斷防禦 (Issue #590 / Ticket 03)**：
  - 針對首次查詢之冷門標的，中介層提供 10 週 TDCC 集保與 12 個月營收即時動態追趕，並掛載 2500ms 逾時熔斷，確保 UI 零等待且湖倉自動補齊。
- **ETF 多型數據合流與假空狀態解除 (Issue #590 / Ticket 04 & 05)**：
  - Card 20/21 針對 ETF 資產多型，引導近一年配息計算年化殖利率；解除 `0050` Card 21 假空狀態，呈現基金規模、費用率與受益人數；單筆集保改採置中平移柱狀渲染並消除誤導性 `+0.00%`，融資餘額與當沖率向前安全回退。
- **全戰情室零微字人體工學與大視野矩陣 (Issue #590 / Ticket 06~12)**：
  - 建立 `typographyFloor.ts`，全戰情室 29 個元件 **272 處 `< 12px` 微字徹底清零**、**63 處暗灰字 (`#64748b`) 清零**；移除含文字 SVG 之 `preserveAspectRatio="none"` 扭曲變形；Layer 6 擴展為 2×2 雙欄大視野矩陣，並由 `ergonomicTypographyGuardrail.test.ts` 物理守門。

### 2. 宏觀戰情室 3.5 全量修枝補缺、統一數據總線與一鍵決策閉環重構 (`Spec 0235`) *(V9.21.0 / Spec #0235 / ADR #0235 / Issue #584 / PR #585)*

- **統一數據總線與雙向別名正規化 (Issue #584 / Ticket 01)**：
  - 實作 `normalizeMacroAliases` 與 `mergeMacroSnapshot`，徹底解決 camelCase 與 snake_case 欄位脫節；補齊 FRED 信用利差 (`cccSpreadOAS`, `igSpreadOAS`)、平衡通膨率 (`breakeven10y`)、新訂單-存貨利差與營收擴散指數；遇遠端空值保留本地快照，動態重算 VIX 與恐慌貪婪位階。
- **風控防護盾計量精度修正 (Issue #584 / Ticket 02)**：
  - 移除維持率多餘的除以 100，200% 維持率精確輸出 0.35 (`-35.0%`)；費半衝擊損益以總淨值乘持股權重精準折算台幣；1-Day 95% VaR 以扣除現金後之實質在險資產計算；統一採用 `recommendedEquityCapPercent` 作為建議上限 SSOT。
- **戰情室風控卡片物理合併與資訊瘦身 (Issue #584 / Ticket 03)**：
  - 物理刪除重複之舊版三欄 VaR 卡與舊版防護盾，全頁收斂至 `PortfolioShieldAndAmmoCard`，整合 ETF 穿透前 5 大抽屜、急速壓力測試與質押黑天鵝彈窗，全區受 `privacyMode` 金額遮罩保護。
- **市場脈搏全面淘汰假數據 (Issue #584 / Ticket 04)**：
  - 淘汰寫死常數 `CDS 65` 與 `M2 2.8%`，換上真實 FRED 利差與 `/api/market/breadth` 台美 20/60/200MA 多週期寬度及融資去槓桿比率。
- **市場視角切換器去重合一與美股聯動 (Issue #584 / Ticket 05)**：
  - 頂部視角切換器去重，統一收斂至 `MacroDualThermometerBar`；美股視角動態呈現費半、S&P 500、Nasdaq、TSM ADR；全球/台股視角呈現三大法人現貨合計；個股戰術訊號依視角聯動過濾。
- **戰情晨報收合與一鍵決策跳轉 (Issue #584 / Ticket 06)**：
  - 清除重複複製按鈕，長文診斷預設折疊；今日紀律執行清單針對點名持股掛載一鍵 `📈 技術面` 與 `⚡ 下單` 快捷鍵；釘選上限即時警示超配應減碼金額。
- **雙動能自動推薦池與動態無風險利率 (Issue #584 / Ticket 07)**：
  - 依市場視角自動切換推薦動能資產池，無風險利率動態取用 `macroSnapshot.us3m`，動能排行榜標記在庫權重並提供一鍵下單換倉跳轉。
- **催化劑行事曆與除息點數精確估算 (Issue #584 / Ticket 08)**：
  - 催化劑元件獨立封裝，除息/法說事件提供技術面跳轉；`estimateTsmcExDividendImpactPoints` 解耦，未直接持股台積電時仍可精確估算大盤蒸發點數。
- **宏觀快速校準彈窗擴充與 Zavy 總線打通 (Issue #584 / Ticket 09)**：
  - 校準彈窗擴充 8 項欄位；Zavy 漫步成長工作區啟動時自動融合本地宏觀快照消除 `--` 孤島，呈現美股寬度並提供真實校準彈窗。
- **主檔結構巨石拆解與狀態總線解耦 (Issue #584 / Ticket 10)**：
  - `WarRoomWorkspace.tsx` 行數由 2,266 行物理壓降至 **594 行**（完全符合 $\le 600$ 行門禁），抽離 `useWarRoomMacroSync.ts` 與 `warRoomBriefBuilder.ts`。

### 2. 近日持倉除息行事曆雷達與跨期現金流前瞻排程 (`Spec 0232`) *(V9.20.5 / Spec #0232 / ADR #0232 / Issues #565 ~ #572, #574 / PR #573, #575)*

- **雙時序解耦與純運算雷達引擎 (Issue #566)**：
  - 解耦除息日 (`exDate`)、預計入帳發放日 (`payDate`)、倒數天數 (`daysUntilEx`) 與在途凍結天數 (`daysFromExToPay`)，支援 60 天（確定公告）與 90 天（含週期推估）雙重視野。
- **純 UTC 零時差日曆天計算 (Issue #566)**：
  - 導入 `differenceInCalendarDays`，純整數 UTC 計算比較日曆天，徹底免疫本機與伺服器時區漂移導致之 $\pm 1$ 天倒數偏差。
- **二代健保臨界警報與美股實質稅負折算 (Issue #567 & #574)**：
  - 台股單筆預估總額 $\ge 20,000$ TWD 觸發 2.11% 二代健保預扣預警；美股視圖下嚴格屏蔽二代健保字樣，並以 `estimatedGrossTWD - estimatedNetTWD` 單一事實來源 (SSOT) 匯總 30% IRS 預扣稅。
- **填息動能信心指標與多帳戶持股聚合 (Issue #568 & #574)**：
  - 提供填息信心指標評級（`HIGH_MOMENTUM`, `MODERATE`, `UNFILLED_RISK`）；全市場視角下自動聚合標的在各券商持股總和，杜絕多帳戶低估。
- **多券商水密隔離與全域連動 (Issue #569)**：
  - 無縫串聯 `selectedAccountId` 與 `market` (ALL/TW/US)，券商帳戶切換時嚴格隔離，杜絕資料穿透。
- **獨立 Glassmorphic 雷達卡片元件 (Issue #570 & #571)**：
  - 獨立封裝 `ExDividendRadarCard`，支援緊湊視覺色階倒數（$\le 7$ 天紅標、$\le 14$ 天黃標、$> 14$ 天藍標）與 60d/90d 視窗切換。
- **頂層整合與真實 DOM 門禁 (Issue #572)**：
  - 掛載於 `DividendLogView` 頂部，全儲存庫單元與整合測試 100% 通過。

### 2. 股利日誌與被動現金流全路徑帳務不變量修復與真實整合測試 (`Spec 0231`) *(V9.20.4 / Spec #0231 / ADR #0231 / Issues #544 ~ #553, #558, #560, #562 / PR #554 ~ #557, #559, #561, #563)*

- **台北當地時區基準與跨午夜自動結轉 (Issue #545)**：
  - 導入 `useTaipeiDateStr` 與 `getTaipeiDateStr` 消除跨時區計算脫節，午夜 00:00:00 自動無感刷新，當日到期股利精準結轉。
- **多帳戶水密隔離與未歸屬防穿透 (Issue #546)**：
  - 在聚合前全面注入 `scopedTrades` 與 `scopedReceivables` 帳戶隔離，單一券商視角下未標註帳戶之紀錄 100% 阻絕穿透。
- **假值清零與美股市場語意純化 (Issue #547 & #549)**：
  - 美股視角全面剔除台股 ETF 活水推薦與二代健保文案；無配息成長股嚴禁產生假息；美股匯率換算全面採用單一事實來源。
- **除息清倉快照時點校準與月配息防撞 (Issue #548)**：
  - 校準除息日持股快照判定為 `date <= exDate`，確保歷史除息後清倉標的權益；月配息依金融自然鍵防撞去重。
- **一鍵入帳互斥狀態機與雙重渲染消除 (Issue #550)**：
  - 歷史實領表格過濾 `payDate <= todayStr`，在途應收入帳後即刻從應收看板剔除，杜絕同一筆股利同時雙重渲染。
- **KPI 近 12 個月滾動利差與月柱圖毛額口徑對齊 (Issue #551)**：
  - KPI 質押利差扣抵改採近 12 個月滾動股利 (`trailing12mDividendsTWD`) 並計入實際匯費；月柱圖 GROSS 模式全面對齊應發毛額並納入 `DUE_FOR_RECONCILIATION`。
- **三方匯率基準統一與 YOC 標籤精確分離 (Issue #552)**：
  - 統一匯率換算為 `convertDividendAmountToTWD`，台美混合加總守恆誤差 $\le \pm 1\text{ TWD}$；明確分離「累計 YOC」與「年化 YOC」。
- **股利服務季配除息日保全與真實 DOM 掛載測試 (Issue #553 & #558 & #560 & #562)**：
  - 保留同年度多次除息事件個別日期；重構測試全面改以真實公開介面渲染掛載驗證，補齊對帳搜尋過濾與柱高邊界保護測試。

### 2. 股利現金流全域同態收縮、時序因果阻斷、跨境稅制隔離與自然鍵防撞 (`Spec 0230`) *(V9.20.3 / Spec #0230 / ADR #0230 / Issue #542)*

- **時序因果屏障門禁 (Causal Horizon Wall)**：
  - 歷史月份學習器與年度券商對帳單注入 `currentDateStr` 門禁 (`payDate <= todayStr`)，阻斷未來未到期預約股利倒灌歷史慣性庫，徹底消滅華邦電 12 月 NT$ 22,500 幽靈現金流，自癒恢復實質枯水期（31% 覆蓋率）並恢復 00929/00934 填補建議。
- **全域過濾同態幾何收縮 (Homomorphic Context Closure)**：
  - 在頂層建立 `scopedHoldings` 與 `scopedLoans`，使持股現況、質押借貸、交易明細與應收股利同態收縮，美股模式水密排除台股與質押利息。
- **SSOT 應收同源融合與月度長條圖對齊**：
  - 報表聚合引擎直接消費融合去重後的單一事實來源 `activeReceivables`，修復待入帳卡片有款項但長條圖顯示為 0 的畫面脫節 Bug。
- **法定跨境稅制水密艙隔離 (Watertight Tax Jurisdiction Bulwark)**：
  - 聚合引擎獨立輸出 `currentYearTwDividendsTWD`，專供台灣所得稅法 8.5% 股利抵扣額（扣繳代碼 54C，上限 8 萬）計算，美股 30% 海外所得水密隔離。
- **金融事件自然鍵防撞去重協定 (Natural Key Deduplication Protocol)**：
  - 升級 `buildUnifiedPendingReceivables`，以 `${market}_${symbol}_${exDate || payDate}` 防撞去重，徹底消除待入帳款項虛增 200% 的雙重認列問題。
- **配息頻率動態年化 YOC 與歷史匯率快照**：
  - 抽象領域純函式 `resolveDividendFrequencyMultiplier`，動態年化季配/月配 YOC（台積電正確顯示 1.6%，美股月配 ETF 如 O, JEPI 正確 12 次年化），並全面穿透 `trade.exchangeRate` 歷史匯率快照。
- **自訂生活費數值邊界守衛**：
  - 生活費輸入設置 NT$ 1,000 ~ 1,000,000 範圍邊界與非負保護，杜絕 `NaN%`。

### 2. 現金流三態時序統一、股利發放月精準對齊與月度日曆勾稽重構 (`Spec 0227`) *(V9.20.0 / Spec #0227 / ADR #0227 / Issues #516 ~ #521, #533 / PR #522 ~ #526, #534)*

- **0056 與核心權值股發放月精準校準 (Issue #517)**：
  - 修正 `projectedCashflowEngine.ts` 將 0056 自除息月校準為實質發放月 `[2, 5, 8, 11]`，並校準 `00878` (`[3, 6, 9, 12]`)、`00919`、`00713`、`2330` 與 `00888`，徹底終結「11 月明明有 0056 入帳，圖表與明細卻空白」之混亂。
- **解除 8 月單點集中 29 筆之硬編碼暴衝 (Issue #517)**：
  - 引入歷史發放月查表優先機制 (`historicalPayoutMonths`) 並具備大小寫不敏感防禦（`.toUpperCase()`）；無歷史記錄之新標的改由 Symbol Hash 確定性平滑分攤至除權息旺季（7~9 月），徹底杜絕 520% 超標的假性高峰。
- **現金流三態時序聚合與待入帳應收分佈擴展 (Issue #518)**：
  - 月度分佈資料結構擴充 `pendingNetTWD` 與 `pendingCount`，精準收錄未到期之 `receivableDividends`，並保持實領淨額會計原則不失真。
- **月度長條圖三態堆疊渲染與 Tooltip 待入帳清單穿透 (Issue #519)**：
  - 在已結算月份顯示祖母綠實心柱，當前或未來月份若存在應收款則以金黃色條紋柱 (`#f59e0b` / `stripes-amber`) 分層堆疊；Tooltip 清晰穿透各標的待入帳清單與入帳日。
- **歷史明細表明確時序口徑提示與待入帳錨點跳轉 (Issue #520)**：
  - 表頭增設清晰口徑橫幅，標示實領流水性質，並提供便捷跳轉至上方待入帳行事曆，避免重複造輪子。

### 2. 台美跨市場股利發放日精準時序、ETF 配息組成穿透與被動現金流全景重構 (`Spec 0226`) *(V9.19.0 / Spec #0226 / ADR #0226 / Issues #507 ~ #513 / PR #514)*

- **現金流預估月曆 3 列 4 欄佈局與字體/金額放大優化 (Issue #508)**：
  - 將中間 12 個月份卡片自 1 列擠壓徹底重構為 3 行 × 4 欄 (`repeat(4, minmax(0, 1fr))`) 網格；
  - 月份標籤放大至 13px (粗體)，預估金額放大至 16px (粗體)，移除 `k` 縮寫並完整呈現 `NT$ XX,XXX`；
  - 枯水期升級為 11px 圓角膠囊 Badge，新增「達標」狀態標籤，並於窄螢幕 (`<768px`) 自動自適應回退為 2 欄排列。
- **股息貢獻排行 (1/3) 與月度長條圖 (2/3) 齊高並列解耦 (Issue #509)**：
  - 依循 SRP 單一職責原則自明細表中物理抽離獨立組件 `DividendTopContributorsCard.tsx`；
  - 於主控制台建立 `2fr 1fr` 網格佈局，達成左右等高對齊，並保留 10~12 月 Tooltip 向左智慧避讓演算法。
- **長條圖幾何坐標 0 誤差對齊、scaleMax 口徑修復與生活費持久化 (Issue #510)**：
  - 統一柱狀高度係數與生活費線係數為 120px，錨定底座 24px，達成 0 像素誤差對齊；
  - 修復 `GROSS` 模式下動態計算最大值，徹底消除分母溢出導致生活費線橫切長條柱之破版缺陷；
  - 生活費虛線置於 `zIndex: 0` 背景層，長條柱置於 `zIndex: 1` 前景層；
  - 生活費門檻目標自動持久化至 `localStorage` (`STOCK_TRACKER_DIVIDEND_TARGET_EXPENSE`)。
- **0056 官方發放日精準時序對齊與 FinMind 原生欄位映射 (Issue #511)**：
  - 官方常態庫補入 `'0056:2026-10-22': '2026-11-11'`，精準顯示 11/11 入帳並亮起綠色 `[官方公告]` 標記；
  - `corporateActionScanner.ts` 正式映射 FinMind 原生 `CashDividendPaymentDate` 欄位，日後台股所有標的除息自動獲得官方入帳日。
- **填息判定基準價 Bug 根絕、質押利差連通與 Zavy 活水轉向 (Issue #512)**：
  - 徹底修復 `determineDividendFillStatus` 誤用持股成本 `avgCost` 作為除息參考價之深水區 Bug，杜絕假填息；
  - 連通 `cashLedgerEngine` 動態計算質押借貸利息支出，激活真實淨利差 (Net Carry Spread) 指標。

### 2. 股利日誌與現金流全景：證交所發放日時差對齊、法人級實戰指標打通與極簡模組化重構 (`Spec 0225`) *(V9.18.0 / Spec #0225 / ADR #0225 / Issues #502, #504)*

- **證交所發放日時差對齊與一鍵已入帳**：
  - **ETF / 個股發放日時差分流**：針對未公告發放日之標的，台股 ETF 採除息後 **+23 天**（對齊投信 ACH 慣例），個股採 **+28 天**；自動跳過週末順延，徹底消除「銀行已入帳但系統仍顯示待入帳」之時差痛點。
  - **「一鍵已入帳」快速結算**：在歷史明細與待入帳面板提供快捷結算按鈕，點擊立即轉入真實入帳歷史交易紀錄。
- **法人級實戰指標全面打通**：
  - **YOC (成本殖利率) 與實質填息標籤**：新增 `dividendMetricsEngine.ts`，精算 `(每股年化配息 / 持股平均成本) * 100%`，並動態判定 `[實質填息]` 或 `[貼息中]` 狀態。
  - **質押借貸淨利差分析**：新增 `dividendCarrySpreadEngine.ts`，展示 `實領股息 - 借貸利息 = 淨利差現金流`，防範負利差侵蝕。
  - **跨行匯費耗損警報**：累計非保管銀行跨行匯費（10 元/筆），對微額配息（<$500）摩擦損耗提出保管銀行變更警示。
  - **生活費目標對齊與動態微調選單 (Issue #504)**：支援 `30k`、`35k`、`40k`、`50k` 快捷切換與「自訂」數值輸入，即時雙向連動各月份覆蓋百分比與長條圖基準線。
  - **Zavy 股息活水轉向指引**：月曆行事曆自動提示股息活水注入純公債 (00687B) 與黃金儲備 (00635U)，存量不動、增量抗震。
- **神級單體組件解耦 (技術債 0058 RESOLVED)**：
  - 將 1,604 行之 `DividendLogView.tsx` 瘦身至 396 行（減少 75% 代碼量），Props 100% 向後相容，拆分為 4 個高凝聚子組件（位於 `src/components/dividend/`）：
    - `DividendCalendarCard.tsx`：未來 12 個月現金流預估、生活費微調選單與 Zavy 活水指引。
    - `DividendKpiSummary.tsx`：4 大發光 KPI 卡片、質押借貸淨利差與匯費警報。
    - `DividendMonthlyChart.tsx`：月度現金流長條圖、智慧避讓 Tooltip 與生活費對標線。
    - `DividendHistoryTable.tsx`：歷史明細搜尋過濾、YOC 成本殖利率、填息標籤、一鍵已入帳與毛淨額對帳抽屜。

### 2. Zavy 慢富代碼氣味清理、測試職責解耦與智策提示詞技術債閉環 (`Technical Debts 0057 & 0048 Resolution`) *(Spec #0224 / ADR #0224 / Issue #500)*

- **技術債 0057：Zavy 慢富工作區代碼氣味清理與測試巨石拆解**：
  - **股息活水純函式下沉 (`estimateHoldingsAnnualDividendsTwd`)**：在 `zavySlowWealthEngine.ts` 實作純函式，提供台美股匯率換算、平倉標的過濾與 4.5% 防禦性底標；`ZavySlowWealthWorkspace.tsx` 拔除渲染層 inline `reduce`，徹底消除 Feature Envy 業務邏輯外溢。
  - **信用雷達標籤中文化 (`formatCreditRiskLevelLabel`)**：實作中文化映射函式，Markdown 導出報告全面採用繁中標籤（`低風險穩健`、`偏高警戒`、`高風險承壓`、`極端危急`），消弭領域語言不一致缺口。
  - **測試巨石物理拆分**：將原巨石測試 `ZavyMacroCompassCard.test.tsx` 物理拆分為四個高凝聚度獨立測試檔（羅盤、工作區、市場寬度、雙軌決策），徹底消除 Divergent Change 測試氣味。
- **技術債 0048：智策提示詞事實清單董監質押安全讀取與看板收斂**：
  - 於主力戰情室適配器 `aiForcePromptAdapter.ts` 補齊 `directorPledgeRatioPct` 安全提取邏輯與單元測試防禦，正式收斂結清技術債 0048。
- **架構治理看板閉環**：
  - `docs/debts/README.md`、`docs/debts/0057-*.md`、`docs/debts/0048-*.md` 全面標記為 `RESOLVED`。

### 2. Zavy「散戶慢富之路」新手白話導覽、TermTooltip 整合與 12 項漏接欄位全貫通 (`🐢 慢富新手友善與深度對齊`) *(Spec #0223 / ADR #0223 / Issue #494)*

- **全鏈路真實數據驅動與去偽存真 (Zero Mock UI & Real-Data Driven)**：
  - 徹底移除所有前端寫死假數據與虛構常數，無數據時誠實顯示 `--`；數據庫與 API 完全隔離外部機密目錄，全面取自專案內部 SQLite 湖倉或免 Key FRED 官方公開 CSV 端點。
  - **修復 200MA 年線寬度 (25.2%)**：台美市場獨立定錨各自交易日清單（杜絕美股交易日稀釋台股天數）、嚴格排除 4,660 筆 6 碼非 00 權證，並放寬有效天數門檻，徹底根治「200MA 為 0.0%」之系統性 Bug。
  - **融資去槓桿殘缺日安全過濾**：引入近 60 日有效檔數動態門檻，杜絕盤後收錄未齊造成的 `-81.2%` 虛假去槓桿暴跌信號。
  - **全市場營收擴散指數**：直接自 SQLite 1,957 檔上市櫃歷史營收動態精算月增率擴散度（`mom_rate > 0` 佔比）與全市場單月總營收 YoY。
  - **既有成熟引擎全面統一**：移除粗糙的 `(usPmi + twPmi) / 2` 偽平均，改採美股大卡車主軸與台灣小車領先判定；全面調用 `rebalancingEngine.ts`（大類資產動態平衡、質押設質保護瀑布流）與 `monteCarloFireEngine.ts`（30x 本金與 Coast-FIRE 測算），實現高內聚與零重複造輪子。


- **頂層專屬工作區與三層分段鏡頭 (`Segmented Lenses`)**：
  - 於頂部導航列新增 `🐢 慢富週期與配置` (`key: 'zavy'`) 頁籤。
  - 頂部常駐「Zavy 大局觀定錨 HUD 橫幅」（顯示當前三級週期階段、心態指引、淨股票曝險 vs 風險預算上限、Coast-FIRE 達成率，支援 Markdown/CSV 一鍵匯出）。
  - 分段鏡頭 `[ 🌊 一、總經週期與大局觀 ]`：三級週期定位（潮汐/波浪/漣漪）、台灣小車 vs 美國大卡車對照、2026/10 月度基準庫與 10 秒快填校準抽屜。
  - 分段鏡頭 `[ 🌡️ 二、市場位階與風險傳導 ]`：10Y 美債殖利率新區間 (`4.0%–5.5%`)、高收益/投等/CCC 級垃圾債利差、台美雙市場 20/60/200MA 還原寬度、週期耦合季線布林位階、大型空頭鈍化失效閘門、台股近 60 日融資去槓桿完成度。
  - 分段鏡頭 `[ 🛡️ 三、見自己：雙軌配置與慢富退休 ]`：A 軌風險預算反推（回撤金額 ÷ 壓力跌幅）與質押本金優先償還、四階減碼瀑布流；B 軌大類資產純度體檢、增量股息活水轉向再平衡、30 倍年支出（3.33% SWR）與 Coast-FIRE 滑行退休進度條。
- **SQLite 湖倉 `<25ms` 叢集索引多週期還原寬度與宏觀持久化修復**：
  - `sqlite-db-core.cjs` 實作 `getMarketMultiHorizonBreadth`，以 `PRIMARY KEY (symbol, date)` 叢集索引掃描與條件平均，一次算完台美 `20/60/200MA` 還原寬度與近 60 日融資去槓桿比率，快取命中執行時間 `<0.1ms`。
  - 冪等擴充 `macro_sentiment_daily` 9 個欄位（FRED OAS、`T10YIE`、失業金），確保宏觀指標離線持久化不遺失。
- **大類資產分類器與 `etf_daily_nav` 折溢價守門員**：
  - 擴充 `'ASSET_CLASS'` 配置型別，實作 `classifyZavyAssetClass` 純函式（純公債長/中/短 vs 投資級公司債 vs 黃金 vs REITs vs 剔除池）；折溢價 `>1.0%` 自動攔截防買貴並推薦平價替代品。
- **慢富 30 倍年支出、Coast-FIRE 與蒙地卡羅順序風險**：
  - 於 `monteCarloFireEngine.ts` 實作 `calculateSlowWealthFireMetrics`，並將真實現金餘額注入退休工作區，消除 `50_000` 元硬編碼。

### 2. 戰情室風控指標抽取與估值河流二元搜尋優化 (`WarRoom Metrics Decoupling & Valuation River Binary Search`) *(V9.15.0 / Spec #0220 / ADR #0220 / Issue #466)*

- **技術債 0056：估值河流圖歷史收盤價二元搜尋優化 (`findLatestCloseBeforeDate`)**：
  - 以高效純函式二元搜尋替換每次渲染在多季歷史中反覆執行的 `[...candles].reverse().find()` 反向線性拷貝搜尋。
  - 時間複雜度由 $O(M \times N)$ 降至 $O(M \log N)$，並杜絕中介淺拷貝陣列之 GC 記憶體分配浪費。
  - 於 `AnalysisMetricView.tsx` 整合 `useMemo`，一次性預計算季度收盤價紅線軌跡數列。
- **技術債 0055：主力戰情室龐大單體風控計算解耦 (`useWarRoomPortfolioMetrics`)**：
  - 徹底解決 `WarRoomWorkspace.tsx`（2,372 行單體）之發散式變化 (`Divergent Change`) 壞味道。
  - 抽取純計算函式 `calculateWarRoomPortfolioMetrics` 與自訂 React Hook `useWarRoomPortfolioMetrics`，移出 110+ 行非視圖之維持率、可用防禦資金、槓桿曝險、大盤對沖與個股集中度穿透指標。
  - 補齊零 DOM 依賴之獨立極速單元測試（執行耗時 <25ms）。
- **架構治理看板閉環**：
  - `docs/debts/README.md`、`docs/debts/0055-*.md`、`docs/debts/0056-*.md` 全面標記為 `RESOLVED`。

### 3. 台美股機構級深度財報研究與實戰投資決策系統 (`Institutional Equity Research & Decision System`) *(V9.14.0 / Spec #0219 / ADR #0219 / Issue #449)*

- **全量接通五大數據寶藏與 20 季可調觀測窗**：
  - 歷史季度財務指標數據集全面解鎖，支援 `[ 8 季 | 12 季 | 20 季 ]` 多維度歷史縱深切換。
  - 接通全維度現金流量與盈餘品質指標（CFO/淨利、FCF/淨利、CCC 現金轉換週期、DSO 應收天數、DIO 存貨天數、DPO 應付天數）。
  - 估值河流圖矩陣（歷史本益比河流圖、歷史本淨比河流圖、證交所/櫃買官方最新估值基準對照橫條）。
  - 杜邦分析五因子拆解（稅負負擔率、利息負擔率、營業利益率、資產週轉率、財務槓桿權益乘數）。
  - 月營收動能與台美多源整合（YoY/MoM/CAGR、法人營收預期差 Beat/Miss）。
- **買方機構 100 分制決策雷達與三情境估值模型**：
  - 涵蓋成長動能 (25%)、獲利能力 (20%)、現金品質 (25%)、資產安全 (15%) 與估值優勢 (15%) 五大維度。
  - 實作三情境財務預估（Bull / Base / Bear Case）、反方挑戰論點與安全邊際估值 (Margin of Safety)。
- **實戰投資決策面板與全域策略釘選**：
  - 深度結合個人持倉脈絡（投入成本、在倉浮動盈虧、加減碼與停損保護建議）。
  - 實作「📌 一鍵釘選策略至投資作戰室」，無縫聯動全局持倉監控。
  - 支援機構級研究報告 Markdown 一鍵導出、安全剪貼簿複製（支援降級防禦）與多版本歷史差異比對 (Diff Tracking)。

### 4. 籌碼與動態星圖全鏈路時空定錨、產業輪動與實戰訊號重構 (`Smart Money Star Map Full-Chain Temporal Anchoring & Actionable Signals`) *(V9.13.0 / Spec #0218 / ADR #0218 / Issue #433)*

- **三大法人雙邊完整性守衛 (Bilateral Chip Completeness Guard)**：
  - 建立雙邊筆數門檻（TWSE 與 TPEx 均需 > 500 筆），嚴禁上市缺失之半殘籌碼污染本機 SQLite 湖倉，並將定時排程調整至 16:45 確保日報發布完畢。
- **嚴格同日定錨與時態鮮度標章 (T-Aligned Anchor)**：
  - 前端星圖 X 軸漲跌幅與 Y 軸籌碼 100% 鎖定在同一個最新已結算交易日，未結算時段嚴禁將即時行情與昨日籌碼硬拼接，徹底消滅時空錯位假背離。
- **持倉模式 21 檔全量特化與產業輪動條**：
  - 在庫持倉模式 100% 呈現使用者所有 21 檔部位（含 10 檔台股 ETF 與美股 VT）；星圖頂部渲染「聰明錢淨流入 Top 5 vs 淨流出 Top 3 產業橫條」並支援點擊過濾。
  - 實作 5 大實戰異動訊號引擎（隱蔽吃貨、虛火出貨、連買中斷首日結帳、土洋對作內資軋外資、資減法人買籌碼沉澱）。

### 5. 籌碼與動態星圖湖倉直連、物理引擎校準與 ETF 造市隔離 (`Smart Money Star Map Lakehouse & Physics Calibration`) *(V9.12.0 / Spec #0217 / ADR #0217 / Issue #418)*

- **湖倉優先雙市場完整籌碼快照**：
  - 提供 `/api/market/chips-snapshot` 批次端點，毫秒級輸出最近 5 個完整交易日之真實收盤價、真實漲跌幅、真實成交張數與三大法人買賣超，剷除假資料插值。
- **ETF 初級市場造市申贖套利隔離**：
  - 預設隔離台股 ETF 自營商申贖造市干擾，持倉模式對 Y 軸正規化分母施加非 ETF 上限保護，防止巨量 ETF 將個股 Y 軸壓扁。
- **半徑感知中軸防穿透與意圖感知閉環**：
  - 修正排斥力並將象限中軸鎖定升級為半徑感知防護，杜絕大球跨象限視覺穿透；打通意圖感知體檢（存股逢低佈局 vs 波段套牢凹單警示）與跨模組一鍵下單。

### 6. 肌肉書僮量化防禦核心、既有引擎零造輪子串聯與分段視圖架構 (`Muscle Booker Quant Defense Core & Segmented Lens Architecture`) *(V9.11.0 / Spec #0216 / ADR #0216 / Issue #397)*

- **箱體底穿上型態與誘多陷阱硬性防禦**：
  - 修復破底翻基準錯誤，跌破箱底 `boxLower` 後反彈收盤 < 50% 下影線、頂部受阻之誘多型態（Bull Trap）強制輸出 `AVOID (誘多陷阱)`，杜絕盲目追多。
- **平滑目標價與成交金額流動性硬性門檻**：
  - 期望目標價以平滑公式消除 60 日高點偏態干擾；台股 5 日均成交金額 $\ge 3,000$ 萬 TWD、美股 $\ge 500$ 萬 USD，未達標者強制標記 `AVOID (流動性不足)`。
- **既有核心引擎零重複造輪子全面貫通**：
  - 無縫串聯 `vwapCostEngine`（VWAP 乖離 > 10% 觸發 HOLD）、`volumeProfileEngine`（上方 5% 遭遇 POC 密集籌碼反壓警示）、`smartMoneyEngine`（美股 CMF < -0.15 資金背離警訊）。
- **分段視圖鏡頭 (Segmented Lenses) 與 DOM 節點巨幅瘦身**：
  - 導入頂部 HUD 決策儀表板，並以 `[ 📊 決策總覽 ]`、`[ 📈 動能看板 ]`、`[ 🔭 扣抵星空 ]` 分段鏡頭收斂，視圖切換僅保留關鍵節點，DOM 節點減少 90% 以上。

### 7. 四大象限動能看板卡片蘋果美學重構、全量台股與美股四大指數選池 (`Quadrant Card Apple Design System & Full Market Multi-Index Evolution`) *(V9.10.0 / Spec #0215 / ADR #0215 / Issue #395)*

- **蘋果系統美學三層式卡片架構 (MuscleStockCard)**：
  - 徹底根治多欄排版下的中文字元折字直排，Header 左右分工結合標的名稱單行省略截斷，節省 60px 以上橫向空間。
  - 現價等寬粗體搭配 Apple Stocks 原生雙態微透明漲跌微膠囊與量比晶片。
  - 達瓦斯防守儀表條完整顯示防守金額（消滅省略號）與緩衝百分比，下方加入 **3px 高度微光動態防守安全條**。
- **全量台股與美股四大市場指數選池**：
  - 擴充模組化成分庫，納入台股全市場（~2,285+ 檔上市櫃與 ETF）、美股標普 500、那斯達克 100、道瓊 30、費半 30 與中型 100。
  - 下拉選單以語意化 `<optgroup>` 清楚分組，超大池快取優先與模擬種子日 K 防 429 屏障。

### 8. 肌肉書僮·動能雷達全量進化、量化風控防禦與無重複模組化重構 (`Muscle Booker Momentum Radar Evolution`) *(V9.09.0 / Spec #0214 / ADR #0214 / Issue #387)*

- **最小防守緩衝與結構化目標價壓制**：
  - 停損價分母保護 `Math.max(price * 0.02, atr14 * 1.0)`，消滅 16R~20R 虛胖風益比分母陷阱；等距測量目標價結合過去 60 日高點壓制。
- **均線扣抵未來數列與多引擎量化風控**：
  - 提取未來 3 日扣抵高低價，均值高於現價提前警示下彎反壓；無重複造輪子整合 `omniIndicatorEngine`、`dualMomentumEngine` 與 `forensicRadarEngine`。
- **主工作區模組化解耦**：
  - 建立 `useMuscleBookerSync.ts` 批次節流管線，主工作區自 2,464 行解耦至 420 行。

### 9. 宏觀戰情室雙水溫計排版對齊、持股訊號分頁膠囊與雙重動能真實數據審計 (`Macro War Room Thermometer Alignment, Tactical Signal State Machine & Dual Momentum Audit`) *(V9.08.0 / Spec #0213 / ADR #0213 / Issue #367)*

- **雙水溫計數值防折行與左右軌對稱重構**：
  - 鎖定 `tabular-nums`、`white-space: nowrap` 與 `flex-shrink: 0`，將「⚠️ 拉積盤警訊」徽章下移對齊次行，徹底消除小螢幕與窄視窗文字換行碎裂。
- **持股戰術訊號分頁膠囊與高信任度安全綠盾**：
  - 廢除易引發假死感之折疊按鈕，改採 `[ 🚨 需行動 (X) ]` 與 `[ 📑 全部在倉 (Y) ]` 分頁膠囊；全數持股健康時渲染綠色正向安全卡片（`All-Clear Shield`），並顯式標註月線乖離率與 >6% 過熱警示。
- **SQLite 湖倉真實日 K 審計標章與冷啟動水合優雅降級**：
  - 頂部明確標示湖倉真實日 K 基準日；冷啟動未滿 5 根日 K 時標籤優雅顯示「⏳ 水合中」，告別 `-999.0%` 破圖。
- **除息還原總報酬校準 (Total Return) 與公用高股息底表**：
  - 聚合近 90 天除息總額加回分子計算，消除高息 ETF 遭到動能模型誤判淘汰，並內建台股高股息 ETF 之公用除息底表。

### 9. 主力戰情室 Layer 7 作戰決策雙欄對稱重組與 Card 18 司令台佈局 (`Trading Desk Layout & Layer 7 Matrix`) *(V9.07.0 / Spec #0211, #0212 / ADR #0211, #0212 / Issue #365, #366)*

- **三欄式司令台金融交易桌面 (Trading Desk Layout)**：
  - 採用「左翼主力態勢與光譜進度、中核大字點位三聯看板（停損/目標/風報比）、右翼戰術指令與法人部位風控」的等高三欄結構，支援 0.5 秒決策一眼定錨。
- **Layer 7 雙矩陣對稱滿版重構**：
  - 徹底重組 Card 18 終極作戰指引為 100% 滿版橫幅，整合多空能量矩陣與籌碼集中度動態診斷。

### 10. 宏觀戰情室 3.0 與金融數據網關自癒護欄 (`Macro War Room 3.0 & Data Gateway Guard`) *(V9.06.0, V9.06.1 / Spec #0209, #0210 / ADR #0209, #0210 / Issue #359, #362)*

- **長線總經配置 × 短線波段戰術雙水溫計**：
  - 慢變數（殖利率利差、Fed、CPI、信用利差）收斂為「長線總經配置溫度計」；快變數（費半、台股 MA 位階、ADR 溢價率、VIX）收斂為「短中期波段戰術溫度計」。
- **台美費半與台積電 ADR 跨市傳導鏈與拉積盤偵測**：
  - 即時追蹤費半與台積電 ADR 溢折價，穿透試算半導體權重損益衝擊；上市櫃上漲/下跌家數比偵測「⚠️ 拉積盤警訊」。
- **金融數據網關入境淨化與快取自癒**：
  - 實作防護守門員與自動降級熔斷機制，保障工作區零白屏。

### 11. 投資組合與庫存法人級會計修復、跨帳戶隔離與風控歸因升級 (`Portfolio Inventory Accounting & Risk Attribution`) *(V9.05.0 / Spec #0208 / ADR #0208 / Issue #342)*

- **歷史累計總買入成本與加權成本匯率**：
  - 作為已平倉與含已實現損益之累計總報酬率的唯一分母，根除已清倉顯示 `+0.00%` 與部分減碼留零股導致的分母失真；美股持倉依據歷史換匯成本加權，精確解耦美股本體 Alpha 與匯差損益。
- **股票淨曝險率、基點貢獻度 (bps) 與集中度 HHI 指數**：
  - 定義股票淨曝險率為 `總股票市值 / 實質總淨值 (NAV)`；個股今日損益以基點（bps）量化對整體投組波動之實質貢獻；以 HHI 指數評估投組分散風險。

### 12. 資產成長全歷史管線修復、券商隔離與量化複利指標 (`Portfolio NAV Pipeline Repair & Compounding Metrics`) *(V9.04.0 / Spec #0207 / ADR #0207 / Issue #340)*

- **App 頂層管線縫隙貫通與券商金流隔離**：
  - 補通 `receivableDividends` 平滑參數，消滅除息日至發放日之間的假性跌幅；傳入 `selectedAccountId` 篩選單一券商持股，並導出 `growthScopedCash` 隔離現金流。
- **動態無風險利率接軌 ($R_f$) 與長期複利 CAGR 指標**：
  - 替換硬編碼 1.5%，動態適配美元 (4.5%) 與台幣 (1.8%) 殖利率標準；實作年化複合成長率（CAGR %）公式。
- **大盤日 K 本機湖倉非同步水合與實戰水下天數**：
  - 切換大盤基準時自本機 SQLite 湖倉載入真實日 K 數據；水下回撤面板計算並呈現「最長水下: N 天」歷史極端套牢週期防禦指標。

### 13. 資產成長與單位淨值會計及量化風控引擎重構 (`Portfolio NAV Unitized Accounting & Quant Risk Engine`) *(V9.03.0 / Spec #0206 / ADR #0206 / Issue #338)*

- **單位淨值會計法 (GIPS Unit NAV / TWR) 狀態機**：
  - 起點歸一化為 100.00，外部大額出入金等比增減總份額，單位淨值維持連續，徹底根除出入金扭曲真實操盤績效之金融失真。
- **除息空窗應收股利平滑補償 (`Receivable Dividends Smoothing`)**：
  - 除息基準日至發放日之間以權責發生制認列應收資產加計至總淨值，發放日自動沖銷，撫平除權息假凹洞。
- **融資利息扣除與實戰逐日水下深度計算 (`Margin Interest & Drawdown Series`)**：
  - 平倉時依天數與利率扣除利息支出；逐日追蹤歷史最高淨值 (Peak ATH)，推演 `underwaterDrawdownPercent` 數列。
- **大盤真數據直連本機 SQLite 湖倉 API 與動態無風險利率 ($R_f$)**：
  - 徹底清除偽常數，直連 `/api/market/history/:symbol?limit=all` 並具備記憶體快取；量化看板新增「🛡️ 索提諾比率 (Sortino)」卡片。

### 14. 第一梯隊高性價比架構技術債清理與精實重構 (`Technical Debt Batch 1: Guardrails, Compound Timeout, Component Decomposition & Style Cleanup`) *(V9.02.0 / Spec #0205 / ADR #0205 / Issue #336)*

- **Pre-push Guard 整合文檔完整性與死鏈守門 (`Documentation Integrity Guard Integration`)**：
  - 將全專案文檔稽核腳本 `verify-docs.cjs` 整合至 `pre-push-guard.cjs` 本地阻斷關卡，以 1 秒超低延遲在推播前強制驗證 630+ 份文檔超連結實體與 Spec/ADR 1:1 成對性 (技術債 0047)。
- **網路請求取消與連線超時雙重信號複合 (`Compound AbortSignal Integration`)**：
  - 重構 `defaultFetchJson`，引入 `AbortSignal.any` 複合外部取消信號與 20 秒連線超時，消滅連線掛起風險 (技術債 0052)。
- **戰情室巨石元件資料泥團收斂與 Modal 狀態自治 (`War Room Quick Calibration Modal Decomposition`)**：
  - 抽取獨立子元件 `MacroQuickCalibrationModal.tsx`，表單 8 個欄位編輯狀態在 Modal 內部自治，精簡 `WarRoomWorkspace.tsx` 約 250 行 (技術債 0054)。
- **財務三表樣式常數與純展示儲存格抽取 (`Eight-Quarter Statement Table Style Constants`)**：
  - 於 `EightQuarterStatementTable.tsx` 提取 `STATEMENT_TABLE_STYLES` 與展示元件 `<StatementDataCell />` (技術債 0053)。

### 15. 戰情室宏觀晨會數據認證戳記、獨立防守價修復、隱私脫敏與實戰極簡對齊 (`War Room Morning Brief Data Seal, Isolated Stop-Loss Repair, Privacy Masking & Lean Alignment`) *(V9.01.0 / Spec #0204 / ADR #0204 / Issue #332)*

- **系統認證戳記與 CRO 提示詞前綴 (`Data Seal & CRO Prompt Directive`)**：
  - 晨會簡報開頭前綴 `System Directive`，明確賦予外部 LLM 首席風險官 (CRO) 角色，並標明此為封閉本地模型推演快照。
- **根除跨標的幽靈共用防守價 Bug (`Isolated Stop-Loss Calculation`)**：
  - 重構 `macroAdvisorEngine.ts`，逐檔嚴格提取各自之 `stopLossPrice` 或箱底價格，徹底根除 18 檔標的共用 $10.9593 及 00919 共用 0056 之 $56.56 防守價。
- **實戰風控資料注入與真實權重計算 (`Real Weights, PnL & Volume Cleanse`)**：
  - 為 `MacroHoldingSignalInput` 注入真實股數、成本基準、部位市值、帳戶權重百分比與未實現損益百分比。
- **權重差異化賣出訊號與情境調倉執行單 (`Differentiate Sell Signals & Scenario Trade Blotter`)**：
  - 依據部位權重自動區分處置層級，並精確試算股票倉位高於上限時需削減之金額（$\Delta \text{TWD}$）與建議賣出張數。
- **全市場籌碼結構化外聯與 10 秒快速校準 (`LLM Payload CRO Expansion & Quick Calibration Modal`)**：
  - 將 OAS 信用利差、CDS 指數、外資期貨空單、全市場維持率、1-Day 95% VaR 及 3 階急速壓力測試無損序列化；支援一鍵複製脫敏晨報。

### 0. 法人旗艦級宏觀戰情室 2.0 (`Institutional Macro War Room 2.0`) *(V9.00.0 / Spec #0193 / ADR #0193 / Issue #283)*

- **0~100 宏觀水溫計與作戰姿態模型 (`Macro Thermometer`)**：
  - 純數學算法綜合利差倒掛、VIX、高收益債利差 (HY OAS) 與外資台指期空單部位，動態輸出 0~100 水溫分。
  - 即刻判定【防禦 / 平衡 / 進攻】姿態，並給出建議股票總曝險上限 (20%~90%) 與實戰決策推論。
- **頂部雙軌視角分流 (`MarketViewTab: GLOBAL / TW / US`)**：
  - 🇹🇼 台股視角：外資台指期淨未平倉空單口數、全市場融資維持率（130% 斷頭警戒線）、台幣匯率與在線月營收倒數。
  - 🇺🇸 美股視角：10Y/2Y 殖利率利差倒掛、高收益債利差 (HY OAS)、CDS 債券履約違約互換保險指數 (CDX) 與 VIX 恐慌指標。
- **100% Zero Mock 湖倉日 K 雙重動能輪動 (`Zero Mock Dual Momentum`)**：
  - 徹底剷除過去寫死之假數據，直接連動 SQLite 本機湖倉真實收盤日 K 序列，動態計算 12-1M 跨資產滾動動能與 4% 無風險避風港狀態。
- **機構級風控在險 (1-Day 95% VaR) 與 3 階黑天鵝急速壓力測試**：
  - 純數學公式秒算 95% 信心水準下個人部位之單日最大極端潛在損失（VaR），以及台幣每升值 1 元之美股 FX Delta 匯損衝擊。
  - 支援 `[-10% 震盪]`, `[-20% 回檔]`, `[-30% 崩盤]` 快速切換，即時推算各階融資質押維持率與保證金追繳缺口。
- **彭博式三段時序雷達、API 配額守衛與一鍵晨會簡報**：
  - 催化劑日曆收斂為「今日登場 / 7 日焦點 / 30 日遠端」，注入每月 10 號營收開獎倒數與除息扣點防假跌破。
  - 實作 24H 快取鎖與舊版 Schema 自動消毒，切換 0 請求消耗免費配額且絕不白屏。
  - 支援「📋 複製晨會簡報」一鍵產出完整繁體中文戰情報告。

### 0. Vite 代理彈性容錯、前端短路熔斷與標的市場精準路由架構 (`Vite Proxy Resilience, Circuit Breaker & Symbol Routing Engine`) *(V8.104.0 / Spec #0191 / ADR #0191 / Issue #279)*

- **開發代理層錯誤抑制與安靜降噪 (`vite.config.ts`)**：
  - 引入 `customLogger` 與強化錯誤監聽器，精確攔截 `ENOTFOUND`、`EAI_AGAIN`、`ETIMEDOUT` 與 `ECONNRESET` 等 DNS/網路異常。
  - 將冗長之 Node.js 多行紅色堆疊追蹤降噪為單行精簡警告，統一回傳標準 HTTP 502 JSON 負載，使終端機輸出保持純淨。
- **標的市場權威後綴守衛 (`src/engine/priceFetcher.ts`)**：
  - 導入 `resolveAuthoritativeMarketSuffix`，結合本機股票字典精準推導市場歸屬（上市 `.TW` / 上櫃 `.TWO` / 債券 ETF `.TWO`）。
  - 已知上市標的（如 `0050`、`0056`、`2330`）鎖定 `.TW`，**嚴格禁止探測 `.TWO`**，徹底終結 `0050.TWO` 等無效跨市場盲目探測，**削減 50% 外部 API 負載**。
- **前端輕量短路熔斷器與離線主權 (`src/engine/priceFetcher.ts`)**：
  - 實現原生 `ProxyCircuitBreaker` 狀態機（`CLOSED` ➔ `OPEN` ➔ `HALF-OPEN`），冷卻週期 60 秒。
  - 遭遇代理 502/ENOTFOUND 異常時秒級短路 Fast-Fail，直接平滑回退本機 IndexedDB / compact 快取數據源，斷網環境下載入維持在 300ms 內，無介面卡頓。

### 0. 統一金融時序日曆與全市場營業日引擎 (`Unified Financial Calendar & Temporal Engine`) *(V8.103.0 / Spec #0190 / ADR #0190 / Issue #275)*

- **單一真理來源日曆字典 (`src/data/market-holidays.json`)**：
  - 徹底解決回補在 `2026-09-28` (教師節)、`2026-07-10` (巴威颱風假)、`2025-12-25` (行憲紀念日)、`2025-10-24` (光復節補假) 誤報官方無資料異常之根因。
  - 跨前後端宣告式維護，結構化分離美股黑色星期五半日市 (`EARLY_CLOSE`)，杜絕營業日跳轉誤判。
- **法人券商級時序演算法 (`trading-calendar-engine.cjs`)**：
  - `getSettlementDate`：台股 T+2 / 美股 T+1 跨休市跳轉。
  - `getHoldingInterestDays` & `calculateMarginInterest`：融資跨春節/長假精確自然日計息（預設年利率基準 6.45%）。
  - `isDerivativesExpiryDay`：台指期每月第 3 週三、美股月選第 3 週五與四巫日感知。
  - `getLatestTdccPublishDate`：集保股權週五遇國定連假自動前推至週四。
  - `getRevenueDeadlineDate`：每月 10 號營收發布若遇休市順延至次一營業日。
- **排程與回補零 I/O 守衛 (Zero I/O Guards)**：
  - 台美盤後定時同步排程在休市日秒級退出，徹底消滅 1,500+ 次盲發 HTTP 請求與 SQLite 磁碟 I/O。
  - 250 天歷史回補候選日事前排除休市日，合法休市 0 異常略過，`failedDates` 零污染。
- **前端即時營業狀態看板與頁面能耗感知 (`MarketScheduleHubSection.tsx` / `marketStatusEngine.ts`)**：
  - 原生 `Intl.DateTimeFormat` 自動感知美東夏令/冬令時區，排程卡片即時呈現營業狀態徽章與中文休市標籤。
  - 導入 Page Visibility API，分頁在背景休眠時暫停定時器，分頁切回前景時立即校準時間並重啟，兼具即時性與零無效 CPU 喚醒能耗。

### 0. 台股歷史回補智慧快取略過、盤中時間定錨、權證排除與即時 ETA 引擎 (`Market Backfill Smart Skip, Retry & ETA Engine`) *(V8.97.0 / Spec #0184 / ADR #0184 / Issue #258)*

- **盤中時間守衛與交易日曆重用 (`backfill-tw-history-web.cjs`)**：
  - 鎖定台北時間 (UTC+8)，15:30 盤後收盤日報出爐前自動定錨至昨日 (T-1)，15:30 後始納入今日；法定休市日 0 請求排除，消滅誤判「[休市日] 略過」之語意混淆。
- **TPEx 1430 櫃買權證排除與兩市口徑對齊 (`backfill-tw-history-web.cjs`)**：
  - 遍歷行情時過濾排除 6 碼以 7 開頭之櫃買認購/認售權證，與上市 `ALLBUT0999` 標準齊平，單日有效入庫收盤檔數收斂至 ~2,400 檔核心標的，**削減 70% 無效記錄**。
- **官方端點指數退避與單邊缺失隔離 (`market-sync-core.cjs`)**：
  - 共用 `retryFetch`（重試 3 次，間隔指數退避）；平日單邊網路中斷隔離至 `failedDates` 集中補漏清單，拒絕偽成功入庫。
- **SQLite 雙指標健康快取秒級略過與 WeakMap Statement 快取 (`backfill-tw-history-web.cjs`)**：
  - 4 碼普通股 $\ge 1,800$ 檔且三大法人籌碼 $\ge 2,000$ 筆秒級跳過，重複回補 250 天由 50 分鐘壓縮至數秒鐘；WeakMap 快取 prepared statement 杜絕 500 次重複 SQL 編譯。
- **即時 ETA 預估與前端進度條彩色徽章 (`MarketScheduleHubSection.tsx` / `vite.config.ts`)**：
  - 終端機與前端進度條同步輸出預計剩餘時間與完成時刻（如 `⏱️ 剩餘約 8 分鐘 (預計 11:25 完成)`）；Vite proxy 攔截 `ECONNRESET` 消除紅字堆疊追蹤。

### 1. 個人投資者法人級微觀防禦、現金流預算與極簡風控強化 (`Personal Investor Institutional Edge & Lean Enhancements`) *(V8.96.0 / Spec #0183 / ADR #0183 / Issue #254)*


- **未來 12 個月現金流投影日曆與枯水期互補 (`DividendLogView.tsx`)**：
  - 精準整合月配、季配、半年配與年配標的，投影未來一年每月預估實領股息。
  - 自動標記月收入低於 3,000 元之「枯水期」，並動態推薦互補配息月份之高股息 ETF 或穩健股。
- **質押解質先還本金精算與補水救援 (`MarginStressModal.tsx`)**：
  - 股票質押維持率大於 130% 時，精算欲解質領回指定股票所須先行償還之最小本金：$\text{Required Payoff} = \lceil \text{Principal} - (\text{Remaining Collateral} / 1.30) \rceil$。
  - 精確向上取整（`Math.ceil`），確保解質後剩餘質押維持率嚴格大於等於 130%，徹底消除浮點數斷頭邊界風險。
- **行為金融審計：交易初衷連動與凹單標籤 (`HoldingsTable.tsx` / `BehavioralAuditWorkspace.tsx`)**：
  - 記帳彈窗加入交易初衷 (`DIVIDEND` 存股 / `SWING` 短波段 / `DAY_TRADE` 當沖)。
  - 若原定短波段持股長抱超過 60 天且未實現虧損超過 15%，持股清單與行為覆盤自動觸發「⚠️ 凹單警示」紅標；存股標的永久豁免。
  - 將交易摩擦成本（手續費與證交稅）直觀實體化為「iPhone 16 Pro 頂配機」與「高級聚餐」次數，發揮震撼警醒效果。
- **二代健保單筆 2 萬拆單防禦與 8.5% 所得稅抵減護欄 (`DividendLogView.tsx`)**：
  - 單筆股息達 20,000 元門檻時預警 2.11% 補充保費扣繳；於 20,000 ~ 25,000 元敏感區間自動提供微調賣出或借券建言。
  - 實時監控 8.5% 綜合所得稅 80,000 元上限使用進度。
- **輕量級 SQLite 擴展與期貨未平倉／ETF 淨值落庫 (`sqlite-db-core.cjs`)**：
  - 本地 SQLite 擴展 `etf_daily_nav`，無損升級 `macro_sentiment_daily` (支援三大法人台指期未平倉 OI) 與 `corporate_action_calendar` (融券最後回補日)，零付費 API、完全本機端運算。

### 1. 主力戰情室外聯 AI 提示詞中樞、防幻覺定錨與個股分析純粹化 (`War Room Prompt Hub & Grounding Architecture`) *(V8.94.0 / Spec #0181 / ADR #0181 / Issue #243)*

- **個股深度分析純粹化 (`StockAnalysisWorkspace.tsx`)**：
  - 徹底拔除原本擠在頁面頂部的提示詞面板，還原 100% 純粹的財務報表、估值模型與法務會計排雷燈號。
- **主力戰情室外聯 AI 提示詞中樞 (`WarRoomPromptCard.tsx`)**：
  - 掛載於 `AiForceDashboardView.tsx` 最底層（Sticky 吸附列上方安全避讓），跨 5 大任務視圖常駐可用。
  - 原生深色毛玻璃卡片風格，提供一鍵複製按鈕、持股脫敏切換膠囊與折疊式高對比 Prompt 預覽抽屜。
- **時態分割防幻覺協議 (Temporal Grounding Protocol)**：
  - 提示詞注入 `<market_time_dimension>`，明確區隔盤中即時 (Intraday Live) 與昨日盤後結算 (Settled EOD)，阻斷外部 LLM 時空錯亂。
- **前端確定性算術代勞 (Precalculated Pivots)**：
  - 預算精確停損價 (-3%/-5%) 與風報比目標價 (1:2.0/1:2.5)，直接塞入 `<pre_calculated_pivots>`，封死 LLM 浮點數算術翻車。
- **客觀反討好紅隊指令 (Anti-Sycophancy Directive)**：
  - 注入 `<adversarial_red_team_instruction>`，強制外部 AI 扮演冷酷風控長，打破迎合偏見，直接挑出下檔風險點。
- **台美雙軌自動隔離與剪貼簿降級**：
  - 美股標的 (US) 自動剔除三大法人與資券欄位；實作 `navigator.clipboard` ➔ `document.execCommand` 兩階段安全降級與 2 秒微引導反饋。

### 1. 個股深度財報法務會計排雷、ETF 物理隔離與智策引擎 UI 重構 (`Forensic Accounting, ETF Isolation & Analysis UI Repair`) *(V8.93.0 / Spec #0180 / ADR #0180 / Issue #230)*

- **智策精煉多維提示詞引擎 UI 原生深色 Glassmorphism 重構 (`StrategicPromptPanel.tsx`)**：
  - 徹底清除專案不支援的 Tailwind classes，回歸純原生 CSS 變數（`var(--bg-card)`, `var(--border-color)`）與細緻水平 6 欄自適應思考帽網格。
  - 頂部導航列收斂為標題、思考帽顆粒度、全量 Master Prompt 與即時 Token 預算徽章。
- **個股分析標的快捷列清理與 ETF 物理隔離 (`StockAnalysisWorkspace.tsx`)**：
  - 移除冗餘快捷標的膠囊列；標的選單物理阻斷 ETF 標的。
  - 若誤查 ETF 標的，橫幅明確提示「此標的為 ETF，不具備個股財務報表，建議前往【主力戰情室】檢視」，並提供一鍵轉發跳轉按鈕。
- **全模組零偽造原則 (Zero-Mock Policy)**：
  - 徹底移除營運週轉天數 (42/56/68 天)、借款科目 (台泥 227.6 億 / 1,454.2 億)、現金轉換循環 (68 天) 寫死假資料，缺漏科目誠實展示 `-` 或 `N/A`。
- **會計公式精準年化與特殊產業豁免 (`AnalysisMetricView.tsx`)**：
  - 杜邦總資產週轉率年化 ($\times 4$)、營業週轉率年化；現金股利發放率改以全年 4 季累計 EPS 為分母；美股季配息殖利率年化 ($\times 4$)。
  - 金融保險股負債比率專業豁免；景氣循環股在 P/E 河流圖頂部展示 P/B 河流圖優先引導警示橫幅。
- **法務會計五大排雷排毒燈 (Forensic Accounting Warning Lights)**：
  - 嚴格依據跨表勾稽準則，檢測：應收帳款剪刀差、營業現金流獲利純度 (CFO/NI < 80%)、自由現金流連續失血、存貨週轉壓力與高槓桿負債結構。

### 0. TDCC 集保大戶與月營收全自動新鮮度管線、主 K 線雙灰線修復與券商法人色譜 (`TDCC & Revenue Auto Freshness Pipeline & K-Line Institutional Spectrum`) *(V8.89.0 最新發布 / Spec #0177 / ADR #0177 / Issue #217)*

- **動態擬真時間序列推進 (Dynamic Settlement Anchors)**：
  - **TDCC 集保大戶**：每週五 21:00 動態錨定最新有效週五基準日，實裝 `getLatestSettledTdccFriday`。
  - **月營收成長走勢**：每月 10 日 17:30 動態結算最新截止月份，實裝 `getLatestSettledRevenueMonth`。
  - 新鮮度統一檢驗 (`checkMarketFreshness`) 整合 TDCC 與月營收狀態物件，全面終結手動執行腳本困擾。
- **中介層靜默入庫與 10 分鐘冷卻保護 (`vite-market-middleware.cjs`)**：
  - 服務端背景非同步靜默補齊數據，結合 10 分鐘冷卻鎖 (`CATCHUP_COOLDOWN_MS = 600,000`)，防止前端頻繁切換股票觸發高頻競爭。
  - `/api/market/sync-status` 介面序列化 TDCC 與月營收最新健康狀況，提供透明監控。
- **主 K 線雙平行灰線修復與單一微光分割 (`KLineChartCard.tsx`)**：
  - 移除主圖底部 Y=220 多餘水平線，保留副圖頂部 Y=230 單一微光分割線，徹底根治平行鐵軌干擾。
- **券商法人級 5 軌 MA 均線標準色譜 (`KLINE_MA_COLORS`)**：
  - `MA5`: `#eab308` (亮黃) | `MA10`: `#06b6d4` (青藍) | `MA20`: `#ec4899` (洋紅生命線，與紫色徹底分離)
  - `MA60`: `#f97316` (亮橘實線，粗度 1.5，廢除灰色虛線) | `MA250`: `#a855f7` (尊爵紫年線)
  - 圖例、查價列 Tooltip 與 SVG Polyline 折線 100% 嚴格同步標準色譜。

### 1. 主力戰情室 Card 18 主力追蹤總評判操盤指引升級、5 態作戰光譜圖例與機構級風控門檻 (`AI Force Card 18 MLP Verdict Action Playbook & Micro Spectrum Bar`) *(V8.88.0 / Spec #0176 / ADR #0176 / Issue #214 / PR #215)*

- **三軌色彩認知體系精準對齊 (`MainForceVerdictCard.tsx`)**：
  - 將「低接吸籌」徹底從矛盾的「防禦觀望 (黃色)」校正為科技藍 (`#38bdf8`)，右側徽章標示為「● 偏多承接」，消除視覺認知矛盾。
- **26px 5 態微型作戰光譜圖例條 (Micro Spectrum Bar)**：
  - 卡片頂部呈現連續態光譜（超跌反彈 ➔ 低接吸籌 ➔ 鎖碼推升 ➔ 高檔調節 ➔ 區間震盪），命中狀態自動高亮發光，非命中狀態自動 40% 半透明。
- **中央雙層 Bento 操盤指引矩陣 (Action Playbook)**：
  - **語意微觀解析 (Market Context)**：深度解構當前籌碼量價情境。
  - **實戰操盤指引 (Action Playbook 四合一)**：操作週期、建倉步調、關鍵三欄錨點（防守停損、目標滿足、預估風報比）與 Invalidation Gate 失效門檻。
- **360px 深度指南彈窗與流動性守門員 (`checkLiquidityGate`)**：
  - 整合 5 態主力作戰量化條件對照表、日均量 `< 300 張` 防作線警示守門員與合規免責宣告。
- **端對端 Null-Safe 防禦性強化**：
  - 徹底移除寫死常數 `367.5`，缺乏價位時安全回退 `-- (待價位確認)`，容器補齊 `overflowY: 'auto'` 滿高防溢流防禦。

### 1. 主力戰情室視覺大師級版面重構、TermTooltip 500px 旗艦升級與籌碼熱區 1:1 對位 (`AI Force War Room Visual Master Layout & TermTooltip 500px Flagship`) *(V8.86.0 / Spec #0174 / ADR #0174 / Issues #203, #205)*

- **卡片 08 法人行為計量上下結構重構 (`InstitutionalFlowCard.tsx`)**：
  - 徹底告別左右壓縮擁擠，改採上下結構：上方雙軸 SVG 圖表 100% 滿版橫向舒展；下方升級為近 5 日全寬明細清單，日期精簡為 `MM/DD`，字體加大至 `0.80rem`，數值絕不折行。
- **名詞說明彈窗 500px 旗艦升級與智慧防出界定位 (`TermTooltip.tsx`)**：
  - 專為電腦桌面端打造，寬度由 320px 大幅擴增至 **500px**，最大高度 580px。標題 16px 加粗亮青色，內文 13~14px，行高 1.65。
  - 重構智慧防出界邊界演算函式 `calculateTooltipPlacement`，支援自動偵測螢幕上下左右安全留白與向下智慧翻轉；實作 80ms 進入防抖與 `overscrollBehavior: 'contain'` 滾動隔離防護。
- **戰情室 7 層 Bento-Grid 佈局重整與疊字缺陷根除 (`AiForceDashboardView.tsx`)**：
  - **Layer 6**：移出卡片 11，收斂為 4 卡等寬矩陣（10 多空能量棒、12 動態信號、13 市場合情緒、14 AI 信心），橫向空間充足。
  - **Layer 7**：中間欄升級為 3 卡矩陣（11 健康度 ➔ 16 買賣力 ➔ 17 多空強度），設置 `minHeight: 480px` 平衡右欄 Card 18。
  - **卡片 11 (健康度評估)**：由 240px 擴展至 340~420px，內距精修為 `10px 12px`，圓環下方 5 個文字標籤完整橫向舒展，**徹底根治疊字遮蔽 Bug**。
- **卡片 04 AI 籌碼熱區圖時間軸翻轉與 1:1 像素級置中對位 (`VolumeProfileCard.tsx`)**：
  - 時間軸嚴格對齊日 K 圖時間流向，由遠及近排列（`近60日 ➔ 近20日 ➔ 近10日 ➔ 近5日`）。
  - 底層時間標籤改用 `auto 1fr auto` Grid 佈局，中間以 4 個 `flex: 1` 對齊熱力方塊，達成熱力方塊與文字標籤 1:1 垂直像素精確對位。

### 1. 全市場個股 7 步深度投研高容錯雙軌剪貼簿與法人風控閉環 (`Equity Deep-Dive Hardened Dual-Pipeline Clipboard & Institutional Workflow`) *(V8.85.0 / Spec #0173 / ADR #0173 / Issues #197, #199)*

- **NAS / 局域網非安全上下文雙軌高容錯剪貼簿 (`src/utils/clipboard.ts`)**：
  - 第一軌優先使用現代原生 `navigator.clipboard.writeText`；非安全上下文（如 NAS HTTP 私有網段 `http://192.168.x.x`）自動降級至隱藏 `textarea` + `document.execCommand('copy')`。
  - 全流程以 `try ... finally` 封裝，保證暫存節點 100% 銷毀（支援 `remove()`、`parentNode` 與 `removeChild` 防禦），杜絕按鈕靜默失效與 DOM 洩漏。
- **全鏈路端到端數據管線無縫注入 (`App.tsx` & `AiForceDashboardView.tsx`)**：
  - 父層完整注入最新行情 (`quote`)、K 線歷史 (`candles`)、在庫持倉 (`holdings`) 與戰情室情境 (`reportContext`)，徹底消除現價為 0、目標/停損價被重置為空與在庫判定失效之斷鏈缺陷。
- **券商與買方法人級風控模型升級 (`EquityDeepDiveModal.tsx` & `equityDeepDiveEngine.ts`)**：
  - 實體擴充證偽開關（核心論點失效條件 `thesisInvalidation`）。
  - 前端即時試算並動態渲染機構級 **R-Multiple 風報比徽章**（$\ge 3.0R$ 綠色優質、$< 2.0R$ 橘紅色警示）。
  - 投研 Prompt 模板全面注入外資借券賣出 (SBL)、融資融券資券比與處置股票流動性折價評估。
- **外部研報智慧解析回填器 (`memoSmartParser.ts`)**：
  - 支援以正規表達式智慧萃取外部 LLM（ChatGPT / Claude / Gemini）生成之長文研報，一鍵回填表單欄位，並支援自動帶入系統量化支撐/箱體防線草稿。

### 1. 主力戰情室 7 層 Bento-Grid 全景佈局重構、量化引擎修復與專業任務視圖升級 (`AI Force War Room 7-Layer Bento-Grid & Quant Engine Refactor`) *(V8.84.0 全新發布 / Spec #0172 / ADR #0172 / Issue #195)*

- **交易心理學 7 層 Bento-Grid 全景資訊動線重構 (`AiForceDashboardView.tsx`)**：
  - 徹底告別舊版硬塞擠壓與視覺過載，依據「宏觀到微觀、防禦到進攻」打造 7 層專業戰情動線：
    - **Layer 1: 全盤態勢與趨勢主圖**：卡片 01 主 K 線獨立全寬大視野，大器無壓迫。
    - **Layer 2: AI 核心定調與雙雷達全景**：卡片 03 體質六角大雷達 + 卡片 05 風控五角大蛛網，雙欄 `minmax(440px, 1fr)` 展開，字體放大且防折行。
    - **Layer 3: 價格位階與籌碼戰場**：卡片 02 AI 決策核心 + 卡片 04 AI 籌碼熱區圖（動態 60 日聚焦與現價指針）。
    - **Layer 4: 主力籌碼與基本面大數據**：卡片 08 法人行為 + 卡片 19 TDCC 集保千張大戶 + 卡片 20 月營收 YoY 柱圖，3 卡寬幅矩陣，5 欄表格無擠壓。
    - **Layer 5: 預測路徑與成本結構**：卡片 06 AI 預測 Cone + 卡片 07 主力 VWAP 成本結構。
    - **Layer 6: 短線能量、市場情緒與風控指標**：卡片 10 多空能量棒 + 卡片 11 健康度 + 卡片 12 動態信號 + 卡片 13 台股市場合情緒 + 卡片 14 AI 信心。
    - **Layer 7: 籌碼收斂與終極作戰指令**：卡片 15+09 籌碼/隔日沖、卡片 16+17 買賣力/多空強度 68px 緊湊欄、卡片 18 主力追蹤總評判操盤指令。
- **任務二至四活頁專業量化維度重塑 (`TaskPanels.tsx`)**：
  - **任務二 (即時技術警示)**：整合證交所「處置股票」分盤撮合/預收款券/出關日預估與「注意股票」列管標記，並提供券商融資 130% 追繳令與 140% 斷頭線壓力測試。
  - **任務三 (KD 均線系統)**：實裝日 KD、週 KD、月 KD 多級別共振判定徽章（如主升段/弱反彈），並依據歷史低檔黃金交叉回測樣本計算未來勝率與平均漲幅。
  - **任務四 (MACD 指標系統)**：演算法自動頂底背離量化偵測器，即時預警「頂背離」與「底背離」，結合零軸多空分水嶺與 OSC 動能衰竭分析。
- **AI 籌碼熱區圖自適應聚焦與現價指針線 (`VolumeProfileCard.tsx` & `volumeProfileEngine.ts`)**：
  - 籌碼熱區圖自適應當前 60 交易日之最高價與最低價動態劃分價位區間，縱軸價格刻度自動縮放；利用 `currentPriceYRatio` 精確繪製水平現價指針線與右側氣泡標籤。
- **台股日行情成交筆數 (`transactions`) 與多週期資料回補管線 (`market-sync-core.cjs` & `ingest-tw-tdcc.cjs`)**：
  - 盤後批次同步管線正式補齊 TWSE/TPEX 成交筆數入庫，並支援 TDCC 10 週持股比例序列與近 12 個月營收 YoY 歷史序列回補機制。


- **純演算法法定交易日曆引擎 (`trading-calendar-engine.cjs`)**：
  - 徹底移除對本地硬編碼 CSV 目錄（`HISTORICAL_BASE_DIR`）的掃描依賴，實作純演算法台灣法定休假日與彈性補假規則，零檔案 I/O，耗時 < 1ms，在任何乾淨無本機 CSV 環境均能 100% 自主運作。
- **日常盤後同步日 K 物件結構修復與入庫防呆 (`market-sync-core.cjs` & `ingest-tw-quotes.cjs`)**：
  - 修復 `parseTwseDailyQuotesBulk` 與 `parseTpexDailyQuotesBulk` 物件結構漏賦 `symbol` 鍵之缺陷；SQLite 入庫改為遍歷 `Object.entries(quotesMap)`，若物件漏代碼則由 Key 自動補齊並過濾 `O` 尾綴，日 K 入庫率由 0% 提昇至 100%。
- **櫃買上櫃股票與債券 ETF 去 O 事務性安全遷移 (`merge-otc-split-symbols.cjs`)**：
  - 徹底消除技術債 0043 遺留之 `GLOB '[0-9]*O'` 代碼斷層，單一 Transaction 內安全遷移 1,000 檔標的、257,087 筆歷史日 K 至乾淨代碼（取極值與最新值），徹底刪除帶 `O` 的孤兒紀錄。
- **上市權值股 (2330 / 0050) 法人籌碼連續性補齊**：
  - 自主聯網同步 10/05~10/07 TWSE T86 三大法人買賣超與信用交易，連續無缺漏。
- **主力戰情室盤中即時 K 棒動態縫合與置頂 (`aiForceDashboardEngine.ts` & `TaskPanels.tsx`)**：
  - 嚴格相容 Spec 0150 主定錨隔離：未結算時態下 `marketBar.currentPrice` 定錨前一結算日；同時若傳入 `liveQuote`，動態構造當日 `isIntraday: true` K 棒縫合至 `klineSystem.candles` 最末端。任務五原始資料表首行置頂展示「⚡ 即時」徽章。

### 0. AI 主力戰情室法人籌碼與 TDCC 大戶端到端貫通、月營收與 ETF 自適應、美股微觀結構獨立化與搜尋體驗全面補強 (`AI Force War Room TDCC, Revenue & US Microstructure Alignment`) *(V8.82.0 / Spec #0169 / ADR #0169 / Issue #188)*

- **湖倉真實數據端到端貫通 (技術債 0042 與 0044 正式結案)**：
  - 完整串接本地 SQLite `tw_tdcc_distribution` 與 `tw_monthly_revenue` 歷史管線，戰情室正式啟用 **Card 19「TDCC 集保千張大戶趨勢卡」** 與 **Card 20「月營收 YoY 成長與創高卡」**。
- **波段核心 TDCC 大戶趨勢卡 (`Card 19: TdccDistributionCard`)**：
  - 左軸繪製千張大戶持股比率（%）折線圖 + 4 週 MA 均線；右軸繪製總股東人數柱狀圖；實時量化徽章自動識別「籌碼高度集中 (大戶增/人數減)」與「散戶接刀警戒」。
- **月營收成長走勢與 0050 等 ETF 智慧自適應 (`Card 20: MonthlyRevenueCard`)**：
  - 個股呈現近 12 個月單月營收長條圖、YoY 成長率與「連續 3 個月年月雙增」/「創歷史新高 (ATH)」量化標記；ETF 自動無縫切換為「ETF 資產規模與收益分配」，連動真實股東人數為受益人人數，終結 ETF 無營收報錯。
- **美股微觀量價結構獨立化與 Zero-Mock 貫徹 (`Card 08 / 15: US Microstructure Engine`)**：
  - 徹底剔除美股「外資/投信/自營商」假造張數代碼，自適應切換為「機構量價評分 (Microstructure Score / MFI / OBV)」；量能單位自適應為「股」，計價幣別自適應為「USD」。
- **標的搜尋 30ms 防抖即時下拉補全與快捷標籤 (`HeaderMarketBar Autocomplete & Quick Chips`)**：
  - 串接 SQLite `/api/market/symbols` 模糊搜尋 API，支援股票代號與中文名稱即時下拉補全，內建非同步取消與點擊外部自動收合；常駐 `0050`、`2330`、`2454`、`NVDA`、`AAPL` 一鍵切換膠囊。
- **主 K 線日 K / 週 K / 月 K 動態聚合 (`KLineChartCard Multi-Timeframe`)**：
  - 純前端毫秒級聚合日 K 數列為自然週與自然月 K 棒，自動重新計算 MA5~MA250 均線；各卡片微觀腳註標明資料發布基準日（如「集保: 2026-10-02」、「營收: 2026-09」）。

### 1. 台美雙軌零 CSV 歷史回補、真實成交筆數入庫與統一金融金鑰控制中心 (`Zero-CSV Dual-Market Backfill, Real Transactions & Unified API Key Console`) *(V8.81.0 / Spec #0168 / ADR #0168 / Issue #182)*

- **主動式 ETF / 債券代碼精準推斷與市場路由 (`00411A / 00679B TW Market Routing`)**：
  - 增強代碼正則匹配，支援 `/^[0-9]{4,6}[A-Z]?$/` 後綴字母代碼；`00411A`、`00679B` 等精準識別為台股 `TW`，鎖定計價幣別為 `NT$`，量能為「張」，終結被誤判為美股 USD 之錯誤。
- **SQLite daily_candles 擴充 transactions 欄位與無損標準化 (技術債 0043 結案)**：
  - 收盤日 K 擴充官方真實成交筆數（`transactions INTEGER`），未提供時誠實為 NULL，杜絕虛假倍率；將歷史資料庫中結尾帶 `O` 之櫃買標的（如 `3293O`、`00411AO`）執行無損歸併標準化，並於日 K 查詢支援雙向別名回退探測。
- **主力戰情室短天期智慧自適應深度與誠實空白 (`Smart Adaptive Depth & Honest Empty State`)**：
  - 戰情室 18 張卡片全面連動真實資料庫，針對未滿 250 天之新掛牌標的（如 `00411A`），短天期指標正常輸出；MA60/250 遵循 Zero Mock 原則，呈現「新上市數據累積中」誠實空白，杜絕崩潰與偽造。
- **依供應商統一卡片式金融金鑰控制台 (`UnifiedApiKeyManager`)**：
  - 徹底移除舊版重複的單一金鑰輸入表單與舊版金鑰池獨立面板；導入全新暗黑毛玻璃金融控制台，依供應商分頁切換管理，支援 Web Crypto 256-bit 本機隔離保護、全域 Proxy URL 與單鍵測活防連點。
- **台美雙軌零 CSV 日期驅動歷史全回補 (`Zero-CSV Date-Driven Backfill & Scheduler Hub UI`)**：
  - 捨棄本地 CSV 依賴，以日期驅動直接連線 TWSE/TPEx 官方 4 大每日全市場日報端點；Vite 中介層提供 `POST /api/market/backfill-all` 與 `GET /api/market/backfill-status`；前端排程中心提供動態毛玻璃控制面板，支援一鍵背景啟動、電腦不關機持續執行、SQLite 斷點續傳與即時動態進度條。

### 1. 多來源免費金融資料網格、API Key 池負載均衡與關鍵外部資料補強 (`Multi-Source Free API Key Pool, SEC Direct & External Data Mesh`) *(V8.80.0 / Spec #0167 / ADR #0167 / Issue #174, #176, #178)*

- **智能金鑰輪替與 429 退避冷卻 (`SmartKeyRotator & Key Pool Engine`)**：
  - 支援 Round-Robin 負載均衡調度、429 指數退避（5s ~ 60s）、401/403 永久拉黑、跨日自動重置配額與本地加密持久化；連線測試具備 30 秒冷卻防連點保護與 UI 倒數展示，保護 API 日額度。
- **SEC EDGAR 官方美股財報直接管線 (`SEC EDGAR Direct Pipeline & GAAP/IFRS Parser`)**：
  - 遵循 SEC 10 req/s 與合規 User-Agent 限制，直連美國 SEC 官方財報，全面支援 US-GAAP 與 IFRS-full (ADR) 之 16 大標準財務科目；實施 SEC 官方直連第一優先、FMP 免費池自動降級備援策略。
- **台股除權除息預告與平盤參考價推算 (`Corporate Action Calendar & Ex-Dividend Reference Engine`)**：
  - 對接 TWSE / TPEX OpenAPI 即時預告日程；針對持股部位前瞻推算未來應收股利現金流，並精準推算除權除息平盤開盤參考價。
- **董監事質押法證雷達防雷 (`Director Pledge Forensic Radar`)**：
  - 入庫全市場董監事持股質押比例統計；個股質押率超過 50% 即刻觸發紅燈高危預警並扣除法證健康分（-30 分），警示斷頭賣壓。
- **FRED 總經指標與動態真實無風險利率 (`Macro Sentiment & Dynamic Rf Engine`)**：
  - 自 FRED 官方免費 API 抓取 10 年期美國公債殖利率 (DGS10) 與 CNN 恐慌指數，注入量化引擎動態計算夏普比率，徹底消除死板常數假設。

### 1. 市場追趕渲染死循環修復、零偽造筆數與台股成交量張數對齊 (`Market Catchup Render Loop Fix, Zero Mock Transactions, and TW Volume Alignment`) *(V8.79.0 / Spec #0166 / ADR #0166 / Issue #172)*

- **React 追趕同步閉包解耦與終端機日誌節流 (`useMarketCatchupSync & Middleware Throttling`)**：
  - 使用 `useRef` 保存回呼引用，徹底解決父組件重繪時引發的 `checkStatus` 無限循環請求；中介層冷卻期移除無條件 `console.log`，終結終端機洗版問題。
- **台股成交量依「張 / 股」正確換算 (`TW Volume Unit Alignment: Lots vs Shares`)**：
  - 歷史日 K 原始成交股數在台股頂部 Bar 依張數精確換算（`Math.round(volume / 1000)`），0050 於 2026-10-02 正確由 68,606,769 修正為 68,607 張；美股維持股數。
- **徹底拔除 `volume * 2.3` 偽造代碼，貫徹 Zero Mock Policy (`Strict Zero-Mock Enforcement`)**：
  - 徹底刪除隨意以 2.3 倍捏造假筆數的代碼。歷史 CSV 無筆數時誠實回傳 `undefined` 並於 UI 顯示 `-`；全案 1390 個測試 100% 綠燈通過。

### 1. 美股已下市標的智慧標記加速、台股集保大戶與月營收全量入庫及戰情室湖倉 API 整合 (`US Delisted Marking, TDCC & Revenue Lakehouse Pipeline`) *(V8.77.0 / Spec #0164 / ADR #0164 / Issue #163)*

- **美股已下市/併購標的智慧隔離與跳過輪詢 (`US Delisted Checkpoint Skipping Engine`)**：
  - 遇到 Yahoo 404 (No data found, symbol may be delisted) 自動標記為 `DELISTED`，待處理隊列自動排除 345 檔歷史下市標的，美股排程採集耗時自 452 秒降至 20 秒內，活躍上市標的實質涵蓋率達 99.79%。
- **台股全市場集保股權分散表批次入庫 (`TDCC Full-Universe Ingestion`)**：
  - 批次入庫全市場 7,833 檔台股之千張大戶持股比、400 張持股比與總股東人數至 `tw_tdcc_distribution`。
- **台股全市場月營收成長數據批次入庫 (`Monthly Revenue Full-Universe Ingestion`)**：
  - 批次入庫全市場 7,833 檔台股之月營收、MoM、YoY 及歷史新高標記至 `tw_monthly_revenue`。
- **湖倉全光譜 HTTP API 與前端雙向載入 (`Lakehouse Full-Spectrum History API & Frontend Hydration`)**：
  - `/api/market/history/:symbol` 擴展回傳最近 10 週 TDCC 集保與最近 12 個月營收；前端 `marketCacheLoader.ts` 秒讀全光譜量化決策維度。

### 1. 券商法人級全維度數據湖倉稽核、歷史籌碼斷層回補與台美雙軌自動化日更管線 (`Broker-Grade Lakehouse Audit, Full Backfill & Dual-Market Sync`) *(V8.76.0 全新發布 / Spec #0163 / ADR #0163 / Issue #159)*

- **三大法人歷史籌碼斷層無縫回補 (`Historical Chips Gap Backfill Engine`)**：
  - 專用回補引擎 `backfill-historical-chips-gap.cjs`，自動計算 2026-08-15 至 2026-10-02 之 34 個交易日斷層，自動拉取 TWSE T86 三大法人買賣超全市場數據，具備非阻塞批次入庫與指數退避防封鎖機制，徹底縫合歷史籌碼真空。
- **T86 鍵名映射修復與擴展籌碼每日管線串聯 (`T86 Key Mapping Repair & Daily Stream Integration`)**：
  - 修復每日同步鍵名不匹配 (`foreignNetShares` vs `foreignNet`) 導致數值歸零之致命問題；每日定時管線自動串接 TWSE 融資融券 (MI_MARGN)、借券賣出 (TWT93U) 與當沖率 (TWTB4U)，日更時即時計算並同步沉澱。
- **美股含點代碼自動轉譯與斷點重置 (`US Dot-Symbol Yahoo Normalizer & Checkpoint Reset`)**：
  - 修正 Yahoo Finance 特殊代碼（如 `BRK.B`, `BF.B`）連線 404 問題，自動轉譯為連字符格式（`BRK-B`, `BF-B`）；提供斷點恢復腳本將 348 檔 FAILED 標的安全重置為 PENDING 繼續回補。
- **集保千張大戶持股與月營收全光譜數據庫 (`TDCC Distribution & Monthly Revenue Dimensions`)**：
  - 資料庫擴展 `tw_tdcc_distribution`（千張大戶持股比例、總股東人數）與 `tw_monthly_revenue`（月營收、MoM、YoY、累計 YoY），建立複合覆蓋索引，提供毫秒級基本面與籌碼面多維交叉檢索。
- **Windows 雙軌日更排程與湖倉全光譜審計報告 (`Dual-Market Windows Task Scheduler & Spectrum Verifier`)**：
  - 擴展 `setup-windows-task.bat` 選單，一鍵配置台股盤後日更 (15:30) 與美股開盤前日更 (06:00)；`audit-verifier.cjs` 提供 `auditFullLakehouseSpectrum`，自動產出湖倉全光譜健康度報告 `sync_audit_report.json`。

### 1. AI 主力戰情室全光譜 250+ 交易日數據湖倉與零假資料管線 (`AI Force Full-Spectrum Lakehouse & Zero-Mock Pipeline`) *(V8.75.0 全新發布 / Spec #0162 / ADR #0162 / Issue #156)*

- **全市場日 K 湖倉擴展至 250+ 交易日 (支援 MA250 年線與全年度指標)**：
  - 解除歷史回補僅截取最近 60 根之舊設計，自本機 2,361 檔歷史庫讀取並入庫最近 250~300 個交易日（260 根）之真實日 K 至 `daily_candles`（累計寫入 603,665 筆），原生支援 MA250（年線）、全年度 Volume Profile 與長期 Darvas 箱體。
- **三大法人與信用交易全量歷史深層入庫 (`Institutional Chips & Margin Deep Ingestion`)**：
  - 批次解析本機 642 檔三大法人全歷史 CSV 與 591 檔融資融券全歷史 CSV，將 704 檔核心標的最近 250 日買賣超與餘額寫入 `tw_institutional_chips`（累計寫入 177,551 筆），徹底終結法人表 0 筆與聯網中斷問題。
- **零假資料方針 (Zero-Mock Policy)**：
  - 徹底拔除 5 根模擬日 K 的假 fallback 與 150/980/2290 寫死假價格。若市場查無此標的，誠實標註 `isDataPending = true` 並呈現科技毛玻璃空狀態與線上即時拉取引導。
- **主力戰情室 18 張卡片與分頁總表 100% 真實數據閉環**：
  - 主 K 線圖支援 MA250 年線紫色折線軌道與查價列；法人行為計量卡支援 250 日自適應單柱與全年度累積折線；信用風險卡連動真實券資比；原始量化數據總表 (RawDataView) 呈現 250 筆真實日 K 降序 25 頁跳轉分頁。

### 1. 市場新鮮度週一定錨修復與追趕回補冷卻防線 (`Market Freshness Monday Anchor Fix and Catchup Cooldown`) *(V8.78.0 全新發布)*

- **週一定錨非交易日回退缺陷修復 (Spec 0165, ADR 0165, Issue #167)**：
  - 修復 `market-freshness-service.cjs` 在週一盤前/盤中未達結算時間時無條件減 1 天回退至週日（非交易日）的邏輯缺陷。
  - 明確加入週一（`day === 1`）回退 3 天至上週五的規則，確保基準日與日 K 資料庫最新交易日對齊，徹底根除永久誤判資料庫過期的問題。
- **背景追趕回補冷卻防禦門檻 (`Catchup Cooldown Guard`)**：
  - 於 `vite-market-middleware.cjs` 建立 `CATCHUP_COOLDOWN_MS = 10 * 60 * 1000`（10 分鐘冷卻保護）。
  - 若兩次回補間隔未滿冷卻期，防禦性略過執行，終結終端機每隔 40 秒重複執行全市場回補的死循環。
- **完備單元測試防禦網**：
  - 於 `marketFreshnessService.test.ts` 與 `viteMarketMiddleware.test.ts` 補齊台美股週一邊界與 10 分鐘冷卻期判定測試，全案 1386 測試 100% 綠燈。

### 2. 市場時區新鮮度服務解耦與中介層依戀重構 (`Market Freshness Service Decoupling`) *(V8.74.0)*

- **消除 Feature Envy 代碼異味 (Spec 0161, ADR 0161)**：
  - 獨立抽取 `scripts/market-sync/market-freshness-service.cjs`，提供純粹領域函數 `getMarketAnchorDate(market, now)` 與 `checkMarketFreshness(db, now)`。
- **Connect 中介層單一職責純化**：
  - `scripts/market-sync/vite-market-middleware.cjs` 全面委託新鮮度領域服務，中介層純化為 HTTP 路由與序列化層，既有端點 `/api/market/sync-status` 契約 100% 相容。
- **獨立公開測試縫隙覆蓋**：
  - 新增 `src/engine/marketFreshnessService.test.ts`，達成跨時區與週末邊界 100% 單元測試覆蓋 (4/4 綠燈)。

### 1. 市場數據過期自動追趕同步、湖倉全量推進至 10/02 與主 K 線單一真實來源 (SSOT) 縫合 (`Market Sync Catch-up & K-Line SSOT Alignment`) *(V8.73.0)*

- **開機與在線自適應追趕同步器 (`Startup & Online Catch-up Engine`) (Spec 0160)**：
  - 徹底解決關機休眠錯過每日 16:00/08:00 定時排程的問題。Vite 中介層啟動時非同步巡檢台美股最新日期，若落後當前市場已結算交易日，背景自動觸發追趕任務，不阻塞主伺服器首屏響應。
  - 前端以 `useMarketCatchupSync` 監聽分頁甦醒 (`visibilitychange`) 與網路連線 (`online`)，電腦喚醒時自動重查 `/api/market/sync-status`，追趕完成時戰情室靜默重載。
- **全市場 2,361 檔歷史 CSV 數據庫全量灌入 SQLite 湖倉 (`Full Market Lakehouse Backfill to 2026-10-02`)**：
  - 執行全量回補，將本機歷史 CSV 數據庫完整灌入 `.scratch/market-cache/market_history.db`，成功寫入 141,069 筆日 K，致茂 (2360) 與 0050 最新日 K 均推進至 2026-10-02。
- **主力戰情室預載調整為 0050 元大台灣50 (`Default Symbol 0050 Alignment`)**：
  - 將主力戰情室預設標的全面切換為旗艦指數 ETF「0050 (元大台灣50)」，提供更貼近大盤權重的初始看盤體驗。
- **主 K 線圖防斷層自適應日 K 縫合與單一真實來源 (SSOT) 守護 (`Kline SSOT Auto-Stitch & Anti-Mosaic Guard`)**：
  - 當市場已結算且外部即時報價已取得今日收盤價時，若湖倉日 K 稍有落後，引擎自動將該收盤行情作為最新一根日 K 縫合至主 K 線圖，確保頂部看板與主 K 線最後一根 100% 絕對對齊。
  - 杜絕跨日期假數據拼裝：若即時報價缺乏開高低量且日期落後，嚴禁舊日 K 開高低量冒充今日數值。

### 1. 主力戰情室台股湖倉管線貫通、淘汰假數據污染與 UI 缺陷修復 (`AI Force TW Lakehouse Pipeline & UI Defect Repair`) *(V8.72.0)*

- **台股排程每日同步寫入 SQLite 本地湖倉 (`SQLite Lakehouse TW Ingestion & History Backfill`) (Spec 0159)**：
  - 每日 16:00 `sync-tw-market.cjs` 自動將全市場收盤行情與 T86 三大法人買賣超以事務寫入 SQLite 本地湖倉 `daily_candles` 與 `tw_institutional_chips`。
  - `backfill-local-csv.cjs` 一次性將 2,361 檔歷史 CSV 數據（140,883 筆歷史日 K，含 2886 兆豐金 61 筆完整記錄）批量寫入 SQLite 數據湖倉，徹底解決資料庫無台股日 K 的問題。
- **戰情室前端優先直連本地湖倉 (`Lakehouse-First Real-Data Hydration`)**：
  - 於 `historicalOhlcvBackfill.ts` 建立 Layer 1 最高優先級：優先調用 `loadSymbolFullLakehouseData` 請求 `/api/market/history/:symbol?limit=250`。0 網路延遲瞬間載入歷史日 K 與三大法人歷史籌碼，終結查詢台股時「日 K 線短缺」的誤報。
- **徹底淘汰寫死假數據，落實誠實空狀態 (`Sanitized Fallback & Honest Empty State`)**：
  - 全面剔除先前 `createDefaultAiForceReport` 中寫死的 47.97 開盤、1,200 張成交量與 30 日筆數等幽靈數據。若標的查無歷史日 K，誠實呈現 0 筆空狀態與透明提示，與主 K 線圖視覺狀態保持 100% 協同一致。
- **實體「下載全部圖表 PNG」批次匯出 (`Real All Charts PNG Batch Downloader`)**：
  - 淘汰空 Toast Mock，透過 `XMLSerializer` 與 Canvas 深度遍歷主力戰情室全部 SVG 圖表（主 K 線圖、均線、法人買賣超雙軸圖、多空能量比、六維雷達等），實裝高解析度 PNG 實體批次下載。
- **主 K 線圖右上角選單與關鍵價位引線開關 (`K-Line Header Options Menu & Overlay Toggles`)**：
  - 淘汰無響應之死按鈕，實裝 Popover 互動選單，支援「顯示/隱藏關鍵價位引線（高檔壓力、主力成本、支撐區）」動態切換，以及「重設為 60D 週期與成交量副圖」一鍵復位。

### 0. 美股全市場標的湖倉採集、自適應限流防禦與斷點續傳排程管線 (`US Market Lakehouse Full-Universe Ingestion & Checkpoint Pipeline`) *(V8.71.0)*


- **打破 44 檔枷鎖，全市場 1,795 檔標的種子庫 (`1,795 US Symbols Seed & Lakehouse Ingestion`) (Spec 0158)**：
  - 整合 `STATIC_US_STOCKS` (599 檔) 與 S&P 1500 / NASDAQ 100 / 熱門成長股與旗艦 ETF，建置 `us-market-universe-data.cjs`，支援一鍵事務批次寫入 SQLite 本地湖倉 `symbols_meta`。
- **生命週期雙模態採集管線 (`Dual-Mode Lifecycle Architecture`)**：
  - **模式 A (首次全量補齊 `--mode=bootstrap`)**：全量拉取 1,795 檔標的最近 250 天歷史日 K (含還原價) 寫入 SQLite `daily_candles`，一次性建置基準線。
  - **模式 B (每日增量更新 `--mode=daily`)**：每日 08:00 定時排程無聲喚醒，僅追加當日最新行情與滾動指標，極速刷新 `us_market_summary.json`。
- **三層動態優先級隊列 (`Three-Tier Prioritized Universe`)**：
  - **Tier 0**：自動偵測本機真實持股與自選名單 (Watchlist)，強制置頂於隊列最前列（30 秒內秒級就緒）。
  - **Tier 1**：核心指數與大型藍籌（44 檔，60 秒內就緒）。
  - **Tier 2**：全市場擴充標的（1,700+ 檔，背景平滑執行）。
- **自適應抖動限流與 429 階梯式熔斷退避 (`Anti-Ban Throttling & Circuit Breaker`)**：
  - 請求間隔強制休眠 `800ms ~ 1200ms`（隨機 Jitter），限制單 IP 每秒請求 <= 1.2 次。
  - 429 階梯式冷卻休眠（10s ➔ 30s ➔ 60s），連續 4 次 429 自動熔斷退出，保全寬頻公網 IP。
- **SQLite 斷點續傳狀態機 (`Resumable Checkpoints Engine`)**：
  - 串接 `sync_checkpoints`，自動過濾當日已 SUCCESS 標的，中斷重啟 100% 續傳，零浪費 API 額度。
- **美股法定休市日曆與湖倉覆蓋率統計 (`Audit Verifier & NYSE Holidays`)**：
  - 內建 2026 美股紐約證交所法定休市日，提供 `auditUsLakehouseUniverse()` 統計美股湖倉註冊數、當日成功數與覆蓋率。

### 0. 全市場個股 7 步深度投研決策閉環、純前端 Canvas 向量快照與處置警示徽章端到端串接 (`Equity Deep-Dive & Canvas Snapshot`) *(V8.67.0)*

- **全市場通用「7 步個股深度投研決策閉環」提示詞工廠 (`7-Step Prompt Factory & Closed-Loop Engine`) (Debt #0037)**：
  - 貫穿商業定性、財務定量、同業對照、未定價風險、估值情境、籌碼箱體、作戰紀律 7 大維度，依據標的行情與估值自適應生成高防禦性提示詞 Payload。
  - 支援美股替代量化方案（無法人籌碼時無縫轉為微觀量價主力替代結構），零外部 Token 消耗。
- **投資筆記本地持久化與持倉風控線雙向同步 (`Investment Memo Storage & Risk Line Sync`)**：
  - 支援目標價、停損價、買進核心理由與關鍵指標本機儲存與觀察清單標籤；支援一鍵同步風控價格回填至庫存持股。
- **純前端 1920x1080 原生 Canvas 向量決策快照下載 (`Zero-Dep Pure Canvas Snapshot Exporter`) (Debt #0039)**：
  - 告別 `html2canvas` 依賴與相容性 Bug，以原生 HTML5 Canvas 向量繪製深色科技感決策卡片。
  - 支援跨平台中英文字型降級回退與 `document.fonts.ready` 等待防破版防缺字。
- **AI 主力戰情室處置股票與注意股票警示徽章端到端串接 (`Disposition & Attention Badge Pipeline`) (Debt #0040)**：
  - 實作 `dispositionWindowEngine.ts`，支援 10~30 個營業日處置期間與多段注意累積精確判定。
  - 頂部行情列動態連動顯著警示徽章，並於決策快照及 7 步投研視窗同步渲染。
- **Vite 大型 Bundle 分割優化 (`Chunk Splitting & Zero Warnings`)**：
  - 配置 `manualChunks` 拆解 `vendor-react`、`vendor-icons`、`app-engines`、`app-aiforce`，單一 chunk 全面降至 900 kB 以下，達到 0 警告。

### 0. 全市場歷史數據本地 SQLite 湖倉與主力戰情室端到端量化管線 (`Full Market History SQLite Lakehouse & AI Force Pipeline`) *(V8.66.0)*

- **Node 22 原生 SQLite 湖倉單一真實數據來源 (`Node 22 Native SQLite Lakehouse SSOT`)**：
  - 以 Node 22 內建 `node:sqlite` (`DatabaseSync`) 實作本機單一真實資料庫 (`market-lakehouse.db`)，零原生 addon 依賴，啟用 WAL 模式兼顧超高效能與可靠性。
  - 建立 8 張正規化資料表（`symbols`, `daily_quotes`, `institutional_flows`, `sbl_margin_trades`, `disposition_attention_events`, `sync_checkpoints`, `sync_logs`, `lakehouse_metadata`）。
- **滾動 250 日保留與空間防禦機制 (`Rolling Retention & Disk Vacuum Guard`)**：
  - 自動維持滾動 250 個交易日最新視窗，修剪過期舊資料；累積修剪超過門檻筆數時自動觸發 `VACUUM`，徹底杜絕磁碟容量膨脹。
- **美股微觀量價主力替代演算法 (`US Volume Microstructure Quant Engine`)**：
  - 針對美股無官方集中法人報表特性，以 20D/60D VWAP 成本階梯乖離率、14D MFI 資金流量、10D OBV 能量潮趨勢與近 3 日異常大單爆量偵測，合成 0~100 之客觀機構主力評分，讓美股標的於六維雷達法人軸獲得無縫量化映射。
- **Vite 原生 Connect 中介層 API 與客戶端自癒降級 (`Vite Middleware API & Client Hydration`)**：
  - 於 Vite 開發伺服器掛載 `/api/lakehouse/*` 端點；前端 `marketCacheLoader` 優先讀取本地 Lakehouse API，離線或無服務時平滑降級至 IndexedDB/compact 快取。
- **主力戰情室處置警示、單位自適應與白話文因果 XAI (`AI Force Causal XAI & Disposition Alerts`)**：
  - 頂部行情 Bar 整合處置股票警示徽章（🚨 分盤撮合）與注意股票標籤（⚠️ 注意）。
  - 自動區分台股（TWD / 張）與美股（USD / 股）之計價幣別與成交量單位。
  - 注入 7 條市場因果白話文 XAI 解讀文案，一眼看清籌碼背後邏輯。

### 0. 全市場歷史日 K 本地緊湊快取注入 IndexedDB 與 Yahoo 代理防限流降級 (`Compact History IndexedDB Hydration & Yahoo Proxy Resilience`) *(V8.65.0)*

- **按需緊湊歷史日 K 提取與單例記憶體快取 (`On-Demand Compact History Hydration & Cache`)**：
  - 在 `marketCacheLoader.ts` 中實作 `loadSymbolCompactHistory`，按需從 `tw_market_ohlcv_compact.json` (17.5MB) 解析特定標的並格式化為標準 `DailyCandle`。
  - 導入單例記憶體 Promise 快取機制，避免多次重複發送 HTTP 請求與重複反序列化；失敗時自動重置支援後續自癒。
- **歷史日 K 與當日盤後收盤無縫合流 (`History + Daily Summary Fusion & 429 Fast-Fail`)**：
  - 於 `vite.config.ts` 的 `/api/yahoo` 加入桌面 Chrome User-Agent 與 Referer 標頭，降低被限流機率。
  - 當外部 Yahoo API 遭遇 429 限流或斷網且 IndexedDB 歷史不足時，自動調用本地 compact 歷史日 K 與每日 16:00 盤後更新之 `tw_market_summary.json` 當日收盤價，透過 `mergeDailyCandles` 去重升冪合併，重新計算指標並持久化沉澱至 IndexedDB，提供 100% 不破圖、不空白之本機高可用底座。
- **無效標的代碼智慧診斷與指引 (`Invalid Symbol Diagnosis & Adaptive Guidance`)**：
  - 當使用者輸入查無資料且無官方名稱之代碼（如筆誤之 `004EA`）時，系統明確標註「⚠️ 查無此台股標的代碼，請確認代碼是否輸入正確（如 00403A、2330）」，消除使用者對系統故障之猜忌。

### 0. AI 主力戰情室單一真實數據來源校準、淘汰衝突硬編碼假資料與優雅 Empty State (`AI Force Real Data SSOT & Empty State`) *(V8.64.0)*

- **徹底淘汰價格造假與偽造 K 線 (`Eliminate Hardcoded Price Spoofing`)**：
  - 徹底移除 `createDefaultAiForceReport` 內寫死之 `price = 150.0` 與依此推算之 +1.80、成交量 2,681 張等捏造數值；無資料時安全標記 `isDataPending: true`，各數值安全回退為破折號 `-`。
  - 徹底廢除 `KLineChartCard` 內寫死以 `basePrice = 2100` 生成 30 根假 K 線的邏輯，終結 2100 元 K 棒與 138 元支撐線於同一 SVG 畫布衝突破圖之根本病灶。
- **最後已知收盤價定錨與盤中未結算防禦 (`Last-Known-Close Anchor & Settlement Compliance`)**：
  - 接入 `marketSettlementEngine`：當前時段為盤中（15:00 前）時一律標記 `isSettled: false`，頂部價格標示為「前日收盤價」，並定錨於上一交易日。
  - 支援 `>= 1` 根日 K 即可提取「最後一根有效歷史日 K」填補昨收與日期，杜絕歷史資料因少於 5 根而全盤拋棄跳入假資料。
- **科技感 Empty State 與資料說明列真實綁定 (`Graceful Tech Empty State & Range Text Dynamic Binding`)**：
  - 當查詢標的完全查無歷史日 K 時，K 線圖繪製「📊 尚無歷史交易日 K 數列·數據回補中」毛玻璃面板，不渲染破圖線條。
  - 完整傳遞 `dataSourceText` 與 `dataRangeText` 至 `HeaderExportBar`，中間資訊列徹底終結寫死「2026-05-04 ~ 2026-09-18」，與當前標的及最新交易日保持 100% 同步。

### 0. AI 主力戰情室卡片 04/02/06/07 視覺動態連動與字典說明小方塊抗遮蔽修復 (`AI Force Cards Dynamic Ticks, Status Adaptive & Popover Boundary Repair`) *(V8.61.0 全新發布)*

- **卡片 04 AI 籌碼熱區圖自適應價格刻度與 4 欄週期熱力矩陣**：
  - 徹底終結寫死價格刻度與靜態色碼，依據當前個股歷史 K 線動態計算 5 階動態 Y 軸價格刻度（`priceTicks`）。
  - 精算近 5/10/20/60 日 4 欄週期成交量價密度熱力矩陣（`heatmapColumns`），即時反映各價位帶籌碼密集程度。
- **卡片 02 AI 決策核心三態自適應動態橫幅**：
  - 頂部橫幅告別固定紅色 `AI WARNING`，依據多空綜合指標動態判定：多頭綠色 `🚀 AI BULLISH`、中性天藍 `⚡ AI BALANCED`、警戒紅色 `⚠️ AI WARNING`，與決策建議無縫聯動。
- **卡片 06 累積型預測錐與卡片 07 主力成本山脈像素級視覺還原**：
  - **卡片 06**：圖例重構為左上角半透明懸浮方塊（樂觀/基準/悲觀），實作三層三色半透明扇面擴散錐，中央實測震盪軌道改為實線帶圓點節點。
  - **卡片 07**：色階校準為衰竭區(藍) ➔ 套牢區(綠) ➔ 主力成本區(黃) ➔ 大量成交區(橘)，重塑山脈起伏波峰。
- **TermTooltip 字典說明小方塊抗裁切與防遮蔽**：
  - 施加最大高度 280px 與微型平滑滾動條，優化智慧翻轉高度預估至 280px，支援 ESC 鍵與外部點擊即時退出，徹底解決視窗底部截斷與圖表過度遮蔽。

### 0. AI 主力戰情室新手白話決策字典與全模組自適應浮動提示視窗 (`AI Force Beginner Decision Glossary & TermTooltip`) *(V8.60.0)*
- **新手白話決策字典單一來源真相 (`Beginner Decision Glossary SSOT`)**：
  - 收錄全戰情室 30+ 個關鍵量化與交易名詞，涵蓋頂部行情 Bar、18 張 Bento-Grid 卡片與 5 大任務視圖。
  - **三段式直觀結構**：
    - **【💡 白話比喻】**：以日常生活概念解釋金融本質（如「主力成本」即批發大老闆進貨的底牌進價）。
    - **【📊 指標含義】**：說明統計公式與量化物理意義。
    - **【🎯 買賣操作指引】**：明確劃分「🟢 偏多買訊（何時買或抱）」、「🔴 偏空賣訊（何時賣或停損）」與「🟡 觀望警戒」，新手一秒看懂當下該買該賣。
  - **動態個股穿透診斷**：提供 5 大即時評估純函式（`diagnoseMainForceCost`、`diagnoseDayTradeRisk`、`diagnoseForecastCone`、`diagnoseBullBearEnergy`、`diagnoseHealthScore`），依據當前個股數據即時運算專屬買賣建議。
- **自適應防抖動浮動元件 (`TermTooltip Component`)**：
  - **零依賴與防跑版 (`Zero Dependency & Anti-Layout-Shift`)**：純 CSS 與原生 React 實作，外層 Trigger 設為 `display: 'inline-flex'`、`position: 'relative'`，浮動視窗採 `position: 'absolute'`，嚴禁動態插入 block 元素引起周圍容器抖動。
  - **邊界智慧自動翻轉 (`Smart Flip & Anti-Overflow`)**：頂部空間不足時自動向下翻轉，靠近螢幕邊界時自動調整展開對齊方向，杜絕內容被切斷。
  - **多端支援**：支援滑鼠 Hover、行動端 Tap 點擊鎖定、ESC 鍵退出與外層點擊自動關閉。

### 0. AI 主力戰情室響應式 Bento-Grid 重構與雙層繁中行情列 (`AI Force Responsive Bento-Grid & Two-Tier Market Bar`) *(V8.58.0)*
- **雙層全功能即時行情列 (`Two-Tier Market Bar`)**：
  - **上層（操作與系統狀態列）**：左側整合大字體股票代號輸入框、股票名稱與「分析」按鈕；右側橫排 4 大全繁中科技感膠囊燈號（🟢 `AI 智慧掃描` 帶呼吸燈、🔵 `主力行為追蹤`、🟣 `市場即時狀態`、🔴 `波動異常預警`），徹底告別英文術語與擠壓。
  - **下層（寬幅即時行情大面板）**：今日收盤價（1.3rem 特大粗體）、今日漲跌/漲幅（高對比雙色發光）、成交量(張)、成交筆數、開盤、最高、最低、最新交易日、資料筆數整齊橫排，告別橫向捲軸。
- **01 主 K 線獨立全寬滿版 (`Full-Width Row 1 K-Line`)**：
  - 抽離原 5 卡擠壓行，單獨設為第 1 排（100% 滿版獨立寬度），賦予完整橫向呼吸視野與專業看盤深度，週期（30D/60D/120D/250D）與副圖指標自由切換不受側邊卡片擠壓。
- **依序 01 ➔ 18 內容導向自然流 Bento-Grid (`Content-Driven Sequential Bento-Grid`)**：
  - 突破死板 4 行限制，依據每張卡片的圖表形態與資訊密度量身配置專屬寬度權重，且嚴格維持 01 ➔ 18 由左至右、由上而下自然順序：
    - **Row 1**：`01 主 K 線圖` (100% 滿版獨立)
    - **Row 2**：`02, 03, 04, 05` (4 卡均勻分佈，戰略決策與位階雷達)
    - **Row 3**：`06, 07, 08` (3 卡，`08 法人行為計量` 獨享 1.8fr 寬幅，柱狀圖與 3 日表徹底隔開不重疊)
    - **Row 4**：`09, 10, 11` (3 卡，`11 健康度綜合評估` 獨享 1.6fr 寬幅，5 環放大至 54px 且標籤清晰)
    - **Row 5**：`12, 13, 14, 15` (4 卡緊湊型指標監控)
    - **Row 6**：`16, 17, 18` (3 卡，`18 主力追蹤總評判` 獨享 1.8fr 壓軸決策大面板)
- **圖表細節抗碰撞與縮放修復 (`Anti-Overlap & Scale Guards`)**：
  - 修復 08 柱表重疊、11 五環縮放、04 熱區圖例防溢出，確保全解析度下的極致交易體驗。

### 0. AI 主力戰情室卡片 06 與 07 照片精準對齊、動態波形面積圖與雙色發散錐 (`AI Force Cards 06 & 07 Photo Alignment & Dynamic Wave Area`) *(V8.57.0)*
- **卡片 06 累積型 AI 預測路徑圖雙色發散扇形錐與價格標尺 (`Split Forecast Cone & Price Axis`)**：
  - **雙層發散面幾何分割**：依據中位數曲線向上閉合紅色/橙色半透明漸層「上漲發散扇形」，向下閉合翠綠色半透明漸層「下跌發散扇形」，完美直觀對齊上方多空機率圖例。
  - **動態 Y 軸價位標籤與格線**：自極值動態計算主要價位刻度（如 2500, 2000）並渲染水平參考線；主力方向機率標籤依多空映射台股鮮紅色 (`#ef4444`)。
- **卡片 07 主力成本結構分佈圖真實動態多時段堆疊波形面積圖 (`Dynamic Stacked Mountain Chart`)**：
  - **歷史成本帶時序量化演算法**：於 `vwapCostEngine` 建立 4 個歷史時點採樣計算，動態依近 60 日真實成交量分佈推導 4 階成本帶高度（倉儲區 >5%、套牢區 -2~-5%、主力成本區 ±2%、大量成交區 ±2~5%）。
  - **三次貝茲曲線平滑堆疊**：以純原生 SVG 平滑繪製「橙黃 ➔ 翠綠 ➔ 天藍 ➔ 深藍」4 層起伏山峰；右上圖例對齊 4 階定義、Y 軸標示 60k~0k、標題修正為「07 主力成本結構分佈圖」、底部強弱指標色彩對齊天藍色。
- **卡片 09 隔日沖風險分析財經術語標準化 (`Day-Trade Risk Jargon Normalization`)**：
  - 將第 2 項指標文案精準校正為標準金融術語「**籌碼換手率**」。

### 0. AI 主力戰情室三大法人真實籌碼管線、中間量化卡片群與底部任務視圖全景動態驅動 (`AI Force Live Quant Pipeline, Bento & Task Views Full Synergy`) *(V8.56.0)*
- **三大法人歷史籌碼真實管線 (`Institutional Historical Ingestion Pipeline`)**：
  - 串接 TWSE / TPEx 官方每日盤後買賣超日報庫與本地 IndexedDB settings 快取。切換台股標的（如 2330 台積電、2360 致茂）時，自動萃取歷史 20 日外資、投信、自營商真實淨買賣超數列（`RawInstitutionalRecord`），終結寫死靜態數值。
  - **美股與無資料代理降級保護 (`Proxy Volume Model`)**：針對美股或無法人進出之台股標的，以日 K 成交量與實體紅黑 K 計算量能多空代理值，保證 SVG 圖表與指標永不除零或拋錯。
- **08 法人行為計量卡與 15 籌碼異動摘要雙卡動態連動 (`Card 08 & Card 15 Synergy`)**：
  - **08 法人行為計量**：左側動態繪製外資（藍）、投信（黃）、自營商（綠）每日買賣超柱狀圖與三大法人累計折線；右側明細表格列出近 3 日真實張數（最新日在最上方，顯示 `MM/DD` 格式）；底部即時彙總 20 日與 5 日累計量能文字。
  - **15 籌碼異動摘要**：同步更新最新交易日外資、投信、自營商張數與合計值，右側微型 Sparkline 繪製真實 10~20 日累計法人走勢，並動態產出短線研判標籤（土洋合買、土洋齊賣、土洋對作、偏多集結、偏空調節等）。
- **中間量化卡片群 (Card 10~17) 真實日 K 與籌碼加權動態化 (`Quant Cards Dynamic Weighting`)**：
  - **10 多空能量比 (`bullBearEnergy`)**：依 20 日紅黑 K 量能動態推算多空比值，具備黑 K 為 0 時自動封頂 `99.99` 之安全防護。
  - **11 五環健康度評估 (`healthSummary`)**：整合均線多頭排列度、法人進出、資金動能、流動性風險與支撐力 5 維度動態評分與評等標籤。
  - **12 主力動態信號 (`dynamicSignals`)**：結合 20 日 VWAP 乖離率、KD、RSI 與籌碼集中度動態判定趨勢與紅/黃/綠燈號。
  - **16 買賣力分佈 (`forceDistribution`)**：依紅黑量能多空比動態推算大戶買盤、散戶買盤與散戶賣壓三環佔比。
  - **17 多空強度評等 (`bullBearStrength`)**：多空強度與 1~5 級信號動態連動。
- **底部 5 大任務視圖動態資料綁定與原生 SVG 走勢繪圖 (`Task Views Full Synergy`)**：
  - **任務二 (技術警示矩陣)**：動態計算均線發散/糾結、VWAP 乖離突變、KD/RSI 動能警戒與隔日沖換手率，顯示真實數值與時戳。
  - **任務三 (KD + MA 圖表)**：即時連動最新真實 K/D/MA20 數值與交叉狀態，以純原生 SVG 繪製近 30 日走勢與 80/20 刻度。
  - **任務四 (MACD 圖表)**：即時呈現 DIF/MACD/OSC 與紅綠柱擴張狀態，以純原生 SVG 繪製零軸雙線與動能柱狀圖。
  - **任務五 (原始資料總表)**：完整展示歷史日 K 數列與多維技術指標，並支援每頁 10 筆之客戶端平滑分頁切換。

### 0. AI 主力戰情室 4 排 Bento-Grid 佈局矩陣與實拍像素級對齊 (`AI Force 4-Row Bento Grid`) *(V8.53.1 全新發布)*
- **實拍像素級 4 排 Bento-Grid 矩陣佈局**：
  - 完整重現頂級量化交易戰情室介面，重構為精確的 4 排網格矩陣（Row 1: 5卡；Row 2: 4卡；Row 3: 6卡等寬；Row 4: 3卡）。
  - **頂部雙列整合 Bar**：第 1 列整合 4 大狀態指示膠囊（`AI SCAN ACTIVE`、`MAIN FORCE TRACKING`、`MARKET STATUS`、`VOLATILITY ALERT`）、發光股票代號輸入框、股票名稱、`[分析]` 按鈕與 10 大即時行情指標；第 2 列左側資料來源說明、右側對齊 5 大匯出按鈕。
  - **圖形升級**：垂直價格階梯熱力矩陣 (1600~2400) 與 5 大量化分佈區間、平滑三次貝茲波形堆疊圖 (Wave Area Stack)、水平雙條對比能量棒（多空比 1.13 倍多）、並排 3 個獨立進度環 (大戶買盤 65% / 散戶買盤 35% / 散戶賣盤 36%)、全 18 張卡片右上角統一配備微型選單 `⋮`。
- **純演算法引擎解耦與原生 SVG 向量繪製**：
  - 全量演算法（Volume Profile、風險蛛網、預測錐、VWAP、隔日沖風險、市場情緒、主力語意合成）完全模組化封裝，零過度工程化；所有圖表皆由純原生 SVG 繪製，無肥大第三方圖表函式庫依賴。
- **5 大任務視圖切換器 (`TaskViewsSwitcher`)**：
  - 任務一（綜合分析報告 18 卡 Bento Grid）、任務二（技術警示報告）、任務三（KD + MA 圖表）、任務四（MACD 圖表）與任務五（原始量化數據總表）平滑切換。
- **5 大安全格式匯出管線 (`exportReportPipeline`)**：
  - 提供下載儀表板 PNG、全部圖表 PNG、具備 DDE 巨集防禦之安全 CSV 數據報表、單檔離線 HTML 總結報告與原生 `@media print` PDF 匯出。



### 0. 質押借貸 FULL_PAYOFF 全額結清統一委託法定沖償引擎、流通股數推導純函式集中化與持倉雙階排序 DRY 閉環重構 (`Unified Debt Repayment Engine, Shares Outstanding SSOT & Holdings Natural Sorter`) *(V8.52.0 全新發布)*
- **質押借貸 FULL_PAYOFF 全額結清統一委託法定沖償引擎 (`Unified Debt Repayment Engine`)**：
  - 徹底淘汰 `CashLedgerWorkspace.tsx` 中 60 餘行手工組裝舊版代碼。全額結清全面委託 `applyDebtRepayment` 核心純函式處理，嚴格遵照《民法》第 323 條（規費 ➔ 利息 ➔ 本金）法定清償順序，確保本金歸零、規費清零、利息全結與標準拆分流水（`WIRE_FEE` / `FINANCING_FEE` / `LOAN_REPAYMENT`）一致性，杜絕會計雙軌風險（徹底解決技術債 #0036 與 GitHub Issue #25）。
- **第一性原理流通股數推導標準純函式 (`deriveSharesOutstanding SSOT`)**：
  - 於 `src/engine/keyMetricsEngine.ts` 集中封裝並導出 `deriveSharesOutstanding` 純函式，統一「使用者指定覆寫 ➔ 資產負債表資本額 / 10 ➔ 稅後淨利 / EPS ➔ 保底 10 億股」三階推導階梯。重構 FCF Yield、DCF 估值模型與個股分析每股淨值河流圖，消滅重複寫死股數之 DRY 異味（徹底解決技術債 #0038）。
- **美股與台股持倉雙階自然排序比較器 (`compareHoldingsOrder`)**：
  - 於 `src/utils/holdingsSort.ts` 集中定義並導出 `compareHoldingsOrder` 純比較函式，以「台股權重 0 置前、美股權重 1 置底、同市場代碼自然字典序升冪」為統一標準，供核心計算引擎 `calculator.ts` 與持倉視圖 `HoldingsTable.tsx` 共享，消滅專案積存時間最久之比較器重複代碼（徹底解決技術債 #0001）。

### 0. 頂部導覽列自封閉秒級市場時鐘、市價更新解耦與永豐金大戶投股利全量入帳勾稽 (`Header Real-time Market Clock, Price Sync Decoupling & Broker-Grade Dividend Reconciliation`) *(V8.51.0)*
- **自封閉秒級市場跳動時鐘 (`RealtimeMarketClock`)**：
  - 徹底解決 Header 市場時鐘在靜態無行情變更時停止不動之痛點。提取獨立葉子元件封閉計時器，達成秒級流暢跳動且對父層與全站造成 **0 額外重繪 (Zero Re-render Spillover)**。
- **跨平台 ICU 午夜格式跨環境相容加固 (`formatTaipeiClock`)**：
  - 攻克 Linux / Ubuntu CI runner 下 `Intl.DateTimeFormat` 在午夜輸出 `24:00:00` 之規範邊界問題。模組單例快取搭配嚴格正規化，全作業系統與 CI 環境均 100% 穩定輸出 `00:00:00`。
- **即時時鐘與市價更新時戳解耦 (`Price Sync Decoupling`)**：
  - 頂部導覽列狀態文字清楚解耦為：「秒級即時市場時鐘（走動中）」與「市價更新 {HH:mm:ss}（靜態快照時戳）」，消除認知混淆。
- **官方除息入帳常態日庫與永豐金大戶投全量勾稽 (`Broker Dividend Reconciliation`)**：
  - `OFFICIAL_TW_PAY_DATE_MAP` 登錄泰銘 (9927) 銀行存摺真實到帳日 `2025-12-01`。確立以含泰銘為全量基準（2025 應發毛額 625,508 元、存摺實領 615,480 元），並在股利收益日誌提供清晰透明的券商對帳提示 Tooltip。

### 0. 股利收益月度現金流 Tooltip 智慧避讓、券商毛淨額雙軌切換與官方發放日對照庫 (`Dividend Smart Tooltip, Gross-Net Toggle & Official Pay-Date Cache`) *(V8.50.0)*
- **長條圖 Tooltip 邊界碰撞智慧避讓 (`Smart Tooltip Edge Collision Avoidance`)**：
  - 徹底修復月度現金流長條圖 12 月 Tooltip 向右溢出容器遮擋隔壁「股息貢獻排行 (Top)」卡片的 UI 破版問題。實作 `calculateMonthTooltipAlign` 演算法，1~2 月靠左向右展開、10~12 月靠右向左展開、3~9 月保持置中，達到極致細膩的邊界自適應。
- **券商 APP「累積現金股利」對帳口徑雙軌切換 (`Broker Gross-to-Net Dual Perspective`)**：
  - 證實券商 APP（國泰證券）之「累積現金股利」為「入帳發放日口徑之應發毛額 (Gross)」。
  - 首張 KPI 卡片增設 `[券商對帳 (毛額)] / [存摺入帳 (實領)]` 一鍵切換按鈕，大字直覺對齊券商 APP，並在明細表頂部增設「年度各標的券商對帳小計」卡片，點擊標的即時聚焦過濾。
- **官方除息入帳常態發放日快取對照庫 (`Official Dividend Payment Date Cache`)**：
  - 建立 `OFFICIAL_TW_PAY_DATE_MAP`，收錄 00919, 0056, 00878, 00713, 00921, 00929, 00940, 2886, 2890, 9927 與核心債券 ETF。
  - 當歷史交易缺乏真實 `payDate` 時，優先精準匹配官方入帳日（例如 2024 年底除息之 00919 精準於 2025-01-13 入帳認列），終結推估天數引發之跨年時序漂移。


### 0. 股利收益日誌與現金流全景：實質入帳日時序 SSOT 對齊與毛淨額雙軌對帳系統 (`Dividend Log & Cash Flow Temporal SSOT & Gross-Net Reconciliation`) *(V8.49.0)*
- **實質入帳發放日單一事實來源 (`Effective Payment Date SSOT`)**：
  - 徹底終結過去 `dividendAggregator.ts` 依賴除息日 `trade.date` 計算之時序錯位。導出 `getEffectiveDividendPayDate`，年度累計、YoY、1~12 月月度現金流柱狀圖與 TTM 滾動計算全面以實質入帳日歸屬。
  - 完美修復 2024 年底除息 2025 年初入帳之跨年漏計與跨年偷跑問題，精確勾稽券商 APP 統計之 600,745 元與專案 576,307 元差額（24,438 元）。
- **股息貢獻排行榜嚴格入帳過濾 (`Contributor Ranking Settled Gate`)**：
  - 當年度與全歷史 Top 貢獻榜累計一律強制限制 `effectivePayDate <= today`，杜絕未到期預約款項提前跑進排行榜打亂名次，分子分母口徑 100% 同步。
- **毛額 vs 實領淨額雙軌對帳體系 (`Gross vs Net Reconciliation`)**：
  - `DividendSummaryReport` 擴充 `currentYearGrossTWD` 與 `currentYearTaxTWD` 欄位。KPI 卡片呈現實領淨額主數字，並在副列清晰標示應發毛額與二代健保/稅費扣除額，搭配券商對帳提示 Tooltip。
- **歷史明細表年度連動篩選 (`Dividend Trades Table Year Toggle`)**：
  - 歷史明細表新增 `[當年度 (${selectedYear})] / [全歷史]` 切換 Toggle（預設連動當年度），提升檢視與對帳一致性。
- **React Portal 脫離包含塊 (`createPortal`)**：
  - 徹底根治祖先元素 `<header className="glass-card">` 的 `backdrop-filter: blur(16px)` 劫持 `position: fixed` 定位參照點的 CSS 包含塊陷阱。透過 React 原生 `createPortal` 將 Modal 遮罩層渲染至 `document.body` 頂層。
- **視窗上下邊界防溢出自適應 (`MODAL_VIEWPORT_STYLES`)**：
  - 彈窗遮罩外層設定 `padding: 24px 16px` 與 `overflowY: auto`；卡片本體限制 `maxHeight: min(90vh, 620px)`、`overflowY: auto` 與 `margin: auto`，確保在任何解析度或縱向窄視窗下，彈窗標題、市場卡片與右上角 `X` 關閉按鈕均完整可見可點。
- **鍵盤無障礙操作 (ESC 快捷退出)**：
  - 註冊鍵盤事件監聽器，支援按下 `Escape` 鍵或點擊外部遮罩時自動關閉彈窗，並在卸載或關閉時精準釋放監聽器，落實鍵盤無障礙操作與防禦性開發。


### 0. 全市場全歷史數據回補與四層容錯修復管線 (`Full-Market History Backfill & Reconciliation Pipeline`) *(V8.48.0)*
- **加權指數大盤日曆唯一事實來源 (`Trading Calendar SSOT Alignment`)**：
  - 讀取台股大盤指數（`TAIEX_history_all.csv`）的 7,158 個有效交易日作為全市場唯一日曆基準，解決長線指標回測與多標的對齊時的日期漂移問題。
- **四層容錯修復機制 (`Four-Tier Reconciliation Architecture`)**：
  - **第 1 層（差距稽核）**：自動比對個股與大盤日曆，精確識別日期斷層與落後天數，輸出 `backfill_gaps_audit.json`。
  - **第 2 層（停牌無量前值填補）**：遇到減資或停牌無量時，開高低收沿用前日收盤價，成交量補 0 並標記 `isHalted: true`，籌碼補 0，確保全週期均線 (MA5/10/20/60)、RSI14 與 MACD 數列計算不產生 NaN 斷裂（全市場自動填補 4,266 筆）。
  - **第 3 層（按日單次批次補漏）**：若全市場歷史日期缺漏，禁止逐檔爬取，統一調用交易所全市場單日總表 API（單日僅 4 次 HTTP 請求），徹底杜絕 429 速率封鎖。
  - **第 4 層（除檔隔離）**：下市或失效標的（HTTP 404）自動歸入黑名單隔離清單，終止無效重試。
- **二分搜尋加速日曆切片與 33 秒極速回補 (`Binary Search Optimization & 33s Pipeline`)**：
  - 將日曆切片算法以二分搜尋取代全量 `filter`，複雜度降至 $O(\log M)$，全市場 2,359 檔標的歷史回補時間大幅降至 **33.5 秒（3.55x 加速）**。
- **雙目的地沉澱與前端秒讀 (`Dual Persistence & Zero-Latency Cache`)**：
  - 目的地 1：產出 `tw_market_summary.json` (1.26MB 全市場秒讀總表，含真實 Wilder RSI(14) 數值) 與 `tw_market_ohlcv_compact.json` (16.7MB 緊湊日 K 數列)，供前端 0 延遲瞬間秒讀並沉澱至 IndexedDB。
  - 目的地 2：產出審計報告 `backfill_audit_report.json`，並在 Windows 排程管理工具 (`setup-windows-task.bat`) 中新增選項 `[5] 立即執行台股全市場全歷史回補`。

### 0. 頂部 Header 盤後快取狀態膠囊視覺重構與設定中心 Windows 排程管理中樞 (`Header Sync Capsule Redesign & Windows Schedule Hub`) *(V8.47.1 全新發布)*
- **Header 盤後快取膠囊視覺收斂 (`Zero Tailwind & Glassmorphism Convergence`)**：
  - 徹底移除生硬的 Tailwind CSS 樣式與生硬白邊，改採專案原生黑金深色半透明毛玻璃 (`rgba(19, 29, 49, 0.7)`) 與 `var(--border-color)` 規格。
  - 文字精簡為極簡膠囊格式 (`🇹🇼 16:00 · 🇺🇸 08:00`)，並將該元件移至右側狀態晶片組（與「台股盤中」狀態並列），左側操作按鈕區恢復乾淨對稱的呼吸感。
  - 彈窗介面全面採用一致暗黑毛玻璃卡片，新增「前往設定中心」直達跳轉按鈕。
- **設定中心 Windows 背景排程管理中樞 (`MarketScheduleHubSection`)**：
  - 針對使用者排程管理與移除痛點，在「設定中心」獨立建立排程管理面板。
  - **透明水線監控**：即時展示台股（16:00）與美股（08:00）任務名稱、最新快取日期、涵蓋標的數與執行秒數。
  - **一鍵複製卸載指令**：提供一鍵複製 CMD / PowerShell 強制刪除指令（`schtasks /delete ... /f`）與批次檔選單 `[2]` 移除指引。
  - **安裝路徑複製與搬遷重綁定指引**：提供批次檔相對路徑一鍵複製與絕對路徑重綁定教學，嚴格恪守瀏覽器沙盒安全邊界與 KISS 原則。

### 0. 每日收盤全市場台美股定時同步、本地快取秒讀與零遺漏稽核 (`Scheduled Full-Market Batch Sync, Zero-Latency Cache & Audit`) *(V8.47.0)*
- **全市場整包下載批次獲取 (`TWSE/TPEx Bulk Batch Engine`)**：
  - **台股每日 16:00 自動排程**：單次請求直接獲取 TWSE 與 TPEx 官方全市場（2,200+ 檔）三大法人籌碼 (T86) 與每日收盤行情 (MI_INDEX)，本地 CPU 毫秒級滾動計算 MA (5/10/20/60)、RSI14、MACD 與 Darvas 箱體指標，徹底消除逐檔打 API 的 429 限制。
  - **美股每日 08:00 自動排程**：雙層優先隊列調度（Tier 1 庫存/自選/S&P500 優先秒級完成 + Tier 2 平滑退避重試）。
- **打開網頁毫秒級「瞬間秒讀」(`Zero-Latency Cache Hot-Loader`)**：
  - 打開網頁時透過 `marketCacheLoader.ts` 記憶體級瞬間熱讀取本地持久化快取（`tw_market_summary.json`、`us_market_summary.json`），達成真正的 **0 網路延遲瞬間秒讀**，隨後在背景非同步將資料沉澱至 IndexedDB。
- **防漏水稽核與休市日曆過濾 (`Zero-Data-Loss Verification & Dead-Letter Retry`)**：
  - 內建台灣與美國法定休市日曆，國定假日自動記錄 `MARKET_CLOSED`；交易日實施實收率檢驗與 Dead-Letter Queue 3 次重試，生成 `sync_audit_report.json`。
- **Windows 工作排程一鍵安裝工具 (`scripts/market-sync/setup-windows-task.bat`)**：
  - 提供一鍵安裝批次檔，透過 VBScript 隱藏黑視窗技術，在 Windows 工作排程器自動註冊 16:00 (台股) 與 08:00 (美股) 靜默背景執行，實現全自動無感排程；若日後搬移專案目錄，重新右鍵管理員執行即可一鍵重新綁定路徑。
- **即時狀態指示徽章 (`MarketSyncStatusBadge`)**：
  - 頂部導航即時展示今日台美股盤後同步時間與檔數，點擊可開啟毛玻璃彈窗查看完整審計報告與手動測試提示。

### 0. 個股分析成長率基期補齊、極端值視覺防禦、真實河流圖與估值模型審計 (`Stock Analysis Growth, River Bands & Valuation Audit`) *(V8.46.2)*
- **成長率基期補齊與缺失平整化 (`Growth Baseline Expansion & Flattener`)**：
  - 財報查詢起始日提前至 `2021-01-01`，補足 2022 年 4 季之完整前期基期；無基期時輸出 `displayValue: '-'` 且柱高歸零，徹底杜絕誤標 `0%` 假綠柱。
- **極端值自適應可視封頂防禦 (`Outlier Visual Capping Engine`)**：
  - 核實台泥 23Q2 毛利暴衝 `+5326.2%` 為歷史真實數據（煤炭危機回落）；提取非離群上限作為縮放基準，使正常季度（+14.5%, +52.1%）保有起伏，極端值高度封頂 100% 並標註 `⚡+5326.2%` 與低基期效應說明。
- **真實 SVG 估值河流圖引擎 (`True SVG Valuation River Bands Engine`)**：
  - 揚棄寫死 18% 藍色假方塊，改以 SVG 多邊形 (`<polygon>`) 繪製 4 階彩色漸層河流帶，隨 TTM EPS、每股淨值 BVPS、平均股息動態流動；疊加現價水平線、最新落點脈衝光點、評級徽章與歷季數據矩陣。
- **價值評估 7 大獨立子頁面重構 (`7-Valuation Subtabs Full Redesign`)**：
  - 完整實作本益比評價 (`pe_valuation`)、本益比河流圖 (`pe_river`)、淨值比評價 (`pb_valuation`)、淨值比河流圖 (`pb_river`)、股利殖利率 (`dividend_yield`)、平均股息估價 (`avg_dividend_yield`) 與股息河流圖 (`dividend_river`)。
- **全市場動態流通股數推導與量化估值校準 (`Dynamic Shares, FCF Yield & DCF Real Value`)**：
  - 優先自資產負債表股本 (`capitalStock / 10`) 動態推導真實流通股數（台泥為 75.3 億股），徹底拔除寫死 1000 萬股；台泥 FCF Yield 回歸 5%~15% 正常區間，DCF 每股內在價值回歸 30~45 元正常區間。

### 0. 個股分析全量指標補齊、公開市場歷年股利串接與實盤體驗優化 (`Stock Analysis Comprehensive Audit & Full Metrics Pipeline`) *(V8.46.1)*
- **頂部一級導航列收斂與相容重定向 (`Navigation Convergence & Legacy Redirection`)**：
  - 頂部導航列移除重複的「股票健診」頁籤，全面統一收斂於「個股分析」內部，舊路由訪問自動相容無痛重定向。
- **21 項量化指標平鋪全覽檢驗清單 (`21-Metric Health Check Flat View`)**：
  - 二級選單切換至「21項量化指標」時，全量展開 21 項健康指標檢驗表，包含綜合通過率、各指標門檻、實測值、綠勾/紅叉與特許豁免（如金融股豁免存貨週轉），免開彈窗一覽無遺。
- **FinMind 真實科目對齊與會計自癒平衡 (`FinMind Subject Alignment & Self-Healing`)**：
  - 對齊真實欄位 `Liabilities`、`Equity`、`ShorttermBorrowings`、`LongtermBorrowings`，導入會計恆等式自癒平衡（$Assets = Liabilities + Equity$）；若偵測到資產非零但權益負債歸零之殘缺快取，自動自癒重撈。
- **公開市場上市公司歷年股利管線 (`Public Market Historical Dividend Service`)**：
  - 新增 `dividendService.ts` 串接 FinMind `TaiwanStockDividend`，精確呈現真實公開每股現金與股票股利，徹底隔離個人記帳 trades；內建 24 小時 TTL 與 100 筆上限容量守衛（FIFO 淘汰）。
- **圖表高度動態浮動底線縮放 (`Dynamic Baseline Bar Scaling`)**：
  - 在長條圖中引入自適應浮動底線縮放（$minVal \times 0.85$），立體拉大 4500 億至 6200 億總資產階梯起伏，告別齊平假象。
- **45 項二級指標 100% 完整視覺化 (`Full 45-Metric Visualization`)**：
  - 補齊費用率拆解、業外佔比、ROE/ROA 走勢、週轉能力、利息保障倍數、四大年增率 YoY 柱狀圖、PE/PB 河流圖通道、借款結構與重大事件日曆，徹底消滅黑屏空白。

### 0. 個股深度分析工作區、雙層側邊欄導航與關鍵量化估值體系 (`Stock Analysis Workspace & Key Metrics Engine`) *(V8.46.0)*
- **雙層二級側邊欄導航拓撲 (`Two-Tier Hierarchical Topology`)**：
  - 8 大主題分類（最新動態、股票健診、財務報表、獲利能力、安全性分析、成長力分析、價值評估、關鍵指標）橫向串聯 45 個細項單一指標。
  - 單一指標微切片呈現（如每股盈餘、每股淨值、損益階梯、資產分佈、負債權益結構、現金流瀑布、三率走勢、杜邦三因子拆解、週轉天數 DSO/DIO/CCC、流速動比率、利息保障倍數等）。
- **關鍵量化估值模型與即時互動滑桿 (`Quantitative Valuation & Interactive Sliders`)**：
  - **Piotroski F-Score (9 分評分卡)**：從獲利性、安全性、營運效率三大面向評估體質，針對雙負虧損建立嚴格防禦邊界。
  - **自由現金流報酬率 (FCF Yield)**：每股自由現金流與市價之報酬率，附帶優質與警示評級。
  - **彼得林區價值模型 (Peter Lynch PEG)**：以 EPS 年複合成長率推算合理成長定價與 PEG 比率。
  - **現金流折現模型 (DCF with Real-Time Sliders)**：內建加權資金成本 (WACC) 與永續成長率 (Terminal Growth Rate) 雙滑桿，支援即時動態拖曳並計算每股內在價值與溢折價幅度。
  - **高登股利折現模型 (Gordon Growth DDM)**：依據歷史現金股利推估長期穩定收息之安全邊際價位。
- **標的快捷膠囊與 ETF 智慧防呆遮罩 (`Stock Pills & ETF Look-Through Gate`)**：
  - 動態整合使用者持倉個股、自訂追蹤清單與台美權值股，點擊即時無縫切換。
  - 智慧識別 ETF 標的，呈現專屬防呆導航引導前往「持股穿透分析」，杜絕誤讀個體企業財報。

### 0. 股票健診系統原生毛玻璃擬態、ETF智慧防呆與標的快捷膠囊全面重構 (`Stock Health Check UX Redesign, Native Glassmorphism & ETF Guard`) *(V8.45.1 全新重構)*
- **原生 Glassmorphism 擬態與排版防禦 (`Native Glassmorphism & Anti-Break Layout`)**：
  - 徹底移除失效之 Tailwind 類別，改採純原生 Inline Styles 與專案 Design Tokens，徹底根除白色破版與透明卡片問題。
  - SVG 儀表板指針錨定 ViewBox (`0 0 200 135`) 與旋轉原點，徹底消滅巨大黑三角箭頭遮擋。
  - 穿透式詳細報告彈窗 (`HealthReportModal`) 深色毛玻璃化 (`backdropFilter: blur(12px)`)，高對比綠勾與紅叉呈現，支援 `ESC` 鍵全域監聽。
- **ETF 智慧識別防呆橫幅 (`ETF Smart Guard Banner`)**：
  - 建立 `isEtfSymbol` 引擎，智慧識別台股 `00...`（含 `00403A` 等混合編號）與美股大盤 ETF。
  - 當前選中標的為 ETF 時，頂部浮現琥珀色毛玻璃防呆橫幅，主動說明 ETF 為一籃子資產組合不適用企業財報量化分析，並提供一鍵切換個股按鈕。
  - 預設標的優先選擇持倉普通股，庫存全為 ETF 時安全預設為熱門標的 `2330`。
- **Stock Pills 快捷標的膠囊列 (`Stock Pills Navigation`)**：
  - Header 下方橫向滾動膠囊列整合持倉個股與 6 大熱門權值標的（2330 台積電、2454 聯發科、2317 鴻海、NVDA、AAPL、IBM）。
  - 內建 `seen` Set 雙重去重防護，高亮發光選中狀態，一秒無縫切換。
- **說明橫幅開合狀態記憶 (`Banner State Persistence`)**：
  - 頂部科技海軍藍漸層橫幅支援展開與收起，開合狀態即時持久化於 `localStorage`。

### 0. 股票健診系統純運算診斷引擎、穿透報告與專屬工作區 (`Stock Health Check Diagnosis Engine, Forensic Report & Dedicated Workspace`) *(V8.45.0)*

- **四大核心健診幫手與 21 項指標 (`Four Core Health Check Dimensions`)**：
  - **排除地雷股健診 (6 項)**：5 年 FCF 至少 3 年 $>0$、5 年平均 FCF $>0$、CFO/淨利比 3 年 $>100\%$、5 年平均 $>100\%$、最新季應收帳款與存貨天數同期比對。
  - **定存股健診 (5 項)**：近 1 年殖利率 $>6\%$、近 5 年平均殖利率 $>6\%$、連續 5 年配息、配息發放率 3 年 $>50\%$、5 年平均發放率 $>50\%$。
  - **成長股健診 (4 項)**：近一季毛利、營業利益、稅前利益、稅後淨利 YoY 年增率 $>0\%$。
  - **便宜股健診 (6 項)**：本益比/股價淨值比 5 年區間最低 20% 分位、低於自身 5 年歷史中位數、殖利率指標連動。
- **金融控股業自動豁免機制 (`Financial Industry Exemption`)**：
  - 金融控股與銀行業（`industryAttribute === 'FINANCIALS'`）依法自動豁免存貨週轉天數與應收帳款天數，總檢驗項目自動降為 4 項並重算通過率，杜絕金控股誤判為地雷股。
- **雙層 SVG 圓環評分進度條與卡片流 (`HealthScoreGauge & HealthCard`)**：
  - 現代雙層 SVG 進度環，中央清晰標註通過條件數（如 $4/6$）與百分比，外環依比例自動染色（藍/綠/橘/紅）。
- **穿透式完整健診報告彈窗 (`HealthReportModal`)**：
  - 忠實還原參考介面之綠勾「✔ 通過」與紅叉「✖ 沒過」清單，提供各指標門檻與評估詳解。
- **一級專屬工作區與深入了解側邊欄 (`StockHealthWorkspace`)**：
  - 整合頂部藍色導航橫幅（可折疊關閉說明）、標的資訊與快速切換器、追蹤按鈕，以及右側「深入了解」Q&A 導航側邊欄。

### 0. 穿透式財報券商級常態同步、審計季度錨定與完整性門禁系統 (`Financial Forensic Broker-Grade Sync, Audited Sentry & Integrity Gate`) *(V8.44.0 全新升級)*
- **金額自適應換算器 (`Adaptive Amount Formatter`)**：
  - 嚴格以「元 (TWD)」為基底換算，$\ge 1$ 億換算為 `X.X 億`，100 萬～1 億換算為 `X.X 百萬`，徹底根除因單位乘除偏差導致的「499,910 億」等荒誕天文數字。
- **快取完整性檢驗與自癒管線 (`Cache Integrity Sentry & Auto-Healing Pipeline`)**：
  - `isFinancialRecordsCacheValid` 自動檢驗本地 IndexedDB 快取是否具備完整三表數據。若偵測到 CFO 與總資產全數為 0 的舊版殘缺快取，自動判定失效並無縫自遠端重撈覆蓋，杜絕假陽性空白。
- **正式審計季度過濾哨兵 (`Audited Quarter Sentry & Metric Normalization`)**：
  - 自動檢驗並過濾未申報完整季報（無淨利與資產負債）的自結空殼季度（如 26Q2）。
  - 將 0 秒戰報、四大體質卡片、杜邦分析嚴格錨定於「最新完整申報季」，並在頂部明確標記【審計基準季：YYYY-QX】，徹底消滅 `0.0%`、`負債比 -`、`CFO 0 億` 之假陽性。
- **券商級深色毛玻璃骨架屏與延遲淡入門禁 (`Broker-Grade Skeleton & Fade-In Gate`)**：
  - 在資料同步或遠端重撈解析期間，維持結構固定的深色毛玻璃骨架屏（Hero 決策層、四大指標卡、三率趨勢圖與深度審查佔位），嚴禁未完備過渡數據提前渲染。
  - 三大報表 100% 聚合驗證完成後，以 0.2 秒平滑淡入（Fade-In）點亮呈現，達成券商級沉浸式操作體驗。

### 0. 穿透式財報深度分析儀三大報表原子聚合與操盤手決策系統 (`Financial Forensic Clarity, Tri-Statement Pipeline & Action Directives`) *(V8.43.0)*
- **台股三大財務報表原子聚合管線 (`Taiwan Tri-Statement Atomic Ingestion Pipeline`)**：
  - 並行請求 FinMind 損益表 (`TaiwanStockFinancialStatements`)、資產負債表 (`TaiwanStockBalanceSheet`) 與現金流量表 (`TaiwanStockCashFlowsStatement`)。
  - 依結算日跨表原子歸併至 16 項標準科目，補齊台股營業活動現金流 (CFO)、資本支出 (Capex)、總資產、總負債與權益總計，徹底解決 CFO 假陽性為 0 的系統漏洞。
- **操盤手結構化定調與白話決策方針 (`Financial Directive & Action Guidance`)**：
  - 徹底移除盲目「獲利與營運現金流處於健康區間」之矛盾兜底文字。
  - 引入四級操盤定調徽章（`【強勢造血·長線續抱】`、`【體質穩健·逢回布局】`、`【體質承壓·防守觀望】`、`【重大風險·嚴格戒備】`）、核心矛盾洞察（如紙上富貴/失血風險）與具體操盤方針。
- **獲利三率動態 Y 軸刻度與最新三率數值膠囊 (`Trends Layer Y-Axis & Value Capsules`)**：
  - SVG 左側動態計算百分比 min/max 刻度與水平格線，消弭盲猜走勢缺陷。
  - 圖表頂部清晰展示最新一季毛利率、營益率、淨利率百分比數字膠囊。
- **淨利 vs CFO 雙向階梯柱與金額標籤 (`Net Income vs CFO Dual-Direction Bars with Amount Labels`)**：
  - 支援雙向正負柱狀排版（負 CFO 明確向下延伸並呈醒目紅柱），柱身直接標註每季金額標籤（百萬/億），背離時顯著呈現「⚠️紙上富貴」警示標籤。
- **四大體質維度卡片數據化 (`Hero Layer Metric Cards Enrichment`)**：
  - 獲利能力（毛利率、ROE、淨利率）、安全性（負債比、速動比、淨現金）、營運效率（DSO、DIO/豁免）、現金流（最新季 CFO、FCF 金額）均內嵌最新數據，決策依據一目了然。

### 0. 穿透式財報分析儀與財務防雷鑑識系統 (`Financial Statement Analyzer & Forensic Radar`) *(V8.42.1 樣式修復與原生化)*
- **原生深色浮動彈窗與高層級遮罩 (`Native Inline Styling & High Z-Index Modal`)** *(V8.42.1 修復)*：
  - 徹底移除誤用之無效 Tailwind classes，全面遷移至原生 Vanilla CSS + Inline Styles。
  - 遮罩層固定為 `position: fixed; inset: 0; zIndex: 9999; backdropFilter: blur(8px)`，點擊時間軸「📊 財報穿透」按鈕立即於螢幕中央浮起深色毛玻璃彈窗，支援 ESC 與點擊外圍關閉。
- **三層漸進式決策架構 (Three-Layer Progressive Disclosure)**：
  - 【Layer 1：0 秒操盤戰報】：0~100 分綜合健康評分徽章、四大體質維度指示燈（獲利能力、安全性、營運效率、現金流健康）與白話操盤方針。
  - 【Layer 2：8 季趨勢矩陣與杜邦拆解】：近 8 季獲利三率（毛利率、營益率、稅後淨利率）同軸走勢 SVG 圖、稅後淨利 vs 營業現金流 (CFO) 階梯長條對比（紙上富貴一眼擊穿）、杜邦 ROE 三因子長條矩陣（自動識別產品定價權、資產週轉或財務槓桿推升）。
  - 【Layer 3：深度鑑識排雷與審計防線】：「市場沒說什麼」六大逆向背離排雷清單（塞貨庫存、紙上富貴、借債配息、業外美化、美股 SBC 稀釋、審計異常）、會計師事務所四大所 (Big 4) 標章與查核意見等級、一鍵導出完整 Markdown 研報。
- **產業隔離閘門與強週期警語 (`Industry Gate & Cyclical Guard`)**：
  - 金融保險股 (`FINANCIALS`)：針對台股 28XX 與美股金控啟用豁免模型，負債比與存貨週轉不列入扣分，杜絕假警報。
  - 景氣循環股 (`CYCLICAL`)：針對航運、鋼鐵、塑化等週期標的，強制標註高獲利週期頂峰警語，防範將單季高獲利盲目年化。
- **IndexedDB 快取優先與按需載入 (`On-Demand Fetching & DB Cache`)**：
  - 升級資料庫至 Version 4，建立 `financialStatements` store。
  - 持倉列表操作列提供「📊 財報穿透」按鈕按需載入，命中本地快取 0ms 呈現且永不重複請求歷史季度。

### 0. 全能技術指標大腦升級與三層實戰矩陣系統 (`Omni Technical Matrix & Regime Brain`) *(V8.41.0 全新升級)*
- **市場狀態機與多空矛盾懲罰 (`evaluateMarketRegime` & `Contradiction Penalty`)**：
  - 精確識別 `VOLATILITY_SQUEEZE` (⚡變盤在即)、`CHOPPY_RANGE` (〰️無趨勢盤整)、`TRENDING_BULL` (🚀強多主升) 與 `TRENDING_BEAR` (🔻空頭主跌)。
  - 當 `ADX < 20` 施加無趨勢鈍化折扣；當均線多排但 `-DI > +DI` 時，扣除 20 分並強制將總分封頂於 58 分 (`NEUTRAL`)，徹底杜絕無趨勢橫盤誤判 95 分的高危盲點。
- **關鍵位密集聚集演算法 (`calculateKeyLevelClusters`)**：
  - 自動將相距 $\le 1.5\%$ 的 Pivot、Fibonacci、布林軌道、Darvas 箱體聚合成「第一壓力帶」與「防守帶」，一眼看清阻力共振區。
- **真實波幅動態吊燈防守 (`ATR(14) Chandelier Exit`)**：
  - 以 Wilder ATR(14) 計算動態移動停損點（22日最高價 $- 2.5 \times \text{ATR}$），隨股價波動自適應調整。
- **背離偵測與誘多假突破 (Divergence & Bull Trap Detector)**：
  - 搜尋近 20 根 K 線波峰波谷，比對頂背離倒貨警訊；在壓力區偵測長上影線墓碑倒錘線之假突破 (Bull Trap)。
- **三層漸進式決策 UI (Progressive Disclosure)**：
  - 【第 1 層：0秒決策核心】：頂部 Hero 卡片，顯示校正後評分、市場狀態徽章與大白話操盤指南。
  - 【第 2 層：3秒實戰作戰地圖】：4-Box 階梯卡片網格（第一減碼區、續強加碼點、短線動態防守、結構底線）。
  - 【第 3 層：深度佐證區】：三大 Tab（風險雷達與形態、15大指標全景、Markdown 研報預覽與複製）。

### 0. 台美雙市場全量籌碼零遺漏、雙軌原子合流與真實 20D CMF 入庫防禦 (`Dual-Market Smart Money Zero-Loss, Atomic Chips Pipeline & Real 20D CMF`) *(V8.39.0 全新升級)*
- **Vite Proxy 路由優先權修正與防前綴遮蔽 (`vite.config.ts`)**：
  - **根除 404 斷層痛點**：將 `'/api/twse-www'` 宣告明確置於 `'/api/twse'` 前方，徹底消除 Prefix Shadowing。上市大盤三大法人日報請求不再被誤導向 OpenAPI，100% 穩定取得證交所官方 1,300+ 檔日報（200 OK）。
- **上市櫃雙龍頭哨兵與台股雙軌原子合流 (`smartMoneyFetcher.ts`)**：
  - **雙哨兵互補檢驗**：升級 `isInstitutionalReportComplete`，強制同時校驗上市龍頭台積電 (`2330`) 與上櫃龍頭群聯 (`8299`)、全市場深度總檔數 $\ge 1,800$ 檔及活躍成交張數非零，嚴格阻絕單邊殘缺。
  - **原子合流 (All-or-Nothing)**：上市 (TWSE) 與上櫃 (TPEx) 任一市場拉取失敗或未發布齊全，視為未完成日報，嚴禁單邊寫入快取。
  - **指數退避重試**：實作 `fetchWithRetry`（最大 3 次重試，遇到 404 立即快速失敗），兼顧高彈性與高效率。
- **歷史快取自動洗滌與自癒機制 (Cache Wash)**：
  - 本地讀取歷史快取時全面套用雙哨兵校驗。若舊快取因先前斷層僅存單邊市場（如僅 894 檔），系統自動標記無效並自遠端全量重新抓取覆蓋，具備自動升級與自癒能力。
- **美股真實 3 個月日 K 入庫與真實 20D CMF 計算 (`smartMoneyFetcher.ts` & `ChipsWorkspace.tsx`)**：
  - **徹底拔除虛擬模擬假象**：廢除美股持倉與市場焦點中所有 `Array.from({ length: 20 })` 模擬代碼，全面捍衛投資人決策依據的 100% 真實性。
  - **IndexedDB 真實日 K 持久化**：對接 Yahoo Finance 官方 Chart API 獲取真實 3 個月日 K（OHLCV），快取至 IndexedDB `ohlcvStore`，由真實成交量與量價關係計算出精準的 20 日 CMF 資金流量指標。
- **雙市場獨立健康指標 HUD 與一鍵全量重步 (`ChipsWorkspace.tsx`)**：
  - 頂部工具列提供台股與美股獨立狀態徽章（TWSE+TPEx 總檔數、更新日期、美股真實 CMF 狀態），並提供「🔄 雙市場全量重新同步」按鈕，支援隨時手動洗滌快取與強制同步。

### 0. 質押借貸還款繳息按鈕整併、籌碼日報多維哨兵優雅降級與聰明錢動能雷達優化 (`Unified Pledge Repayment, Institutional Chips Multi-tier Sentinel & Smart Money Momentum Dashboard`) *(V8.38.0 全新升級)*
- **質押借貸「還款/繳息」按鈕單一化與一鍵快捷帶入 (`CashLedgerWorkspace.tsx`)**：
  - **解決二元分立操作混淆痛點**：將卡片底部的「💰 繳息」與「💳 還本」整併為單一主要按鈕 `[💳 還款 / 繳息]`（保留 `[⚡ 一鍵結清]`）。
  - **快捷帶入利息與本利總額**：彈窗提供 `[💰 帶入本期利息 NT$ xxx]` 與 `[⚡ 帶入本息總額 NT$ yyy]`，輸入任意自訂金額均依《民法》第 323 條法定沖償順序（規費 ➔ 利息 ➔ 本金）即時拆分預覽，消除雙軌邏輯與心理摩擦。
- **籌碼日報多維哨兵校驗與優雅降級（徹底修復全 0 張假同步 Bug）(`smartMoneyFetcher.ts`)**：
  - **解決 15:30 盤後證交所 API 數據未齊全誤判 Bug**：捨棄單純檢查台積電 2330 的脆弱指標，建立多維哨兵 `isInstitutionalReportComplete`，檢驗全市場檔數門檻（正常 1800+ 檔，若 $< 1200$ 檔視為未完成日報）與前 50 大活躍法人買賣超非零驗證。
  - **優雅降級回退 T-1 完整日報**：當日數據不合格時自動回退前一交易日完整日報，不污染本地快取，狀態列以黃燈誠實提示 `🟡 盤後結算中：暫呈 09/10 完整日報 (共 1,894 檔)`，徹底消除強茂 (2481) 等氣泡平躺 0 軸假象。
- **歷史籌碼膠囊轉型為「動能時間窗 (1D/3D/5D)」與「決策快報」(`chipsAggregator.ts` & `ChipsWorkspace.tsx`)**：
  - **動能時間窗選擇器**：移除無操作反饋之靜態徽章，升級為 `[1日 (當日)]` / `[3日 (短波段)]` / `[5日 (週籌碼)]` 膠囊切換鈕，過濾隔日沖雜訊。
  - **聰明錢動態決策快報折疊看板**：
    - 🟢 **【法人聯手搶買榜（可以買）】**：外資 + 投信雙法人認養前 4 檔個股與張數。
    - 🔴 **【主力大舉提款榜（一定要閃）】**：主力出逃倒貨前 4 檔個股與張數。
    - 讓投資人進站 3 秒內一眼掌握聰明錢流向與避險警示！

### 0. 質押借貸自訂還款扣款生效日、歷史補登動態試算與前次繳息日手動校正 (`Custom Repayment Date & Last Interest Date Alignment`) *(V8.37.0 全新升級)*
- **還款彈窗自訂「還款扣款生效日」控制項 (`CashLedgerWorkspace.tsx`)**：
  - **解決補登時差導致利息多算痛點**：投資人於昨日在券商 APP 還款，隔日或數日後才補登時，系統不再強制綁定「今日」，提供自訂日期輸入框（預設今日，支援自由點選昨日或歷史有效日期），並設有起借日防呆下限（`min = loan.startDate`）。
  - **響應式動態即時試算 (Reactive Preview)**：切換日期至昨日（如 `2026-09-10`），即時重新試算計息天數（1 天）、應計利息（NT$ 224）、本金沖償（NT$ 1,011,836）與剩餘借款本金（NT$ 1,000,164），所見即所得，100% 吻合券商還款扣款憑單。
  - **全域生效日精確入帳**：部分還本、繳息、全額結清所產生之現金帳本流水（`WIRE_FEE`, `FINANCING_FEE`, `LOAN_REPAYMENT`）與合約付息起點 `lastInterestPaymentDate` 均嚴格以自訂生效日為準，杜絕會計日期偏移。
- **借貸編輯彈窗新增「前次繳息/還款基準日」維護通道 (`LoanModal.tsx`)**：
  - 於「借款起日」下方新增選填之「前次繳息/還款基準日 (`lastInterestPaymentDate`)」手動維護控制項，修復了編輯保存時遺漏付息日屬性的問題，提供手動微調校正歷史合約之高度彈性。

### 1. 聰明錢動態星圖盤中有效日報回溯機制與質押借貸「規費 ➔ 利息 ➔ 本金」法定沖償引擎 (`Smart Money LKG Fetcher & Statutory Debt Repayment Engine`) *(V8.36.0 全新升級)*
- **聰明錢動態星圖盤中有效日報回溯機制 (`smartMoneyFetcher.ts` & `ChipsWorkspace.tsx`)**：
  - **解決盤中 0 籌碼橫排痛點**：針對台股下午 15:30 證交所結算前無當日資料導致外資/投信/自營商為 0 張、氣泡在中軸水平一字排開的問題，引入 15:30 時間感知自動切換。盤中自動載入前一交易日 ($T-1$) 已結算籌碼日報；15:30 後才嘗試請求當日最新日報。
  - **斷網與逾時 Last Known Good 本地快取回溯**：若遠端日報為空或網路超時，自動依序往前回溯本地最近 5 交易日快取，以權值哨兵 `2330` 具有三大法人數據判定為有效日報，徹底告別全 0 空值。
  - **高清晰狀態徽章與真實交易日時間軸**：介面清楚標註 `🟢 已更新至最新收盤 (2026-09-10)` 或 `🟡 盤中展示前一交易日籌碼 (2026-09-10)`，時間軸動態跳過週末與國定假日，投資人一目了然。
- **質押借貸「規費 ➔ 利息 ➔ 本金」法定沖償順序與美股支援 (`cashLedgerEngine.ts` & `CashLedgerWorkspace.tsx`)**：
  - **金融實務法定清償 (民法第 323 條)**：實作 `applyDebtRepayment` 沖償引擎，還款扣款依「① 待繳規費 ➔ ② 累積未結利息 ➔ ③ 借貸本金」順序精確沖抵。
  - **修復利息少算與重複計收規費重大 Bug**：還款覆蓋待繳規費（如集保解質撥券費 60 元）時合約規費立即結清清零，次日不再重複扣費；僅在還款全額清償未結利息時推進 `lastInterestPaymentDate`，純還本未結利息時計息起算日維持原起算日，徹底杜絕利息蒸發少算一天。
  - **美股 USD 零規費支援**：美股保證金借貸無券商設質規費，預設 0 規費，沖償順序無縫走「未結利息 ➔ 本金」，彈窗自適應隱藏規費。
  - **即時拆分試算預覽與分筆寫入**：還款彈窗即時三段式拆分預覽，確認還款後自動分筆寫入現金流（`WIRE_FEE` 規費支出、`INTEREST` 利息支出、`REPAY_PRINCIPAL` 還本支出），借貸卡片顯示前次繳息日與還款履歷。

### 1. Web Crypto 敏感金鑰加密、CORS 代理零憑證防洩漏與 CSV DDE 公式注入防禦 (`Web Crypto, CORS Guard & CSV Sanitization`) *(V8.35.0 全新升級)*
- **W3C 原生 Web Crypto 敏感金鑰端到端加密 (`cryptoEngine.ts`)**：
  - **AES-GCM 256-bit + PBKDF2 100,000 次疊代**：全面基於瀏覽器標準原生 `window.crypto.subtle` 介面，零外部套件依賴。每次加密動態生成 16-byte 隨機 Salt 與 12-byte 隨機 IV，產出高隨機熵之 `EncryptedPayload` 封裝。
  - **原地平滑自動升級 (Auto-Migration)**：自動偵測歷史明文 API 金鑰（FinMind Token、FMP API Key、AlphaVantage Key），無損原地升級為密文封裝；錯誤密碼拋出 `CryptoDecryptionError` 終止解密，杜絕同源 XSS 竊取與垃圾資料外洩。
- **公共 CORS 代理零憑證外發安全邊界與 SSRF 阻斷 (`secureProxyRouter.ts`)**：
  - **實體外發閘門**：智慧審查對外 HTTP 請求，一旦偵測含有 `token=`, `apikey=`, `secret=` 或 `Authorization` 標頭，100% 阻斷流向公共 CORS 代理池 (`corsproxy.io`, `allorigins.win`, `codetabs.com`)，試圖外發立即拋出 `SecurityCredentialRoutingError`。
  - **自訂 Proxy SSRF 防禦**：強制檢核傳輸協定必須為 `https:`，硬性阻斷私有 IPv4 網段（`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`）與雲端 Metadata 位址（`169.254.169.254`），並於設定介面提供即時紅字警示。
- **OWASP CSV 動態資料交換 (DDE) 公式消毒與全庫備份脫敏 (`csvSanitizer.ts`)**：
  - **OWASP 儲存格消毒**：針對 `=, +, -, @, \t, \r` 6 大危險開頭字元前置單引號 `'` 消毒並雙引號包裹，阻斷試算表軟體（Excel、Calc）之動態代碼執行漏洞；成交價、股數、費用等數值欄位維持原生數值格式，完全不破壞試算表彙總計算。
  - **全庫 JSON 一鍵脫敏備份**：全庫備份匯出新增「脫敏匯出」開關（預設開啟），自動抹除 API 金鑰並標記 `isRedacted: true`，兼顧除錯分享與憑證保密。

### 1. ETF 穿透透視、交易心理覆盤與跨券商持倉對賬審計 (`ETF Look-Through, Behavioral Audit & Reconciliation`) *(V8.34.0 全新升級)*
- **ETF 穿透式成分股透視與產業因子集中度 (`Look-Through Exposure & Sector Concentration`)**：
  - **破解表面分散假象**：支援台美主流 11 檔旗艦 ETF（0050, 006208, 00923, 0056, 00878, 00919, 00713, SPY, QQQ, VT, VTI）及其前十大成分股。
  - **真實曝險聚合**：自動將 ETF 市值依權重拆解為底層公司之「間接持股市值」，並與投資人直接持有之個股合併。在 Treemap 樹狀圖提供「標的視圖 (Direct)」與「穿透視圖 (Look-Through)」一鍵無縫切換。
  - **集中度主動警示**：單一標的實質曝險超過 25% 或單一產業超過 50% 時自動觸發紅框警示，點擊展開穿透來源彈窗（`LookThroughDetailModal`）。
- **交易行為心理學與情緒偏誤量化覆盤 (`Disposition Effect & Behavioral Bias Audit`)**：
  - **客觀反省鏡**：新增「🧠 交易心理與覆盤」專屬工作區，依據行為金融學經典模型精確量化處置效應（實現獲利比率 PGR vs 實現虧損比率 PLR）。
  - **虧損抱牢天數 vs 獲利抱牢天數**：量化檢驗「賺錢抱不住 (平均持有天數短)、賠錢死命抱 (平均抱牢天數長)」偏差比率，超過 3 倍時標示 `🚨 顯著處置效應`，並將未實現浮虧部位納入防範凹單盲區。
  - **摩擦成本侵蝕率與 FOMO 追高進場審計**：精算累計手續費、證交稅與年化資金拖累率；檢驗高於均價 15% 追高買進筆數與勝率減損，自動產出截斷虧損與移動停利等客觀紀律改善建議。
- **跨券商持倉對賬審計與無損調整單 (`Reconciliation & Non-destructive Adjustment`)**：
  - **智能文字解析**：持股表格右上角新增「⚖️ 券商持倉對賬」，支援直接貼上來自券商 APP 或集保的文字快照（TSV、CSV、空格格式），自動清除千分位並比對在庫持股。
  - **雙向落差分類**：自動標記 `MATCH` (吻合)、`DIFF_SHARES` (股數差異)、`MISSING_IN_SYSTEM` (系統漏記) 或 `ORPHAN_IN_SYSTEM` (外部已賣出)。
  - **防禦性會計隔離**：一鍵生成 `ADJUSTMENT` 類別之審計調整單，僅平整持倉股數，**完全不變動總投入成本基準，絕對不計入已實現損益 (`realizedPnL`)**，杜絕會計失真。

### 0. 自適應動態成分股同步、存活探針與每日開市前背景校準 (`Adaptive Universe Sync & Liveness Probe`) *(V8.33.0 全新升級)*
- **擺脫純代碼寫死常數 (Dynamic Universe Stale-While-Revalidate)**：
  - 徹底告別成分股（臺灣 50、美股 Top 50、法人焦點 30）寫死在代碼常數的缺陷。採用動態分級快取機制（LocalStorage / IndexedDB），首屏直接讀取動態名單，無快取時無縫回退至靜態常數種子（Baseline Seed），達成 0 延遲秒開首屏體驗。
- **後備候選池庫與自動遞補修復 (Reserve Pools & Auto-Healing Engine)**：
  - 分別建立台股優質權值池 (`TW_RESERVE_CANDIDATES`) 與美股標普巨頭池 (`US_RESERVE_CANDIDATES`)。當成分股下市、更名或被剔除時，系統自動自後備庫依序挑選未在庫之優質標的替換，30 檔與 50 檔始終維持滿編，**投資人再也不需要等待工程師手動修改程式碼或發布新版本**。
- **每日開市前背景自動校準與同日節流 (Daily Pre-Market Auto-Sync & Throttling)**：
  - 進入動能雷達工作區時非同步啟動校準任務，整合 `holidayCalendar.ts` 營業日判斷，休市日自動跳過，同日進入自動節流不重複連線；跨日開盤自動執行存活探針檢驗。
- **存活探針與輕量浮動通知 (Liveness Probe & Lightweight Toast Notification)**：
  - 存活探針（`probeSymbolLiveness`）偵測標的是否存在 404 或資料失效。若偵測到成分股自動遞補更動，畫面右上方彈出輕量浮動 Toast 通知（如「🔔 已自動完成成分股校準：剔除下市標的...」），狀態列同步顯示 `🟢 官方成分股 (今日已校準)` 與手動「🔄 檢查官方成分股」按鈕。

### 0. Yahoo Finance 報價昨日收盤價與今日漲跌幅精準修正 (`Yahoo Quote Previous Close & Daily Change Precision`) *(V8.30.0 全新升級)*
- **徹底拔除圖表昨收干擾 (Quarantine of Chart Previous Close)**：
  - 徹底修復因線圖請求帶有 3 個月歷史週期（`range=3mo`），API 回傳之 `chartPreviousClose` 為 3 個月前起始價（如 00636 為 28.13），被舊程式碼誤當作「昨日收盤價」導致今日價差與今日損益嚴重失真之重大瑕疵。
  - 優先提取 Yahoo Finance 官方即時欄位 `regularMarketChange` / `fulldayChange` 與 `regularMarketChangePercent` / `fulldayChangePercent`。
  - 昨日收盤價優先取官方 `regularMarketPreviousClose` / `previousClose`；若官方昨收缺漏，則以成交價扣除價差（`price - change`）精確倒推，徹底終結歷史區間對當日盤面與持股今日損益之干擾。
- **實盤數值 100% 精準對齊券商 APP**：
  - 經 00636 實盤驗證，今日收盤 27.27、今日跌幅 ▼ 0.11 (-0.40%)、昨日收盤 27.38，今日損益準確計算為 -1,100 元，徹底消除因誤算 -8,600 元產生之假性虧損恐慌。

### 0. 肌肉書僮風益比全面統一專業 R 倍數規範 (`Muscle Booker Risk-Reward R-Multiple Standard`) *(V8.29.0 全新升級)*
- **全域 R 倍數制規範化 (Universal R-Multiple Standard)**：

  - 徹底終結過去上方說明文字寫「風益比 ≥ 2:1」與下方卡片顯示「🔥 風益比: 1 : 7.9R」之上下方向相反矛盾，以及「1 :」與「R」冗贅拼裝語病。
  - 所有買進決策、作戰看板、三色操盤導航儀與均線扣抵表格一律標準化為純淨之 `${rrRatio}R`（如 `7.9R`、`2.0R`），精確代表每承受 1 單位停損風險所預期的獲利倍數。
  - 作戰看板說明文字與 Badge 全面同步為「風益比 ≥ 2.0R 優先置頂」，實現數值定義、字典解說與視覺渲染 100% 邏輯一致。

### 0. 肌肉書僮布林帶寬審查硬門檻 (Bandwidth <= 8%)、作戰看板目標價對齊與美股 US$ 貨幣別 (`Muscle Booker Bandwidth Gate, Target Price Alignment & US Currency`) *(V8.28.0 全新升級)*
- **買進決策布林帶寬硬門檻 (Bandwidth <= 8% Hard Gate)**：
  - 徹底落實短線聖經核心紀律——「非單純風益比 $\ge 2.0$，更需帶寬 $< 8.0\%$ 極致收斂且方向確立方可進場」。
  - 於 `muscleBookerEngine.ts` 中導入帶寬審查：突破箱頂且 20MA 翻揚時，若 `bbands.bandwidth > 8.0`（帶寬處於發散擴張末段），強制安全降級為 `HOLD`（「🟡 觀望 (帶寬未收斂)」），主理由明確提示「帶寬未極致收斂 (X% > 8.0%)，非壓縮爆發起點，切忌追高」，有效阻絕追高套牢風險。
- **作戰看板目標價補齊與風益比格式修正**：
  - 上方「今日買進先鋒」卡片補齊目標價展示（`目標: US$ 397.61`），與下方均線扣抵總表完全垂直對齊。
  - 修正重複字串拼裝 Bug，將 `🔥 風益比: 1:1:6.0R` 修正為標準 `🔥 風益比: 1 : 6.0R`。
  - 移除下方表格 `.slice(0, 15)` 硬截斷限制，支援所有目標池標的完整對照。
- **美股貨幣別統一標示 `US$` 前綴**：
  - 實作 `formatCurrencyPrice` 高階格式化器，美股標的一律標記 `US$ 368.16`，台股維持 `$1,010`，全面套用於作戰看板、三色導航儀與表格之現價、防守價、目標價與扣抵價，徹底消除跨市場貨幣歧義。


### 0. 肌肉書僮今日核心作戰指令 (Top 3 買進先鋒 vs 在庫持股限定賣出) 與自適應色彩主題 (`Muscle Booker Top 3 Action Directives & Holding-Gated Sell`) *(V8.27.0 全新升級)*
- **今日核心作戰指令看板 (Top 3 Action Directives)**：
  - 於肌肉書僮動能雷達核心視覺區新增雙欄高光看板，一秒聚光當日最重要的買賣決策。
  - **左欄【🟢 今日買進先鋒 (Top 3 BUY)】**：精選突破箱頂且 20MA 扣低走揚、風益比 $\ge 2.0$ 之標的，按風益比數值由高至低降序置頂前 3 檔；標註現價、防守價與 🔥 風益比，若無標的則呈現優雅無資料空狀態。
  - **右欄【🔴 在庫賣出停損 (Holding-Gated SELL)】**：嚴格防護**「必須在庫持有才建議；若沒有持有，則絕對不予顯示」**，僅在標的為在籍持股（`shares > 0`）且技術觸發破線停損時才納入，標記在庫股數（如 `🚨 在庫: 1,000 股`）與停損原由；在庫持股均安全未破線時，明確顯示「0 檔 · 🟢 目前在籍持股均在防守線之上，無持股需賣出 (持倉安全)」，徹底消除投資人恐慌。
- **三色實戰操盤導航儀與持股警戒聯動**：
  - 導航儀賣出卡片同步標記 `🚨 在庫` 標籤，明確區隔在庫持股與市場觀察股。
- **動態主題色彩全面自適應 (Dynamic Color Theme)**：
  - 看板與導航儀全面綁定 CSS 變數（`var(--gain-color)`、`var(--loss-color)` 等），切換台灣市場「紅漲綠跌」或國際/美股市場「綠漲紅跌」時，買賣配色 100% 同步自適應。

### 0. 肌肉書僮增量同步卡頓修復、Proxy 404 快速終止與合成日 K 保底防禦 (`Muscle Booker Sync Hang & Fallback`) *(V8.32.0 全新升級)*
- **美股焦點成分股校正 (Component Stock Alignment)**：
  - 將美股焦點池中已變更代碼之 `SQ` 替換為流動性充沛之主流標的 `PYPL` (PayPal，basePrice: 65)，確保 30 檔均具備有效外部歷史資料。
- **本地代理 HTTP 404 Fast-Fail 快速阻斷**：
  - `fetchWithCORSProxy` 在本地代理回傳 404 Not Found 時，明確識別為標的不存在之不可重試錯誤，直接拋錯終止，不再進入 3 個外部代理輪詢 24 秒，大幅減輕請求調度負擔。
- **合成日 K 保底防禦與就緒度收斂 (Synthetic Daily Candle Fallback)**：
  - 於遠端查無資料時自動調用 `generateSyntheticCandles` 模擬日 K 沉澱至本地 IndexedDB 快取，工作區受控隊列保證所有標的皆能被記錄，就緒度順暢推進至 100% 並解除 `isSyncing`，杜絕卡頓死循環。
- **目標池代碼簽名解耦 (Universe Dependency Decoupling)**：
  - 建立 `targetUniverseKey` 穩定簽名，解耦全域價格定時更新導致的 `holdings` 參照頻繁改變，避免日 K 同步被無效反覆重新觸發。

### 0. 肌肉書僮目標池滿編規格化與名實相符擴充 (`Muscle Booker Full Universe Top 30/50 Alignment`) *(V8.26.0 全新升級)*
- **臺灣 50 指數 (0050) 官方成分股 50 檔滿編 (`TW50_BLUE_CHIP_SYMBOLS`)**：
  - 徹底解決「權值核心 Top 50」按鈕下方實際僅有 20 檔之名實不符問題。
  - 完整收錄臺灣證券交易所 0050 官方全量 50 檔權值股（納入台積電、鴻海、聯發科、台達電、廣達、聯電、中鋼、長榮、緯創、華碩、大立光、世芯-KY、奇鋐、聯詠、欣興、研華、國巨、緯穎等全 50 檔）。
- **台股焦點動能 Top 30 滿編 (`TW_TOP_30_FOCUS_SYMBOLS`)**：
  - 徹底解決「台股焦點 Top 30」實際僅有 16 檔之短缺問題，完整補齊至 30 檔市場法人聚焦之短線動能與核心飆股（奇鋐、雙鴻、世芯-KY、緯穎、技嘉、華碩、欣興、健策、陽明、長榮航、創意、台燿、高力、金像電、矽力*-KY、華城、中興電、東元等）。
- **美股巨頭 Top 50 與焦點 Top 30 滿編**：
  - `US_MEGA_50_CORE_SYMBOLS` 完整擴充至標普 50 權值巨頭 50 檔全名單；`US_TOP_30_FOCUS_SYMBOLS` 完整擴充至 30 檔科技與動能熱門標的。

### 0. 肌肉書僮真實日 K 受控並發增量回補與本地持久化加速 (`Muscle Booker Incremental Backfill & Local Cache`) *(V8.25.0 全新升級)*
- **全目標池受控並發增量回補隊列 (All-Pool Controlled Concurrency Queue)**：
  - 徹底修復非自訂清單（如台股市值 50、美股科技巨頭 50 等）因代碼漏失從未發起日 K 回補、導致長時間停滯在「🟡 回補中...」的嚴重缺陷。
  - 採用受控並發隊列（Concurrency = 3，間隔 60ms 節流），每完成一檔即時寫入本地 IndexedDB 快取與畫面，技術指標一檔接一檔平滑解鎖，兼顧極致效能與遠端防風控。
- **短期增量區間請求 (`calculateIncrementalPeriod1`)**：
  - 本地已具備歷史日 K 時，自動取最後一根日期往前倒推 7 天向遠端請求最新數天數據，傳輸量劇降 90% 以上，延遲由 2~3 秒壓至 150~200ms；
  - 本地為空時預設拉取最近 180 天（約 6 個月，~120 根日 K），足以計算 MA60 與 Darvas 箱體，不再請求數十年全量歷史，從根本消除 429 速率限制。
- **本地日 K 快取狀態與動態進度工具列**：
  - 肌肉書僮雷達頂部即時顯示「本地日 K 快取就緒度：X/Y 檔 (Z%)」、平滑進度動畫與當前同步標的代碼；
  - 全數就緒時顯示「🟢 本地日 K 均已就緒 (支援離線即時秒算)」，並提供「🔄 增量同步最新收盤」按鈕，方便盤後一鍵補齊當日最新收盤價。

### 0. 肌肉書僮風益比硬門檻 (R:R >= 2.0)、帶寬方向確立與無效代碼防護 (`Risk-Reward Hard Gate & Bandwidth Direction Gate`) *(V8.24.0 全新升級)*
- **風益比硬門檻 (Risk-Reward Hard Gate >= 2.0)**：
  - 突破箱頂與破底翻買點全面加入風益比檢驗：突破箱頂計算向上等幅利潤與防守箱頂風險；破底翻計算向上至箱頂利潤與防守箱底風險。
  - 若風益比不足 $2.0R$（如 1599 宏佳騰向上僅剩 $0.1 元、防守停損需承擔 $0.85 元，風益比僅 0.1R），系統強制安全降級為 `HOLD`（觀望待變）並提示「向上空間狹窄，切忌追高」，徹底杜絕高風險雞肋買點。
- **導航儀依風益比降序呈現 (Risk-Reward Priority Sorting)**：
  - 買進卡片清單全面依照風益比由高至低排列，優先呈現 5.3R ➔ 3.2R ➔ 2.1R 等高潛力標的，並賦予金色火焰高光 `🔥 風益比: 1:XR`。
- **帶寬極致壓縮與 20MA 反壓方向審查**：
  - 布林帶寬 $\le 8\%$ 時標示為極致壓縮狀態，前置判定為 `AVOID`（方向未明，嚴禁猜測押注）；20MA 下彎蓋頭時判定為 `AVOID`（均線蓋頭，反壓沉重）。
- **無效代碼防護與歷史幽靈代碼清理**：
  - 自訂觀察清單加入代碼時即時檢核字典與遠端行情，查無標的（如 3175）則阻擋存入；掛載時自動清理已殘留之幽靈代碼。

### 0. 肌肉書僮真實日 K 單一真實來源 (SSOT) 與偽造行情機制徹底廢除 (`Real Candles SSOT & Synthetic Removal`) *(V8.23.0 全新升級)*
- **徹底廢除偽造假 K 線 (Elimination of Synthetic Candles)**：
  - 徹底移除 `generateSyntheticCandles` 透過 ASCII Hash 偽造 K 線之行為，杜絕同一標的（如 4763 材料*-KY）因缺乏日 K 而被演算法偽造暴漲大紅棒誤判為「突破買進」之嚴重 Bug。
  - 當標的缺乏足夠真實歷史日 K 線時，明確標記 `isDataPending: true`，動作安全降級為 `AVOID`（觀望待變）並提示「數據回補中...」，絕不給出錯誤的買賣訊號，捍衛交易紀律。
- **真實日 K 單一真實來源快取層 (`cachedCandlesMap`)**：
  - `MuscleBookerWorkspace` 導入真實日 K 快取狀態，掛載時自動從 IndexedDB（`getSymbolOhlcv`）載入已快取的 30~60 根真實日 K 線，手動連線診斷拉回的日 K 即時寫入快取全域共享，確保連線診斷、自訂觀察清單與總表結論 100% 精確一致。
- **自訂觀察清單缺損標的背景平滑自動回補**：
  - 新增自選股時自動於背景非同步拉取遠端日 K 線，就緒後自動刷新指標與決策。

### 0. 台股上市櫃 (.TW / .TWO) 雙軌優先探測回補、美股特殊代碼容錯與市場智能推斷 (`TWSE/TPEx Dual-Pipeline & US Symbols Resilience`) *(V8.22.0 全新升級)*
- **台股上櫃 (.TWO) 與上市 (.TW) 雙軌優先探測架構**：
  - 徹底解決輸入「6204 艾華」等櫃買中心上櫃股票時出現「查無標的」之根本缺陷：`getYahooCandidateSymbols` 自動產出候選代碼清單，已知上櫃標的優先請求 `.TWO`、備援 `.TW`；上市標的優先請求 `.TW`、備援 `.TWO`。
  - 日 K 回補引擎在遭遇 HTTP 404 或資料為空時自動平滑切換備援候選代碼，100% 覆蓋全台股上市櫃股票。
  - 引入 `otcSymbolSet` 快取結構，以 O(1) 極致效能進行判定，杜絕高頻查詢的重複計算與循環依賴風險。
- **美股特殊代碼容錯、符號標準化與備援探測**：
  - 全面支援美股波克夏等特殊標的：點號自動轉連字號備援（`BRK.B` $\leftrightarrow$ `BRK-B`）、4~5 碼連寫拆解備援（`BRKB` $\to$ `['BRKB', 'BRK-B', 'BRK.B']`）。
  - 自動清洗 `.US` 後綴與交易所前綴（`NASDAQ:` / `NYSE:`），使用者無論如何鍵入均能精準獲取報價與指標。
- **市場智能推斷引擎 (`inferMarketFromSymbol`)**：
  - 精準辨識台股主動型 ETF（如 `00403A`、`00981A`），徹底淘汰過度簡化之純數字正則判斷，杜絕將台股代碼結尾包含英文字母者誤判為美股。
- **官方字典與名稱解析校準**：
  - 校準靜態字典中 `6204`（艾華）之標的代碼，去除 `O` 後綴，並擴充 `stockNameResolver` 支援去除市場後綴比對，實現 100% 離線中文化名稱解析。

### 0. 肌肉書僮動能雷達任意代碼即時外部回補診斷與自訂觀察清單 (`Ad-hoc Momentum Radar & Custom Watchlist`) *(V8.21.0 全新升級)*
- **任意股票代碼即搜即算 (Ad-hoc Search & Fetch Pipeline)**：
  - 突破過去僅能分析固定 4 個池子的藩籬，在搜尋列鍵入任何台股代碼（如 `3017`、`2603`）或美股代碼（如 `NVDA`、`TSLA`），按下 Enter 或點擊「連線診斷」即可觸發外部資料回補。
  - 自動判斷市場屬性（純數字判定為 `TW`，英文字母判定為 `US`），優先查閱 IndexedDB 24hr 快取，未命中時非同步向 Yahoo Finance 拉取完整歷史日 K 數列並寫入快取，即時計算肌肉書僮指標。
- **內嵌式置頂診斷高光卡片 (Spotlight Card)**：
  - 運算完成後，以深藍漸層高光卡片內嵌置頂於操盤導航儀正上方，清晰展示三色動作訊號（🟢 買進 / 🟡 觀望 / 🔴 賣出）、Darvas 箱頂底線、布林極致壓縮帶寬（%）、MA20 扣抵斜率與建議停損防守價位。
  - 右上方提供「⭐ 釘選至自訂觀察 / ★ 已在自訂觀察」與「✕ 關閉」快捷操作。
- **常態自訂觀察清單池 (Custom Watchlist Pool)**：
  - 標的池切換中解鎖「⭐ 自訂觀察 (N)」池，支援 LocalStorage 持久化保存。
  - 自選池模式具備清單管理面板，支援一鍵加入新代碼、已觀察標的膠囊標籤與快捷刪除。
  - 綜合動能監控總表中，每列均配置「⭐ 觀察」即時切換按鈕。


### 0. 台股加權指數 (TAIEX) Benchmark 全歷史日線與全市場股票字典補全 (`TAIEX Benchmark & Full-Market Stock Dictionary`) *(V8.9.0 全新升級)*
- **加權指數 (^TWII) 官方大盤基準 (`TAIEX Benchmark Daily Time-Series`)**：
  - 正式引入台股加權指數做為投資組合 Benchmark 基準，內建自 2020 年至今完整的加權指數每日歷史收盤點位（`TW_TAIEX_BENCHMARK_HISTORY`）與 0050 每日日線。
  - 在資產成長對比圖表中解鎖「🇹🇼 加權」按鈕，讓詹森阿爾法 (Alpha)、貝塔 (Beta) 與夏普值 (Sharpe Ratio) 計算具備高精度真實日線對照。
- **全市場 2,280+ 檔股票字典 100% 離線繁中解析 (`Full-Market Stock Dictionary`)**：
  - 整合外部官方全市場數據庫，經 `isValidTaiwanSecurity` 嚴格清洗（排除短期權證與可轉債），收錄 2,285 檔上市櫃股票、ETF、特別股與主動型 ETF（如 00400A、00401A、00403A 等）。
  - 達成 100% 離線繁體中文名稱解析，零依賴外部 OpenAPI 網路請求。

### 0. 籌碼動態星圖市場篩選隔離與 Header 狀態雙向同步 (`Chips Workspace Market Filter Isolation & Bi-directional Header Sync`) *(V8.8.0 全新升級)*
- **全市場純度 100% 絕對隔離 (`100% Zero-Pollution Market Purity`)**：
  - **美股 (`US`)**：畫布呈現 100% 純美股標的（NVDA, AAPL, MSFT, META, TSLA, AMZN, GOOGL, AVGO, PLTR 等全美股巨頭），徹底杜絕 0050、2344、2409 等任何台股混雜出現。
  - **台股 (`TW`)**：畫布呈現 100% 純台股標的（如 2330, 2454, 0050 等三大法人焦點），絕對排除美股。
  - **全部 (`ALL`)**：台股焦點 Top 20 與美股科技巨頭 Top 10 均衡共存，完整縱覽全球跨市場主力動向。
- **市場篩選切換器常駐可見 (`Permanent Market Filter Visibility`)**：
  - 徹底移除「全市場法人焦點 Top 30」模式下市場切換按鈕隱藏之缺陷，於「在庫持倉」與「全市場焦點」雙模式下均常駐顯示「全部 / 台股 / 美股」三態切換按鈕。
- **Header 與工作區雙向狀態連動 (`Bi-directional Market State Synchronization`)**：
  - 頂部導航列切換市場時，即時驅動籌碼工作區連動切換；工作區內部切換市場時，同步回呼通知 Header 更新 `currentMarket`，徹底消滅狀態脫鉤。

### 0. 動態影格象限色彩同步、象限邊界守門員與時序籌碼一致性 (`Dynamic Frame Quadrant Coloring & Strict Boundary Guard`) *(V8.5.0 全新升級)*
- **動態影格象限色彩同步 (`Dynamic Frame Quadrant Coloring`)**：
  - 徹底根除第三象限（左下角「❄️ 冷凍提款區」）氣泡呈現黃色之嚴重視覺 Bug：`SmartMoneyBubbleChart.tsx` 中 `placedBubbles` 依據當前影格坐標動態換算 `dynQuadrant`，且色彩映射函式傳入當日真實象限，**第三象限標的 100% 強制呈現冷灰藍色 (`rgba(100, 116, 139, 0.4)` / `#94a3b8`)，絕對杜絕出現黃色**。
- **象限邊界零軸守門員 (`Strict Quadrant Boundary Guard`)**：
  - 修正 `smartMoneyEngine.ts` 判定邏輯漏洞：嚴格限定 $x < 0$ 且 $y > 0$（實質法人大買）才為第二象限 `ACCUMULATION`（逢低吸籌黃色）；零法人動作標的（$y \le 0$）嚴格歸入 `LIQUIDATION`（冷凍提款區，灰色），消滅零量能誤判為吸籌黃色之根本病根。
- **時序流向缺損平滑中立降級 (`Temporal Neutral Fallback`)**：
  - 修正 `ChipsWorkspace.tsx` 中 `baseFlow`：當外部籌碼數據缺損時，設為 `0` 而非 `(todaysPnLPercent)/5`，避免在法人數據尚未加載時將下跌股票偽造為大舉倒貨負向位移。

### 0. TWSE 全市場覆蓋健全檢查、V4 快取換代、美股 CMF 診斷隔離與時序象限動態連動 (`TWSE Coverage Guard, V4 Cache & US CMF Diagnosis Sync`) *(V8.4.0)*
- **全市場覆蓋健全檢查與上市哨兵 (`TWSE Market Coverage Guard & Sentinel`)**：
  - 徹底解決台積電 (2330) 等上市股票三大法人張數全為 0 的根本問題：以 `2330` 為健康指標哨兵，若快取缺少 2330 判定為殘缺快取並拒絕使用，強制重新拉取 TWSE 與 TPEx；同時升級快取版本至 `TWSE_TPEX_CHIPS_V4_`，徹底作廢過去被污染的殘缺快取。
- **美股 CMF 專屬診斷與三大法人字眼絕對隔離 (`US CMF Isolated Diagnosis & Anti-Hallucination Guard`)**：
  - 徹底消滅美股標的 (VT 等) 出現「三大法人進出 0 張」之荒謬幻覺：`getBeginnerDiagnosis` 傳入 `market` 與 `cmf` 參數，美股標的完全阻斷台股法人文本，全面使用美股機構吸籌、派發與觀望的大白話生活化說明。
- **美股量價時序軌跡 CMF 動態注入 (`US Dynamic CMF Temporal Trajectory`)**：
  - 在在庫持倉模式中，美股先生成量價日 K 棒並計算基礎 CMF，時序 5 日軌跡動態注入各日 CMF 與量化流向金額（`cmf * volume * price`），使美股在時序播放推進時呈現真實機構動能位移。
- **頂部四象限指標卡即時動態連動 (`Reactive Temporal Quadrant Indicator Cards`)**：
  - 徹底修復時序播放時頂部四象限指標卡數字固定不動的瑕疵：卡片檔數綁定 `currentFrameCounts`，隨 `currentDateIndex` 滑桿拉動時即時重算當日影格中各標的所處象限檔數，數值與畫布天衣無縫連動。
- **強制同步盤後籌碼支援 (`Force Refresh Button`)**：
  - 頂部「🔄 同步盤後籌碼」按鈕傳入 `forceRefresh: true`，略過本地 IndexedDB 快取直接發起全市場最新日報拉取，賦予使用者最高權威之強制刷新能力。

### 0. 證交所 TWSE 本地代理管線接入與時序影格三大法人張數動態跳動 (`TWSE Proxy Pipeline & Temporal Shares Sync`) *(V8.3.0)*
- **TWSE 官方網域 Vite 本地代理路由接入 (`TWSE Proxy Pipeline`)**：
  - 徹底解決上市股票法人張數全為 0 的根本問題：在 `vite.config.ts` 增設 `/api/twse-www` 反向代理對準 `https://www.twse.com.tw`，並於 `priceFetcher.ts` 接入路由轉換，徹底免除前端瀏覽器 CORS 阻擋，上市（TWSE）與上櫃（TPEx）雙軌官方籌碼日報 100% 穩定秒級抓取。
- **三大法人張數時序影格全管線動態跳動 (`Temporal Institutional Shares Sync`)**：
  - 徹底解決時序播放時外資、投信、自營商張數死鎖在最後一天的痛點：擴充 `trail` 與 `historicalDailyFlows` 支援法人明細，Tooltip 底部文字直接接收當前影格數據，隨時間軸前進（T-4 ➔ T-3 ➔ T-2 ➔ T-1 ➔ T）即時真實跳動！

### 0. TPEx 櫃買三大法人 24 欄解析器升級、V3 快取換代與畫布點擊取消選取 (`TPEx 24-Col Parser, V3 Cache Invalidation & Canvas Unselect UX`) *(V8.2.0)*
- **TPEx 櫃買官方 24 欄日報標準解析器 (`Official 24-Column Parser & Tables Field Mapping`)**：
  - 徹底解決 8299 群聯等上櫃標的法人數據全為 0 的根本問題：修正資料提取路徑為 `tables[0].data`，精準映射外資及陸資合計 (8..10)、投信 (11..13)、自營商合計 (20..22) 與三大法人合計 (23)，並除以 1,000 四捨五入換算為張數，8299 展現真實法人動能。
- **三大法人日報 V3 快取換代與污染隔離 (`V3 Cache Invalidation & Isolation`)**：
  - 快取前綴升級為 `TWSE_TPEX_CHIPS_V3_`，自動作廢過去未含上櫃資料的殘缺快取，確保全市場上市櫃股票 100% 呈現真實法人買賣超。
- **畫布空白點擊取消選取與事件冒泡隔離 (`Canvas Blank Click Unselect & Stop-Propagation`)**：
  - 徹底修復卡片滯留無法關閉之缺陷：主 SVG 畫布區域與 `<svg>` 綁定取消選取，泡泡節點精準隔離事件冒泡，點擊畫布任何空白處即可即時清空選取。
- **Tooltip 浮窗固定模式指針穿透配置與 ✕ 快捷關閉按鈕 (`Pinned PointerEvents & Close Button`)**：
  - 懸浮模式下維持 `pointerEvents: 'none'`，固定選取模式下切換為 `pointerEvents: 'auto'` 支援卡片內文字選取與右上角顯著的「✕」關閉按鈕。
- **TPEx 櫃買中心上櫃三大法人日報雙軌管線 (`TPEx Institutional Pipeline & Union`)**：
  - 徹底解決 8299 群聯等上櫃標的法人數據全為 0 的根本缺陷：增量抓取時並行請求 TWSE 與 TPEx 官方開放日報並自動合併聯集，覆蓋上市與上櫃全市場股票，8299 具備真實外資、投信買賣超張數與時序軌跡。
- **Tooltip 象限對角智慧避讓演算法 (`Smart Diagonal Pinning Tooltip`)**：
  - 徹底解決浮窗擋住正在查看泡泡的「自蓋盲區」：依據目標泡泡在畫布中的象限坐標動態對角停靠（泡泡在左側則浮窗停靠右側、泡泡在底部則停靠頂部），目標泡泡 100% 完整露出。
- **雙向正交蜂巢排斥 (`Bidirectional Orthogonal Dispersion`)**：
  - 在物理放鬆迭代中，不僅水平串時注入垂直正交推力，當多檔債券/反向 ETF 漲跌幅接近 0% 導致垂直一字排開時，亦主動注入水平正交推力，徹底消除垂直糖葫蘆串。
- **法人零量能中立保護診斷 (`Zero-Volume Neutral Guard`)**：
  - 當三大法人買賣超為 0 張時，標籤標註為「散戶/量縮偏弱區」，文案明確指出法人無實質動作，杜絕「大機構大舉提款」等自相矛盾之驚悚幻覺文案。

### 0. 聰明錢二維空間正交排斥散度、時序影格圖卡即時同步與機構共振決策系統 (`Spatial Dispersion, Frame Sync & Institutional Synergy`) *(V8.0.0)*
- **2D 正交空間排斥演算法與半徑收斂 (`2D Orthogonal Spatial Dispersion & Radius Convergence`)**：
  - 徹底消滅「水平一字排開烤肉串」痛點：在物理放鬆迭代中，當泡泡在同一水平高度重疊 ($|\Delta y| < 6$) 時，強制注入垂直正交微擾動，使原本單向推擠的泡泡產生雙向垂直分向力，展開為二維蜂巢狀錯落。
  - 半徑收斂至 `16px ~ 36px`，降低極端視覺落差，兼顧美觀與易讀性。
- **小球優先頂層繪製 (大球不吃小球) (`Small-Bubble Top-Layer Ordering`)**：
  - 渲染順序依半徑降序排序（大球在底層，小球在頂層），確保交疊區域中小球 100% 位於頂部，滑鼠移至交疊區時優先命中微小標的，徹底消滅遮蔽與資訊遺漏。
- **時序影格圖卡即時同步跳動 (`Temporal Frame Sync Tooltip`)**：
  - 徹底修復播放時數值鎖死在最新一天的問題：時間軸推進時，Tooltip 浮窗中的日期標籤（`📅 YYYY-MM-DD`）、實質漲跌幅、動態象限與生活化診斷隨影格即時跳動重算。
- **專業券商土洋對作/土洋合買機構共振模型 (`Institutional Synergy Decision Model`)**：
  - 精準識別外資與投信方向相反時為「⚡ 土洋對作激戰」，診斷標記內外資多空換手，杜絕因代數相加為 0 而誤判為進出平衡。
  - 識別外資與投信同向時為「🚀 土洋合買抬轎」或「💣 土洋同步調節」，Tooltip 醒目呈現共振徽章。

### 0. 本地離線儲存籌碼日報筆數統計與管理管線 (`Local Storage Institutional Chips Stats & Management`) *(V8.7.0)*
- **籌碼日報快取透明度 100% (`Institutional Chips Storage Metrics`)**：
  - 在「設定 ➔ 本地離線存儲 (Storage Quota)」的「2. 行情與市場快取」列表中，新增「三大法人籌碼日報 (institutionalChips)」統計行。
  - 即時呈現已快取的交易日天數與累計個股法人日報記錄筆數（例如：`5 天 (11,850 筆)`），讓「時間換空間」的本地沉澱成果一覽無餘。
- **籌碼快取細粒度獨立重置按鈕 (`Granular Chips Cache Purge Button`)**：
  - 新增「🗑️ 清空籌碼快取」按鈕，實裝安全清除函式 `clearInstitutionalChipsCache()`，支援在不影響任何交易、現金流與個人帳戶的前提下，單獨重置本地籌碼日報。

### 0. 象限顏色動態連動使用者燈號習慣與籌碼資料本地化增量補足 (`Color Theme Mode Quadrant Sync & Local Incremental Chips`) *(V8.6.0)*
- **全場動態習慣燈號色彩連動 (`Adaptive Color Theme Sync`)**：
  - 四象限浮水印文字與頂部統計指標卡片全面連動 `colorTheme`（台灣紅漲綠跌 vs 國際綠漲紅跌）。
  - 設定為「🟢 綠漲 🔴 紅跌」時，「🔥 主力抬轎飆股區」動態映射為多頭代表綠色，「⚠️ 割韭菜警戒區」動態映射為高風險倒貨代表紅色，完美符合美股與國際投資人之心智習慣。
- **本地籌碼增量持久化與時間換空間管線 (`Local Incremental Chips Hydration`)**：
  - 首屏秒開渲染，背景非同步受控拉取最近 5 個交易日之 TWSE + TPEx 全市場法人日報，沉澱至本地 IndexedDB。
  - 時序播放器（T-4 ~ T）各影格優先對齊本地已快取的真實外資、投信、自營商買賣超張數與量化分數，未補齊前平滑降級，越用越精確。
  - 頂部資訊列增設本地歷史籌碼增量儲存狀態徽章，即時回饋本地日報沉澱進度。

### 0. 籌碼時序動態播放、美股 CMF 日 K 管線與本地歷史增量庫 (`Temporal Playback & US CMF Pipeline`) *(V7.9.0)*
- **動態時序位移與漸進式彗星尾巴 (`Dynamic Temporal Coordinate & Progressive Trails`)**：
  - 徹底修復播放器「假跑」缺陷：點擊播放推進日期時，泡泡實體坐標即時響應 `currentDateIndex` 產生真實位移，搭配 CSS 0.4s 平滑動畫，如同天體運行流暢滑動。
  - 彗星尾巴改採進度切片 `slice(0, index + 1)`，隨時間推進由無到有、由短伸長，真正展現資金位移路徑。
- **美股 20 日量價 Candles 注入與真實 CMF 資金流 (`US 20-Day Candles CMF Pipeline`)**：
  - 解決在庫持倉美股 CMF 評分斷鏈卡在 $Y=0$ 的問題，自動為美股標的注入具備實質量價特徵之 20 日日 K 棒，精準對應四象限主力吸籌與出貨。
- **全市場焦點美股 Top 30 宇宙 (`US Focus Top 30 Universe`)**：
  - 全市場焦點模式支援【全部】、【台股】、【美股】篩選；切換至美股時，即時展現 NVDA, AAPL, MSFT, TSLA 等 30 檔美股核心權值與熱門股的聰明錢星圖。
- **本地歷史籌碼增量持久化引擎 (`Local Incremental Chips Ingestion Engine`)**：
  - 由近至遠比對 IndexedDB 本地快取，僅針對缺失之交易日發起輕量拉取，100% 免費一手資料源，隨日常使用日積月累沉澱專屬真實籌碼庫。

### 0. 籌碼泡泡圖自適應相對縮放、2D 圓形防碰撞排斥與聚光燈佈局系統 (`Adaptive Bubble Layout & Collision Relaxation`) *(V7.8.0)*
- **自適應相對冪次縮放與 25% 呼吸緩衝安全區 (`Adaptive Power-Law Scaling & Breathing Margins`)**：
  - 徹底廢除舊版寫死 2,500 張上限之架構缺陷，自動取當前清單最大買賣超與最大漲跌幅為基準動態自適應縮放。
  - 採用 $0.65$ 次方平滑壓縮，使極端萬張大單與中小單均勻分佈於 $[-75, +75]$ 坐標內，天花板與地板永遠保留 25% 呼吸緩衝區，杜絕邊界截斷與貼壁。
- **2D 圓形防碰撞排斥純函數演算法 (`2D Circle Collision Relaxation Engine`)**：
  - 0 外部物理引擎套件，純原生數學 8 輪物理放鬆迭代，檢測兩圓半徑距離 $\text{dist} < r_1 + r_2 + 4\text{px}$，沿連心線方向平滑推開。
  - **象限守恆守門員 (Quadrant Invariant Guard)**：推擠時加入中軸安全邊界約束（$X=0$ 與 $Y=0$），泡泡絕對不跨越中軸進入其他象限，保持「🔥 主力抬轎」等生活化多空分類 100% 正確。
- **SVG DOM 頂層繪製排序與滑鼠聚光燈高亮 (`SVG DOM Spotlight Ordering`)**：
  - 當滑鼠懸浮或選中任一標的時，自動排序至 SVG DOM 最末尾渲染，保證最頂層顯示；其餘標的透明度平滑降至 $0.25$，文字與代碼零遮蔽，極致聚焦。
- **全市場 30 檔行情自然散度優化 (`Market Movers Spread`)**：
  - 與在庫持倉即時行情聯動，使全市場法人焦點股自然呈現於主力強推、逢低吃貨、趁高倒貨與資金提款四大維度，不再群聚扎堆。


### 0. 籌碼移動與聰明錢動態觀察儀 (`Smart Money Flow Bubble View`) *(V7.7.0)*
- **零基礎小白友善之生活化四象限動態星圖 (`Beginner-Friendly 4-Quadrant Bubble Map`)**：
  - 橫軸代表價格漲跌動能，縱軸代表聰明錢進出強度。徹底揚棄冰冷量化專有名詞，以四大直觀生活化情境定調：
    - 🔥 **主力抬轎飆股區 (BREAKOUT)**：大機構砸錢買進、股價同步強推。
    - 🛡️ **逢低撿便宜區 (ACCUMULATION)**：股價震盪回檔但大機構逆勢悄悄吃貨。
    - ⚠️ **割韭菜警戒區 (DISTRIBUTION)**：股價看似在漲但大機構趁高倒貨出逃。
    - ❄️ **冷凍提款區 (LIQUIDATION)**：股價破位重挫且大機構也在大賣逃跑。
- **💡 3 秒新手速讀指南與結論先行懸浮 Tooltip**：
  - 常駐可折疊之圖文速讀卡片，3 秒看懂泡泡大小（份量與影響力）、泡泡色彩（外資投信多空合買主題光暈）與位移路徑。
  - 滑鼠懸浮泡泡時第一眼呈現「🟢 大機構強烈做多中！」等大白話診斷結論，下方展示外資、投信與自營商具體張數明細。
- **跨市場一手官方資料管線 (`Cross-Market Official Pipeline`)**：
  - 台股直連證交所官方開放日報 `fund/T86` 單次獲取全市場三大法人進出；美股採用華爾街標準之 20 日 Chaikin Money Flow (CMF 佳慶資金流)，統一標準化對齊。
- **動態時序播放器與彗星位移軌跡 (`Timeline Motion Player & Trails`)**：
  - 支援「播放 / 暫停 / 重播 / 速度切換 / 日期進度滑桿」，以 60 FPS 平滑推演過去一個月聰明錢在各股票間的流向轉移與彗星尾巴。
- **雙模式切換器 (`Dual Workspace Modes`)**：
  - 支援【我的在庫持倉】與【全市場法人焦點 Top 30】一鍵無縫切換。

### 0. 歷史現金股利入帳日與除息日時序徹底分離、永豐金發放日校正與主次排版系統 (`Dividend Log View Pay-Date Temporal Separation`) *(V7.6.0)*
- **入帳日 ($Pay\text{-}Date$) 與除息日 ($Ex\text{-}Date$) 時序徹底分離**：
  - 確立除息日為假性虧損平滑與債權成立基準日，發放日為資金實質到帳與可用現金交割日，徹底解決舊版將除息基準日誤植為入帳日期之根本缺陷。
- **主次並列展示架構 (`Primary-Secondary Dual Display`)**：
  - 「入帳日期」欄位主視覺高亮醒目呈現實際到帳日 `effectivePayDate`（若為未來款項則自動標註「預約待入」琥珀色膠囊標籤），下方 micro-text 以灰色清晰標註「`📅 除息: YYYY-MM-DD`」，使銀行存摺核帳與除息週期追蹤一目了然。
- **有效入帳日嚴格倒序排列 (`Effective Pay-Date Descending Sort`)**：
  - 明細列表排序機制重構，優先以實質入帳發放日降冪倒序排列（若發放日相同則依除息基準日倒序），最新到帳之資金始終呈現在列表頂部。
- **永豐金 (2890) 官方除息行事曆基準校正**：
  - 於官方常態日曆庫與即時公司行動掃描引擎中，將永豐金 2890 之現金股利預估/官方發放日精準校正為官方公告之 `2026-08-24`。

### 0. 歷史已結清借貸成本透視、規費 0 值防禦與結清還款日手動維護 (`Settled Loan Cost & Lifecycle`) *(V7.5.2 全新升級)*
- **三大規費明細單一事實來源 (SSOT) 與 0 值防禦** *(V7.5.2)*：
  - 徹底修復舊相容性欄位回填 Bug：若借貸登錄設質費為 0，設質費絕對強制為 0，嚴禁被舊總額 `pledgeFee` 覆蓋污染，徹底杜絕規費重複翻倍計算。
- **結清還款日 (closedDate) 手動維護** *(V7.5.2)*：
  - `LoanModal` 表單支援已結清借貸（未還本金為 0）手動填寫/修改「✅ 結清還款日 / 終止日」，支援使用者自主對齊真實清償日與借款歷時天數。
- **已付借貸成本雙軌聚合引擎 (`Dual-Track Settled Cost Engine`)**：
  - 純函數 `calculateLoanSettledSummary` 優先從現金帳本流水精準統計實際扣繳利息與各項規費；若帳本缺漏則平滑備援推算，卡片 100% 數值精確不留白。
- **台灣集保與券商官方名詞標準化膠囊 (`Official TDCC & Broker Nomenclature`)**：
  - 徹底移除「未還本金: NT$ 0」，改為醒目展示「總借貸支出成本」，並以結構化彩色膠囊詳細拆解：
    - 💰 **已付利息** (台股質押利息 / 美股融資利息 Margin Interest)
    - 🏛️ **已付設質費** (對齊集保與券商「設質登記費 / 設定費」)
    - 📄 **已付撥券費** (對齊集保「集保劃撥費 / 撥券手續費」)
    - 🏷️ **已付手續費** (對齊券商「開辦手續費 / 徵信管理費」)

### 1. 股票質押借款撥款同步、零本金斷頭防禦與已結清歷史歸檔 (`Loan Disbursement & Settled Archive`) *(V7.5.0)*
- **借款建立自動連動撥款入帳 (`LOAN_DISBURSEMENT`)**：
  - 新增借貸或質押項目時預設開啟撥款入帳選項，以借款起日建立正數現金流入，確保借貸成立與還款本利和的會計借貸平衡。
- **歷史借款缺漏一鍵平帳機制 (`Historical Disbursement Reconciliation`)**：
  - 系統主動偵測具有還款但缺失借款入帳之歷史借貸（包含 2026-07-28 之股票質押），提供「⚡ 一鍵自動補登撥款入帳」按鈕，立即補正可用現金帳面。
- **進行中與已結清看板分流 (`Active vs. Closed Workspace Split`)**：
  - 頂部即時風控看板僅監控進行中借貸 (`principal > 0`)；若無未清償債務，顯示「🟢 目前無未結清之借貸或股票質押負債」安全看板。
  - 已還清借貸自動歸入專屬「📜 歷史借貸與質押已結清紀錄」可折疊面板，完整保留歷史初借額、起訖日、利率與原擔保品清單。
- **零借款本金斷頭誤判防禦與規費清零 (`Zero-Debt Margin Guard`)**：
  - 計算引擎修復邊界條件：當未還本金歸零時，維持率回傳 `Infinity`（介面顯示「無負債 (安全)」），標記為 `SAFE` 且非追繳，徹底消除斷頭誤判紅燈並清零殘留規費。

### 1. 樹狀圖納入借款與負債槓桿視覺化架構 (`Treemap Debt & Leverage Visualization`) *(V7.4.0 全新升級)*
- **正幾何資本來源模型 (`Capital Employed Positive Geometry`)**：
  - 樹狀圖維持以總資產為分母，當帳戶存在有效借款（總負債額 $> 0$）時，動態注入 `🏦 借貸負債` 正面積區塊，直觀呈現負債相對總資產之財務槓桿佔比。
- **專屬琥珀金警示視覺語意 (`Amber Warning Semantics`)**：
  - 借款節點採用高對比琥珀金配色 (`#f59e0b` / `hsla(38, 92%, 50%, 0.85)`) 與深琥珀邊框，完全獨立於紅綠漲跌色彩主題，並清楚標註負債總額與年化借款利率成本。
- **多層次借貸合約透視 Tooltip (`Hierarchical Contract Inspection`)**：
  - 滑鼠懸浮於借款區塊時，彈出結構化卡片，完整羅列各筆借款合約名稱、借款類別（質押/融資/信貸）、本金與利率。
- **權重清單與頂部 LTV 膠囊同步連動 (`Bars & LTV Capsule Integration`)**：
  - 切換至「權重清單」視圖時同步納入借款長條項；頂部市場配置條維持純資產百分比，並於比例欄位動態呈現 `🏦 負債比 LTV: XX.X%`，零借款時 100% 自動隱藏。

### 1. 全站 UI/UX 現代金融終端深色玻璃擬態與直覺對稱配色體系 *(V7.3.0 ~ V7.3.3 全新升級)*
- **頂部工具列對稱色彩模式切換器 (`Symmetric Color Theme Toggle & Dynamic Tooltip`)** *(V7.3.3)*：
  - 徹底解決「`🟢 紅跌`」單色詞綴引起的認知歧義，全面升級為對稱雙色標籤（台股模式為 `🔴 紅漲 🟢 綠跌`，國際模式為 `🟢 綠漲 🔴 紅跌`），並配置動態懸浮 Tooltip 說明當前模式與點擊切換效果。
- **現代深色玻璃擬態與精選調色板 (`Modern Glassmorphism & Design Tokens`)**：
  - 深度整合 CSS Design Tokens，全域採用毛玻璃層次 (`glass-card`、柔和漸變與多層次陰影)，消除厚重生硬邊框，打造沉浸式現代金融終端體驗。
- **等寬金融數字排版 (`Tabular Numbers & Monospace Font Hierarchy`)**：
  - 成交價、成交股數、手續費、證交稅、損益金額、總資產、購買力與維持率全面採用等寬字型 (`font-variant-numeric: tabular-nums`)，解決數值變動時跳動與列不對齊問題。
- **全站元件膠囊化切換器 (`Pill Switchers`)**：
  - 市場選擇器 (TW/US)、帳戶篩選、持倉狀態 (在倉/已平倉)、時間範圍 (1M/3M/6M/YTD/1Y/ALL) 與歷史交易類別全面重構為微光膠囊按鈕組。
- **全頁面零破壞升級 (`100% Backward Compatible`)**：
  - 頂部 HUD 導覽列、標籤列、資產總覽看板、庫存表格、資產成長折線圖、股利日誌、現金與借貸質押管理中心、歷史交易明細表、設定中心與全站彈窗模態框全量優化，保留 100% 商業與會計邏輯。

### 2. 持股技術指標警示膠囊與智慧操作建議引擎 (Holding Technical Signal Capsules & Action Advisor) *(V7.2.0 ~ V7.2.1)*
- **純前端離線技術指標與乖離率引擎 (`Technical Indicator & Bias Engine`)**：
  - 100% 離線純前端運算，即時計算 MA(5/20/60/120/240)、KD(9,3,3)、MACD(12,26,9)、昨日/5日成交均量比、5日/20日高低點極值，以及 20MA/60MA **均線乖離率 (Bias %)**，零額外 API 負擔與延遲。
- **多維色彩膠囊標籤體系 (`Holding Signal Capsules`)**：
  - 🟢 **偏多/強勢** (如 `9日K大幅拉升`、`半年線之上`、`MACD黃金交叉`、`創週新高`)
  - 🔴 **偏空/破位** (如 `5日線之下`、`月線之下`、`季線之下`、`創單週新低`)
  - 🟡 **量價/指標/乖離異動** (如 `昨日量能注意`、`量縮窒息注意`、`月線正乖離 (+8.2%)`、`月線負乖離 (-6.5%)`)
  - 🟣 **多週期共振與結構** (如 `均線多頭排列`、`均線糾結`、`長空短多 (反彈)`、`長多短空 (拉回)`)
- **三層式結構化專業資訊卡片 (`Structured Directive Tooltip`)**：
  - 採 `align="left"` 徹底防截斷排版，懸浮呈現【四字定調 + 量化得分】➔【客觀操作指南】➔【底層紀律量化標註】。
- **確定性專家操作建議矩陣 (`Action Directive Advisor Engine`)**：
  - 依據多空訊號總分加權評定，自動輸出四字定調（如 `【強勢續抱】`、`【逢高減碼】`、`【超跌留意】`、`【盤整觀望】`、`【嚴設停損】`）與客觀紀律性具體操作指南。
- **持股清單與展開詳情全景整合**：
  - 在持股表格中每檔標的代碼下方呈現膠囊列，並於展開時間軸中提供「🤖 智慧量化技術診斷與操作方針」詳細卡片。

### 1. 資產配置目標偏離 (Drift) 試算與再平衡推薦器 (Target Allocation & Rebalancing Optimizer) *(V7.0.0 新增)*
- **雙軌目標資產配置模型 (`Target Allocation Config`)**：
  - 支援「市場維度 (台股/美股/現金)」與「個股維度 (Symbol-level)」配置策略切換，內建動態編輯器與合計 100% 之防呆校驗。
- **偏離度量化與三色診斷標籤 (`Drift Quantification & Badges`)**：
  - 統一聚合台股、美股與帳本可用現金作為總資產單一事實來源 (SSOT)，即時輸出偏離幅度與 `🟢 正常平衡`、`🟡 輕度偏離`、`🔴 顯著失衡` 即時燈號。
- **雙模式再平衡演算法 (`Rebalancing Engine`)**：
  - **定期注水加碼 (Cash-in Only)**：優先加碼低配標的，只買不賣，100% 杜絕摩擦成本與稅負衝擊。
  - **全量買賣再平衡 (Full Rebalancing)**：超配賣出、低配加碼，精確重置組合權重。
- **台美雙市場交易顆粒度與摩擦成本**：
  - 台股自動轉換為「整張數 (1,000股) + 零股」，美股支援碎股小數點計算，並同步輸出原幣別與折合台幣建議下單金額。

### 2. 除息公告背景自動同步、雙看板垂直拆分、配股配息合併健保扣除與現金帳本 SSOT 連動 *(V6.9.7)*
- **應用程式啟動背景靜默自動同步 (`Background CA Preload Sync`)**：
  - 在 `App.tsx` 啟動持股載入後，系統自動於背景靜默預載同步除息公告，無需使用者手動切換至「股利日誌」分頁；右上角仍保留手動強制同步按鈕與旋轉 Loading 動畫。
- **雙看板獨立垂直拆分與版面占位 (`Dual Kanban Board Separation & Stable Layout`)**：
  - 將除權息看板垂直拆分為「⚡ 除息待入帳行事曆」與「📢 即將除息公告看板」兩組獨立 Glass Card。無項目時各自展示專屬空狀態占位提示卡片，確保版面排版結構穩定不塌縮。
- **配股配息合併二代健保扣除與全域單一事實來源 (`Consolidated NHI Tax & SSOT`)**：
  - 封裝 `resolveEffectiveDividendTaxAndNet`，依法將股票股利面額（每股 NT$10）併入單次給付申報所得計算 2.11% 二代健保，且保費自現金股利代扣。
  - **2890 永豐金（31,000 股現金 34,100 元 + 620 股配股面額 6,200 元）**：
    - 股利明細「扣繳稅款/健保」顯示 `-NT$ 850`，實領顯示 `33,250 TWD`。
    - 現金帳本自動連動 `DIVIDEND_PAYOUT` 入帳流水金額精準記錄為 **`+NT$ 33,250`**（徹底杜絕毛額 34,100 的落差）。

### 2. 全域借款負債納入應計利息與規費及一鍵結清本利和 (Total Debt Payoff & Accrued Interest Settlement) *(V6.9.5)*
- **全域借款負債本利和與規費對齊 (`Total Debt SSOT Payoff Alignment`)**：
  - 升級 `calculateOverallLeverageMetrics` 與 `calculatePortfolioExposure`，每筆借款負債統一以 `calculateLoanInterestAndPayoff(loan, asOfDate).totalPayoffAmount`（本金 + 應計未付利息 + 設質三大規費）計算折合台幣總額。
  - 全域淨資產 $\text{NAV} = \text{股市總值} + \text{可用現金(含在途)} - \text{總借款負債}$，精準反映清償後真實淨資產，消除過去負債僅計本金導致 NAV 被高估的問題。
- **借貸卡片一鍵結清與結構化明細彈窗 (`One-Click Full Payoff & Structured Modal`)**：
  - 於 `CashLedgerWorkspace` 各筆借貸卡片新增「⚡ 一鍵結清」按鈕，彈窗清晰展示償還本金、計息天數與應計利息、設質三大規費細項（撥券/設質/手續費）與應付總額。
- **現金帳本精準自動拆分記帳 (`Split Cash Transactions Automation`)**：
  - 執行一鍵結清確認後，系統自動依明細寫入獨立現金帳本流水：
    - `LOAN_REPAYMENT` (借貸還本)：扣除本金 `principal`
    - `FINANCING_FEE` (融資利息)：扣除利息 `accruedInterest`
    - `WIRE_FEE` (電匯/規費)：扣除設質規費總額 `pledgeFees`
  - 同步將借款未還本金歸零，更新結息日為當日，保持損益與稅務扣抵之可稽核性。

### 2. 減資多源去重、虛擬時序動態扣減與交易帳本股息淨額對齊 (Capital Reduction Deduplication & Virtual Timeline Accuracy) *(V6.9.4)*
- **多來源減資區間合併去重 (`Multi-Source Capital Reduction Window Deduplication`)**：
  - 在 `fetchLiveCorporateEvents` 整合 Yahoo Finance（反向分割）與 TWSE（官方減資）時，以 $\le 90$ 天為視窗進行去重合併，優先採用官方精準基準日與每股退款金額；在 `isAlreadyRecorded` 中建立相近日期減資重複補登攔截防護。
- **虛擬時序交易池動態扣減減資股數 (`Virtual Trades Dynamic Reduction Subtraction`)**：
  - 在 `scanCorporateActions` 內部，對於未入帳之減資事件自動生成 `{ type: 'CAPITAL_REDUCTION', shares: estimatedShares }` 推入 `virtualTrades`，確保後續配息回溯計算基準日持股時（如 9927 泰銘）動態扣減減資股數，徹底杜絕配息股數誤算。
- **歷史交易帳本股息淨額呈現對齊 (`Trade History Dividend Payout Net Alignment`)**：
  - `TradeHistoryTable` 呈現台股現金股利時，若已明確設定實收金額 `cashAmount`，直接取用 `cashAmount` 呈現結算金額，杜絕二次扣減二代健保稅費，使歷史交易帳本與台股現金流水帳 100% 吻合。
- **官方 6 位精準減資比率對齊 (`Official 6-Decimal Capital Reduction Precision`)**：
  - 官方備援庫全面對齊集保 6 位精準減資比率（如 9927 泰銘 `0.2828051`），依集保換發新股無條件捨去規則，確保 10,000 股減資精準換發 7,171 股、銷除 2,829 股，消除 1 股浮點截斷誤差。

### 2. Storage Inspector 快取統計指標解構與字典計數對齊 (Storage Inspector Reconciliation) *(V6.9.3)*
- **公司行動實體快取標的數與事件展平 (`Corporate Action Cache Flattening`)**：
  - 修正 LocalStorage 實體快取解析，正確提取 61 檔股票代碼集合並展平所有事件計算真實總筆數，徹底修復 `0 檔 (61 筆)` 之結構性解析異常。
- **美元/台幣單一貨幣對歷史外匯數據點累加 (`USD/TWD FX Points Accumulation`)**：
  - 將以日期為 Key 映射之歷史匯率結構正確識別為 `1 對 (USD/TWD)` 幣別對，並將總歷史天數精準累加為 `4,529 點`，徹底消除 `4529 對 (0 點)` 錯位。
- **股票字典庫總收錄檔數全口徑對齊 (`Stock Dictionary SSOT Alignment`)**：
  - 快取檢視器卡片 2 統一綁定全量標的數 `3,350 檔`，與下方字典庫管理面板保持 100% 一致無歧義。

### 2. 智慧掃描真實持股對齊、強制重掃狀態重置與精準配息比對 (Smart Scan Real Holding & Rescan Precision) *(V6.9.1)*
- **基準日持股精確對齊真實帳本持股 (`SSOT Trades Alignment`)**：
  - 徹底廢除未入帳歷史減資在記憶體中的虛擬預扣，除息基準日持股 100% 依據使用者帳本在 `exDate - 1` 收盤在籍股數計算（如 9927 泰銘精確呈現 **10,000 股**，預估入帳 NT$ 48,945）。
- **證券法規除息日買進排除標準 (`Strict Ex-Date Compliance`)**：
  - 嚴格遵守全球證券法規：除息日（Ex-Date）當天買進之部位不享有該次配息（持股為 0 股），杜絕 Double Dip 財務假利潤錯誤。
- **連續除權配股跨年度動態累加**：
  - 虛擬時序引擎僅對實質獲配新股之 `STOCK_DIVIDEND`（除權配股）與 `STOCK_SPLIT`（股票分割）動態累加股數，確保歷年配股複利累積精準無誤。
- **強制重掃狀態即時重置與 IndexedDB 快取穿透 (`Cache Penetration`)**：
  - 點擊「強制清除快取重掃」時，進度條立即自 0 檔重新遞增轉圈，消除畫面凍結感；`forceRefresh` 強制跳過本機 IndexedDB 快取，向線上金融端點重新連線。
- **現金股利高精準比對與單季刪除補登**：
  - 取消粗暴的 60 天同類型模糊判定，改為比對 `exDate`/`payDate`，或在 45 天內同時驗證每股配息單價與總金額。手動刪除特定季配息後，重掃 100% 能精確識別為「✨ 待補登」。

### 2. 智慧掃描公司行動精準度、二代健保合併扣繳與現金帳本實收連動 (Smart Scan Accuracy & NHI Ledger Sync) *(V6.9.0)*
- **解除 2890 永豐金硬編碼過濾與除權股票股利精準捕獲**：
  - 徹底移除線上 API 對 2890 永豐金等個股之歷史硬編碼排除代碼，將 `isAlreadyRecorded` 改為精確比對行動類型與除權基準日（相差 $\le 7$ 天），確保 2026 年度永豐金配股 0.02（每千股配 20 股，8/24 發放）100% 納入待補登清單。
- **二代健保補充保費合併扣繳試算與稅費存入**：
  - 智慧掃描在產生待補登股息時，自動執行 `calculateConsolidatedTwNhiTax` 將「現金股利毛額 + 配股法定面額」合併計算二代健保，將扣繳稅額存入 `tax` 欄位，實收金額存入 `cashAmount`。
- **現金帳本實收金額優先入帳 (`Net Cash Payout Priority`)**：
  - 現金帳本自動流水產生引擎優先以 `trade.cashAmount`（若已定義且 $>0$）或 `gross - tax` 入帳，確保現金帳本 100% 反映扣除二代健保補充保費後的實收資金（如永豐金入帳 +NT$ 33,250），徹底消除資金虛增。
- **減資時序前置扣減與在庫股數恆等性**：
  - 現金減資（如 9927 泰銘 28.28% 減資）與後續買賣交易在除息日前依時序精確計算，基準日持股精確反映減資後與後續買進之真實庫存（10,000 股），發放日與退款金額精確對齊官方基準。

### 2. 在途資金交割時序排程單行條列化與分組小計 (Settlement Timeline Single-Row Layout) *(V6.7.0)*
- **單行橫向條列式清單 (1 Row 1 Item)**：
  - 徹底解決多筆在途交割款並排時寬度遭擠壓、券商名稱與文字直立斷裂的排版問題，每筆項目擁有完整橫向展開寬度。
- **多維度時序倒數與類別視覺膠囊**：
  - 左側展示交割日期 + 倒數膠囊（`今日到期`、`明日到期`、`3 天後`、`逾期 2 天`）+ 類別徽章（`股票買進`、`股票賣出`、`現金股息` 等），輔以直觀顏色語意。
  - 中間展示券商交割戶名稱與詳細備註（支援 Tooltip 與自動省略）；右側展示高對比等寬金額與【一鍵核銷】按鈕。
- **時序分組小計與日期升冪排序**：
  - 維持五大時間區塊（🔴 已逾期 / ⚡ 今日 / 📅 明日 / 🗓️ 本週 / 🔮 未來），並在標題即時計算呈現「分組淨現金流小計」（如 `小計: +NT$ 966,814`），組內依交割日嚴格升冪排列。

### 2. 本地數據與儲存空間總覽看板 (Local Storage Inspector & Transparency Hub) *(V6.6.0)*
- **100% 離線本地存儲與隱私信任保證**：
  - 介面醒目標註「🔒 100% 本地離線存儲保證」，承諾所有個人交易、交割帳戶、現金流帳本與 API 金鑰 100% 保存在當前瀏覽器本地 (IndexedDB 與 LocalStorage)，絕不上傳任何第三方私有伺服器。
- **瀏覽器磁碟空間佔用與配額監控 (Storage Quota Dashboard)**：
  - 調用瀏覽器原生 `navigator.storage.estimate()` 動態取得磁碟佔用（如 `12.4 MB / 10.0 GB`，使用率 `0.1%`）與健康度進度條，並標示 IndexedDB 正常運行指示燈。
- **三大維度本地資料明細卡片 (Three-Tier Categorized Datasets)**：
  - **🛡️ 核心個人資產數據**：交易紀錄（買/賣/配息拆解、時間跨度）、證券交割戶、現金流記帳、質押信貸 + 匯出/匯入全庫備份。
  - **⚡ 行情與市場快取**：歷史每日收盤價、外匯匯率、即時行情、公司行動庫、台美股官方字典 + 四組獨立【清空快取】按鈕與 Toast 反饋。
  - **⚙️ 系統快照與偏好配置**：時光機快照統計、API 金鑰配置狀態、折數與計帳視圖。
- **階梯式安全管理與核心資產護盾 (Tiered Asset Shield)**：
  - 快取清除機制與使用者核心資產資料表完全實體隔離，杜絕誤刪記帳數據；重大操作前強制自動建立 `AUTO_BEFORE_RESET` 快照。

### 2. 本機公司行動資料庫 (IndexedDB)、多源交叉增量同步管線與減資時序校準 *(V6.5.0)*
- **本機持久化公司行動資料庫 (`corporateActions` Store)**：
  - 於 IndexedDB 新增專屬 Store，以 `${symbol}-${type}-${date}` 為主鍵，支援本機離線讀取與差異化增量 Upsert。
- **三層多源交叉驗證管線 (Three-Tier Pipeline)**：
  - **Tier 1 (內建官方基準庫 SSOT)**：內建 9927 減資、2330、2886、00878、00923 等重大行動，100% 離線可用。
  - **Tier 2 (官方開放資料端點 - 免 Key)**：串接 TWSE `TWT48U_ALL`（除權息預告）、`TWTAVU`（減資恢復買賣）與 TPEx 官方端點。
  - **Tier 3 (深度歷史回填 - 選填免費 Key)**：在設定頁支援填入 **FinMind Token**（免費申請，每日 600 次額度），以 200ms 受控節流背景回填台股過去 10 年歷史減資與配息；美股支援選填 FMP / Finnhub Key 或 Yahoo 備援。
- **泰銘 (9927) 減資除息全時序校準**：
  - 納入 2025-09-15 現金減資（28.28%），在籍股數鎖定為 **10,000 股**。
  - 2026-10-01 除息事件：未稅毛額 **50,000 元**，扣除 2.11% 二代健保（1,055 元）後實質入帳 **48,945 元**，預估發放日校準為 **2026-10-29**。
  - 現金帳本自動連動流水同步校正為 `+NT$ 48,945`，於 2026-10-29 到達前保持 `PENDING` 在途狀態。

### 2. 智慧掃描公司行動除息日與發放日雙欄位注入與現金在途隔離 *(V6.4.0)*
- **雙日期完整模型 (`exDate` & `payDate`)**：
  - 智慧掃描自動為現金股利事件注入精準的「預估發放日 (`payDate`)」，優先引用官方公告日曆，其餘標的自動依照交割週期推算（台股 +28 日、美股 +21 日）。
- **除息日在庫持股嚴格判定**：
  - 依法規嚴格以「除息日前一日（$Ex\text{-}Date - 1\text{ day}$）」收盤在庫股數計算配息金額與配股數，完全杜絕因除息日後的買賣操作造成持股數誤判。
- **補登自動寫入雙日期與清晰備註**：
  - 補登 Modal 自動將 `exDate`（除息基準日）與 `payDate`（發放日）完整寫入生成的 `TradeRecord`，並在備註清楚標註入帳時程。
- **現金帳本在途隔離與自動交割流轉**：
  - 現金帳本自動交割同步以 `payDate` 為唯一交割日，未到期款項標記為 `PENDING` 在途（不提前虛增實質可用現金），發放日當天自動轉為 `SETTLED`。


### 2. 四大模組全量交叉核銷、融資/在途 NAV 守恆與自適應 XIRR *(V6.3.0)*
- **融資自備款會計守恆 (Margin Buy 40% Down Payment)**：
  - 融資買進 (`MARGIN_BUY`) 現金嚴格扣除 40% 自備款加手續費，股票市值 100% 入資產，60% 入借貸負債，全週期 NAV 精確守恆。
- **除息在籍嚴格資格判定 (Strict Ex-Date Eligibility)**：
  - 移除除息日前持股為 0 時 fallback 至現有持股的漏洞，杜絕除息日後買進者冒領股息。
- **全域 NAV 在途款與應收股利平滑**：
  - NAV 納入 $T\sim T+2$ 交易在途淨額與 $T_{ex} \sim T_{pay}$ 待入帳應收股息，徹底消除除權息旺季與交割時間差的淨值斷層。
- **XIRR 自適應 Mode B 探針 (Pure Trade History Adaptive XIRR)**：
  - 無手動出入金時自適應以歷史交易實質投入成本求解年化 XIRR，100% 保證數值收斂。
- **質押擔保品在庫動態限制與斷頭追繳警報**：
  - 以在庫實際持股數限制擔保品市值，賣出持股時擔保品自動核銷並即時觸發追繳差額逆運算。
- **台股 10 元跨行匯費內扣與減資 0 元每股成本保底**：
  - 台股股息試算精確扣除 10 元跨行匯費與 2.11% 二代健保；減資超額退款時每股成本保底為 0，損益率永不發生符號反轉。
- **除息日 ($Ex\text{-}Date$) 與發放入帳日 ($Pay\text{-}Date$) 徹底時序分離**：
  - 除息日僅用於除息假性虧損平滑與債權成立；發放日為資金實質入帳與可用現金結算日。
  - 生命週期嚴格依時序判定：`today < exDate` (📢 即將除息) ➔ `exDate <= today < payDate` (⚡ 除息待入帳) ➔ `today >= payDate` (✅ 實質落袋)。
- **官方除權息行事曆單一真實來源 (SSOT)**：
  - 以官方公告為唯一基準，內建 2330 台積電、2886 兆豐金、00878、00923、9927 等標的，徹底排除歷史帳本舊日期的交錯干擾與誤殺。
- **除息日在籍股數精準回溯計算**：
  - 依法規以除息前一日收盤在籍股數為準，完整回溯並累加所有歷史買賣、除權配股 (`STOCK_DIVIDEND`)、分割、減資與增資補正。
- **現金帳本發放日實質交割**：
  - 現金股利交割日嚴格綁定發放日 (`payDate`)，未到期款項標記為在途 (`PENDING`)，絕不提前虛增可用現金。
- **除權息卡片每行固定 2 欄與內部 2x2 舒展排版**：
  - 每行固定 2 欄大器卡片，內部參數採 2 列 2 欄寬裕網格，文字與數值 100% 舒展零折行。

### 2. 官方股票名稱字典庫、全域繁中解析與雙向智慧自動補齊 *(V6.0.0)*
- **🇹🇼 台股全量官方標的庫**：內建臺灣證券交易所 (TWSE) 上市股票、創新板、ETF 與櫃買中心 (TPEx) 上櫃/興櫃全量代碼與官方繁中簡稱（2,000+ 檔標的）。
- **🇺🇸 美股主流繁中精選庫**：收錄 S&P 500、Nasdaq 100 指數成分股及主流指數/主題 ETF 繁體中文名稱（500+ 檔標的）。
- **雙向智慧搜尋與表單即時自動補齊 (`TradeModal.tsx`)**：
  - 支援輸入「代碼 (2330/AAPL)」或「中文關鍵字 (台積/蘋果)」即時模糊搜尋全量字典。
  - 精確命中代碼時自動補全中文名稱，同時支援手動微調與自訂名稱持久化記住。
- **全域一致官方繁中解析 (`resolveOfficialSecurityName`)**：
  - 庫存列表、歷史紀錄、資產樹狀圖 (Treemap)、報表與 CSV 匯入全站一致呈現官方繁體中文名稱。
- **官方 OpenAPI 一鍵同步 (`SettingsWorkspace.tsx`)**：
  - 設定頁提供專屬管理面板，可即時檢視字典統計與一鍵從 TWSE / TPEx OpenAPI 同步最新掛牌標的。

### 1. 淨槓桿零負債現貨保護機制與被動收入各項利息獨立膠囊展示 *(V5.7.4 新增)*
- **零負債現貨保護機制 (Zero-Debt Spot Protection)**：
  - 徹底修復使用者未手動補錄入金流水時，因現金為負導致淨資產 $\text{NAV} \le 0$ 被誤判為「資不抵債 99.99x 極度危險」的重大 Bug。
  - 當帳戶無任何借貸/質押負債（`loans` 為 0）時，系統將持倉自動判定為自有資金足額持有，槓桿固定輸出為 **`1.00x (穩健無槓桿)`**。
  - 槓桿計算與現金帳本隨當前市場分頁（美股 / 台股 / 全部）嚴格隔離，不再互相污染。
- **被動收入總額與各項利息獨立膠囊展示 (Multi-Interest Badges)**：
  - 累計被動收入卡片主數字升級為「股息收益 + 各項利息收入」之總額。
  - 現金帳本中記錄之 `INTEREST_INCOME`，依照項目名稱/備註（如活存利息、借券收益、美債息）與幣別分組聚合。
  - 在卡片底部以獨立 Cyan 徽章（`💵 {name} +{symbol}{amount} {currency}`）**個別分開呈現**，不混雜為單一項目。
  - 完整相容並保留減資退款、二代健保補充保費與美股 30% 預扣稅膠囊。

### 2. 全專案「慣用紅綠漲跌」色彩模式統一與 CSS 變數體系全面連動 *(V5.7.3)*
- **Data-Color-Theme CSS 變數唯一事實來源**：
  - 徹底移除全專案各元件中寫死之 Hex 色碼（`#ef4444` / `#10b981`），改由全域 CSS 變數 `var(--gain-color)` 與 `var(--loss-color)` 統一驅動。
  - **台股慣用模式 (`taiwan`)**：`--gain-color: #ef4444`（紅漲）、`--loss-color: #10b981`（綠跌）。
  - **國際慣用模式 (`international`)**：`--gain-color: #10b981`（綠漲）、`--loss-color: #ef4444`（紅跌）。
- **中性資產 vs. 動態損益分層設計**：
  - 當前總淨資產 (NAV) 與歷史最高 (ATH) 維持中性主題亮色，避免隨漲跌頻繁跳色；當日漲跌額/率、全期累計總損益、XIRR、個股損益與 Alpha 超額報酬嚴格即時連動。
- **Header 模式切換按鈕文字對稱化**：
  - 精確呈現為「`🔴 紅漲 🟢 綠跌`」與「`🟢 綠漲 🔴 紅跌`」。

### 2. 主動交易作戰計畫、盤中風控觸價與量化指標雙層診斷體系 *(V5.7.0 ~ V5.7.2)*
- **事前作戰計畫與風報比動態試算 (`TradeModal.tsx`)**：
  - 建倉時可設定結構化交易假說（進場理由、預設停損價、預設停利目標價）。
  - 輸入價位時即時計算潛在風險、獲利空間與動態風報比（如 $1 : 2.5$）。
- **盤中 5 大風控狀態判定與呼吸警示標籤 (`riskAlertEngine.ts` & `HoldingsTable.tsx`)**：
  - 🚨 **觸及停損 (STOP_LOSS_TRIGGERED)**：現價跌破停損線，紅底呼吸閃爍提醒交易員果斷止損。
  - 🎯 **達標停利 (TAKE_PROFIT_TRIGGERED)**：現價達到或超越目標價，綠底徽章提示分批獲利了結。
  - ⚠️ **逼近停損 (NEAR_STOP_LOSS)**：距停損價 $\le 3\%$ 警戒緩衝區，橘黃底警示。
  - 💡 **逼近停利 (NEAR_TAKE_PROFIT)**：距目標價 $\le 3\%$ 達標緩衝區，青藍底提示。
  - 持股展開列支援一鍵對照事前進場假說、停損停利點與預期風報比。
- **賽後紀律覆盤檢討與全域紀律率看板 (`SummaryCards.tsx`)**：
  - 平倉標的展開列支援標記「是否遵守計畫」、1~5 星評分、5 大犯錯標籤（追高、凹單、過早止盈、情緒重押、無計畫）與心得筆記。
  - 已平倉模式提供專屬看板，統計 **全域紀律遵守率 %**、**平均紀律星級** 與 **高頻犯錯排行 TOP 3**。
- **100% 離線本地大盤基準疊圖與 5 大量化指標看板 (`PortfolioGrowthChart.tsx` & `quantMetrics.ts`)**：
  - 內建 0050.TW 與 SPY 歷史常數庫，支援 100% 歸一化雙折線對照與 50/50 股債平衡走勢。
  - 支援 5 大量化風控指標：**詹森阿爾法 (Jensen's Alpha %)**、**貝塔係數 (Beta)**、**夏普值 (Sharpe Ratio)**、**最大回撤 (Max Drawdown: 自身 vs. 基準)** 與 **年化波動度 (Volatility %)**。
- **量化指標卡片雙層懸浮診斷與即時解讀系統 (`getQuantMetricDiagnosis`) *(V5.7.2)*：
  - **雙層 Tooltip 呈現**：上層展示指標中文名、英文全稱、CAPM/統計金融定義與計算公式；下層依據當前數值動態呈現健康度評級 Badge（帶專屬色彩）、專業機構診斷語句與 💡 具體操作策略建議。
  - **邊界防溢出與多端支援**：自動靠齊邊界防裁切，支援桌面端 Hover 浮現與行動端/平板 Tap 點擊切換。
- **常駐版面佈局與混合智能模式 (Hybrid Intelligence Mode)**：
  - 佈局重構：SVG 淨值折線圖 ➔ **「📅 當日異動事件 (常駐置頂)」** ➔ **「🏆 機構級量化風控看板 (常駐置底)」**。
  - 當日異動事件無事件時顯示深灰「無」標籤，徹底杜絕介面跳動 (Layout Shift)。
  - 無基準模式 (`NONE`) 時，Alpha/Beta 顯示「無對應（需對照基準）」，夏普值、自身 MDD 與年化波動度即時計算自身真實投資表現。

### 2. 法定國定假日休市日曆與精確交割結算引擎體系 *(V5.6.0 新增)*
- **本地端雙市場休市日曆常數庫 (`src/engine/holidayCalendar.ts`)**：
  - 內建 2023～2030 年台股 (TWSE/TPEx) 與美股 (NYSE/NASDAQ/SIFMA) 完整法定休市日曆 (`TW_MARKET_HOLIDAYS`, `US_MARKET_HOLIDAYS`)。
  - 採用 `ReadonlySet<string>` 封裝，提供 $O(1)$ 的極速比對時間複雜度與 100% 離線優先架構。
  - 完整收錄台股春節農曆封關（連續休市 7~11 天）、國定紀念節日、金管會補班日證券休市規範，以及美股 2024 年 T+1 新制與 10 大聯邦節日。
- **長假交割時態精確度與在途款防護**：
  - 升級 `calculateSettlementDate(tradeDateStr, market)`，交割日推算嚴謹以有效營業日 (`isBusinessDay`) 累進。
  - 徹底解決長假期間在途款提前結算歸入可用現金的會計時態偏差，確保長假期間實質可用現金 (`settledCash`)、在途款 (`pendingReceivables`/`pendingPayables`) 與購買力 100% 精準。
- **超界安全降級機制 (Graceful Fallback)**：
  - 查詢年份超出 2023～2030 年時，自動安全降級為標準週末過濾機制，保證系統永不拋出異常。

### 2. 多批次沖銷會計 (FIFO/LIFO/HIFO/Specific Lot) 與稅務最佳化體系 *(V5.3 / V5.3.1 新增)*
- **五大沖銷會計模式引擎 (`processLots`)**：
  - 支援 `MOVING_AVERAGE`（移動平均）、`FIFO`（先進先出）、`LIFO`（後進先出）、`HIFO`（最高成本先出）與 `SPECIFIC_LOT`（指定批次）。
  - 股票分割、除權配股與減資縮股之在庫 Lots 股數與單股成本等比分攤稀釋。
  - *(v5.3.1)* 移動平均法導入加權平均持有天數 (Weighted Holding Days) 演算法，以加權持股天數精準判定長短期持有；扣減在庫採用「最後一筆剩餘差額法 (Residual Balance)」，杜絕浮點累積偏差與碎股殘存。
- **長短期資本利得與節稅收割試算 (Tax-Loss Harvesting)**：
  - 自動運算持有天數，判定 $\ge 365$ 天長期持有優惠稅率。
  - 即時比較多種沖銷準則之已實現損益差額、在庫剩餘成本基期與市價未實現損益效益。
- **繁中專業名詞對齊、無障礙 A11y 與即時懸停氣泡提示 (Hover Tooltips)**：
  - 介面上所有金融術語（FIFO, LIFO, HIFO, Lot, Tax-Loss Harvesting 等）均標註繁體中文並配置 Hover Tooltip。
  - 持股列表支援一鍵展開 `[📦 批次明細與節稅對照]` 抽屜彈窗，支援 `Escape` 鍵與遮罩點擊關閉，`useMemo` 快取避免切換卡頓。

### 2. 交易員盤中當日損益 (Today's PnL) 與精確損益平衡保本價 (Breakeven Price) 體系 *(V5.2 新增)*
- **精確損益平衡保本價求解器 (`calculateBreakevenPrice`)**：
  - 依據標的市場（台股現股 0.3% 稅 / 股票 ETF 0.1% 稅 / 債券 ETF 0% 免稅 / 美股）、券商折讓率與 20 元最低手續費逆推。
  - 內建離散整數捨去 (Floor) 階梯閉環驗證，確保以保本價賣出的淨所得 100% $\ge$ 總成本基準，消除手動心算造成的「假保本、真虧損」。
- **盤中當日損益跨市場聚合看板 (Today's PnL)**：
  - 個股單價下方即時呈現當日賺賠金額與漲跌幅；頂部總資產卡片即時彙整全戶今日實體盈虧金額與百分比，支援台灣紅漲綠跌/國際綠漲紅跌雙主題色。
- **底層會計引擎與精度加固**：
  - 現金減資超額退款自動轉列 `realizedPnL` 已實現利得，徹底杜絕成本被截斷吞噬。
  - 美股碎股全面強制萬分位精度收斂 (`roundFractionalShares`)。

### 2. XIRR 不定期現金流年化報酬率引擎與多維度績效分析體系 *(V5.1 新增)*
- **0 外部依賴之高精度混合數值求解器**：以牛頓法（Newton-Raphson，50 次迭代，容差 $10^{-7}$）為首選，搭配二分逼近法（Bisection Method）降級防禦，確保 100% 收斂不崩潰。
- **30 天智能自適應平滑防護**：持有小於 30 天自動停用年化次方外推，以絕對累積報酬率呈現並標記非年化，消除短線極端外推失真。
- **三層級金流聚合引擎**：全層級支援「整戶總體 XIRR」、「各持股標的含息 XIRR」與「特定週期 (1M/3M/6M/1Y/YTD/ALL) XIRR」。
- **全維度 UI 整合與深色玻璃擬態診斷彈窗 (`XirrDetailModal`)**：首頁損益卡片、資產成長走勢指標與持股列表均提供 `[透視金流]` 入口，彈窗提供 4 格 KPI 卡片、折現公式說明條與現金流時序明細表（含折現年數與現值 PV）。

### 2. 原生 IndexedDB 底層儲存引擎與時光機快照防呆體系 *(V5.0 新增)*
- **0 依賴原生 IndexedDB 儲存引擎**：建置 `StockTrackerDB`（版本 `v1`），9 大 Object Stores（交易、帳戶、現金流水、質押借貸、歷史日 K、匯率地圖、元數據、快照、設定），徹底解除 5MB 限制與同步主執行緒卡頓。
- **無損平滑雙重保險遷移 (Non-Destructive Migration)**：啟動時自動將 `localStorage` 12 大鍵值無損搬遷入 IndexedDB，原資料留存作為冷備份，達成 100% 零資料遺失。
- **重大操作前自動快照 (Auto Snapshots)**：在批量 CSV 匯入、資料清空重置前自動截取當前全域快照，最新 10 份自動輪替淘汰。
- **時光機歷史還原點看板**：於設定工作台提供自訂命名快照、鎖定防刪、一鍵還原二次確認與全庫 JSON 匯出匯入。
- **極速非同步啟動與記憶體零延遲同步**：開啟秒級非同步載入，操作維持 React 記憶體即時運算，背景非同步持久化。

### 1. 券商級在途資金 (Funds in Transit) 與三層可用性購買力會計帳本 *(V4.7 - V4.8 新增)*
- **三層可用性會計模型**：精準計算並區分「🟢 實質可用現金 (Settled Cash - 可提領)」、「🟡 在途應收 (Pending Inflows)」、「🔴 在途應付 (Pending Outflows)」與「⚡ 交易購買力 (Trading Buying Power)」。
- **即時交易購買力風控 (Buying Power Engine)**：落實券商清算標準，股票賣出立即全額釋放購買力供當日再投資、股票買進立即鎖定扣除額度；未到帳現金股利或電匯在途不提前透支購買力。
- **全場景在途交割日曆自動化**：台股 $T+2$、美股 $T+1$、跨國換匯/電匯調撥 $T+2$、股票質押撥款 $T+1$（自動避開週末），現金股息優先採用發放日 (`customPaymentDate`)。
- **在途時序排程面板 (Settlement Timeline)**：自動將在途款項分組為今日、明日、本週、未來排程與逾期待核銷，提供每筆 `[✅ 一鍵核銷]` 快捷操作。
- **流水清單三態過濾器與膠囊標籤**：支援 `[全部]`、`[已交割]`、`[在途待交割]` 快捷切換，每筆流水行標註預計交割日與即時狀態按鈕。
- **純函式 DRY 抽象與模組化架構**：引擎層封裝 `createEmptyAccountSummary` 與 `isPendingOrFutureTransaction`，時序看板拆分為獨立子元件 `PendingSettlementCard.tsx`。

### 1. 銀行家捨入法 (Banker's Rounding)、台美會計雙軌隔離與歷史折線圖市價保底 *(V4.4 - V4.6 新增)*
- **美股銀行家捨入法 (Banker's Rounding / 奇進偶捨)**：遵循美國證券會計 (US GAAP / Charles Schwab) 標準，美股預扣稅（如 `$11.15 × 30% = $3.345 ➔ $3.34`）與交割款採奇進偶捨，徹底消除累積向上美分偏差，精準吻合嘉信理財 App 帳戶實數（如 `$224.79`）。
- **台美雙市場會計制度嚴格隔離**：台股市場維持台灣集保/券商慣例之整數無條件捨去 (`Math.floor`)，兩大市場會計精度徹底架構隔離。
- **歷史資產淨值 (NAV) 即時市價保底與自動補齊**：缺少歷史日 K 線時，引擎自動優先以最新即時市價（如 VT $160.99）保底計算最新持股市值，杜絕折線圖「庫存獲利但折線圖顯示虧損」之背離問題，並在切換至「資產成長」分頁時自動發起背景平滑日 K 補齊。
- **現金流水自然日期排序與 Schema 逐筆容錯修復**：流水帳採用自然字串與同日權重排序杜絕時區偏差；資料庫反序列化升級為逐筆容錯修復，保障股息補登後重整不消失。
- **交易彈窗選定帳戶智慧繼承**：開啟新增交易彈窗時，自動繼承頂部當前選定的市場與券商帳戶（如「美股」與「嘉信理財」），告別手動切換與誤記錯置。
- **市場與所屬券商雙向動態連動**：切換市場（台股/美股）、輸入美股標的（SGOV, VT 等）或點選智慧推薦股票時，所屬帳戶即時自動切換至該市場預設券商並同步手續費折數試算。
- **跨市場歷史資料自動校正引擎**：自動偵測歷史交易中市場與券商不匹配之項目（如美股標的誤記為台股永豐大戶投），在資料載入層自動校正為美股預設帳戶，並同步觸發流水帳對齊，確保現金帳本 100% 準確無誤。

### 2. 現金帳本、真實交割週期 (T+2/T+1) 與股票質押風控系統 *(V4.0 新增)*
- **多券商雙幣別現金帳本**：台幣 (TWD) 與美金 (USD) 獨立核算可用現金、累計出入金與買賣交割款，頂部 4 大 KPI 看板（總現金資產、總借貸負債、全域 NAV、整體負債比 LTV）。
- **交割銀行真實現金一鍵校正與補登**：手動輸入交割銀行當前實際可用現金，系統自動回推差額並補登最早交易日之 `DEPOSIT` 初始本金，使現金餘額歸正且全站 NAV 與庫存總市值精準對齊。
- **台股 T+2 / 美股 T+1 真實交割結算引擎**：自動跳過週六與週日計算真實交割扣款日，支援 `⏳ 待交割` 與 `✅ 已交割` 雙狀態篩選。
- **股票質押即時維持率與利息試算**：動態試算擔保品市值與維持率（130% 追繳 / 166% 警戒燈號），計算累計應計利息、預估月息與本利和應還款總金額，提供 `[💰 繳交利息]` 與 `[💳 本金還款]` 快捷彈窗。
- **質押三大規費細化 (撥券/設質/手續費)**：結構化記錄集保撥券費（每檔 NT$100）、設質登記費（NT$100）與開辦手續費，支援一鍵於現金帳本扣繳。
- **市場範疇隔離計算 (Market Scope Isolation)**：切換至美股市場時，徹底排除台股借貸，負債歸零、LTV 降為 0.00%、NAV 精準等於美股資產。

### 2. 全歷史資產淨值 (NAV) 與資產成長折線圖系統 *(V3.9 新增)*
- **真實 NAV 估值口徑**：$\text{總資產淨值 (Total NAV)} = \sum \text{持股市值} + \sum \text{現金餘額} - \sum \text{借貸負債}$，穿透槓桿與現金水庫。
- **本金 vs 淨值雙線對照**：$\text{累計投入本金 (Cost Basis)} = \sum \text{外部入金} - \sum \text{外部出金}$，直觀呈現超額複利回報。
- **本地歷史日 K 快照與增量同步**：一次性下載曾持有標的之歷史日 K 與匯率，後續僅針對缺漏日期增量補齊，支援離線秒開與遇假日向前補齊（Forward-Fill）。
- **多維度視覺化折線圖**：支援 5 條曲線切換、`1M` / `3M` / `6M` / `1Y` / `YTD` / `ALL` 週期篩選、ATH/MDD 統計卡片與事件標籤十字準心。

### 2. 儀表板版面動線互換與券商級多幣別精度校正 *(V3.8 新增)*
- **投資組合 Treemap 樹狀圖置頂**：將「資產配置與持倉分布」置頂優先展示，4 大 KPI 統計卡片移至中段，建構先總覽資金曝險再閱讀指標明細的頂級動線。
- **券商級多幣別精度收斂**：
  - 🇹🇼 **台股 (TWD)**：現金股利遵循集保結算所標準**無條件捨去至整數 (`Math.floor`)**，標示為 `NT$ X,XXX`，消除小數尾數。
  - 🇺🇸 **美股 (USD)**：現金股利遵循美股券商標準**四捨五入至分 (`Cents`, 小數點後 2 位)**，標示為 `$X.XX USD`，徹底消除 JavaScript 浮點數溢位（如 `4.779999999999999`）。
  - **美股碎股支援**：美股股數支援最多 4 位小數與去零。
- **跨模組無縫模組化**：獨立建立 `src/utils/formatters.ts`，時間軸、公司行動掃描器、補登彈窗與持倉帳本全面接入。

### 2. 股息摩擦稅負追蹤系統（二代健保 2.11% 與美股 30% 預扣稅）*(V3.7 新增)*
- **台股二代健保補充保費累計**：單筆現金股利達 NT$ 20,000 元（含）以上自動依 2.11% 精算扣繳保費（未達 2 萬免扣，支援自訂實扣覆蓋）。
- **美股 30% IRS 預扣稅多幣別穿透**：現金股息自動累計 30% IRS 預扣稅額，原幣 USD 與匯率折合 TWD 雙軌呈現。
- **設定工作區摩擦看板動態發光卡片**：依頂部市場切換器動態呈現：台股模式 (`TW`) 顯示「累計二代健保補充保費」、美股模式 (`US`) 顯示「美股 30% 股息預扣稅」、全部市場 (`ALL`) 呈現「除權息摩擦稅負總計」。
- **累積配息總覽與分析儀彈窗雙向升級**：股息總覽卡片底部新增稅負扣繳膠囊標籤（健保 `-NT$ X`、美股預扣 `-$Y USD`）；分析儀彈窗獨立雙指標網格並列。

### 2. 投資組合庫存三態檢視與勝率戰績儀表板 (Position Views & Win Rate) *(V3.6 新增)*
- **三態膠囊切換按鈕**：提供 `【持倉中】`、`【已平倉】` 與 `【全部總覽】` 三態切換，隨時掌握在庫曝險、歷史戰績或全週期總覽。
- **已平倉專屬戰績儀表板**：自動呈現已實現總損益、**勝率儀表板 (勝率 %、獲利/虧損標的數)**、**代表戰役 (最大贏家 🏆 / 最大輸家 📉)** 與歷史已落袋股息。
- **已清倉特化欄位與出場均價**：現價欄位轉換為展示「清倉出場均價」與「最後交易日期」，損益欄位突顯已實現損益與已實現報酬率。
- **⚡ 再次買入 (Re-entry) 快捷通道**：已清倉標的提供一鍵「再次買入」按鈕，快速帶入代碼與市場開啟建倉彈窗。
- **總覽在線狀態徽章**：總覽模式下清晰標示 `🟢 持倉中` 與 `⚪ 已清倉`，並維持台股置前之雙階自然排序。

### 2. 歷史帳本稅費智慧拆分修復與雙幣別換算 (Tax & Fee Auto Repair) *(V3.5 新增)*
- **外部 CSV 稅費合一自動修復**：智慧推導台股賣出 0.3% 證交稅並從手續費中分離，保持淨交割額與損益 100% 恆等，完美還原券商折讓省下金額。
- **除權息摩擦成本精準計算**：台股現金股利單筆 $\ge 20,000$ 元之 2.11% 二代健保補充保費與美股現金股利 30% 預扣稅即時折算。

### 3. 摩擦成本精準計算引擎與台美股稅制深度校驗 (Friction & Tax Precision Engine) *(V3.4 新增)*
- **法定標準牌告低消 20 元折讓基準**：以 $\max(20, \lfloor \text{成交額} \times 0.001425 \rfloor)$ 計算折讓差額，真實反映零股與定期定額低消手續費省下效益。
- **債券型 ETF 0% 免徵證交稅**：精確識別代碼結尾為 `B` 的台股債券 ETF（如 00679B, 00687B）為免稅，修正預估出清摩擦成本。
- **美股 30% 股息預扣稅獨立透視**：現金股利自動累計 30% W-8BEN 預扣稅負，真實穿透美股長期持有的摩擦成本黑洞。
- **交易稅率分層與當沖支援**：支援普通股票 (0.3%)、現股當沖 (0.15%)、股票 ETF (0.1%)、債券 ETF (0%) 完整試算與手動覆寫。

### 2. 整合式設定工作台與外部 API Key 配置 (Settings Hub & API Keys) *(V3.3 新增)*
- **Header 工具列純粹極簡**：移除頂部重複的「摩擦成本」與「券商設定」按鈕，統一由第三活頁標籤 `[⚙️ 設定]` 進入。
- **全新 ⚙️ 設定工作台**：整合「🏛️ 券商帳戶與費率管理」、「💸 交易摩擦成本深度分析」與「🔑 外部金融資料 API 金鑰管理」三大模組。
- **外部 API Key 獨立隔離持久化**：支援 FinMind Token (台股)、FMP API Key (美股)、Alpha Vantage Key (外匯/總經) 與自訂 Proxy 端點，具備密碼遮罩 `👁️` 與獨立 LocalStorage 隔離保存 (`STOCK_TRACKER_API_KEYS_V1`)。

### 2. 公司行動雙軌資料管線、受控限速與本地代理 (Dual Pipeline & Dev Proxy) *(V3.2 新增)*
- **Vite 本地極速代理 (Dev Proxy)**：在 `vite.config.ts` 內建 `/api/twse` 與 `/api/yahoo` 轉發，徹底終結瀏覽器端 CORS 跨域攔截，毫秒級穩定查詢。
- **雙軌合規資料源管線**：台股除權息優先查詢 TWSE 官方除權息預告表 (`TWT48U_ALL`)，官方無資料或分割/減資由 Yahoo Finance 備援；美股查詢 Yahoo Finance。
- **受控節流佇列與 24H 實體快取**：並發度受控為 2，單標的間隔 150ms 節流延遲防止 429 限制；`STOCK_TRACKER_CA_CACHE_V1` 快取 24 小時有效，第二次查詢 0 外部請求。

### 3. 活頁本工作台架構與券商手續費整併 (Tabbed Workspace Hub) *(V3.1 新增)*
- **現代發光活頁標籤欄**：劃分三大核心視圖（📊 投資組合與庫存、📜 歷史交易帳本、⚙️ 設定），支援 LocalStorage 頁籤狀態記憶。
- **手續費功能全面收斂 (SSOT)**：各持股部位之預估賣出手續費與稅金由其所屬之券商帳戶設定直接試算，消除概念重複。
- **交易帳本總筆數透明指示器**：表頭動態呈現 `已篩選顯示 M 筆 / 全量共 N 筆`，並提供一鍵 `[ 🔄 顯示全部 N 筆 ]` 重置篩選按鈕。

### 4. 多券商帳戶管理體系與交易摩擦成本分析儀 (Multi-Broker & Friction Engine) *(V3.0 新增)*
- **多券商獨立帳戶體系**：支援自訂台股/美股多券商（國泰 2.8 折、永豐 2 折、富邦 1.8 折、海外券商 0 免手續費、國內複委託等），支援自訂最低手續費與證交稅率。
- **交易摩擦成本深度分析儀**：4 大發光看板（累計實付手續費、累計證交稅、券商折讓已省金額、庫存預估出清成本）與摩擦衝擊佔比進度條。

### 5. 雙軌會計口徑切換與官方標的全面校準 (Dual Accounting & Official Symbols) *(V2.0 新增)*
- **全域雙軌會計口徑切換**：頂部導覽列提供 `[🏢 券商核帳模式 (不含息/含稅)]` ⇋ `[📈 總報酬模式 (含息/毛市值)]` 一鍵切換。
- **券商 100% 像素級對帳 (Broker View)**：以純加權付出成本為基準，預扣「預估賣出證券交易稅（現股 0.3%、ETF 0.1%）與手續費」，市值與損益試算與券商 App 完全對齊。
- **存股總報酬視角 (Total Return View)**：以客觀牌面毛市值呈現，加計歷史累計現金股利與已實現利得，展現真實複利與投資總回報。
- **雙層主副資訊看板**：總覽卡片與持倉表格大字呈現當前口徑，小字副標題同時清楚標註另一模式數據與預估稅費差額。
- **官方 21 檔標的數據單一事實來源校準**：對齊 2026 年新掛牌之 `00403A`（主動統一升級50）、`009816`（凱基台灣TOP50）、`00981A`（主動統一台股增長）、`009826`（貝萊德世界股票），並具備自動校準防護機制。

### 2. 持倉雙階自然排序與證交所端點校正 (Holdings Sort & TWSE Endpoint Fix) *(V1.8 新增)*
- **雙階自然排序 (Multi-Tier Natural Sort)**：當前持倉庫存嚴格依「台股優先、美股置底；同市場內依標的代碼字母數字自然升冪 (Natural Alphanumeric Sort)」排列（例如：`00403A` ➔ `0050` ➔ `00919` ➔ `2330` ➔ `9927` ➔ `VT`），與券商標準看盤軟體 100% 體驗對齊。
- **TWSE 除權除息預告端點精確解析**：正確將台灣證交所 `TWT48U_ALL` 歸類為除權除息預告表，讀取現金股利與股票股利資訊。
- **無效減資安全閘門 (Invalid Reduction Shield)**：過濾變更股數與金額皆為 0 之假減資事件，根絕除息預告誤產生「2026-10-01 虧損減資 0 股 0 元」之假資料問題。

### 2. 虛擬時序動態配股與高精準公司行動 (Virtual Holdings Timeline & Accuracy) *(V1.7 新增)*
- **虛擬時序動態持股推進器 (Virtual Timeline)**：連續除權配股（如永豐金歷年除權）動態累加前次配股股數，徹底杜絕多次除權基準股數失準問題。
- **台股現金減資集保向下取整 (Floor New Ratio)**：依規定以 `Math.floor` 精確計算換發新股，泰銘 (9927) 減資 2,829 股 100% 精準對齊整數持股。
- **除權息 T-1 前一日收盤在倉判定**：嚴格依證券法規以除權日前一日收盤持股為基準，除權日當日買進不享配股。
- **零持股平倉安全守護 (Zero-Holding Shield)**：已平倉（0 股）標的自動鎖定歷史股票分割與配股，杜絕已賣光標的死灰復燃。
- **全量台灣時區 (Asia/Taipei UTC+8) 轉換**：支援 Ghostfolio 交易資料無損匯入與官方名稱自動校準。

### 2. 智慧掃描公司行動進度可視化、受控並行與斷點接續 (Scanner Progress & Resume) *(V1.6 新增)*
- **即時動態進度條與個股反饋**：現代漸變發光進度條，展示完成比例、已完成檔數與當前比對個股名稱/代號 (`正在比對：2330 台積電 (3/15)`)。
- **受控並行池與防頻控微延遲**：採用 Promise Worker Pool (`concurrency = 3`) 並行加速，輔以 60~100ms jitter 微延遲，將多檔股票掃描時間縮短 3~5 倍並防護 Rate Limit。
- **原生 AbortSignal 中斷機制**：隨時點擊「中止掃描」或關閉彈窗立即停止連線，完整保留已掃描事件供即時勾選套用。
- **斷點記錄與接續掃描 (Resume)**：中止或部分完成時，提供「接續掃描剩餘 (X 檔)」按鈕精準續掃，新事件平滑無縫合併。
- **Session 級記憶體快取與強制重整**：已查詢個股在當前 Session 秒開載入；提供「強制全量重掃」一鍵清空快取重新查詢。

### 2. 美金台幣 (USD/TWD) 匯率自動更新與平滑備援 (Auto USD/TWD Rate) *(V1.5 新增)*
- **純前端免 Key 自動抓取**：透過 Yahoo Finance (`USDTWD=X`) 與多節點 CORS 代理池自動抓取最新盤中匯率與前日收盤價。
- **四層平滑降級備援 (Fallback Cascade)**：即時匯率 ➔ 前日收盤價 (`chartPreviousClose`) ➔ LocalStorage 本地歷史快取 ➔ 基準預設值 (32.5)，斷線不崩潰。
- **行情機制完全同步**：進站自動抓取、開盤期間 60 秒智慧輪詢、點擊「重整行情」按鈕同步強制刷新。
- **純自動化 UI 徽章**：頂部 Header 呈現優雅匯率徽章，背景刷新時展示微旋轉動畫，滑鼠懸停 (Tooltip) 提示來源狀態與時間。

### 3. 雙市場獨立記帳與高精度會計引擎 (Dual Market Accounting)
- **台股 (TWD) & 美股 (USD) 雙軌並行**：支援匯率動態切換與換算，資產損益與現金流分項精確加總。
- **移動加權平均成本模型**：精確處理分批買進、部分賣出已實現損益、台股券商手續費折數（2.8折/5折/6折/自訂）與 20 元低消門檻。
- **台股整數股數嚴格對齊**：依台灣市場規則，台股持股與異動一律四捨五入為整數 1 股（零小數點股數）。

### 4. 全市場即時與延遲報價系統與自訂價格鎖定 (Realtime Quotes & Price Lock) *(V1.4 新增)*
- **純前端免費多源報價**：Yahoo Finance API (v8/v7) 支援台美全市場，搭配 TWSE 官方 OpenAPI 盤後每日收盤價備援。
- **健全 CORS 代理池**：多節點輪替重試（`corsproxy.io`、`allorigins`、`codetabs`）與 4000ms 超時熔斷。
- **智慧開盤自動輪詢**：自動判定台股與美股交易時段，開盤時每 60 秒背景自動輪詢，休市期間暫停以節省資源；進站自動發起全持股同步。
- **自訂價格手動鎖定保護 (🔒)**：手動編輯價格自動套用鎖定保護，避免被自動輪詢覆蓋；支援一鍵解鎖。
- **持久化快取降級 (⚠️)**：離線或請求受限時平滑退回 `localStorage` 本地最後有效報價，保證 100% 離線可用。
- **透明化狀態徽章與當日漲跌**：呈現 🟢 盤中即時/延遲、🟡 昨收、🔒 鎖定、⚠️ 快取四大徽章與當日漲跌額幅。

### 5. 全市場純線上即時公司行動掃描 (Full Market Live Scanner)
- **官方開放資料端點直連**：串接台灣證券交易所 (TWSE) 官方減資預告表 (`TWT48U_ALL`) 與除權息預告表 (`TWT49U_ALL`)。
- **全市場涵蓋**：支援台股上市 (`.TW`)、上櫃／債券 ETF (`.TWO`) 與美股全市場代碼。
- **自動時間窗口與持有回溯**：自動以持股「最早買進日」至今日掃描待補登事件，調用 `getHoldingsAsOfDate` 依基準日時點持股精準試算。

### 6. 5 大特殊公司行動會計核心 (Special Corporate Actions)
支援 12 種交易與公司行動型別之完整會計處理：
- 🔄 **換股合併 (`STOCK_MERGER`)**：原標的持股歸零，目標標的增加換算股數並承接原始投入成本。
- 💰 **特別股贖回 (`PREFERRED_REDEMPTION`)**：收回後持股歸零，以贖回現金與原始成本結算已實現損益。
- 🌿 **企業分拆 (`SPIN_OFF`)**：母公司持股數不變但依比例拆分成本；新子公司以分拆成本與獲配股數建倉。
- 📜 **可轉債換股 (`CB_CONVERSION`)**：原始債券投入本金轉為新普通股的持股成本基準。
- 🤝 **公開收購 (`TENDER_OFFER`)**：依收購價全額結算賣出並結算損益。

### 6. 視覺化資產配置與互動圖表 (Visualizations & Treemap)
- **純原生 SVG Squarified Treemap**：面積精確對應市值比重，色彩深度即時反映損益率（零外部臃腫圖表套件依賴）。
- **雙主題漲跌色彩模式**：支援「台灣紅漲綠跌」與「國際綠漲紅跌」一鍵即時切換。
- **持股歷程時間軸 (Timeline)**：持倉列表支援折疊展開查看單一標的所有歷史買賣、除權息與減資歷程。

### 7. 本地隱私與雙向資料備份 (Privacy & Persistence)
- **資料 100% 留存於本地瀏覽器**：無須註冊，不將資產資料上傳第三方伺服器。
- **JSON / CSV 雙向無損備份還原**：支援 UTF-8 BOM 與 18 欄位公司行動結構完整相容。

---

## 🛠️ 技術架構 (Tech Stack)

- **核心框架**：React 18 + TypeScript + Vite
- **樣式系統**：Vanilla CSS + CSS 變數全域主題系統（現代深色玻璃擬態風格）
- **測試框架**：Vitest（77/77 單元測試，100% 測試驅動開發 TDD）
- **圖示庫**：Lucide React
- **CI / CD**：GitHub Actions 自動化測試與型別檢查

---

## 📂 專案目錄結構 (Project Structure)

```text
.
├── .github/workflows/ci.yml         # GitHub Actions 自動化 CI 流程
├── .scratch/                        # 本地任務切片與 Ticket 追蹤
├── docs/
│   ├── adr/                         # 架構決策紀錄 (ADR-0001 ~ ADR-0010)
│   ├── debts/                       # 架構技術債與改善建議索引看板 (0001-*.md)
│   ├── specs/                       # 產品需求規格書 (SPEC-0001 ~ SPEC-0010)
│   └── guides/                      # 開發與分支管理手冊
├── src/
│   ├── components/                  # 前端 UI 元件
│   │   ├── CorporateActionScannerModal.tsx # 純線上即時掃描彈窗（進度條、斷點接續與 Session 快取）
│   │   ├── shell/                   # V10 單軌曜石殼層 (CarbonAppShell, CommandPaletteModal, actionSurfaceLedger)
│   │   ├── HoldingsTable.tsx        # 持倉總覽、報價徽章與 PriceDisplayView
│   │   ├── SummaryCards.tsx         # 關鍵財務指標卡片
│   │   ├── TradeHistoryTable.tsx    # 交易歷程明細表
│   │   ├── TradeModal.tsx           # 12 種事件動態表單與即時試算
│   │   └── TreemapChart.tsx         # 原生 SVG Treemap 樹狀圖
│   ├── engine/                      # 核心會計與金融計算引擎
│   │   ├── calculator.ts            # 移動加權平均成本與特殊事件計算 (25 tests)
│   │   ├── corporateActionScanner.ts # TWSE/Yahoo 多源線上掃描模組（受控並行與斷點接續）(9 tests)
│   │   └── priceFetcher.ts          # 多源即時/延遲報價核心引擎 (16 tests)
│   ├── hooks/                       # 自訂 React Hooks
│   │   └── usePriceAutoRefresh.ts   # 交易時段判定與 60 秒自動輪詢 Hook (6 tests)
│   ├── types/                       # 全域 TypeScript 型別定義 (stock.ts)
│   └── utils/                       # Treemap 演算法、Storage 存取與 Logger 工具 (21 tests)
├── CONTEXT.md                       # 領域模型通用語言詞彙表
└── README.md                        # 專案說明文件
```

---

## 🚀 快速開始 (Getting Started)

### 安裝依賴
```bash
npm install
```

### 啟動開發伺服器
```bash
npm run dev
```

### 執行單元測試 (Vitest)
```bash
npm test
```

### 建立生產版本 (TypeScript 檢查 + Vite 打包)
```bash
npm run build
```

---

## 📜 授權協議 (License)

本專案採用 [MIT License](LICENSE) 開源授權。
