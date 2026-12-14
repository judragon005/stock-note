# 股票紀錄與分析儀領域模型 (Stock Tracker Context)

本文件定義美股與台股交易紀錄及投資分析儀之核心通用語言與邊界概念。

## 核心術語 (Language)

### 交易與標的 (Trade & Instrument)

**Security (標的資產)**:
在金融市場中可交易之股票或 ETF，包含代碼 (Ticker/Symbol)、市場類別 (台股 TW / 美股 US) 與計價幣別 (TWD / USD)。
_Avoid_: Stock, Item, Product

**Trade Record (交易紀錄)**:
單次買進或賣出行為之不可變歷史紀錄，包含交易日期、交易類別 (Buy / Sell / Dividend)、成交股數、成交單價、手續費 (Fee) 與稅費 (Tax)。
_Avoid_: Order, Action, Log

**Lot (持倉批次)**:
單次買進所形成的持股份額單元，包含取得時間、原始買進價格與剩餘股數。
_Avoid_: Batch, Package

### 成本與損益 (Cost & Profit/Loss)

**Moving Weighted Average Cost (移動加權平均成本)**:
標的每次買進時，依據「(既有總成本 + 本次買進總成本) / (既有股數 + 本次買進股數)」動態重新計算之單位持有成本。
_Avoid_: Simple Average, Flat Cost

**Realized PnL (已實現損益)**:
賣出標的時，依據成交總額扣除對應持倉成本與交易稅費後結算之損益淨額。
_Avoid_: Closed Profit, Historic PnL

**Unrealized PnL (未實現損益)**:
當前持倉依據最新市價或參考市價與加權平均成本計算得出之浮動損益與報酬率。
_Avoid_: Floating Profit, Paper Gain

**Total Cost Basis (總投入本金 / 成本基準)**:
當前有效持倉的累計投入成本總和（包含買進手續費）。
_Avoid_: Principal, Capital

### 多幣別與資產總覽 (Multi-Currency & Portfolio)

**Native Currency (原始計價幣別)**:
標的在所屬市場交易的法定貨幣（台股為 TWD，美股為 USD）。
_Avoid_: Local Currency, Base Unit

**Portfolio (投資組合 / 資產池)**:
使用者所持有所有美股與台股持倉、歷史交易與現金流的匯總實體。
_Avoid_: Account, Wallet

### 股息與收益率 (Dividend & Yield)  _(新增於 V1.1)_

**Dividend (股息 / 配息)**:
公司或 ETF 依據持股記錄日所支付之現金配息，以 `TradeRecord.type = 'DIVIDEND'` 記帳，金額記於 `price * shares` 欄位，稅費記於 `tax`。
_Avoid_: Coupon, Distribution

**Total Dividends (累計股息)**:
特定標的所有 DIVIDEND 紀錄的未稅配息總和。儲存於 `HoldingPosition.totalDividends`。
_Avoid_: Income, Yield Amount

**Yield on Cost, YoC (成本殖利率)**:
以累計股息除以總投入成本基準計算之報酬率，公式為 `totalDividends / totalCostBasis`。
反映持有期間從原始成本角度所獲得的真實股息回報效率。
_Avoid_: Current Yield, Dividend Rate

**Receivable Dividend (應收股利與除息平滑補償)** _(新增於 V6.1.0)_:
除息日 (Ex-Date) 股價開盤即下調除息金額，但現金需歷經 2~4 週發放日 (Pay-Date) 才入帳。系統在除息空窗期自動計算 `ReceivableDividend`，並於持倉未實現損益提供平滑補償視圖，徹底杜絕帳面假性跳水。
_Avoid_: Unpaid Dividend, Accrued Profit

**Due for Reconciliation Dividend (官方已發放·待核對入帳股利)** _(新增於 V9.20.1 / Spec 0228)_:
官方發放日 (Pay-Date) 已屆或已過，但尚未在交易帳本中完成核銷之除息款項（狀態為 `DUE_FOR_RECONCILIATION`）。系統杜絕時序黑洞丟棄，以醒目專區列示在席股數與實領金額，並提供一鍵確認入帳寫入標準交易紀錄。
_Avoid_: Expired Dividend, Dropped Accrual

**FX Gain/Loss Breakdown (美股外匯匯差與本體價差拆解)** _(新增於 V6.1.0)_:
將美股以台幣計價之總損益嚴格解耦為「股票本體價差 (Asset Gain)」與「美元匯率波動 (FX Gain/Loss)」，精確反映選股 Alpha 與外匯貢獻。
_Avoid_: Currency Mix, Mixed Gain

**HoldingPosition Canonical Fields (持倉正統領域欄位單一事實來源)** _(新增於 Spec 0236)_:
在 `HoldingPosition` 實體中，買進加權平均成本匯率之唯一正統屬性為 `avgCostFxRate`，交易計畫之唯一正統屬性為 `plan`，處置與注意事件列表為 `dispositionEvents` (`DispositionEventInput[]`)。嚴禁於領域契約或消費端以雙重轉型另立別名，避免靜默斷路。
_Avoid_: avgExchangeRate, tradePlan

**Dividend Fill Status Four-State Pipeline (股利實質填息四態自癒狀態機)** _(新增於 Spec 0229)_:
將歷史股息入帳明細之填息狀態形式化為四態：`FILLED` (實質填息，現價已回補除息缺口)、`UNFILLED` (貼息中)、`CLOSED_POSITION` (已結清部位，該標的已全數平倉賣出，無需追蹤即時貼息)、`PENDING_DATA` (待補除息價，缺乏除息參考價)。徹底解決因持倉清空或缺價導致膠囊靜默隱形的缺陷。
_Avoid_: Disappearing Badge, Null Return Status

**Unified Dividend Receivable Hub (雙軌應收股利與預約交易聯集中樞)** _(新增於 Spec 0229)_:
將外部除權息公告所生成的應收股利池 (`scopedReceivables`) 與交易紀錄中未到期之預約股利 (`TradeRecord`) 在領域層純函式中進行聯集與去重合成，確保全看板（行事曆、月曆卡片、明細表）消費同一組單一事實來源 (SSOT)，杜絕「上方顯示暫無記錄、下方卻有待入帳」之矛盾。
_Avoid_: Split-Brain Receivables, Ghost Accruals

**Causal Horizon Wall (時序因果屏障)** _(新增於 Spec 0230)_:
在歷史月份學習器 (`extractHistoricalPayoutMonths`) 與年度券商對帳小計 (`annualReconciliationList`) 入口處設置時間閘門 (`payDate <= currentDateStr`)。嚴格禁止未來未到期預約股利反向倒灌歷史慣性庫或提前計入券商對帳單，徹底杜絕幽靈現金流（如華邦電 12 月 22,500 元）與枯水期誤判。
_Avoid_: Chrono Taint, Future Leakage, Look-Ahead Learning

**Homomorphic Context Closure (全域過濾同態幾何收縮)** _(新增於 Spec 0230)_:
當全域切換「市場（TW/US）」或「券商/質押子帳戶」時，持股現況 (`scopedHoldings`)、質押借貸 (`scopedLoans`)、交易明細與應收股利在頂層父元件瞬間完成同態收縮，保證月曆、KPI、長條圖、明細表五大視圖的資產母體 100% 嚴格一致，杜絕跨市場/跨帳戶幽靈股票與利息洩漏。
_Avoid_: Scoping Fracture, Raw Holdings Passthrough, Account Drift

**Watertight Tax Jurisdiction Bulwark (法定跨境稅制水密隔離)** _(新增於 Spec 0230)_:
將台灣所得稅法 8.5% 境內股利抵扣額（扣繳代碼 54C，上限 8 萬）與美股 30% 外國人預扣稅（扣繳代碼 73，適用最低稅負制）在領域層實施物理水密艙隔離。聚合引擎獨立統計 `currentYearTwDividendsTWD`，嚴禁境外股利所得侵蝕台灣抵扣額。
_Avoid_: Cross-Border Tax Contamination, Foreign Deduction Leak

**Natural Key De-duplication Protocol (金融事件自然鍵防撞去重協定)** _(新增於 Spec 0230)_:
以 `Market_Symbol_ExDate`（除息基準日唯一不變性）取代易變的 `payDate` 作為雙軌應收股利之去重中樞。即便官方公告與手動預約發放日存在數日偏差，依然能精確去重，徹底消除待入帳 200% 雙重認列。
_Avoid_: PayDate Key Collision, Double Counting Accruals

### 市場時間與結算定錨 (Market Settlement & Anchoring) _(新增於 Spec 0150)_

**Market Settlement Status (市場結算狀態)**:
判定標的所在市場是否已完成正式收盤與當日盤後完整籌碼數據（如三大法人、融資券）結算。

- 台股 (TW)：依 `src/data/market-holidays.json` 排除週末與法定休市日，台北時間 (`Asia/Taipei`) 15:00 (含) 之後為已結算（盤後 14:40 起允許 Phase 1 收盤價量與 ETF 淨值預先寫入，16:30 起執行 Phase 2 完整籌碼／資券／借券收斂並推進水位線）。
- 美股 (US)：依 `src/data/market-holidays.json` 排除週末與美股休市日，美東時間 (`America/New_York`) 17:00 (含) 之後為已結算（自動適配夏令／冬令 DST，前後端共用同一門檻 SSOT）。
_Avoid_: Market Open Status, Live Flag

**Anchor Trading Date (量化定錨交易日)**:
在市場處於未結算狀態時，量化模型、VWAP 主力成本與 AI 決策核心強制回退採用的「前一個已完成收盤之交易日」。
_Avoid_: Yesterday, Fallback Date

**Intraday Quote Reference (盤中即時參考價)**:
在未收盤時段，即時抓取之最新市場價格僅作為 UI 輔助參考字段，與核心日 K 量化指標進行邏輯隔離，不參與歷史模型計算。
_Avoid_: Live Price, Current Close

**Catchup Render Loop Decoupling (市場追趕渲染閉包解耦)** _(新增於 V8.79.0 / Spec 0166)_:
在 React 自適應追趕 Hook (`useMarketCatchupSync`) 中，使用 `useRef` 保存外部傳入之完成回呼，徹底切斷 `checkStatus` 對回呼實例的閉包依賴，使 `checkStatus` 引用永恆穩定，杜絕因父組件重新渲染而反覆觸發後端 API 請求的無限渲染死循環。
_Avoid_: Runaway Hook Loop, Inline Callback Invalidation

**Taiwan Market Volume Lots Alignment (台股成交量張數精準換算)** _(新增於 V8.79.0 / Spec 0166)_:
明確區分台股（以「張」為展示單位，1 張 = 1000 股）與美股（以「股」為展示單位）。自本機歷史日 K 資料庫提取原始成交股數後，依標的市場屬性執行換算（`Math.round(rawVolume / 1000)`），杜絕將股數直接填入 UI 導致個股成交量放大 1000 倍的嚴重錯誤。
_Avoid_: Raw Volume Passthrough, Unit Mismatch

### 主力作戰司令台與法人部位管理 (Trading Desk Layout & Position Sizing) _(新增於 Spec 0212 / ADR 0212)_

**Trading Desk Layout (三欄式司令台金融交易桌面)**:
在主力戰情室 Layer 8 滿版總評判面板中，採用「左翼主力態勢與光譜進度、中核大字點位三聯看板（停損/目標/風報比）、右翼戰術指令與法人風控」的等高三欄結構，支援 0.5 秒決策一眼定錨。
_Avoid_: Fragmented Grid, Compressed Column

**Institutional Position Sizing & Win Rate (法人建議部位上限與模型勝率)**:
針對主力運作的 5 大週期階段（超跌反彈、低接吸籌、鎖碼推升、高檔調節、區間震盪），動態給予嚴格的資金配置上限（如吸籌 30%~40%、推升 50%~70%）與回測勝率指標，防止散戶逆勢重倉。
_Avoid_: Unbounded Trading, Flat Allocation

**Orthogonal War Room Cockpit (正交作戰座艙)** _(新增於 Spec 0254 / ADR 0254)_:
將主力戰情室重構為訊號互不重疊之單列指揮列、3 大正交頁籤（綜合戰情座艙／風控與壓力測試／原始數據與稽核）、10 塊高凝聚量化模組（`M1`–`M10`）與 1 進階折疊抽屜，並 100% 遵循 `Noir Keynote V10` 純中性炭黑視覺憲法，杜絕多卡複述同一多空分數之認知過載。
_Avoid_: Fragmented 22-Card Wall, Redundant KD/MACD Tabs, Blue-Tint Dashboard

**TDCC Gap Self-Healing Contract (TDCC 斷層自癒契約)** _(新增於 Spec 0254 / ADR 0254)_:
針對集保每週快照因漏跑或連假產生之 `> 11` 天斷層，嚴禁線性內插造假，改採「前端 15 秒退避熱重繪 + 缺週日期誠實標註與一鍵手動補齊 + 持倉與自選股漏週批次補齊（含 403/429 連續熔斷）」三層閉環自癒機制。
_Avoid_: Silent Polling Timeout, Linear Interpolation Fake Fill, Full-Market Brute-Force Crawl

**Tracked Symbols Registry (純代碼追蹤清單)** _(新增於 Spec 0255)_:
伺服器端僅記錄公開市場標的代碼與追蹤來源之零隱私清單（嚴格隔離股數、成本與金額等個人財務資料），作為 TDCC 漏週批次自癒之動態標的母體，並於冷啟動空表時安全回退至預設追蹤清單。
_Avoid_: Server-Side Portfolio Dump, Hardcoded Symbol Array Only, Privacy-Leaking Sync

### 雙軌回補與統一金鑰網關 (Dual-Market Backfill & Unified Key Gateway) _(新增於 V8.81.0 / Spec 0168)_

**Financial Data Gateway Self-Healing & Scalar Defense (金融數據海關自愈與標量守衛)** _(新增於 Spec 0210 / ADR 0210)_:
在宏觀數據攝取管線與持久化快取邊界建立第一性自愈機制。針對外部行情 API 回傳之複合行情物件（如 { symbol, price, ... }）誤入標量欄位（如 dxy, ix）的情況，前端與後端雙向海關強制透過  oFiniteScalarNumber 自動解包 .price 純數值，絕不讓複合字典直接流入 DOM 造成 React child 致命崩潰。同時在工作區層級封裝 WorkspaceErrorBoundary，實現局部異常隔離與一鍵快取修復，達成全應用零黑屏。
_Avoid_: Object Passthrough, Raw Quote Contamination, Global Crashing

**Taiwan Active ETF & Bond Symbol Recognition (台股後綴字母標的精準識別)**:
針對主動式基金（如 `00411A` 統一前沿科技）與債券 ETF（如 `00679B` 元大美債20年）等代碼結尾帶字母之標的，在市場路由 `inferMarketType` 與正規化引擎中支援 `/^[0-9]{4,6}[A-Z]?$/` 匹配。100% 精準識別為台股 `TW`，強制鎖定計價幣別為 `TWD`、量能為「張」，終結被誤判為美股或幣別混淆之錯誤。
_Avoid_: Fallback-To-US, Letter Suffix Mistreatment

**True Transactions Ingestion (官方真實成交筆數入庫)**:
於 `daily_candles` 資料表擴充 `transactions INTEGER` 欄位。自 TWSE `MI_INDEX` 第 4 欄與 TPEx `1430` 精準擷取官方真實成交筆數，嚴格遵循 Zero Mock 原則（未提供時為 NULL，嚴禁捏造），作為巨量換手與短線當沖籌碼的重要量化依據。
_Avoid_: Mock Transactions, Estimated Trade Count

**OTC Symbol Normalization (櫃買 O 代碼標準化與雙向探測)**:
自動將歷史庫中帶 `O` 尾綴之櫃買中心標的（如 `3293O`、`00411AO`）執行無損歸併遷移至標準純代碼（`3293`、`00411A`）。同時在日 K 查詢中提供雙向別名回退探測（`symbol` / `symbol + 'O'`），徹底解決技術債 0043。
_Avoid_: Split OTC Symbols, O-Suffix Proliferation

**Smart Adaptive Depth for Short Histories (短天期標的智慧自適應降級與 Honest Empty State)**:
針對掛牌天數未滿 250 天之新上市櫃標的（如掛牌僅 37 天之 `00411A`），戰情室 18 張卡片全面即時連動本地資料庫。短天期指標（MA5/10/20、短線量價）正常運算呈現；需 60D 季線或 250D 年線之長天期指標嚴格遵循 Zero Mock 原則，以 Honest Empty State 標註「新上市數據累積中」，杜絕虛構或破版。
_Avoid_: Artificial 250D Padding, Crash on Short Data

**Unified Provider-Centric API Key Console (依供應商統一卡片式金融金鑰控制台)**:
在設定中心徹底整併舊版重複之單一金鑰輸入表單與獨立金鑰池標籤，提供單一現代化 Dark Glassmorphism 控制台。依供應商（FinMind, Finnhub, FMP, FRED, CoinGecko, SEC EDGAR 等）切換卡片，支援 Web Crypto 256-bit 本機隔離保護、全域 Proxy URL 與單鍵測活防連點。
_Avoid_: Duplicate Inputs, White Plain Inputs

**Zero-CSV Date-Driven Dual Market Backfill (台美雙軌零 CSV 日期驅動歷史全回補)**:
完全不依賴本地任何外部 CSV 檔案，以「日期驅動 (Date-Driven)」連線 TWSE/TPEx 官方 4 大每日全市場日報端點（`MI_INDEX`, `T86`, `1430`, `3itrade_hedge`）。250 交易日僅需 1,000 次官方請求即可補全全市場 2,361+ 檔股票一年歷史。搭配後端中介層 `POST /api/market/backfill-all` 與 `sync_checkpoints`，支援電腦不關機背景執行、中斷隨時續傳與前端即時動態進度條。
_Avoid_: CSV-Dependent Backfill, Monolithic Heavy Crawling

**Smart Dual-Metric Cache Skip & ETF Transparency (雙指標健康快取秒級略過與 ETF 透視可觀測性)** _(更新於 V8.98.0 / Spec 0185)_:
在回補單日進入網路抓取前，以 SQLite 雙指標單次掃描（`daily_candles` 之 `symbol GLOB '[1-9][0-9][0-9][0-9]' OR symbol GLOB '00*'`，包含 4 碼普通股、創新板與全量 ETF，普通股筆數 $\ge 1,800$ 且 `tw_institutional_chips` 籌碼筆數 $\ge 2,000$）作為已在庫完整憑證。排除權證干擾，單次掃描同時精準提取總數、普通股數（~1,979 檔）與 ETF 數（~348 檔）。達標即回傳 `cached: true` 並透明輸出分層標的明細，跳過 4 次官方請求與 3 秒節流延遲，將重複回補 250 天大幅壓縮至數秒鐘。
_Avoid_: Total Row Count Guess, Blind Redundant Crawling, Hidden ETF Blind Spot

**Intraday Anchor Guard (盤中時間定錨守衛)** _(新增於 V8.97.0 / Spec 0184)_:
重用 `trading-calendar-engine.cjs` 法定交易日曆。在盤中執行回補且當前本地時間未滿 15:30（盤後日報結算門檻）時，候選起始日強制自動定錨退回前一法定交易日（T-1）；15:30 後才納入今日。法定休市日直接 0 請求排除，杜絕將盤中未出報誤判為「[休市日] 略過」之語意混淆。
_Avoid_: Naive Weekend Check, False Holiday Skipping

**Architectural Fitness Guard & Wave 1 SSOT Convergence (架構適應度靜態守門與中樞單一事實來源)** _(新增於 Spec 0240 / Issue #594)_:
將湖倉 7 維健康度門檻 (`sync-thresholds.cjs`)、`corporate_action_calendar` 建表 DDL (`sqlite-db-core.cjs`)、美股點號／連字號別名正規化 (`market-sync-core.cjs`) 與前端漲跌極性／曜石容器 Token (`designTokens.ts`) 收斂為單一事實來源；按需補齊調度抽離至 `on-demand-backfill-orchestrator.cjs` 並導入原生 `AbortController` 真中斷；主力戰情室雙市場組裝邏輯抽離至 `aiForceMarketAssembly.ts`；並於 `architecturalFitnessGuard.test.ts` 植入靜態不變量守門測試，防止同類技術債復發。
_Avoid_: Duplicate Magic Thresholds, Split DDL, Hardcoded Directional Ternary, Type Escape Cast

**Viewport Overlay Kernel (視口對話層作業系統)** _(新增於 Spec 0250 / ADR 0250 / Issue #615)_:
以單一零依賴原語 (`ModalShell`) 統管全站所有阻斷式對話框之 `document.body` Portal 傳送、雙版面模式 (`scroll` / `flex-fixed`)、三層視口高度 Token (`base: 1000 < nested: 1100 < critical: 1200`)、原生焦點陷阱與非阻塞髒表單內聯確認護欄。
_Avoid_: Raw Modal Overlay, Ad-hoc Fixed Backdrop, Unmanaged z-index

**Stack-Top Arbitration & Scroll Lock Ledger (堆疊頂層仲裁與引用計數捲動鎖帳本)** _(新增於 Spec 0250 / ADR 0250)_:
於對話層核心維護模組級堆疊 `OverlayStack`（確保巢狀彈窗按下 `Escape` 僅關閉最頂層）與 `Set<symbol>` 引用計數鎖 `ScrollLockLedger`（免疫非 LIFO 卸載競態，僅於最後一顆彈窗關閉後還原 `body.style.overflow`）。
_Avoid_: Escape Broadcast Storm, Naive Overflow Reset

**Modal Overlay vs. Floating Tooltip (阻斷式彈窗與非阻斷浮動提示分層邊界)** _(新增於 Spec 0250 / ADR 0250)_:
阻斷式對話框（Modal Overlay）納入 `ModalShell` 堆疊與焦點陷阱管理（`z-index >= 1000`）；非阻斷浮動資訊氣泡（Floating Tooltip，如 `TermTooltip`）鎖定於 `--z-tooltip: 950` 層級，不納入彈窗堆疊且不穿透彈窗遮罩。
_Avoid_: Tooltip-Modal Mixing, Unbounded z-999999

**Isolated Key Vault (物理隔離加密金鑰庫)** _(新增於 Spec 0251 / ADR 0251)_:
獨立於公開市場湖倉（`market_history.db`）之外的專屬加密憑證庫（`vault.db`），存放於獨立隔離目錄並以最小權限（`0600`）與 AES-256-GCM 保護，確保湖倉滾動備份（`VACUUM INTO`）永不外帶外部金融 API 金鑰。
_Avoid_: Shared-DB Secret Table, Plaintext Key Store, XOR Obfuscation

**Server-Side Credential Injection Mesh (後端代注憑證代理網格)** _(新增於 Spec 0251 / ADR 0251)_:
NAS 在線模式下由後端統一解密金鑰、注入合規 `User-Agent` 與執行 429 輪替的受控外發代理層；瀏覽器僅見末四碼遮罩預覽，明文 API 金鑰永不落盤前端儲存或暴露於瀏覽器 Query Param。
_Avoid_: Client-Side Key Query Param, Plaintext Key Sync, Open Wildcard Proxy

**NAS Perimeter Guard (NAS 雙層認證與來源邊界守衛)** _(新增於 Spec 0251 / ADR 0251)_:
覆蓋所有 NAS 寫入路由與外部代理的雙層存取護欄：預設強制 Same-Origin / 白名單 CORS 與 HTTP Method 鎖定（防跨站 GET/POST CSRF），並支援透過選配 `NAS_ACCESS_TOKEN` 升級為常數時間比對之 Bearer / `HttpOnly` Cookie 認證閘門。
_Avoid_: Wildcard CORS, Unauthenticated Open Proxy, GET-Triggered Mutation

**Boot Hydration Gate & Atomic Store Replacement (冷啟動水合閘門與單一寫入原子儲存置換)** _(新增於 Spec 0251 / ADR 0251)_:
前端持久化層之雙重一致性防線：在 IndexedDB 初始水合完成前封鎖所有狀態回寫（杜絕冷啟動範例資料覆毀真實帳本），並將集合寫入收斂至單一 `readwrite` 事務內的序列化佇列（消除分離式 `clear` / `put` 交錯競態）。
_Avoid_: Ungated Mount Write, Split Clear-Then-Put Race, Duplicate Backup Serialization

**TPEx Warrant Exclusion Alignment (櫃買權證排除與兩市口徑對齊)** _(新增於 V8.97.0 / Spec 0184)_:
於 TPEx 1430 收盤行情解析時，過濾排除 6 碼以 7 開頭之櫃買認購/認售權證標的（如 `700001`~`739999`），與上市端 `ALLBUT0999` 標準齊平。單日入庫檔數由 ~8,000 檔收斂至 ~2,400 檔核心標的（股票、主要 ETF 與可轉債），削減 70% 無效記錄。
_Avoid_: Warrant Flooding, Asymmetric Market Scope

**Single-Side Missing Isolation (單邊缺失隔離與指數退避重試)** _(新增於 V8.97.0 / Spec 0184)_:
針對暫態錯誤（`ECONNRESET`、`ETIMEDOUT`）統一共用 `retryFetch`（重試 3 次，間隔指數退避）。若平日交易日發生單邊缺失（如上市有資料但上櫃為 0），判定為異常並推入 `failedDates` 補漏清單，嚴禁偽成功入庫。
_Avoid_: Silent Timeout Swallow, Pseudo-Success Ingestion

**Real-Time Backfill ETA (即時回補剩餘時間預估)** _(新增於 V8.97.0 / Spec 0184)_:
全域狀態與終端機即時依據 $(\text{total} - \text{completed}) \times (\Delta T / \text{completed})$ 動態推算剩餘分鐘數與預計完成時刻（如 `剩餘約 8 分鐘 (預計 11:25 完成)`），並於前端進度條百分比旁渲染高對比彩色徽章。
_Avoid_: Static Percentage Only, Blind Long Wait

**Smart Incremental Gap Backfill (智慧增量水位線缺口補漏)** _(新增於 V8.99.0 / Spec 0189)_:
完全擺脫每次強制 250 交易日輪詢之沉重開銷。在回補啟動前，透過 `detectTwDateGaps` 比對系統法定交易日曆與 SQLite 湖倉在庫雙指標健康狀態，自動檢出最新水位線至今日之間的「缺漏交易日 (Gap Dates)」。若無缺口則 0 秒退出；若有缺口僅對缺失天數（日常通常 1~2 天）發起官方抓取，使日常盤後同步於數秒內輕量完成。
_Avoid_: Monolithic Fixed 250D Loop, Blind Re-crawling

**Zero-Delay Cache Skip (真·零延遲快取跳過)** _(新增於 V8.99.0 / Spec 0189)_:
徹底修復主迴圈中快取命中依舊強制執行 `throttleMs` 延遲的偽略過缺陷。在庫數據達標日（`cached: true`）以 0ms 瞬間跳過且不計入網路防爬蟲冷卻，將 250 天在庫校驗壓縮至 0.5 秒內完成，ETA 估算器僅針對實際需發起網路請求之天數計算真實剩餘耗時。
_Avoid_: False Cache Skipping, Sleeping On Cached Rows

**Adaptive Schedule Hub Granularity (自適應排程控制台梯度)** _(新增於 V8.99.0 / Spec 0189)_:
排程控制台全面升級為自適應顆粒度選單，以 `auto` (⚡ 智慧自動補缺) 為第一預設，並提供 `5` (近一週)、`20` (近一月)、`60` (近一季)、`120` (半年) 與 `250` (全量年線冷啟動)。雙軌模式下美股連動執行日常增量 (`--mode=daily`)，兼顧輕量補漏與冷啟動需求。
_Avoid_: Rigid Fixed Options, Heavy Bootstrap In Daily Usage

**US Market Lakehouse Transparency & EPERM Resilience (美股歷史回補透明度透視與 Windows EPERM 韌性強化)** _(新增於 V8.99.0 / Spec 0186)_:

1. **湖倉與斷點庫存透視**：解決美股回補卡片僅展示「當次增量」導致全庫在庫時顯示 `0 檔` 的語意盲區。藉由 `sync_checkpoints` 索引極速（< 5ms）提取在庫成功標的總數，並於前端展示累計在庫檔數（如 `1,448 檔`）與當次增量註記。
2. **Windows 檔案原子置換抗鎖韌性**：在 `saveJsonAtomic` 針對 `fs.renameSync` 遭遇之 Windows `EPERM` / `EBUSY` 檔案鎖定，提供自旋指數退避重試與安全回退覆寫機制，杜絕崩潰與未捕獲例外。
_Avoid_: Single-Run Delta Only Blind Spot, Windows EPERM Unhandled Exception

**Institutional Macro War Room 2.0 (法人旗艦級宏觀戰情室 2.0)** _(新增於 V9.00.0 / Spec 0193 / ADR 0193)_:

1. **0~100 宏觀水溫計 (Macro Thermometer)**：綜合殖利率倒掛、VIX、高收益債信用利差 (HY OAS) 與外資台指期淨空單，動態給出作戰姿態（防禦/平衡/進攻）與建議股票總持倉上限 (20%~90%)。
2. **台美全球專屬雙軌切換 (TW / US / Global)**：台股聚焦期貨空單、全市場融資維持率（130% 斷頭警戒線）、台幣匯率與在線月營收倒數；美股聚焦利差倒掛、HY OAS、CDS 信用違約互換保險指數與 VIX。
3. **100% Zero Mock 湖倉日 K 驅動**：徹底剷除 `MOCK_MOMENTUM_PRICES` 假數據，以本機 SQLite 湖倉真實收盤價序列動態計算 12-1M 雙重動能與無風險避風港狀態。
4. **法人風控在險 (1-Day 95% VaR) 與 3 階急速黑天鵝壓力測試**：秒算 95% 信心水準之單日極限潛在損失與台幣 FX Delta 敏感度，支援 `[-10%]`, `[-20%]`, `[-30%]` 即刻斷頭維持率與追繳保證金精算。
5. **彭博式三段時序雷達與配額守衛**：收斂催化劑至「今日登場 / 7 日焦點 / 30 日遠端」，注入每月 10 號營收截止倒數；實作 24H 當日快取鎖與舊版 Schema 自動消毒，達成 0 浪費與 0 白屏崩潰。
_Avoid_: Mock Momentum Prices, Conflated Market Views, High Quota Waste, Undefined Crash On Stale Storage

**Tax Compliance & Threshold Alert (稅階合規與二代健保/海外所得預警)** _(新增於 V6.1.0)_:
台股單筆現金股利達 NT$ 20,000 元時事前預警 2.11% 補充保費；美股統計當年度已實現價差與股息，提供 100 萬基本所得額申報與 750 萬最低稅負制 (AMT) 進度條。
_Avoid_: Tax Guess, Manual Audit

**Effective Dividend Payment Date (實質入帳發放日時序 SSOT)** _(新增於 V8.49.0 / Spec 0136)_:
股利現金流與日誌之時序唯一基準，嚴格以資金真正撥入銀行/交割帳戶之日期為準（`trade.payDate || estimatePaymentDate(...)`）。年度累計、月度現金流柱狀圖與個股貢獻排行榜全面以此時間軸歸屬，徹底消滅除息日至入帳日跨年/跨月之時序錯位。
_Avoid_: Ex-Date Cash Flow, Trade Date Timing

**Gross vs Net Dividend Reconciliation (股利應發毛額與實領淨額對帳體系)** _(新增於 V8.49.0 / Spec 0136)_:
將現金股利清楚解耦為「應發毛額 (Gross = 股數 × 每股配息)」與「實領淨額 (Net = 毛額 - 二代健保 2.11% - 匯費 10 元 - 30% IRS 稅)」，支援使用者直接與券商 APP 之應發總額或實撥款項雙向無縫核帳。
_Avoid_: Mixed Dividend Amount, Untracked Tax Deduction

**Smart Tooltip Edge Collision Avoidance (長條圖邊界碰撞智慧避讓)** _(新增於 V8.50.0 / Spec 0137)_:
在月度現金流長條圖中，若 Tooltip 位於容器兩端（如第 10~12 月靠右或第 1~2 月靠左），依據月份索引動態調整浮窗對齊錨點（`right-aligned` 向左展開、`left-aligned` 向右展開），徹底杜絕浮窗超出圖表容器並遮擋相鄰 KPI/排行卡片的破版現象。
_Avoid_: Static Center Tooltip, Overflow Tooltip

**Official Dividend Payment Date Cache (官方除息入帳常態發放日快取對照庫)** _(新增於 V8.50.0 / Spec 0137)_:
針對台股高息與權值指標標的（如 00919, 0056, 00878, 00713, 00921, 2886, 2890 等），建立標準常態除息日與入帳發放日查表庫 (`OFFICIAL_TW_PAY_DATE_MAP`)。當交易紀錄無顯式 `payDate` 時，優先精準匹配官方入帳日，終結純推估天數導致的跨年/跨月時序漂移。
_Avoid_: Flat Estimate Guess, Ad-hoc Date Shifting

**Broker Gross-to-Net Dual Perspective (券商應發毛額與存摺實領淨額雙軌切換視圖)** _(新增於 V8.50.0 / Spec 0137)_:
在股息日誌檢視中提供 KPI 首張卡片切換按鈕，使用者可自由選擇以「券商 APP 統計口徑 (應發毛額)」或「銀行存摺實際入帳口徑 (實領淨額)」為主視覺大字展示，並提供年度標的級對帳小計明細，讓多來源財務核帳零障礙。
_Avoid_: Monolithic Display, Confusing Discrepancy

### 核心會計與純函式 DRY 閉環 (Unified Accounting & Engine DRY) _(新增於 V8.52.0 / Spec 0139)_

**Unified Debt Repayment Engine (質押借貸法定清償統一委託體系)**:
將質押借貸之全額結清 (`FULL_PAYOFF`) 與部分償還 (`PARTIAL_PAY`) 100% 統一委託純函式會計引擎 `applyDebtRepayment`。嚴格依據《民法》第 323 條（規費 ➔ 利息 ➔ 本金）進行法定沖償，自動扣抵已繳規費並維護計息日，徹底消除 UI 手工組裝與引擎分歧的雙軌風險。
_Avoid_: Manual Payoff Assembly, Split Dual-Track Repayment

**Shares Outstanding SSOT Derivation (第一性原理流通股數推導純函式)**:
於 `keyMetricsEngine.ts` 集中導出 `deriveSharesOutstanding` 純函式。統一「使用者覆寫 ➔ 資產負債表資本額/10 ➔ 稅後淨利/EPS ➔ 保底 10 億股」三階推導階梯，供 FCF Yield、DCF 估值模型與個股分析河流圖等視圖層統一調用，杜絕重複寫死股數。
_Avoid_: Ad-hoc Capital Division, Hardcoded Shares

**Dual-Market Natural Order Sorter (美股台股雙階自然排序比較器)**:
於 `src/utils/holdingsSort.ts` 集中導出 `compareHoldingsOrder` 純比較函式。以「台股權重 0 置前、美股權重 1 置底、同市場標的代碼自然字典序升冪」為統一標準，供核心計算引擎 `calculator.ts` 與持倉視圖 `HoldingsTable.tsx` 共享，消除專案積存之 DRY 比較器代碼。
_Avoid_: Copy-Pasted Sorter, Inconsistent Market Weight

### 外部資料網格與 API 金鑰池 (External Data Mesh & API Key Pool) _(新增於 V8.80.0 / Spec 0167)_

**Smart Key Rotator with Exponential Backoff (智能輪替指數退避調度器)**:
在客戶端維護各金融資料來源（如 FinMind、FMP、FRED 等）的 API Key 池，採用 Round-Robin 負載均衡。當遭遇 HTTP 429 速率限制時，自動進入指數退避冷卻（5s ~ 60s）並切換至下一個有效 Key；若遇 401/403 授權無效則永久拉黑並通知使用者；跨日自動重置配額。
_Avoid_: Static Single Key, Hardcoded Token

**SEC EDGAR Official Direct Pipeline (SEC EDGAR 官方美股財報管線)**:
遵循美國證券交易委員會 (SEC) 合規存取標準（嚴格限速 10 req/s 與合規 User-Agent），透過 CIK 映射直連 SEC Company Facts API 獲取美股官方 10-K / 10-Q GAAP 財報，並與 FMP 免費 Key 池形成雙軌自動降級備援。
_Avoid_: Paid US Fundamental API, Unregulated Scraper

**Corporate Action Calendar & Ex-Dividend Reference (前瞻除權息與平盤參考價推算)**:
自 TWSE / TPEX OpenAPI 即時同步除權除息預告日程至本地 Lakehouse。針對持倉部位精準前瞻推算未來現金股利入帳額，並依主管機關規範精確計算除息/除權/現金增資除權後的平盤開盤參考價。
_Avoid_: Historical-Only Dividend, Ad-hoc Reference Calculation

**Director & Supervisor Pledge Forensic Radar (董監事質押比例法證防雷)**:
每日入庫全市場董監事持股質押比例統計。當個股董監質押率超過 50% 之高危門檻時，法證雷達即時亮起紅燈預警並強烈扣除法證健康分（-30 分），警示潛在董監斷頭賣壓與財務危機。
_Avoid_: Ignored Pledge Ratio, Manual Insider Check

**Dynamic Macro Sentiment & Risk-Free Rate (動態總經情緒與無風險利率管線)**:
自 FRED 官方開放 API 抓取 10 年期美國公債殖利率 (DGS10) 與 CNN 恐慌與貪婪指數，注入量化指標引擎動態計算夏普比率 (Sharpe Ratio)，取代固定死板之利率常數。
_Avoid_: Hardcoded Risk Free Rate, Fixed 2% Assumption

### 個股深度財報全域資料治理與湖倉打通 (Stock Analysis Forensic Accounting & Lakehouse) _(新增於 V9.20.0 / Spec 0202 / ADR 0202)_

**Zero-Mock Cleanse (零造假真實性防護)**:
徹底拔除所有寫死假資料（例如 Piotroski F-Score 第 5 項寫死 passed、流動負債係數寫死 0.5、本益比寫死 1.16、淨值寫死 32.5、美股除以 10 元面額或保底 10 億股等）。客觀查無數據時誠實展示 `-` 或 `N/A`，杜絕任何虛假指標干擾使用者決策。
_Avoid_: Hardcoded Mock Metric, Synthetic Fallback Guess

**Lakehouse-First Routing & 120D TTL (湖倉優先檢索與季度 TTL 機制)**:
個股深度財報優先自本地 SQLite 湖倉查詢，離線或網路超時時具備健全容錯防禦；快取層導入 120 天季度時效性 TTL 與新季報發布之增量更新機制，徹底杜絕 429 速率限制白畫面與快取死水。
_Avoid_: Direct API Monolith, Infinite Stale Cache

**Controlling Interest Net Income (母公司業主淨利第一優先級)**:
台股綜合損益表計算與每股獲利指標評估時，嚴格以「歸屬於母公司業主淨利」為最高優先級，徹底剔除非控制權益干擾，避免合併報表獲利虛胖。
_Avoid_: Consolidated Net Income Hijack, Non-controlling Overstatement

**Forensic YoY Scissors & IFRS 16 Filter (法務會計真實 YoY 剪刀差與租賃負債過濾)**:
應收帳款與存貨剪刀差嚴格對齊「去年同季 (YoY)」，徹底解決以上一季 (QoQ) 計算引發淡旺季假塞貨警報的缺陷；負債分析中過濾 IFRS 16 營業租賃資本化負債，專注於金融性有息負債，並標記良性擴產型資本支出。
_Avoid_: False QoQ Scissors Warning, IFRS 16 Lease Confusion

**Five Highly-Cohesive Views (5 大專業高凝聚視圖架構)**:
將個股分析工作區原先 46 個碎裂標籤收斂為 5 大核心視圖：財務三表全貌（含 8 季橫向對比）、獲利純度與杜邦分析、營運週轉與訂單動能、實戰估值與配息分析、法務會計排雷燈（整合董監質押風控），並支援最近瀏覽 5 檔膠囊切換與行動端 RWD 自適應。
_Avoid_: Fragmented 46 Tabs, Monolithic Clutter

### 視覺化與主題 (Visualization & Theme)  _(新增於 V1.1)_

**Treemap (資產樹狀圖)**:
以矩形面積比例呈現各標的市值佔比、以色彩深度呈現未實現損益率的互動式資產分佈圖。
實作採用 Squarified 演算法，面積精確對應折算後市值（含匯率），色彩映射範圍為 ±40%。
_Avoid_: Heatmap, Block Chart

**ColorThemeMode (漲跌色彩主題)**:
控制漲跌顏色邏輯的枚舉型別，分為 `'taiwan'`（紅漲綠跌：`#f43f5e` / `#10b981`）與 `'international'`（綠漲紅跌：`#10b981` / `#f43f5e`）兩種模式。
透過 `data-color-theme` HTML 屬性與 CSS 變數 (`--profit-color`, `--loss-color`) 實現全域主題切換，並持久化至 `localStorage`。
_Avoid_: Theme, Color Mode

**Noir Keynote Carbon Ladder (純中性炭黑三階梯)** _(新增於 Spec 0253)_:
以純中性炭黑舞台 (`#09090b`)、主卡片 (`#111114`)、浮起層 (`#18181b`) 搭配單一品牌信號橙 (`#ff7a1a`) 與 WCAG AA 靜音灰 (`#82828b`) 所構成的零藍偏、零模糊與零功能性 Emoji 全站視覺表面憲法。
_Avoid_: Blue-Glassmorphism, Neon Glow Card, Micro-Font Slop

**Action Surface Ledger (動作表面零流失契約)** _(新增於 Spec 0253)_:
將全站頂部控制、同態市場/帳戶/會計過濾、14 工作區切換與 12 顆視口彈窗納管為可驗證行為清單的合約機制，確保外殼重構過程功能保留率恆等於 100%。
_Avoid_: Visual-Only Rewrite, Dropped Header Controls

**Zero-Dep Command Palette (零依賴全站指令面板)** _(新增於 Spec 0253)_:
建構於既有 `ModalShell` 之上、以 `Cmd/Ctrl + K` 觸發之鍵盤優先導航與操作中樞，涵蓋 14 個工作區、4 個設定子域、全域高頻動作（含跨工作區隱私遮罩）與持倉標的快速跳轉。
_Avoid_: External Cmdk Dependency, Unbounded Single-Key Hotkey

**Visual Token Ratchet (視覺債務單調遞減棘輪)** _(新增於 Spec 0253)_:
透過架構適應度靜態守門追蹤各波段遺留之 GPU 模糊合成、硬編碼暗藍底色與微字數，強制天花板只降不升直到全站清零的防復發機制。
_Avoid_: Big-Bang Rewrite, One-Off Visual Lint

### 費率計算 (Fee Calculation)  _(新增於 V1.1)_

**Broker Fee Discount Rate (券商手續費折數)**:
台股券商依電子下單協議提供之手續費優惠折扣比例，如 `0.28` 表示 2.8 折（原始費率 0.1425% 的 28%）。
系統支援 2.8折 / 5折 / 6折 / 不打折 / 自訂五種選項。

**Minimum Fee Threshold (最低手續費門檻)**:
台股單筆交易手續費的最低收費下限，預設為 **20 元**（可由使用者停用）。
由 `calculateTaiwanFee(price, shares, discountRate, minFee)` 統一處理。
_Avoid_: Base Fee, Floor Fee

### 公司行動與歷史基準日 (Corporate Actions & Date Resolution)  _(新增於 V1.2)_

**Date Holding Resolution (歷史基準日時序持股回溯)**:
透過 `getHoldingsAsOfDate(trades, targetDate, symbol)` 函式，僅篩選 `date <= targetDate` 且按日期升序重播買賣、分割與減資，精確求出除權息或減資基準日時點的有效持股股數。

**Stock Dividend (除權配股 / 股票股利)**:
公司將盈餘以股票形式發放給股東。股數增加，總成本基準不變，加權平均成本自然稀釋。

**Stock Split (股票分割 / 拆股)**:
美股常見之股權分割行動（如 1 拆 10）。股數乘以分割倍數 `ratio`，總成本基準不變，每股成本等比例下降。

**Capital Reduction (減資 / 虧損減資 / 現金減資)**:
公司銷除股份。現金減資退款記入 `cashAmount`，直接從持有成本基準扣減（`totalCostBasis = max(0, totalCostBasis - refund)`）並累計至 `totalCapitalReturned`；虧損減資則僅銷除股數，成本不退款。

### 券商級精度與多幣別格式化 (Broker-Grade Precision & Formatting)  _(新增於 V3.8)_

**Broker-Grade Precision (券商級精度收斂)**:
依據真實證券商與集保結算所慣例執行數值運算與顯示：

- 台股 (TWD)：除息發放與帳面金額一律**無條件捨去至整數 (`Math.floor`)**，標示為 `NT$ X,XXX`。
- 美股 (USD)：除息發放一律**四捨五入至分 (`Cents`, 小數點後 2 位)**，標示為 `$X.XX USD`，徹底消除浮點數毛邊。
- 美股碎股支援 (Fractional Shares)：美股股數支援小數點後最多 4 位顯示。
_Avoid_: Generic Rounding, Default String Conversion

**Capital Increase (現金增資 / 認股)**:
股東按認購價格加碼認購新股。增加持股股數，並將認購總價款加計至總成本基準。

### 特殊公司行動與純線上掃描 (Special Corporate Actions & Live Scanner)  _(新增於 V1.3)_

**Full Market Live Corporate Actions Scanner (全市場純線上即時公司行動掃描器)**:
廢除離線假資料庫，串接台灣證交所 (TWSE) 官方減資預告表 (`TWT48U_ALL`)、除權息預告表 (`TWT49U_ALL`) 與 Yahoo Finance API（含多重 CORS 代理池），涵蓋台股上市/上櫃/ETF/債券與美股全市場，自每檔標的「最早買進日」自動掃描待補登之除權息與減資事件。

**Stock Merger (換股合併 / 股份轉換)**:
被收購或合併公司原股份註銷（持股歸零），按換股比率轉為收購方之新股份（`targetSymbol`），並將原標的全部投入成本平移至目標標的成本基準。

**Preferred Stock Redemption (特別股贖回 / 到期收回)**:
發行公司按約定面額或收回價以現金收回特別股。持股歸零，贖回現金與原始成本結算已實現損益。

**Spin-off (企業分拆獨立上市)**:
母公司將旗下事業分拆為新獨立公司（`targetSymbol`）。母公司股數不變，成本依分拆比例（如 20%）拆出；新子公司以拆出之成本基準與獲配股數建立新持倉。

**Convertible Bond Conversion (可轉債換股)**:
投資人將可轉換公司債 (CB) 依約定轉換價格轉為普通股股份。以債券原始投入本金作為新普通股之持股成本基準。

**Tender Offer (公開收購 / 私有化下市)**:
收購方以特定價格公開收購股東手中持股。依收購價全額結算賣出並結算已實現損益。

**Taiwan Stock Share Precision Rule (台股整數股數與精度規則)**:
台股市場（上市、上櫃、興櫃）最小交易與持有單位為整數 1 股（零股亦為正整數），不允許存在小數點股數（Fractional Shares）。所有除權配股、股票分割與減資縮股在計算與呈現時一律強制四捨五入取整數，消除浮點數漂移。

### 即時與延遲報價系統 (Real-time & Delayed Market Quotes)  _(新增於 V1.4)_

**Realtime & Delayed Quotes Engine (多源免費即時與延遲報價引擎)**:
純前端整合 Yahoo Finance API (v8/v7 Chart API) 與台灣證交所 (TWSE) 官方 OpenAPI 盤後收盤價備援。透過多節點 CORS 代理池自動輪詢與指數退避，全自動獲取台股（上市 `.TW` / 上櫃 `.TWO` / ETF）與美股（NYSE / NASDAQ / AMEX）之最新成交價、前一交易日收盤價 (`previousClose`)、當日漲跌額與漲跌百分比。

**Market Session Detection & Auto Refresh (交易時段判定與智慧自動輪詢)**:
由 `usePriceAutoRefresh` 自動判定台股交易時段（週一至週五 09:00~13:30 台北時間）與美股交易時段（美東時間 09:30~16:00 / 台北時間 21:30~04:00 夏令）。開盤期間每 60 秒背景自動輪詢刷新；休市期間停止輪詢以節省頻寬與代理額度；進站自動發起全持股同步。

**Manual Price Lock Shield (自訂價格手動鎖定防禦機制)**:
使用者在持股表格手動編輯特定標的市價時，系統自動將該標的標記為「自訂鎖定 (🔒)」。自動輪詢時跳過鎖定標的，保護使用者自訂之壓力測試或試算價格不被覆蓋，並支援一鍵點擊解鎖以恢復全自動市場報價追蹤。

**Quote Status Badge & Fallback Cache (報價狀態徽章與持久化快取降級)**:
表格即時呈現 🟢 盤中即時/延遲、🟡 昨日收盤價、🔒 自訂鎖定、⚠️ 離線快取四大狀態徽章與當日漲跌幅色塊。當網路斷線或代理超時時，平滑退回 `localStorage` 本地最後有效報價，確保離線狀態下系統計算與視覺化 100% 穩定可用。

**Quote Previous Close Precision & Chart Quarantine (昨收價精準推導與圖表昨收隔離規範)**: _(新增於 V8.30.0)_
為避免歷史線圖查詢週期（如 `range=3mo`）回傳之 `meta.chartPreviousClose` 污染當日行情，系統嚴格隔離圖表歷史起始價與昨日收盤價。優先提取官方即時差值（`regularMarketChange` / `fulldayChange`）與官方昨收（`regularMarketPreviousClose` / `previousClose`）；若官方昨收缺漏，則精準以最新價扣除今日差值（`price - change`）倒推昨收價，徹底拔除直接誤用 `chartPreviousClose` 作為昨日收盤價之舊代碼，確保今日損益與漲跌幅 100% 精準吻合券商即時盤面。

### 美金台幣匯率自動更新與平滑備援 (Auto USD/TWD Exchange Rate & Fallback)  _(新增於 V1.5)_

**Auto Exchange Rate Engine (美金台幣純前端自動匯率引擎)**:
透過 Yahoo Finance API (`USDTWD=X`) 與多節點 CORS 代理池自動抓取最新盤中匯率、前一日收盤價 (`chartPreviousClose`) 與漲跌幅度。與即時行情機制（進站同步、開盤 60 秒輪詢、手動重整）完全同步更新。

**Exchange Rate Fallback Cascade (匯率多層平滑降級備援機制)**:
當網路斷線或 API 異常時，系統自動按階層降級：盤中即時價 ➔ 前日收盤價 ➔ LocalStorage 本地歷史快取 ➔ 基準預設值 (32.5)，確保美股折合台幣總市值計算 100% 穩定且平滑無中斷。

### 智慧掃描進度可視化與斷點接續 (Scanner Progress & Resume Architecture)  _(新增於 V1.6)_

**Rate-Limited Concurrency Pool (受控並行池與頻控)**:
掃描引擎採用 Promise Worker Pool (`concurrency = 3`) 並行處理多檔個股查詢，並在批次請求間注入 60~100ms jitter 微延遲，大幅縮短掃描時間同時防範 TWSE OpenAPI 與 CORS 代理限流。

**AbortSignal Interruption & Graceful Pause (原生中斷與優雅暫停)**:
完整整合原生 `AbortController`，使用者點擊中止或關閉彈窗時立即終止連線，並完整保留當前已完成個股的比對結果。

**Resume & Targeted Rescan (斷點接續與指定個股掃描)**:
透過 `symbolsToScan` 參數與未完成個股集合，支援精準自中斷處續掃，避免重複掃描已完成標的。

### 虛擬時序動態配股與高精準公司行動 (Virtual Holdings Timeline & Accuracy)  _(新增於 V1.7)_

**Virtual Cumulative Holdings Timeline (虛擬時序動態持股推進器)**:
在遍歷多個歷史除權配股或分割事件時，系統動態維護 `virtualTrades` 時序副本。每當前次配股成功產生變動股數時，即時累積進時序基準中，確保後續年度之除權配股（如 2890 永豐金歷年除權）以精確的累計在倉股數為計算基數。

**Floor New Ratio Capital Reduction (台股集保整數換發減資算法)**:
台股減資換發新股依規定向下取整 (`Math.floor(sharesHeld * newRatio)`)，零股折算現金退款。縮減股數嚴格計算為 `sharesHeld - newShares`，徹底杜絕浮點數四捨五入誤差（如泰銘 9927 減資縮減精確扣減 2,829 股）。

**Pre-Ex-Date Resolution (除權息 T-1 基準日在倉判定)**:
依證券交易法規，除權息當日買進之股票不享有當期除權息權益。智慧掃描嚴格以除權息基準日前一日 $(T-1)$ 收盤持股為在倉股數計算基數。

**Zero-Holding Shield (零持股平倉安全守護)**:
凡當前持股已全數平倉（0 股）之標的，歷史股票分割與除權配股自動標記為已結清 (`isAlreadyRecorded = true`)，嚴禁重複補登，杜絕已賣光標的死灰復燃。

---

## 📋 官方標的詞庫 (Security Reference Glossary)

依據使用者指定之排序規則（照片一順序：ETF/指數基金 ➔ 個股代號 ➔ 美股標的）呈現，並經官方證券資料庫驗證：

| 序號 | 標的代號 (Symbol) | 官方正式全名 / 基金名稱 | 市場 / 幣別 | 最終在倉目標 |
| :---: | :--- | :--- | :---: | :---: |
| 1 | **00403A** | **主動統一升級50** | TW / TWD | 10,000 股 |
| 2 | **0050** | **元大台灣50** | TW / TWD | 20,415 股 |
| 3 | **00636** | **國泰中國A50** | TW / TWD | 10,000 股 |
| 4 | **00878** | **國泰永續高股息** | TW / TWD | 60,000 股 |
| 5 | **00919** | **群益台灣精選高息** | TW / TWD | 81,000 股 |
| 6 | **00923** | **群益台ESG低碳50** | TW / TWD | 5,847 股 |
| 7 | **00924** | **復華S&P500成長** | TW / TWD | 5,000 股 |
| 8 | **009816** | **凱基台灣TOP50** | TW / TWD | 10,000 股 |
| 9 | **00981A** | **主動統一台股增長** | TW / TWD | 5,000 股 |
| 10 | **009826** | **貝萊德世界股票** | TW / TWD | 5,000 股 |
| 11 | **2327** | **國巨** | TW / TWD | 600 股 |
| 12 | **2330** | **台積電** | TW / TWD | 700 股 |
| 13 | **2481** | **強茂** | TW / TWD | 400 股 |
| 14 | **2755** | **揚秦** | TW / TWD | 1,000 股 |
| 15 | **2883** | **凱基金** | TW / TWD | 410 股 |
| 16 | **2886** | **兆豐金** | TW / TWD | 26,000 股 |
| 17 | **2890** | **永豐金** | TW / TWD | 31,000 股 |
| 18 | **3715** | **定穎投控** | TW / TWD | 100 股 |
| 19 | **8105** | **凌巨** | TW / TWD | 10,000 股 |
| 20 | **9927** | **泰銘** | TW / TWD | 10,000 股 |
| 21 | **VT** | **Vanguard全世界股票ETF** | US / USD | 80.1333 股 |

---

## 🏛️ 架構決策紀錄索引 (Architecture Decision Records)

- [ADR-0001: 核心架構與會計模型](docs/adr/0001-core-architecture-and-accounting-model.md)
- [ADR-0002: V1.1 Squarified Treemap 資產樹狀圖與全域色彩主題系統](docs/adr/0002-v1.1-treemap-theme-and-fee-architecture.md)
- [ADR-0003: V1.2 公司行動事件流與基準日持股時態解析](docs/adr/0003-v1.2-corporate-actions-and-date-holding-resolution.md)
- [ADR-0004: V1.3 全市場純線上即時公司行動掃描器與 5 大特殊公司行動會計核心](docs/adr/0004-full-market-live-corporate-actions-and-special-events.md)
- [ADR-0005: V1.4 全市場即時與延遲多源報價引擎、交易時段智慧輪詢與自訂價格鎖定防禦架構](docs/adr/0005-realtime-and-delayed-market-quotes-system.md)
- [ADR-0006: V1.5 美金台幣 (USD/TWD) 匯率自動更新、行情同步輪詢與多層平滑備援架構](docs/adr/0006-auto-usd-twd-exchange-rate-and-fallback.md)
- [ADR-0007: V1.6 智慧掃描公司行動進度可視化、受控並行與斷點接續架構](docs/adr/0007-scanner-progress-and-resume-architecture.md)
- [ADR-0008: V1.7 虛擬時序動態配股與台股減資整數換發架構](docs/adr/0008-virtual-holdings-timeline-and-corporate-action-accuracy.md)
- [ADR-0009: V1.8 持倉列表自然排序與證交所除權除息端點校正](docs/adr/0009-holdings-natural-sorting-and-twse-endpoint-correction.md)
- [ADR-0010: V1.9 技術債與改善建議分級歸檔架構](docs/adr/0010-technical-debt-management-architecture.md)
- [ADR-0011: V2.0 雙軌會計口徑計算模型與官方標的數據校正架構](docs/adr/0011-dual-accounting-mode-and-official-symbols-alignment.md)
- [ADR-0012: V2.1 券商手續費折讓率自訂與在倉成本校準架構](docs/adr/0012-broker-fee-discount-and-cost-basis-alignment.md)
- [ADR-0013: V3.0 多券商帳戶管理體系與交易摩擦成本分析架構](docs/adr/0013-multi-broker-account-and-friction-cost-engine.md)
- [ADR-0014: V3.1 活頁本工作台架構與券商手續費整併收斂](docs/adr/0014-tabbed-workspace-and-broker-fee-consolidation.md)
- [ADR-0015: V3.2 公司行動雙軌資料源、受控限速與本地代理防禦架構](docs/adr/0015-corporate-action-dual-pipeline-and-rate-limiting.md)
- [ADR-0016: V3.3 整合式設定工作台與外部 API Key 管理架構](docs/adr/0016-settings-workspace-and-api-key-configuration.md)
- [ADR-0017: V3.4 摩擦成本與稅率精準計算引擎升級](docs/adr/0017-friction-cost-and-tax-precision-engine.md)
- [ADR-0018: V3.5 歷史帳本稅費智慧拆分修復與雙幣別摩擦計算架構](docs/adr/0018-tax-fee-auto-repair-and-currency-engine.md)
- [ADR-0019: V3.6 投資組合三態檢視與已平倉績效評估架構](docs/adr/0019-closed-positions-and-portfolio-overview-views.md)
- [ADR-0020: V3.7 股息摩擦稅負與雙市場預扣稅追蹤架構](docs/adr/0020-dividend-tax-and-withholding-tracking.md)
- [ADR-0021: V3.8 介面版面互換與券商級貨幣顯示精度架構](docs/adr/0021-layout-swap-and-broker-grade-currency-precision.md)
- [ADR-0023: V4.0 現金帳本、真實交割週期 (T+2/T+1) 與股票質押風控系統](docs/adr/0023-cash-ledger-and-loan-leverage-system.md)
- [ADR-0024: V4.1 TradeModal 券商帳戶智慧連動與跨市場歷史資料自動校正](docs/adr/0024-trade-modal-broker-account-sync-and-historical-reconciliation.md)
- [ADR-0025: V4.2 現金帳本明細自訂分類與歷史交易原地編輯](docs/adr/0025-cash-ledger-categories-and-trade-history-editing.md)
- [ADR-0026: V4.3 已交割現金餘額即時計算與股票質押全額結清](docs/adr/0026-settled-cash-balance-same-day-sorting-and-loan-payoff.md)
- [ADR-0027: V4.4 現金流水帳自然日期排序、股息紀錄持久化與單一市場 NAV 範圍隔離](docs/adr/0027-cash-ledger-sorting-dividend-persistence-and-scoped-nav.md)
- [ADR-0028: V4.5 美股銀行家捨入法 (Banker's Rounding) 與台美雙市場會計精度嚴格隔離](docs/adr/0028-bankers-rounding-and-dual-market-precision-system.md)
- [ADR-0029: V4.6 歷史資產淨值 (NAV) 折線圖即時市價保底與自動日 K 補齊系統](docs/adr/0029-historical-nav-realtime-price-fallback-and-auto-sync.md)
- [ADR-0030: V4.7 券商級在途資金 (Funds in Transit) 與三層可用性購買力會計模型](docs/adr/0030-in-transit-funds-and-buying-power-ledger.md)
- [ADR-0031: V4.8 Code Review 全量重構、在途交割日曆全自動化與時序卡片模組化](docs/adr/0031-code-review-refactoring-and-settlement-automation.md)
- [ADR-0032: V5.0 IndexedDB 底層儲存遷移、ACID 事務與時光機快照體系](docs/adr/0032-indexeddb-storage-and-time-machine-snapshots.md)
- [ADR-0043: V5.7.2 機構級量化風控指標卡片懸浮雙層診斷與即時解讀系統](docs/adr/0043-quant-metrics-interactive-diagnosis-and-tooltips.md)
- [ADR-0044: V5.7.3 全專案「慣用紅綠漲跌」色彩模式統一與 CSS 變數體系全面連動](docs/adr/0044-color-theme-mode-unification-and-full-project-css-sync.md)
- [ADR-0059: V6.9.2 本地儲存檢測中心雙軌容錯韌性升級與 0 筆計數盲區修復](docs/adr/0059-local-storage-inspector-dual-track-resilience-and-zero-count-fix.md)
- [ADR-0065: V7.0.0 資產配置目標偏離 (Drift) 試算與再平衡推薦器](docs/specs/0065-target-allocation-drift-and-rebalancing-optimizer-spec.md)
- [ADR-0072: V7.4.0 樹狀圖納入借款與負債槓桿視覺化架構](docs/adr/0072-treemap-debt-and-leverage-visualization.md)
- [ADR-0073: V7.5.0 股票質押借款撥款金流同步、零本金斷頭誤判防禦與已結清歷史歸檔架構](docs/adr/0073-loan-disbursement-cash-sync-and-closed-pledge-archive.md)
- [ADR-0074: V7.5.1 歷史已結清借貸利息與官方規費明細拆解、借款天數與結清還款日追蹤架構](docs/adr/0074-settled-loan-cost-breakdown-and-payoff-date.md)
- [ADR-0075: V7.5.2 歷史已結清借貸規費明細計算校正與結清還款日手動維護架構](docs/adr/0075-settled-loan-fee-breakdown-bugfix-and-payoff-date-editor.md)
- [ADR-0076: V7.6.0 歷史現金股利入帳明細入帳日與除息日時序徹底分離與發放日校正](docs/adr/0076-dividend-log-view-pay-date-temporal-separation-and-sorting.md)
- [ADR-0077: V7.7.0 籌碼與聰明錢動態觀察儀（零基礎小白友善版、量價動能四象限泡泡圖與時序播放軌跡系統）](docs/adr/0077-smart-money-bubble-view-and-chip-flow-dynamics.md)
- [ADR-0088: V8.8.0 籌碼動態星圖市場篩選隔離與 Header 狀態雙向同步](docs/adr/0088-chips-workspace-market-filter-isolation-and-header-sync.md)
- [ADR-0089: V8.9.0 大盤基準對齊與全市場股票字典同步](docs/adr/0089-taiex-benchmark-and-full-market-stock-dictionary-sync.md)
- [ADR-0090: V8.9.1 用戶端 API 智慧限流與配額熔斷保護](docs/adr/0090-client-side-rate-limiting-and-api-quota-guard.md)
- [ADR-0091: V8.10.0 本地歷史指標回填與肌肉書僮量化指標體系](docs/adr/0091-local-historical-indicators-and-external-backfill-engine.md)
- [ADR-0092: V8.11.0 雙重動能與相對強弱輪動引擎](docs/adr/0092-dual-momentum-and-relative-strength-rotation.md)
- [ADR-0093: V8.12.0 黑天鵝質押情境壓力矩陣與斷頭求解器](docs/adr/0093-black-swan-margin-stress-matrix-and-liquidation-simulator.md)
- [ADR-0094: V8.13.0 市場宏觀戰情室、全球流動性四柱脈搏與 AI 策略建議](docs/adr/0094-market-war-room-macro-liquidity-and-ai-advisor.md)
- [ADR-0095: V8.14.0 宏觀戰情室工作區、質押黑天鵝逃生矩陣與肌肉書僮持倉膠囊 UI 落地整合](docs/adr/0095-macro-war-room-stress-matrix-ui-integration.md)
- [ADR-0096: V8.15.0 宏觀戰情室原生樣式重塑、色彩模式連動與肌肉書僮動能雷達專屬工作區](docs/adr/0096-muscle-booker-workspace-and-war-room-styling-fix.md)
- [ADR-0101: V8.20.0 三色導航儀動作歸併對齊、借貸卡片雙欄佈局與未到除息日預估股息動態重算](docs/adr/0101-traffic-light-hold-alignment-loan-grid-and-pending-dividend-sync.md)
- [ADR-0102: V8.21.0 肌肉書僮動能雷達任意代碼即時外部回補診斷與自訂觀察清單架構](docs/adr/0102-muscle-booker-adhoc-scanner-and-custom-watchlist.md)
- [ADR-0115: V8.34.0 ETF 穿透透視、交易心理覆盤與跨券商持倉對賬審計](docs/adr/0115-etf-look-through-behavioral-audit-and-reconciliation.md)
- [ADR-0127: V8.45.0 股票健診系統純運算診斷引擎、穿透報告與專屬工作區架構](docs/adr/0127-stock-health-check-diagnosis-engine-and-workspace.md)
- [ADR-0128: V8.45.1 股票健診系統原生毛玻璃擬態、ETF防呆與標的快捷膠囊全面重構](docs/adr/0128-stock-health-check-ux-redesign-and-glassmorphism.md)
- [ADR-0196: V8.109.0 AI 主力戰情室外聯提示詞受控聯網獵犬協議、上櫃資券與官方 PE/PB 湖倉管線](docs/adr/0196-ai-war-room-prompt-web-hunt-and-tpex-valuation.md)
- [ADR-0208: V9.05.0 投資組合與庫存法人級會計修復、跨帳戶隔離、斷頭管線貫通與風控歸因升級](docs/adr/0208-portfolio-inventory-institutional-audit-and-pipeline-alignment.md)
- [ADR-0209: V9.06.0 宏觀戰情室 3.0 — 台美費半跨市傳導鏈、總經波段雙溫度計、已配置 API 金鑰池全自動接線與跨模組孤島貫通](docs/adr/0209-macro-war-room-3-cross-market-transmission-and-api-key-pipeline.md)
- [ADR-0212: V9.07.0 Card 18 主力追蹤總評判三欄式司令台佈局、金融大字號點位與法人部位風控升級](docs/adr/0212-card18-trading-desk-layout-and-risk-management.md)
- [ADR-0213: V9.08.0 宏觀戰情室雙水溫計排版對齊防折行、持股訊號分頁膠囊與雙重動能湖倉數據審計升級](docs/adr/0213-macro-war-room-thermometer-signals-and-dual-momentum.md)
- [ADR-0219: V9.14.0 台美股機構級深度財報研究與實戰投資決策系統架構](docs/adr/0219-institutional-equity-research-and-decision-system.md)
- [ADR-0220: V9.15.0 第二梯隊架構技術債清理與算法優化 (WarRoom 狀態抽取與估值河流二元搜尋)](docs/adr/0220-technical-debts-0055-0056-resolution.md)
- [ADR-0221: V9.16.0 Zavy「散戶慢富之路」三級週期定位、台美市場結構寬度與 A/B 雙軌配置系統架構](docs/adr/0221-zavy-slow-wealth-cycle-and-dual-track-allocation.md)
- [ADR-0222: V9.16.1 Zavy 慢富週期與配置工作區全鏈路真實數據驅動與既有引擎統一架構決策](docs/adr/0222-zavy-workspace-real-data-and-engine-unification.md)
- [ADR-0223: V9.17.0 Zavy 慢富週期與配置新手白話導覽、零造輪子 TermTooltip 整合與既有引擎 12 項漏接欄位全貫通架構決策](docs/adr/0223-zavy-slow-wealth-beginner-guide-and-ui-completion.md)
- [ADR-0224: V9.17.0 Zavy 慢富模組代碼氣味清理、測試職責解耦與智策提示詞技術債閉環](docs/adr/0224-technical-debts-0057-0048-resolution.md)
- [ADR-0225: V9.18.0 股利日誌與現金流全景多維透視與會計重構](docs/adr/0225-dividend-and-cashflow-holistic-refactor.md)
- [ADR-0226: V9.19.0 跨市場股利現金流、資產組合組成與領息日誌整合](docs/adr/0226-cross-market-dividend-cashflow-and-composition.md)
- [ADR-0227: V9.20.0 現金流三態時序統一、股利發放月精準對齊與月度日曆勾稽架構決策](docs/adr/0227-dividend-cashflow-tri-state-reconciliation.md)
- [ADR-0231: V9.20.3 股利日誌與被動現金流全路徑帳務不變量與時區/隔離架構決策](docs/adr/0231-dividend-cashflow-full-path-audit-and-accounting-invariants.md)
- [ADR-0232: V9.20.5 近日持倉除息行事曆雷達與跨期現金流前瞻排程架構決策](docs/adr/0232-ex-dividend-radar-and-calendar-horizon.md)
- [ADR-0233: V9.20.6 近日持倉除息行事曆雷達佈局重構與短線現金流流水線整合](docs/adr/0233-ex-dividend-radar-layout-reorganization.md)

### 近日持倉除息行事曆雷達佈局重構與短線現金流流水線整合 (Ex-Dividend Radar Layout Reorganization) _(新增於 V9.20.6)_

- **短線戰術走廊聚合 (Tactical Settlement Corridor)**：將近日持倉除息雷達 (`ExDividendRadarCard`) 由最頂部移至月度長條圖與貢獻排行雙欄網格 (`dividend-dual-panel-grid`) 之後、除息待入帳行事曆 (`#receivable-calendar`) 之前，消除上下折返視線。
- **單向認知階梯分層 (Macro-to-Micro Hierarchy)**：確立四階資訊架構：`Level 1 (宏觀總覽)` -> `Level 2 (結構分析)` -> `Level 3 (短線流水線)` -> `Level 4 (歷史稽核)`。
- **測試縫隙防禦**：以頂層靜態渲染字串索引 `Index("dividend-dual-panel-grid") < Index("近日持倉除息行事曆雷達") < Index("receivable-calendar")` 作為時序防禦契約。

### 近日持倉除息行事曆雷達與跨期現金流前瞻排程 (Ex-Dividend Radar & Horizon Calendar) _(新增於 V9.20.5)_

- **雙時序解耦 (Dual-Timeline Decoupling)**：除息行事曆解耦除息日 (`exDate`)、預計入帳發放日 (`payDate`)、倒數天數 (`daysUntilEx`) 與資金在途凍結天數 (`daysFromExToPay`)。
- **純 UTC 日曆天安全比較**：全面使用 `differenceInCalendarDays`，純整數 UTC 計算比較日曆天，杜絕瀏覽器與伺服器當地時區導致之 $\pm 1$ 天倒數漂移。
- **二代健保臨界警報與美股水密隔離**：單筆預估股利 $\ge 20,000$ TWD 觸發二代健保 2.11% 警報；美股市場依 ADR 0230 水密隔離，強制屏蔽健保字樣，並以 `estimatedGrossTWD - estimatedNetTWD` 單一事實來源 (SSOT) 匯總預扣稅折合台幣。
- **多帳戶跨券商聚合求和**：無指定 `accountId` 之全域除息事件以 `totalSharesBySymbol` 累加映射求和跨券商持股，確保全市場視角下預估現金流不失真。
- **填息動能指標三態模型**：支援 `HIGH_MOMENTUM` (0.88)、`MODERATE` (0.65) 與 `UNFILLED_RISK` (0.35) 信心評級。

### 現金流三態時序統一、股利發放月精準對齊與月度日曆勾稽 (Dividend Cashflow Tri-State Reconciliation) _(新增於 V9.20.0)_

- **發放月常態庫精準校準**：修正 `0056` 為真實入帳月份 `[2, 5, 8, 11]`，校準 `00878` (3/6/9/12)、`00919` (1/4/7/10)、`00713` (1/4/7/10)。
- **解除 8 月單點假性暴衝**：動態學習交易紀錄歷史發放月份；新標的以代碼確定性雜湊平滑分散至除權息旺季 (7~10月)，杜絕非清單股票全數擠在 8 月。
- **三態堆疊月度長條圖 (Tri-State Stacked Bars)**：月度分佈擴充 `pendingNetTWD` 與 `pendingCount`，長條圖堆疊已實領翡翠綠與待入帳金黃色，Tooltip 完整揭露兩者拆解與預期總額。
- **歷史明細表口徑提示橫幅**：表頭新增統計口徑提示橫幅，明確區隔銀行已到期實領流水與待發放應收行事曆，消除數值口徑割裂。

### 股票健診系統原生毛玻璃擬態、ETF智慧防呆與標的快捷膠囊 (Stock Health Check & Native Glassmorphism) _(新增於 V8.45.1)_

- **原生 Glassmorphism 擬態與排版防禦**：
  - 徹底根除無效 Tailwind Utility Classes，全面改採專案原生 CSS 變數 (`var(--bg-card)`, `var(--border-color)`, `var(--text-primary)`) 與 Inline Styles。
  - 儀表板指針 SVG 錨定 ViewBox (`0 0 200 135`) 與旋轉原點，徹底杜絕巨大黑三角遮擋畫面。
  - 穿透報告彈窗 (`HealthReportModal`) 全面採用深黑遮罩與高斯模糊，高對比綠勾與紅叉呈現，支援 `ESC` 鍵全域監聽與滾動鎖定。
- **ETF 智慧識別防呆橫幅 (Amber Warning Guard)**：
  - 建立 `isEtfSymbol` 引擎，精準辨識台股 `00...`（含 `00403A` 等混合編號）與美股大盤 ETF。
  - 當前選中標的為 ETF 時，卡片頂部浮現琥珀色警示橫幅，明確解釋 ETF 為一籃子資產組合、無一般企業財報，並附上一鍵切換至權值個股之快捷按鈕。
  - 預設標的優先智慧錨定在庫持倉普通股，庫存全為 ETF 時安全錨定熱門股 `2330`。
- **Stock Pills 快捷標的膠囊列 (Quick Navigation Pills)**：
  - Header 下方橫向滾動膠囊列整合持倉個股與 6 大熱門權值標的（2330 台積電、2454 聯發科、2317 鴻海、NVDA、AAPL、IBM）。
  - 內建 `seen` Set 嚴格雙重去重機制，選中標的高光深藍發光顯示，實現一秒切換標的。
- **說明橫幅開合狀態記憶 (Banner State Persistence)**：
  - 頂部科技海軍藍漸層橫幅支援展開與收起，狀態即時同步至 `localStorage`。

### 股票健診系統純運算診斷引擎、穿透報告與專屬工作區 (Stock Health Check Diagnosis Engine & Dedicated Workspace) _(新增於 V8.45.0)_

- **4 大核心幫手與 21 項量化指標純函式引擎 (`stockHealthDiagnosis.ts`)**：
  - 排除地雷股健診 (6 項指標)：5 年 FCF 自由現金流、CFO/淨利真實度比、應收帳款天數 (DSO) 與存貨天數 (DIO) 同期比較。
  - 定存股健診 (5 項指標)：近 1 年殖利率、近 5 年平均殖利率、連續 5 年配息紀錄與股息發放率。
  - 成長股健診 (4 項指標)：最新一季毛利、營業利益、稅前淨利、稅後淨利 YoY 年增率。
  - 便宜股健診 (6 項指標)：5 年本益比分位數、PB 分位數與歷史中位數回測。
- **金融股智能豁免機制 (Financial Industry Auto-Exemption)**：
  - 自動偵測金融控股業，智慧豁免製造業專屬之 DSO 與 DIO 指標，動態重算分母，杜絕誤判。

### 肌肉書僮動能雷達任意代碼即時外部回補診斷與自訂觀察清單 (Ad-hoc Scanner & Custom Watchlist) _(新增於 V8.21.0)_

- **任意代碼即搜即算 (Ad-hoc Search & Fetch Pipeline)**：
  - 頂部搜尋框支援直接鍵入任意台股（如 3017, 2603）或美股（如 NVDA, TSLA）代碼，按 Enter 或點擊「連線診斷」即可觸發外部資料回補。
  - 純數字自動推斷為台股 `TW`，英文字母自動推斷為美股 `US`。
  - 整合 `backfillSymbolOhlcvAndIndicators`，優先讀取 IndexedDB 本地 24hr 快取，未命中時非同步向 Yahoo Finance 拉取日 K 數列並由 `scanMuscleBookerItem` 即時運算。
- **內嵌式置頂診斷高光卡片 (Spotlight Card)**：
  - 運算完成後，以高光毛玻璃卡片內嵌於三色操盤導航儀正上方，完整展示三色動作徽章（🟢 買進 / 🟡 觀望 / 🔴 賣出）、Darvas 箱頂底線、布林壓縮帶寬與停損防守位。
  - 右上角提供「⭐ 釘選至自訂觀察 / ★ 已在自訂觀察」與「✕ 關閉」操作按鈕。
- **自訂觀察池 (Custom Watchlist Pool)**：
  - 標的池按鈕新增「⭐ 自訂觀察 (N)」，資料以 LocalStorage 持久化儲存。
  - 自選池模式內提供名單管理面板、快速新增代碼與已觀察標的膠囊標籤（支援一鍵刪除）。
  - 下方綜合動能監控總表中，每列均加入「⭐ 觀察」快捷切換按鈕。

### 肌肉書僮動能雷達專屬工作區與戰情室原生樣式重塑 (Muscle Booker Radar & War Room Styling Fix) _(新增於 V8.15.0)_

- **宏觀戰情室原生 Vanilla CSS 樣式重塑**：徹底移除無效之 Tailwind 類別，全面採用專案原生設計系統（`.card`、`.badge`、`.mono`、`.warroom-hero-card`、`.warroom-grid-4` 等），還原頂級深色毛玻璃金融終端質感。
- **持倉訊號膠囊色彩模式動態變數化**：膠囊顏色全面引用 `var(--gain-color)`、`var(--loss-color)`、`var(--gain-bg)`、`var(--loss-bg)`，100% 同步頂部「台股紅漲綠跌 / 國際綠漲紅跌」按鈕動態切換。
- **肌肉書僮計算鏈貫通與 Look-ahead Bias 修復**：
  - 在 `computeTechnicalIndicators` 串聯 `detectDarvasBox`、`calculateMaDeduction` 與 `calculateBollingerSqueeze`，確保在倉標的自動產出箱子突破信號。
  - 修復 `detectDarvasBox` fallback 時未排除當日 K 線之 Look-ahead Bug，確保當日創新高時正確判定為 `BREAKOUT_UP`。
- **獨立「💪 肌肉書僮·動能雷達」工作區 (`MuscleBookerWorkspace.tsx`)**：
  - 於導覽列註冊 `musclebooker` 專屬頁籤，提供「在倉持股 / 法人焦點 Top 30 (預設) / 台股權值 Top 50」三軌資產池切換。
  - 四大箱子象限雷達看板：【箱頂突破區】、【底穿反轉區】、【布林極致收縮區】、【跌破箱底警戒區】。
  - 均線扣抵望遠鏡清單：提前推算未來 3~5 日月線/季線扣低翻揚的動能潛力股。

### 宏觀戰情室工作區、質押黑天鵝逃生矩陣與肌肉書僮持倉膠囊 UI 落地 (Macro War Room, Margin Stress Matrix & Muscle Booker UI Integration) _(新增於 V8.14.0)_

- **導覽列新增「🏛️ 宏觀戰情室」工作區**：
  - 整合頂部「AI 作戰方針晨報」（四字定調、環境診斷、行動要點與一鍵複製 LLM Prompt Payload）。
  - 全域市場「四柱脈搏矩陣」（美債殖利率倒掛、VIX 恐慌指標、大宗商品油金比、全球流動性美元指數/M2）。
  - 個人「宏觀防護盾」（現金購買力比率、質押維持率健康度、配置偏離度）。
  - 雙重動能「跨資產輪動排行榜」（全球宏觀池、台股核心池、美股成長池三維切換，12-1M 加權動能分與避風港警報）。
  - 關鍵「財經事件倒數日曆」（FOMC、CPI、央行利率決議與市場衝擊預警）。
- **質押壓力測試彈窗升級為「黑天鵝 6 維情境矩陣與斷頭求解器」**：
  - 6 維情境快捷切換卡片（常態 -5%/-10%、空頭 -20%、黑天鵝 -30%、除息跳水、複合黑天鵝），即時計算維持率動態變化。
  - 各標的 130% 斷頭臨界價格逆推求解表 (Liquidation Price Solver)，清晰揭露跌幅耐受度並標註免疫標的。
  - 一鍵逃生雙軌救生圈指南（方案 A 還本金、方案 B 補現金、方案 C 質押現股）。
- **持倉訊號膠囊視覺化整合肌肉書僮箱子戰術**：
  - 持倉列表即時渲染「🔥 箱頂突破」、「⚠️ 跌破箱底」、「🚀 底穿上反轉」、「📈 月線扣低翻揚」、「📉 月線扣高下彎」、「⚡ 布林極致壓縮」等膠囊標籤。

### 籌碼動態星圖市場篩選隔離與 Header 狀態雙向同步 (Chips Workspace Market Filter Isolation) _(新增於 V8.8.0)_

- **全市場純度保證 (Zero Cross-Market Contamination)**：
  - `US` 模式：輸出清單 100% 純美股標的（如 NVDA, AAPL, MSFT, META, TSLA 等全美股巨頭），嚴禁出現任何台股。
  - `TW` 模式：輸出清單 100% 純台股標的（如 2330, 2454, 0050 等三大法人焦點），嚴禁出現任何美股。
  - `ALL` 模式：台股焦點 Top 20 結合美股科技巨頭 Top 10，均衡反映全球資產與跨市場主力動向。
- **全視圖模式市場篩選器常駐 (Permanent Filter Visibility)**：
  - 市場篩選器（全部/台股/美股）在「我的在庫持倉」與「全市場法人焦點 Top 30」兩大模式下均常駐可見，杜絕模式切換導致按鈕隱藏之困擾。
- **雙向狀態連動機制 (Bi-directional State Synchronization)**：
  - 頂部導航列之 `currentMarket` 透過 Props 傳入 `ChipsWorkspace`。當全域市場切換時，工作區內即時連動切換。
  - 工作區內點擊市場標籤時，同步觸發 `onMarketChange` 更新頂部全域狀態，達成無縫雙向同步。

### 籌碼與聰明錢動態觀察儀 (Smart Money Flow & Bubble View) _(新增於 V7.7.0)_

- **零基礎四象限生活化定調 (Beginner-Friendly Quadrants)**：
  - 橫軸代表漲跌幅動能，縱軸代表聰明錢強度，將四象限賦予口語生活化情境：
    - `🔥 主力抬轎飆股區 (BREAKOUT)`：價漲且大機構大買。
    - `🛡️ 逢低撿便宜區 (ACCUMULATION)`：價跌但大機構逆勢悄悄吃貨。
    - `⚠️ 割韭菜警戒區 (DISTRIBUTION)`：價漲但大機構趁高倒貨。
    - `❄️ 冷凍提款區 (LIQUIDATION)`：價跌且大機構大舉出逃。
- **跨市場一手資料源對齊 (Cross-Market Data Pipeline)**：
  - 台股直連 TWSE 官方開放日報 (`fund/T86`) 單次取得全市場三大法人進出；美股以官方轉發日 K 線計算 Chaikin Money Flow (CMF 20 日佳慶資金流)，統一標準化為無量綱分數。
- **時序動態播放器與彗星尾巴 (Timeline Motion Player & Trails)**：
  - 支援播放/暫停/重播與日期滑桿，動態渲染過去 5~20 天泡泡平滑位移路徑與半透明彗星殘影。
- **結論先行懸浮診斷 (Plain-Language Diagnosis Tooltip)**：
  - 滑鼠懸浮第一眼呈現人類直白診斷結論，打破冰冷量化數字門檻。

### 歷史已結清借貸規費明細計算校正與結清還款日維護 (Settled Fee Fix & Payoff Date Editor) _(新增於 V7.5.2)_

- **三大規費明細單一事實來源 (SSOT)**：當借貸登記設質費為 0 時強制為 0，徹底杜絕被 `pledgeFee` 總額或未拆分流水污染導致規費重複翻倍。
- **結清還款日手動維護 (Closed Date Editor)**：`LoanModal` 支援在借貸結清本金為 0 時呈現日期選擇器，隨時檢視與校正真實結清還款日。

### 歷史已結清借貸成本透視與結清還款日追蹤架構 (Settled Loan Cost & Lifecycle) _(新增於 V7.5.1)_

- **合約結清時態與借款天數 (Payoff Date & Borrow Days)**：`LoanRecord` 擴充 `closedDate`，於還本歸零時自動寫入；卡片標註「借款起日 · 結清還款日 (歷時 XX 天)」，便於投資人對照券商對帳單。
- **已付借貸成本雙軌聚合 (Settled Loan Summary Engine)**：以 `calculateLoanSettledSummary` 純函數優先聚合關聯現金流水中之實際扣繳利息與規費，缺漏時平滑備援推算。
- **券商官方名詞標準化**：全面對齊集保結算所與主要券商正式名詞（「質押借款利息 / 融資利息」、「設質登記費」、「集保撥券費」、「開辦手續費」、「總借貸支出成本」）。

### 股票質押借款撥款同步與歷史結清歸檔架構 (Loan Disbursement & Settled Archive) _(新增於 V7.5.0)_

- **借貸撥款入帳自動連動 (Loan Disbursement Sync)**：建立借款時提供「自動於關聯帳戶記錄借款撥款入帳 (`LOAN_DISBURSEMENT`)」選項，以借款起日為生效日建立正數現金流，確保借貸成立與後續還款借貸平衡。
- **零借款本金斷頭誤判防禦 (Zero-Debt Safety Guard)**：當借款未還本金歸零 (`principal <= 0`) 時，維持率標記為 `SAFE` (維持率為 `Infinity`，介面顯示「無負債 (安全)」)，徹底阻斷斷頭警報與殘留規費。
- **進行中與已結清看板分流 (Active vs. Closed Workspace Split)**：即時風控看板僅渲染進行中借貸 (`principal > 0`)；已歸還完成之借貸自動收納於專屬「📜 歷史借貸與質押已結清紀錄」折疊清單中。
- **歷史借款缺漏一鍵平帳 (Historical Reconciliation)**：自動偵測「有還款紀錄但缺少當初借款入帳」之歷史借貸（包含 2026-07-28 之股票質押），提供一鍵平帳補登功能。

### 資產配置目標偏離 (Drift) 試算與再平衡推薦器 (Target Allocation & Rebalancing) _(新增於 V7.0.0)_

- **雙軌目標配置模型 (Target Allocation Config)**：支援「市場維度 (TW/US/Cash)」與「自訂個股維度 (Symbol-level)」策略設定，具備合計 100% 之防呆驗證與偏離容忍門檻 ($\pm 5\%$)。
- **偏離度量化與三色診斷 (Drift Badges)**：計算實際佔比與目標差距 ($P_{\text{actual}} - P_{\text{target}}$)，即時輸出 `🟢 正常平衡`、`🟡 輕度偏離`、`🔴 顯著失衡` 狀態。
- **雙模式再平衡演算法 (Rebalancing Engine)**：
  - **定期注水加碼 (Cash-in Only)**：依缺口比例優先加碼低配標的，只買不賣，杜絕摩擦成本與稅負。
  - **全量買賣再平衡 (Full Rebalancing)**：超配賣出、低配加碼，精確重置組合權重。
- **跨市場下單顆粒度適配**：台股自動換算「整張數 (1,000股) + 零股」，美股支援碎股小數點計算，並同步輸出原幣別與折合 TWD 建議下單金額。

### 全專案色彩主題與慣用紅綠漲跌體系 (Color Theme Mode & CSS Unification) _(新增於 V5.7.3)_

- **Data-Color-Theme CSS 變數體系**：全專案統一使用 `var(--gain-color)` 與 `var(--loss-color)` 作為唯一損益/漲跌顏色事實來源，徹底杜絕各元件內寫死 Hex 色碼。
  - `taiwan` (台股慣用)：`--gain-color: #ef4444` (紅漲), `--loss-color: #10b981` (綠跌)。
  - `international` (國際慣用)：`--gain-color: #10b981` (綠漲), `--loss-color: #ef4444` (紅跌)。
- **中性資產 vs. 動態損益層次**：總資產淨值 (NAV) 與歷史最高 (ATH) 維持中性主題亮色；當日漲跌、全期累計總損益、XIRR、個股損益與 Alpha 超額回報嚴格即時連動變色。

### 交易員盤中當日損益與精確保本價 (Today's PnL & Breakeven Price) _(新增於 V5.2)_

- **Today's PnL (當日損益)**：個股層級依 `shares * (currentPrice - previousClose)` 計算今日變動金額；整戶層級跨市場折算台幣即時彙整，並於首頁總覽卡片與持股表格即時渲染。
- **Breakeven Price (精確損益平衡保本價)**：計入證券交易稅（現股 0.3% / 股票 ETF 0.1% / 債券 0%）、券商手續費折讓率與低消 20 元，進行離散階梯取整 (Floor) 閉環逆推，保證出清淨所得 $\ge$ 總成本基準。
- **Excess Capital Reduction (減資超額退款)**：退款超過持倉成本時，成本歸零，超額退款自動計入 `realizedPnL`。

### XIRR 不定期現金流年化報酬率引擎 (XIRR Performance Engine) _(新增於 V5.1)_

**XIRR / Money-Weighted Rate of Return, MWRR (內部報酬率 / 資金加權報酬率)**:
針對非定期定額、波段加碼與現金股利等不規則時間序列現金流，以非線性折現方程 $\text{NPV}(r) = \sum \frac{C_i}{(1+r)^{\frac{d_i - d_0}{365}}} = 0$ 求解出之真實年化複合報酬率。能精準衡量個人在資金配置與時點選擇上的真實口袋報酬，徹底消除傳統 Simple ROI 與 CAGR 被加碼本金稀釋的重大盲點。

**Hybrid Newton-Raphson & Bisection Solver (牛頓-二分法混合求解引擎)**:
以一階導數牛頓法（50 次迭代，容差 $10^{-7}$）為首選，遇奇異點或震盪時平滑降級至二分逼近法（$[-0.9999, 10.0]$），確保 100% 收斂不崩潰。

**30-Day Adaptive Smoothing Guard (30 天智能平滑防護)**:
當首筆金流距今 $< 30$ 天時，自動停用年化次方外推，以絕對累積報酬率呈現並標記非年化，避免短線極端外推失真。

**Multi-Level Cash Flow Decomposition (多層級現金流聚合與透視)**:
支援整戶總體 XIRR、單一標的含息 XIRR 與週期 XIRR（1M/3M/1Y/YTD/ALL），並提供深色玻璃擬態之明細診斷彈窗。

### IndexedDB 底層儲存與時光機快照體系 (IndexedDB & Time-Machine Snapshots) _(新增於 V5.0)_

**StockTrackerDB (原生 0 依賴 IndexedDB 儲存引擎)**:
以純原生 Promise 驅動封裝之瀏覽器結構化資料庫（版本 `v1`），建立 9 大 Object Stores（`trades`, `brokerAccounts`, `cashTransactions`, `loanRecords`, `historicalPrices`, `historicalFx`, `priceMetadata`, `snapshots`, `settings`）。徹底解除 5MB 容量上限與主執行緒同步阻塞。

**Non-Destructive Dual-Check Migration (無損平滑雙重保險遷移)**:
系統啟動時自動偵測遷移狀態；初次升級時自動將 `localStorage` 既有資料無損搬移至 IndexedDB，並保留原 `localStorage` 資料作為冷備份，達成 100% 零遺失風險。

**Time-Machine Snapshot & Restore (時光機全量快照與一鍵回滾)**:
在執行重大操作（CSV 批量覆蓋/合併、清空重置）前自動建立全量時間點快照（`SystemSnapshot`），保留最新 10 份自動輪替淘汰，支援手動命名、加鎖保護與一鍵覆寫還原。

**Full Database JSON Backup & Restore (全庫資料庫 JSON 匯出與匯入)**:
將 IndexedDB 全量資料庫以標準結構化 JSON 檔案形式完整導出或匯入還原，實現跨裝置、跨瀏覽器之冷備份遷移。

### 三層資金可用性與在途交割會計模型 (Tri-State Cash & In-Transit Accounting) _(新增於 V4.7)_

**Settled Cash (實質可用現金)**:
帳戶中已經實質交割入帳的資金總額（$\text{settlementStatus} = \text{'SETTLED'}$ 且 $\text{effectiveDate} \le \text{today}$），代表隨時可申請出金或提領之安全資金。

**Funds in Transit / Pending Settlement (在途資金)**:
處於交割週期中（台股 T+2、美股 T+1、未發放現金股息）但尚未完成銀行實質劃撥的款項。細分為「在途應收款 (Pending Receivables)」與「在途應付款 (Pending Payables)」。

**Trading Buying Power (即時交易購買力)**:
投資人當下可用於委託下單之最大額度。遵循券商風控：股票賣出當下立即釋放購買力，買進當下立即扣除購買力；未發放股利或電匯在途不提前計入購買力。

**Settlement Calendar & Lifecycle (交割日曆與生命週期)**:
提供混合雙軌模式：支援台美股避開週末自動推算預計交割日，並提供彈窗自訂覆寫與時序看板一鍵核銷。

### 持倉排序規範 (Holdings Sort Standard) _(新增於 V1.8)_

**Holdings Multi-Tier Sort (持倉雙階自然排序)**:
持倉清單展示嚴格遵循「台股優先、美股置底；同市場內依代碼字母數字升冪 (Natural Alphanumeric Sort)」之排序準則，確保如 `00403A`、`0050`、`00981A`、`2330`、`9927`、`VT` 之穩定清晰閱覽體驗。

### 持倉三態檢視與勝率戰績 (Position Views & Win Rate) _(新增於 V3.6)_

**PositionFilter (持倉三態過濾器)**:
包含 `'ACTIVE'`（持倉中）、`'CLOSED'`（已平倉）與 `'ALL'`（全部總覽）三種檢視維度。

**Closed Positions Summary & Win Rate (已平倉戰績與勝率統計)**:
針對持有股數已為 0 之標的，統計其歷史已實現總損益、累計入帳股利、勝率 % (獲利標的數 / 總清倉標的數)、賺賠比與代表性贏家/輸家標的。

**Re-entry Action (再次買入快速鍵)**:
針對歷史已平倉標的，提供一鍵預填代碼、名稱與市場之快速建倉通道。

### 股息摩擦稅負追蹤 (Dividend Friction & Withholding Tax) _(新增於 V3.7)_

**Second-Generation NHI Premium (台股二代健保補充保費)**:
單筆台股現金股利達 NT$ 20,000 元（含）以上就源扣繳之 2.11% 法定補充保費累計。

**US Dividend Withholding Tax (美股 30% IRS 預扣稅)**:
非美稅務居民持有美股標的配息由美國國稅局就源預扣之 30% 稅額累計（支援原幣 USD 與折合 TWD 雙軌展示）。

**Dynamic Friction Cards (市場感知動態摩擦看板)**:
設定工作區頂部發光看板依所選市場（TW/US/ALL）動態呈現對應之二代健保或美股預扣稅指標卡片。

### 全歷史資產淨值與時間序列 (Historical NAV & Time Series) _(新增於 V3.9)_

**Total Net Asset Value, Total NAV (總資產淨值)**:
$$\text{總資產淨值 (Total NAV)} = \sum \text{各標的持股市值} + \sum \text{現金帳戶餘額} - \sum \text{借貸負債餘額}$$
真實反映投資組合在扣除槓桿負債後的個人真實淨資產。

**Net Invested Capital, Cost Basis (累計投入本金基準)**:
$$\text{累計投入本金 (Cost Basis)} = \sum \text{外部入金} - \sum \text{外部出金}$$
或在無獨立現金帳本時，依歷史買入成本動態計算之本金階梯基準。

**Historical Price Forward-Fill (歷史行情向前補齊)**:
遇週末、國定假日、休市日或外部 API 短暫缺漏時，自動以「上一交易日已知收盤價」無縫填充，確保時間序列折線圖平滑不中斷。

**Incremental Price Sync (歷史日 K 增量同步)**:
僅比對本地快取中未收錄之日期區間發送歷史數據請求，大幅降低 API Rate Limit 調用並支援離線秒開。

**Max Drawdown, MDD (最大回撤) & ATH (歷史最高淨值)**:
衡量特定週期內資產淨值自峰值（All-Time High）拉回之最大跌幅百分比，作為投資風險控制之關鍵量化指標。

### 現金帳本、交割結算與股票質押風控 (Cash Ledger & Loan Leverage) _(新增於 V4.0)_

**Settlement Cycle (真實交割結算週期)**:
金融市場交易扣款與入帳的時間規則：

- 台股 (TW)：**T+2 交易日**（自動跳過週六與週日）。
- 美股 (US)：**T+1 交易日**（依美國 SEC 2024 年 5 月 28 日最新規則實施，自動跳過週末）。
系統支援 `⏳ 待交割 (Pending)` 與 `✅ 已交割 (Settled)` 雙狀態追蹤。

**Account Balance Reconciliation (真實現金餘額校正)**:
當歷史買進扣款使現金帳本餘額為負數時，透過使用者輸入交割戶現在的真實可用現金，系統自動回推差額 `diff = targetBalance - currentBalance`，自動補登一筆日期為最早交易日之 `DEPOSIT` 初始本金流水，使全站淨資產 (NAV) 與庫存市值精確對齊。

**Accrued Loan Interest (借貸累積應計利息)**:
質押借款自借款起日或上次繳息日起算之動態累計利息：
$$\text{計息天數 } D = \lfloor (\text{Today} - \text{LastInterestDate}) / 86,400,000 \rfloor$$
$$\text{應計利息} = \text{本金} \times \left( \frac{\text{年利率}}{365} \right) \times D$$
$$\text{預估月息} = \text{本金} \times \left( \frac{\text{年利率}}{12} \right)$$
$$\text{本利和應還款總額} = \text{本金} + \text{應計利息}$$

**Pledge Fees Breakdown (股票質押三大規費)**:
台灣證券商股票質押借款常見規費結構：

1. **Transfer Fee (撥券費)**：集保劃撥處理費，每檔股票預設 NT$ 100。
2. **Pledge Registry Fee (設質登記費)**：質權設定規費，預設 NT$ 100。
3. **Handling Fee (開辦/手續費)**：券商開辦或徵信管理費，預設 NT$ 0。
系統支援自動加總並於建立時一鍵在現金帳本扣除手續費。

**Market Scope Isolation (市場範疇隔離計算)**:
當全站切換至特定市場（如 `US 美股`）時，系統自動隔離資產、現金與借貸負債範疇。美股市場不計入台幣股票質押借款，確保美股借貸負債為 $0、LTV 為 0%、NAV 精準等於美股持股市值加美金現金。

### 現金收支全量類別與歷史交易單筆手動編輯 (Cash Ledger Categories & Trade Editing) _(新增於 V4.2)_

**Full Cash Flow Categories (現金收支全量 13 種分類)**:
支援包含外部入出金、活存利息、現金股息 (`DIVIDEND_PAYOUT`)、股票買進交割扣款 (`STOCK_BUY`)、股票賣出交割入帳 (`STOCK_SELL`)、減資退款 (`CAPITAL_RETURN`)、稅費扣除 (`TAX`)、借貸撥款 (`LOAN_DISBURSEMENT`) 與借貸還本 (`LOAN_REPAYMENT`)，並在提交時自動依據性質校正正負符號。

**US Dividend 30% Tax Auto-Withholding (美股股息 30% 預扣稅自動淨額對齊)**:
美股配息依美國稅法針對外國投資人扣除 30% 預扣稅。自動對齊交割款時，若交易未明列稅額，系統自動依 30% 折算淨額入帳，完美對齊嘉信理財 App 實質入帳金額與 DRIP 碎股自動再投資。

**Single Trade Record Manual Editing (歷史交易單筆手動編輯)**:
歷史交易帳本每筆明細均提供「✏️ 編輯」功能，開啟彈窗後自動回填所有欄位，保存後保持原 `id` 與 `createdAt` 更新，並即時連動刷新現金帳本與資產淨值 (NAV)。

### 實質已交割可用現金、同日金流雙向排序與質押規費整併 (Settled Cash & Loan Payoff Harmony) _(新增於 V4.3)_

**Settled Cash Balance vs. Pending Settlement (實質已交割可用現金 vs. 在途待交割款)**:

- **Settled Cash Balance (實質已交割可用現金)**：僅累計 `date <= today` 且 `settlementStatus !== 'PENDING'` 之款項，杜絕未來尚未發放之股息或尚未扣除之 T+2/T+1 款項虛增交割戶餘額。
- **Pending Settlement (在途待交割款)**：在帳戶卡片以黃色標籤清晰標註，並計算 `projectedBalance`（預計在途交割後淨餘額）。

**Bidirectional Same-Day Flow Sorting (同日金流雙向動態時間軸排序)**:

- 在「新 ➔ 舊 (DESC)」模式下：後發生的再投資買進交割扣款（較新）排在上方，先發生的股息入帳（較舊）排在下方。
- 在「舊 ➔ 新 (ASC)」模式下：先發生的股息入帳（較舊）排在上方，後發生的買進扣款（較新）排在下方。

**Unified Loan Payoff with Pledge Fees (質押還款總額含設質三大規費)**:
$$\text{當前應還款總金額} = \text{未還借款本金} + \text{當前應計利息} + \text{設質三大規費（撥券＋設質＋手續費）}$$
並將設質三大規費完整整併於黑色卡片內部，層次分明且防範規費重複加總。

### 銀行家捨入法、雙市場精度隔離與即時市價保底 (Banker's Rounding, Dual Market Precision & Price Fallback) _(新增於 V4.4 - V4.6)_

**Banker's Rounding (銀行家捨入法 / Round Half to Even / 奇進偶捨)**:
符合 IEEE 754 與美國證券會計 (US GAAP / Charles Schwab) 標準。當小數精確處於中間點 `.5` 時，向最接近的「偶數 (Even)」捨入（例如 $11.15 × 30% = $3.345 ➔ $3.34），徹底消除多筆交易累積之向上統計偏差。

**Dual Market Precision Model (台美雙市場會計精度隔離架構)**:

- **美股 (USD)**：全面套用 `bankersRound(val, 2)`，保留 2 位小數 (Cents)。
- **台股 (TWD)**：嚴格維持台灣集保/券商慣例之整數無條件捨去 (`Math.floor`)，兩大市場會計精度徹底隔離，互不干擾。

**Historical NAV Real-Time Price Fallback (歷史淨資產即時市價保底與自動日 K 補齊)**:
在歷史資產淨值折線圖中，若缺少歷史日 K 線資料，引擎自動優先以當前最新即時市價（如 VT $160.99）作為最新基準與 Fallback 補值，確保折線圖頂部的淨資產與獲利金額 100% 精準吻合庫存持股市值，並在切換至「資產成長」分頁時於背景平滑自動補齊歷史日 K。

### 多批次沖銷會計與稅務最佳化體系 (Lot-based Accounting & Tax-Loss Harvesting) _(新增於 V5.3)_

**Tax Lot (獨立買進批次)**:
每一次獨立買進股票所產生的批次記錄，包含買入日期、股數、單價與手續費成本基準。

**Accounting Method (沖銷會計方法)**:
決定當投資人部分賣出股票時，系統優先扣除哪一筆買進批次以計算已實現損益與稅負的演算法規則。

- **MOVING_AVERAGE (移動加權平均法)**：台灣券商預設模式，將所有在庫批次成本池化為單一平均每股成本。
- **FIFO (先進先出法)**：優先賣出「買進日期最早」的批次。美國 IRS 官方預設報稅標準。
- **LIFO (後進先出法)**：優先賣出「買進日期最新」的批次。在通膨與上漲行情中延後舊部位之資本利得稅。
- **HIFO (最高成本先出法)**：優先賣出「每股成本最高」的批次。為 Tax-Loss Harvesting (節稅收割) 首選策略。
- **SPECIFIC_LOT (指定批次沖銷)**：允許投資人手動指定沖銷批次與股數。

**Tax-Loss Harvesting (稅務虧損收割 / 節稅沖銷)**:
藉由主動賣出處於帳面虧損（或高成本）的批次來實現資本損失，用以抵扣同年度其他投資獲利，合法減少應繳資本利得稅。

**Long-Term vs. Short-Term Capital Gain (長短期資本利得判定)**:
自買進成交日至賣出成交日自然日天數 $\ge 365$ 天判定為長期持有（享有優惠稅率）；$< 365$ 天判定為短期持有。

**Weighted Average Holding Days (移動平均法加權平均持有天數)**:
在移動平均法下，依賣出當下在庫在席所有買進批次的剩餘股數比例加權計算出的平均持有天數，並作為長短期資本利得判定的標準依據。

**Residual Balance Deduction (浮點數剩餘差額扣除法)**:
在對在庫多批次依比例扣減股數時，對最後一筆批次採用剩餘差額扣除，確保總扣除股數精確守恆，徹底杜絕 IEEE 754 浮點累積漂移與碎股殘留。

---

### 量化風控、總曝險與質押壓力測試 (Quantitative Risk, Leverage & Margin Stress) _(新增於 V5.4)_

**Gross Exposure (總資產曝險額)**:
當前所有持有股票與證券資產的市場總現值，代表暴露在市場價格波動下的總資本規模。

**Net Asset Value, NAV (帳戶淨資產)**:
總資產（股票現值 + 現金餘額 + 應收在途款）扣除總負債（質押借款 + 融資負債 + 應付在途款）後之真實投資淨身家。

**Net Leverage Ratio (淨槓桿率)**:
計算公式為 `(總股票市值 - 可用現金) / 淨資產 ### Storage Inspector 快取統計指標解構與字典計數對齊 (Storage Inspector Reconciliation) _(新增於 V6.9.3)_

- **Corporate Action Cache Symbol Extraction & Event Flattening (公司行動快取標的提取與事件展平)**:
  - 解析 `STOCK_TRACKER_CA_CACHE_V1` 實體快取時，提取所有 symbol 鍵以計算真實涵蓋標的數（61 檔），並展平所有事件計算真實總筆數（183 筆），徹底消除 `0 檔 (61 筆)` 之結構性解析錯誤。
- **USD/TWD Historical FX Rate Points Accumulation (美元/台幣單一貨幣對歷史外匯數據點累加)**:
  - 將以日期為 Key 映射之歷史匯率結構正確識別為 `1 對 (USD/TWD)` 幣別對，並將總歷史天數正確累加為 `historicalFxDataPoints`（4,529 點），解決 `4529 對 (0 點)` 之顯示倒錯。
- **Stock Dictionary Cache Total Count Alignment (股票字典庫總收錄檔數全口徑對齊)**:
  - 在 `MarketCacheStats` 中新增 `stockDictionaryTotalCount`，快取檢視器卡片呈現包含內建官方與自訂同步增量在內之全量標的數（3,350 檔），與管理面板保持一致。與 SSOT 股息行事曆 (Ex-Date vs Pay-Date Temporal Separation & SSOT Dividend Calendar) _(新增於 V6.1.0)_

**Ex-Date vs Pay-Date Temporal Separation (除息日 vs 入帳發放日時序徹底分離)**:

- **除息基準日 ($Ex\text{-}Date$)**：股票除息跳水與應收股息債權成立之日。用於補償持倉未實現損益之除息假性虧損，但不計入可用現金。
- **發放入帳日 ($Pay\text{-}Date$)**：現金實質匯入交割戶之日。當且僅當 $\text{today} \ge \text{payDate}$ 時，才轉入已結算歷史明細並計入可用現金。

**SSOT Dividend Calendar & Linear Lifecycle (官方單一真實來源與線性生命週期)**:

- 官方公司行動日曆為唯一事實來源，依線性生命週期自動推進：
  - $\text{today} < \text{exDate}$ ➔ 📢 `UPCOMING_EX` (即將除息)
  - $\text{exDate} \le \text{today} < \text{payDate}$ ➔ ⚡ `PENDING_PAYMENT` (除息待入帳 / 平滑假性虧損)
  - $\text{today} \ge \text{payDate}$ ➔ ✅ `SETTLED` (已實質落袋)
- 徹底消除手動帳本舊日期對官方除息行事曆的交錯干擾與防重複誤殺。

**Corporate Action Adjusted Ex-Date Holdings (除息日在籍股數公司行動回溯)**:

- 依證券法規以除息日前一日收盤在籍持股為準：$\text{sharesHeld} = \text{getHoldingsAsOfDate}(trades, \text{prevDay}, symbol)$。
- 完整回溯累加所有歷史買賣、除權股票股利 (`STOCK_DIVIDEND`)、股票分割 (`STOCK_SPLIT`)、現金減資換發 (`CAPITAL_REDUCTION`) 與現增認購，杜絕除權配股補正後的股數缺損。

### 跨模組全域一致性與交叉核銷體系 (Cross-Module Ledger-Dividend-Portfolio Reconciliation) _(新增於 V6.3.0)_

- **融資自備款會計守恆 (Margin Buy 40% Down Payment)**：`MARGIN_BUY` 在現金帳本嚴格依 40% 自備款加手續費扣除，股票市值 100% 入資產，60% 融資金額入借貸負債，全週期 NAV 精確守恆。
- **除息在籍資格嚴格判定 (Strict Ex-Date Eligibility)**：移除除息日前持股為 0 時 fallback 至現有持股的漏洞，杜絕除息日後才買進者冒領股利。
- **全域 NAV 在途與應收守恆 (NAV Full Timeline In-Transit Smoothing)**：NAV 納入 $T\sim T+2$ 交易在途淨額與 $T_{ex} \sim T_{pay}$ 待入帳應收股息，徹底消除除權息旺季與交割時間差的淨值斷層。
- **XIRR 自適應 Mode B 探針 (Adaptive Mode B for Pure Trade History)**：無手動出入金時自適應以歷史交易實質投入成本求解年化 XIRR。
- **質押擔保品在庫動態限制 (Collateral Effective Shares Guard)**：以在庫實際持股數限制質押擔保品市值，賣出股票時擔保品自動核銷並即時觸發斷頭追繳警示。
- **減資 0 元成本保底 (Capital Reduction Zero-Cost Floor)**：現金減資超額退款時每股成本維持 $\ge 0$，未實現損益率永不發生正負號反轉。
- **台股 10 元跨行匯費內扣 (10 TWD Interbank Wire Fee)**：台股應收股息試算精確扣除 10 元跨行匯費與 2.11% 二代健保，與交割存摺 100% 吻合至個位數。

### 智慧掃描公司行動除息發放雙日期注入與在途隔離體系 (Smart Scan Dual-Date Injection & In-Transit Ledger Isolation) _(新增於 V6.4.0)_

- **Dual-Date Corporate Action Model (除權息雙日期模型)**：
  - `ScannedCorporateAction` 與 `RawCorporateEvent` 擴充 `payDate?: string`，完整承載「除息基準日 (`exDate`)」與「預估入帳發放日 (`payDate`)」。
  - 優先引用官方公告行事曆（2330、2886、00878、00923、9927 等），全市場動態掃描自動以交割週期精確估算（台股 +28 日、美股 +21 日）。
- **Ex-Date Stock Baseline Invariance (除息日在庫持股基準恆定性)**：
  - 嚴格以除息日前一日（$Ex\text{-}Date - 1\text{ day}$）收盤在籍持股計算應配股數與現金股息，除息日後的買賣交易完全不干擾配息權益計算。
- **Auto-Apply Dual-Date Injection (自動補登雙日期完整寫入)**：
  - 在 `CorporateActionScannerModal` 套用補登時，自動將 `exDate` 與 `payDate` 注入 `TradeRecord`，並在交易備註清晰標明入帳預估日。
- **In-Transit Ledger Isolation (現金帳本在途隔離與自動交割流轉)**：
  - 現金帳本自動交割同步以 `trade.payDate` 為唯一交割日，未到期款項標記為 `PENDING` 在途（不提前虛增可用現金餘額），發放日當天自動轉為 `SETTLED`。

### 本機持久化公司行動資料庫與多源交叉增量同步管線 (Local Corporate Actions DB & Multi-Tier Pipeline) _(新增於 V6.5.0)_

- **Local Corporate Actions DB (`corporateActions` Store)**：
  - 於 IndexedDB `StockTrackerDB` 建立專屬 Store，以 `${symbol}-${type}-${date}` 為主鍵，支援本機離線讀取與差異化增量 Upsert。
- **Three-Tier Multi-Source Pipeline (三層多源交叉驗證管線)**：
  - **Tier 1 (內建官方重大基準庫 SSOT)**：內建 9927 減資、2330、2886、00878、00923 等重大行動，保證 100% 離線可用。
  - **Tier 2 (臺灣官方 OpenAPI - 免 Key)**：串接 TWSE `TWT48U_ALL`（除權息預告）、`TWTAVU`/`TWTB4U`（減資恢復買賣）與 TPEx 官方端點。
  - **Tier 3 (深度歷史回填 - 選填免費 Key)**：在設定頁支援填入 **FinMind Token**（免費申請，每日 600 次額度），以 200ms 受控節流背景回填台股過去 10 年歷史減資與配息；美股支援選填 FMP / Finnhub Key 或 Yahoo 備援。
- **Sequential Capital Reduction Deducting Guarantee (減資時序前置扣減保證)**：
  - 歷史現金減資換發（`CAPITAL_REDUCTION`）在計算任何未來除息日前，強制按時序前置扣除縮減股數，杜絕以減資前舊股數計算配息造成虛胖高估。

### 本地數據與儲存空間總覽看板 (Local Storage Inspector & Data Transparency Hub) _(新增於 V6.6.0)_

- **Local Storage Inspector (本地數據與儲存總覽看板)**:
  - 於「系統設定」工作區提供完全透明的客戶端資料庫與快取檢測中心，即時呈現各資料表（ObjectStore）筆數、資料點、時間跨度與使用佔比。
- **Web Storage Quota & Health (儲存配額與引擎健康度)**:
  - 調用瀏覽器原生 `navigator.storage.estimate()` 動態取得已使用空間（Bytes/MB）、配額上限（Quota）與使用率百分比，並提供 IndexedDB (`StockTrackerDB v1`) 與 LocalStorage 正常運行狀態指示燈。
- **Tiered Asset Protection & Shield (階梯式分級資產保護與護盾)**:
  - **核心個人資產 (`trades`, `brokerAccounts`, `cashTransactions`, `loanRecords`)**：受到 `AUTO_BEFORE_RESET` 快照與確認機制保護，不可隨意抹除。
  - **市場行情快取 (`historicalPrices`, `historicalFx`, `priceMetadata`, `corporateActions`)**：支援單獨一鍵細粒度安全清空與立即重新拉取，絕不污染或誤傷任何個人帳務資料。
- **100% Client-Side Local-First Privacy (100% 本地離線隱私保證)**:
  - 明確宣告並保證所有財務紀錄、券商帳戶與 API 金鑰 100% 儲存在使用者本地瀏覽器環境，絕不傳輸至任何第三方私有伺服器。

### 在途資金交割時序排程單行條列化與分組小計 (Settlement Timeline Single-Row Layout & Group Subtotals) _(新增於 V6.7.0)_

- **Single-Row Settlement Item Layout (單行條列式交割項目排版)**:
  - 徹底取代多欄自適應 CSS Grid 佈局，將時序看板項目改為垂直單行排列（`flex-direction: column`），每筆項目完整橫向展開，徹底消除卡片寬度受壓導致的字元直立斷裂問題。
- **Multi-Dimensional Status Capsules (多維度時序與類別膠囊標籤)**:
  - **時序倒數膠囊**：依 `daysUntilSettlement` 標記 `今日到期`、`明日到期`、`N 天後`、`逾期 N 天`，輔以顏色語意。
  - **金流類別徽章**：依交易類型標記 `股票買進`（紅底）、`股票賣出`（綠底）、`現金股息`（綠底）、`利息收入`（藍底）、`資金存提` 等。
- **Timeline Group Subtotals (時序分組淨現金流小計)**:
  - 於各時序區塊（🔴 逾期 / ⚡ 今日 / 📅 明日 / 🗓️ 本週 / 🔮 未來）標題即時計算展示分組預估淨現金流（`小計: +NT$ ...`），便利快速評估短期資金缺口。

### 配股配息二代健保合併計算與時間軸分離架構 (Stock & Cash Dividend NHI Consolidation & Temporal Separation) _(新增於 V6.8.0)_

- **NHI Consolidation & Auto-Offset Engine (二代健保合併試算與代扣引擎)**:
  - 依台灣《健保補充保費辦法》，同一除權除息案之「現金股利毛額」與「股票股利面額（股數 $\times 10$ 元）」依法合併試算。單次給付達 NT$ 20,000 元課 2.11% 補充保費，並強制全額由現金股利代扣（永豐金 31,000 股配息 1.1 + 配股 0.2 ➔ 所得 NT$ 40,300、健保代扣 NT$ 850、實收現金 NT$ 33,250）。
- **Receivable Stock Smoothing (待入帳配股與持倉損益平滑)**:
  - 於除權息日 (Ex-Date) 至發放日期間，持倉平滑損益自動納入「待入帳配股市值（$\text{股數} \times \text{即時市價}$）」與「應收現金」，徹底消除除權空窗期之損益假摔。
- **Three-Stage Temporal Separation (三階段時間軸分離入帳)**:
  - `DIVIDEND` 於現金發放日（Cash Pay Date）入帳並連動現金帳戶流入；`STOCK_DIVIDEND` 於新股上市發放日（Stock Pay Date）正式計入在庫可賣股數。

### 智慧掃描公司行動精準度、二代健保合併扣繳與現金帳本實收連動 (Smart Scan Accuracy & NHI Ledger Sync) _(新增於 V6.9.0)_

- **Unrestricted Stock Dividend Scanning (解除配股過濾與除權精準捕獲)**:
  - 徹底移除線上 API 對 2890 永豐金等個股之硬編碼過濾，將 `isAlreadyRecorded` 改為精確比對行動類型與除權基準日（相差 $\le 7$ 天），確保除權股票股利 100% 納入待補登清單。
- **Consolidated NHI Tax Auto-Deduction in Smart Scan (智慧補登二代健保自動扣除與稅費存入)**:
  - 智慧掃描在產生待補登股息時，自動執行 `calculateConsolidatedTwNhiTax` 試算現金股利與配股面額合併二代健保，將扣繳金額精確記錄於 `tax` 欄位，實收金額存入 `cashAmount`。
- **Net Cash Payout Priority in Cash Ledger (現金帳本實收金額優先連動)**:
  - 現金帳本自動流水產生引擎優先以 `trade.cashAmount`（若已定義且 $>0$）或 `gross - tax` 入帳，確保現金帳本 100% 反映扣除二代健保補充保費後的實收資金（如永豐金入帳 +NT$ 33,250），杜絕資金虛增。
- **Sequential Capital Reduction Deducting Guarantee (減資時序前置扣減與在庫恆等性)**:
  - 現金減資（如 9927 泰銘 28.28% 減資）與後續買賣交易在除息日前依時序精確計算，基準日持股精確反映減資後與後續買進之真實庫存（10,000 股），發放日與退款金額精確對齊官方基準。

### 智慧掃描真實持股對齊、強制重掃狀態重置與精準配息比對 (Smart Scan Real Holding & Rescan Precision) _(新增於 V6.9.1)_

- **Real Holdings Alignment & Reduction Pre-Deduction Exclusion (真實持股基準日對齊與未入帳減資預扣排除)**:
  - 智慧掃描公司行動的基準日持股數（`sharesHeldOnDate`）嚴格依據使用者帳本真實歷史交易（`trades`）在 `exDate - 1`（Last Cum-Date）之收盤在籍股數計算。
  - 虛擬時序引擎僅對實質增加股數之除權配股（`STOCK_DIVIDEND`）與股票分割（`STOCK_SPLIT`）動態累加股數；徹底廢除對未入帳歷史減資（`CAPITAL_REDUCTION`）的預扣，杜絕 9927 泰銘等標的除息持股被誤縮為 7,972 股之失真。
- **Rescan Progress Reset & IndexedDB Cache Penetration (重掃進度條即時重置與 IndexedDB 快取穿透)**:
  - 點擊「強制清除快取重掃」時，立即中斷前次任務並將 `progress` 重設為 `{ current: 0, status: 'scanning' }`，並透過微任務排程刷新 React 載入動畫。
  - 當 `forceRefresh === true` 時，引擎強制跳過 IndexedDB 本機快取讀取，向線上金融端點發起全新連線並覆寫更新本機快取。
- **High-Precision Cash Dividend Matching (現金股利高精準比對與單季刪除補登)**:
  - 取消粗暴的 60 天同類型模糊判定，改為比對 `exDate`/`payDate`，或在 45 天內同時驗證每股配息單價與總金額。手動刪除特定季配息後，重掃 100% 能精確識別為「✨ 待補登」。
- **Statutory Ex-Dividend Date Trading Exclusion (證券法規除息日買進排除)**:
  - 嚴格遵守證券交易法規：除息日（Ex-Date）當天買進之部位不享有該次配息（股數為 0），避免產生重複獲利 (Double Dip) 財務計算錯誤。

### Storage Inspector 快取統計指標解構與字典計數對齊 (Storage Inspector Reconciliation) _(新增於 V6.9.3)_

**Risk Alert Status & Badge (盤中 5 大風控觸價狀態)**:
由 `evaluateRiskStatus(currentPrice, stopLossPrice, takeProfitPrice)` 動態判定之持股狀態：

- `STOP_LOSS_TRIGGERED`: 🚨 觸及停損 (現價跌破預設停損線，紅底呼吸閃爍)
- `TAKE_PROFIT_TRIGGERED`: 🎯 達標停利 (現價達到或超越目標價，綠底徽章)
- `NEAR_STOP_LOSS`: ⚠️ 逼近停損 (現價距離停損價 $\le 3\%$ 警戒緩衝區，橘黃底)
- `NEAR_TAKE_PROFIT`: 💡 逼近停利 (現價距離停利價 $\le 3\%$ 達標緩衝區，青藍底)
- `NORMAL`: 正常持倉

**Offline Benchmark Data Engine (100% 離線本地大盤基準數據庫)**:
內建台股 0050.TW 與美股 SPY 歷史日 K 收盤價常數庫 (`benchmarkConstants.ts`)，透過時間序列向前填充插值 (Forward-fill) 演算法與自身投資組合日期對齊，支援 100% 歸一化成長曲線對照與 50/50 股債平衡基準。零外部 API 依賴，確保金融隱私與秒開體驗。

**Jensen's Alpha (詹森阿爾法超額報酬)**:
衡量投資組合承擔市場 Beta 風險後，超越資本資產定價模型 (CAPM) 預期收益之超額年化報酬率：
$$\alpha = R_{p,\text{ann}} - [R_f + \beta (R_{b,\text{ann}} - R_f)]$$
其中無風險利率 $R_f = 1.5\%$。

**Beta & Correlation (貝塔係數與相關係數)**:
衡量投資組合相對於大盤基準波動敏感度之指標：
$$\beta = \frac{\text{Cov}(r_p, r_b)}{\text{Var}(r_b)}, \quad r = \frac{\text{Cov}(r_p, r_b)}{\sigma_p \sigma_b}$$

- [ADR-0041: V5.7.0 交易計畫紀律檢討、盤中風控觸價警示與大盤量化基準對比](docs/adr/0041-trade-discipline-risk-alerts-and-quant-benchmark.md)
- [ADR-0042: V5.7.1 當日異動事件置頂常駐與量化指標混合智能常駐](docs/adr/0042-permanent-quant-dashboard-and-event-layout.md)
- [ADR-0043: V5.7.2 機構級量化風控指標卡片雙層懸浮診斷與動態即時解讀系統](docs/adr/0043-quant-metrics-interactive-diagnosis-and-tooltips.md)
- [ADR-0044: V5.7.3 全專案「慣用紅綠漲跌」色彩模式統一與 CSS 變數體系全面連動](docs/adr/0044-color-theme-mode-unification-and-full-project-css-sync.md)
- [ADR-0045: V5.7.4 淨槓桿零負債現貨保護機制與被動收入各項利息獨立膠囊展示](docs/adr/0045-risk-leverage-zero-debt-fix-and-passive-income-badges.md)
- [ADR-0046: V5.8.0 零負債槓桿歸零、利息膠囊券商聚合與預扣稅分離、流水帳股息雙向同步全域連動](docs/adr/0046-zero-debt-leverage-zeroing-and-bidirectional-cash-trade-sync.md)
- [ADR-0047: V5.9.0 嘉信理財對帳單像素級對齊、利息智能正規化與美股股息毛額雙筆記帳架構](docs/adr/0047-schwab-drip-reconciliation-smart-interest-normalization-and-gross-dividend.md)
- [ADR-0048: V6.0.0 官方台美股標的字典庫與智能代碼/名稱模糊搜尋引擎](docs/adr/0048-official-stock-dictionary-and-smart-autocomplete.md)
- [ADR-0049: V6.1.0 除息空窗期真實損益平滑補償、專屬股息紀錄視圖與外幣匯率損益獨立揭露系統](docs/adr/0049-ex-dividend-smoothing-and-dividend-log-architecture.md)
- [ADR-0050: V6.2.0 除息日與發放日時間軸分離入帳與 SSOT 除權息行事曆](docs/adr/0050-ex-date-pay-date-temporal-separation-and-ssot-dividend-calendar.md)
- [ADR-0051: V6.3.0 跨模組股息帳本與持股稽核對帳系統](docs/adr/0051-cross-module-ledger-dividend-portfolio-audit-and-reconciliation.md)
- [ADR-0052: V6.4.0 智慧掃描除息與發放日對齊及待入帳股息行事曆](docs/adr/0052-smart-scan-dividend-ex-date-pay-date-alignment-and-pending-ledger.md)
- [ADR-0053: V6.5.0 官方公司行動資料庫與減資發放日對齊流水線](docs/adr/0053-official-corporate-action-db-and-capital-reduction-pipeline.md)
- [ADR-0054: V6.6.0 LocalStorage 快取檢視器與資料透明度中心](docs/adr/0054-local-storage-inspector-and-data-transparency-hub.md)
- [ADR-0055: V6.7.0 交割時序排程單行緊湊佈局與時序分組小計](docs/adr/0055-settlement-timeline-single-row-layout-and-group-subtotals.md)
- [ADR-0056: V6.8.0 股票與現金股利二代健保合併扣繳與三階段時間軸分離入帳](docs/adr/0056-stock-cash-dividend-nhi-consolidation-and-temporal-separation.md)
- [ADR-0057: V6.9.0 智慧掃描公司行動精準度、二代健保合併扣繳與現金帳本實收連動](docs/adr/0057-smart-scan-corporate-action-accuracy-and-nhi-ledger-sync.md)
- [ADR-0058: V6.9.1 智慧掃描真實持股對齊、強制重掃狀態重置與精準配息比對](docs/adr/0058-smart-scan-real-holding-alignment-and-rescan-precision.md)
- [ADR-0059: V6.9.2 快取檢視器雙軌彈性適配與 0 筆計數顯示修復](docs/adr/0059-local-storage-inspector-dual-track-resilience-and-zero-count-fix.md)
- [ADR-0060: V6.9.3 Storage Inspector 快取統計指標解構與字典計數對齊](docs/adr/0060-storage-inspector-stat-mapping-and-dictionary-count-fix.md)
- [ADR-0061: V6.9.4 減資多源去重、虛擬時序動態扣減與交易帳本股息淨額對齊](docs/adr/0061-capital-reduction-deduplication-and-virtual-timeline-accuracy.md)
- [ADR-0062: V6.9.5 全域借款負債納入應計利息與規費及一鍵結清本利和](docs/adr/0062-total-debt-payoff-accrued-interest-and-fees-settlement.md)

### 嘉信理財對帳單像素級對齊與雙筆記帳架構 (Schwab Statement Pixel-Perfect Alignment & Dual-Entry Architecture) _(新增於 V5.9.0)_

**Dual-Entry Dividend & Tax Flow (美股股息毛額與預扣稅雙筆記帳)**:
美股現金股息入帳流水一律採用「稅前毛額 (Gross)」，精準還原嘉信理財官方 `DOI（毛股息入帳）` + `JRN（30% 預扣稅扣除）` 的標準金流模型，徹底消除毛淨額混淆與重複扣稅風險。

**Smart Interest Note Normalization (利息備註智能正規化)**:
升級 `normalizeInterestName`，全面支援中文全形逗號 `，`、半形逗號 `,`、冒號 `：`、各類破折號與日期區間正則過濾，確保跨月份同券商利息 100% 合併為單一膠囊。

**Auto-Reconciliation Engine (冪等式實績自動校正模組)**:
在系統初始化層自動對齊歷史 SGOV 買賣金額與 VT 股息發放日/金額，自動消除手動出金校正流水，達成交割戶現金餘額 `$224.79 USD` 的 100% 吻合。

### 零負債槓桿歸零、利息聚合與雙向同步 (Zero-Debt Leverage Zeroing, Broker Interest Aggregation & Bidirectional Sync) _(新增於 V5.8.0)_

**Zero-Debt Leverage Zeroing (零負債槓桿率歸零 0.00x)**:
當帳戶無任何借貸/質押負債（`totalDebtTWD === 0`）時，無論現金為正或負，淨槓桿率與總槓桿率一律評定為 `0.00x`，徽章顯示「穩健無槓桿 (≤1.0x)」，徹底消除現貨投資人對 `0.97x` 的誤解。只有在帳戶存在實質借款負債時才進行金融槓桿計算。

**Broker-level Interest Aggregation & Tax Separation (利息依券商聚合與預扣稅分離)**:
透過 `normalizeInterestName` 智能去除月份與日期區間備註（例如 `(9/29-10/29)`），將同一券商帳戶之多筆利息合併為單一膠囊（例如 `💵 嘉信理財-現金利息 +$1.00 USD`）。同時將預扣稅清晰分離為「美股股息預扣」與「現金利息預扣」兩顆獨立膠囊。

**Bidirectional Cash-Trade Sync (現金流水帳 ➔ Trade 雙向同步)**:
在現金流水帳中直接 ✏️ 編輯自動連動之股息紀錄時，系統自動雙向回寫 `Trade` 原始紀錄，自動觸發 React 全域資料流即時重算總淨值 (NAV)、現金水位、被動收益卡片主數字與未實現損益。

### 淨槓桿零負債現貨保護與多維利息被動收入 (Zero-Debt Spot Protection & Multi-Interest Badges) _(新增於 V5.7.4)_

**Zero-Debt Spot Protection (零負債現貨保護機制)**:
當帳戶無任何借貸/質押負債（`loans` 總額為 0）時，即使因未在現金帳本補登入金流水導致現金暫時為負數，系統自動判定為自有資金現貨持有，淨槓桿固定輸出為 `1.00x` 並評定為 `穩健無槓桿 (CONSERVATIVE)`，徹底杜絕因負 NAV 誤判為 `99.99x 極度危險` 的邊界 Bug。

**Multi-Interest Badges Aggregation (各項利息收入獨立膠囊展示)**:
由 `aggregateInterestIncomeDetails(cashTransactions, market, fxRate)` 提供聚合能力，從現金帳本中提取 `INTEREST_INCOME` / `INTEREST`，依項目備註（如活存利息、借券收益、美債息）與幣別分組統計。在 SummaryCards 被動收入卡片底部以獨立 Cyan 色調膠囊（`💵 {name} +{symbol}{amount} {currency}`）個別展示，與減資退款、二代健保、美股預扣 30% 膠囊和諧分立呈現。

### 量化指標雙層懸浮診斷與動態解讀系統 (Quant Metrics Dynamic Diagnosis & Dual-Layer Tooltips) _(新增於 V5.7.2)_

**Dual-Layer Diagnosis Tooltip (雙層量化診斷懸浮氣泡)**:

- **上層（金融原理層）**：呈現指標完整全名、英文全稱、CAPM/統計金融定義、計算公式與基準常數說明（如無風險利率 1.5%）。
- **下層（動態即時診斷層）**：依據當前數值動態計算健康度評級 Badge（帶專屬色彩）、專業量化機構語氣診斷語句與 💡 具體操作策略建議。

**Metric Health Levels & Classification (5 大量化指標評級矩陣)**:

- **Alpha (詹森阿爾法)**：`🌟 卓越超額` ($\ge 5\%$)、`🟢 穩健超額` ($0 \sim 5\%$)、`🟡 略遜大盤` ($-5 \sim 0\%$)、`🔴 落後大盤` ($< -5\%$)。
- **Beta (貝塔係數)**：`🛡️ 防禦獨立型` ($< 0.5$)、`🟢 低度聯動` ($0.5 \sim 0.8$)、`🔵 大盤同步` ($0.8 \sim 1.2$)、`⚡ 敏銳進攻型` ($> 1.2$)。
- **Sharpe (夏普值)**：`🌟 極致卓越` ($\ge 2.0$)、`🟢 優良穩健` ($1.0 \sim 2.0$)、`🟡 回報偏弱` ($0.0 \sim 1.0$)、`🔴 需留意` ($< 0$)。
- **MDD (最大回撤)**：`🛡️ 風控極佳` ($\le 10\%$)、`🟡 正常回撤` ($10 \sim 20\%$)、`🟠 波動偏高` ($20 \sim 35\%$)、`🔴 風險警示` ($> 35\%$)。
- **Volatility (年化波動度)**：`🛡️ 低波防守` ($< 10\%$)、`🟢 中等平穩` ($10 \sim 20\%$)、`🟠 高波成長` ($20 \sim 35\%$)、`⚡ 極高波動` ($> 35\%$)。

### 官方股票名稱字典庫與智慧自動補齊系統 (Official Stock Dictionary & Smart Autocomplete System) _(新增於 V6.0.0)_

**Stock Dictionary Seed Data (全量靜態種子資料庫)**:

- **🇹🇼 台股官方清單**：收錄臺灣證券交易所 (TWSE) 上市股票、ETF、創新板及櫃買中心 (TPEx) 上櫃/興櫃標的代碼與繁體中文簡稱（如 `2330` ➔ `台積電`, `0050` ➔ `元大台灣50`, `6547` ➔ `高端疫苗` 等 2,000+ 檔）。
- **🇺🇸 美股精選繁中**：收錄 S&P 500、Nasdaq 100 指數成分股及主流 ETF 繁體中文簡稱（如 `NVDA` ➔ `輝達`, `AAPL` ➔ `蘋果`, `VOO` ➔ `Vanguard標普500 ETF`, `VT` ➔ `Vanguard全世界股票ETF` 等 500+ 檔）。

**Two-Way Smart Autocomplete (雙向智慧搜尋與表單自動代入)**:

- 在 `TradeModal` 標的代碼輸入框輸入代碼（如 `2330`、`NVDA`）或中文名稱關鍵字（如 `台積`、`蘋果`）時，即時於下拉清單檢索並展示候選標的。
- 精確命中代碼時自動帶入繁體中文官方名稱，同時尊重使用者手動修改與自訂名稱持久化。

**Global Name Resolution (全域一致名稱解析)**:

- 核心函式 `resolveOfficialSecurityName(symbol, fallbackName)` 整合自訂快取、靜態字典與 fallback 機制，在庫存列表、歷史紀錄、資產樹狀圖 (Treemap)、報表及 CSV 匯入全站一致呈現繁體中文官方名稱。

**TWSE / TPEx Open API Sync (官方 OpenAPI 一鍵同步)**:

- 串接臺灣證券交易所與櫃買中心官方 Open Data OpenAPI，於設定頁提供「一鍵同步官方最新清單」功能，並持久化快取至本地 IndexedDB / LocalStorage。

### 除息日與入帳發放日時序徹底分離與 SSOT 股息行事曆 (Ex-Date vs Pay-Date Temporal Separation & SSOT Dividend Calendar) _(新增於 V6.1.0)_

**Ex-Date vs Pay-Date Temporal Separation (除息日 vs 入帳發放日時序徹底分離)**:

- **除息基準日 ($Ex\text{-}Date$)**：股票除息跳水與應收股息債權成立之日。用於補償持倉未實現損益之除息假性虧損，但不計入可用現金。
- **發放入帳日 ($Pay\text{-}Date$)**：現金實質匯入交割戶之日。當且僅當 $\text{today} \ge \text{payDate}$ 時，才轉入已結算歷史明細並計入可用現金。

**SSOT Dividend Calendar & Linear Lifecycle (官方單一真實來源與線性生命週期)**:

- 官方公司行動日曆為唯一事實來源，依線性生命週期自動推進：
  - $\text{today} < \text{exDate}$ ➔ 📢 `UPCOMING_EX` (即將除息)
  - $\text{exDate} \le \text{today} < \text{payDate}$ ➔ ⚡ `PENDING_PAYMENT` (除息待入帳 / 平滑假性虧損)
  - $\text{today} \ge \text{payDate}$ ➔ ✅ `SETTLED` (已實質落袋)
- 徹底消除手動帳本舊日期對官方除息行事曆的交錯干擾與防重複誤殺。

**Corporate Action Adjusted Ex-Date Holdings (除息日在籍股數公司行動回溯)**:

- 依證券法規以除息日前一日收盤在籍持股為準：$\text{sharesHeld} = \text{getHoldingsAsOfDate}(trades, \text{prevDay}, symbol)$。
- 完整回溯累加所有歷史買賣、除權股票股利 (`STOCK_DIVIDEND`)、股票分割 (`STOCK_SPLIT`)、現金減資換發 (`CAPITAL_REDUCTION`) 與現增認購，杜絕除權配股補正後的股數缺損。

### 跨模組全域一致性與交叉核銷體系 (Cross-Module Ledger-Dividend-Portfolio Reconciliation) _(新增於 V6.3.0)_

- **融資自備款會計守恆 (Margin Buy 40% Down Payment)**：`MARGIN_BUY` 在現金帳本嚴格依 40% 自備款加手續費扣除，股票市值 100% 入資產，60% 融資金額入借貸負債，全週期 NAV 精確守恆。
- **除息在籍資格嚴格判定 (Strict Ex-Date Eligibility)**：移除除息日前持股為 0 時 fallback 至現有持股的漏洞，杜絕除息日後才買進者冒領股利。
- **全域 NAV 在途與應收守恆 (NAV Full Timeline In-Transit Smoothing)**：NAV 納入 $T\sim T+2$ 交易在途淨額與 $T_{ex} \sim T_{pay}$ 待入帳應收股息，徹底消除除權息旺季與交割時間差的淨值斷層。
- **XIRR 自適應 Mode B 探針 (Adaptive Mode B for Pure Trade History)**：無手動出入金時自適應以歷史交易實質投入成本求解年化 XIRR。
- **質押擔保品在庫動態限制 (Collateral Effective Shares Guard)**：以在庫實際持股數限制質押擔保品市值，賣出股票時擔保品自動核銷並即時觸發斷頭追繳警示。
- **減資 0 元成本保底 (Capital Reduction Zero-Cost Floor)**：現金減資超額退款時每股成本維持 $\ge 0$，未實現損益率永不發生正負號反轉。
- **台股 10 元跨行匯費內扣 (10 TWD Interbank Wire Fee)**：台股應收股息試算精確扣除 10 元跨行匯費與 2.11% 二代健保，與交割存摺 100% 吻合至個位數。

### 智慧掃描公司行動除息發放雙日期注入與在途隔離體系 (Smart Scan Dual-Date Injection & In-Transit Ledger Isolation) _(新增於 V6.4.0)_

- **Dual-Date Corporate Action Model (除權息雙日期模型)**：
  - `ScannedCorporateAction` 與 `RawCorporateEvent` 擴充 `payDate?: string`，完整承載「除息基準日 (`exDate`)」與「預估入帳發放日 (`payDate`)」。
  - 優先引用官方公告行事曆（2330、2886、00878、00923、9927 等），全市場動態掃描自動以交割週期精確估算（台股 +28 日、美股 +21 日）。
- **Ex-Date Stock Baseline Invariance (除息日在庫持股基準恆定性)**：
  - 嚴格以除息日前一日（$Ex\text{-}Date - 1\text{ day}$）收盤在籍持股計算應配股數與現金股息，除息日後的買賣交易完全不干擾配息權益計算。
- **Auto-Apply Dual-Date Injection (自動補登雙日期完整寫入)**：
  - 在 `CorporateActionScannerModal` 套用補登時，自動將 `exDate` 與 `payDate` 注入 `TradeRecord`，並在交易備註清晰標明入帳預估日。
- **In-Transit Ledger Isolation (現金帳本在途隔離與自動交割流轉)**：
  - 現金帳本自動交割同步以 `trade.payDate` 為唯一交割日，未到期款項標記為 `PENDING` 在途（不提前虛增可用現金餘額），發放日當天自動轉為 `SETTLED`。

### 本機持久化公司行動資料庫與多源交叉增量同步管線 (Local Corporate Actions DB & Multi-Tier Pipeline) _(新增於 V6.5.0)_

- **Local Corporate Actions DB (`corporateActions` Store)**：
  - 於 IndexedDB `StockTrackerDB` 建立專屬 Store，以 `${symbol}-${type}-${date}` 為主鍵，支援本機離線讀取與差異化增量 Upsert。
- **Three-Tier Multi-Source Pipeline (三層多源交叉驗證管線)**：
  - **Tier 1 (內建官方重大基準庫 SSOT)**：內建 9927 減資、2330、2886、00878、00923 等重大行動，保證 100% 離線可用。
  - **Tier 2 (臺灣官方 OpenAPI - 免 Key)**：串接 TWSE `TWT48U_ALL`（除權息預告）、`TWTAVU`/`TWTB4U`（減資恢復買賣）與 TPEx 官方端點。
  - **Tier 3 (深度歷史回填 - 選填免費 Key)**：在設定頁支援填入 **FinMind Token**（免費申請，每日 600 次額度），以 200ms 受控節流背景回填台股過去 10 年歷史減資與配息；美股支援選填 FMP / Finnhub Key 或 Yahoo 備援。
- **Sequential Capital Reduction Deducting Guarantee (減資時序前置扣減保證)**：
  - 歷史現金減資換發（`CAPITAL_REDUCTION`）在計算任何未來除息日前，強制按時序前置扣除縮減股數，杜絕以減資前舊股數計算配息造成虛胖高估。

### 本地數據與儲存空間總覽看板 (Local Storage Inspector & Data Transparency Hub) _(新增於 V6.6.0)_

- **Local Storage Inspector (本地數據與儲存總覽看板)**:
  - 於「系統設定」工作區提供完全透明的客戶端資料庫與快取檢測中心，即時呈現各資料表（ObjectStore）筆數、資料點、時間跨度與使用佔比。
- **Web Storage Quota & Health (儲存配額與引擎健康度)**:
  - 調用瀏覽器原生 `navigator.storage.estimate()` 動態取得已使用空間（Bytes/MB）、配額上限（Quota）與使用率百分比，並提供 IndexedDB (`StockTrackerDB v1`) 與 LocalStorage 正常運行狀態指示燈。
- **Tiered Asset Protection & Shield (階梯式分級資產保護與護盾)**:
  - **核心個人資產 (`trades`, `brokerAccounts`, `cashTransactions`, `loanRecords`)**：受到 `AUTO_BEFORE_RESET` 快照與確認機制保護，不可隨意抹除。
  - **市場行情快取 (`historicalPrices`, `historicalFx`, `priceMetadata`, `corporateActions`)**：支援單獨一鍵細粒度安全清空與立即重新拉取，絕不污染或誤傷任何個人帳務資料。
- **100% Client-Side Local-First Privacy (100% 本地離線隱私保證)**:
  - 明確宣告並保證所有財務紀錄、券商帳戶與 API 金鑰 100% 儲存在使用者本地瀏覽器環境，絕不傳輸至任何第三方私有伺服器。

### 在途資金交割時序排程單行條列化與分組小計 (Settlement Timeline Single-Row Layout & Group Subtotals) _(新增於 V6.7.0)_

- **Single-Row Settlement Item Layout (單行條列式交割項目排版)**:
  - 徹底取代多欄自適應 CSS Grid 佈局，將時序看板項目改為垂直單行排列（`flex-direction: column`），每筆項目完整橫向展開，徹底消除卡片寬度受壓導致的字元直立斷裂問題。
- **Multi-Dimensional Status Capsules (多維度時序與類別膠囊標籤)**:
  - **時序倒數膠囊**：依 `daysUntilSettlement` 標記 `今日到期`、`明日到期`、`N 天後`、`逾期 N 天`，輔以顏色語意。
  - **金流類別徽章**：依交易類型標記 `股票買進`（紅底）、`股票賣出`（綠底）、`現金股息`（綠底）、`利息收入`（藍底）、`資金存提` 等。
- **Timeline Group Subtotals (時序分組淨現金流小計)**:
  - 於各時序區塊（🔴 逾期 / ⚡ 今日 / 📅 明日 / 🗓️ 本週 / 🔮 未來）標題即時計算展示分組預估淨現金流（`小計: +NT$ ...`），便利快速評估短期資金缺口。

### 配股配息二代健保合併計算與時間軸分離架構 (Stock & Cash Dividend NHI Consolidation & Temporal Separation) _(新增於 V6.8.0)_

- **NHI Consolidation & Auto-Offset Engine (二代健保合併試算與代扣引擎)**:
  - 依台灣《健保補充保費辦法》，同一除權除息案之「現金股利毛額」與「股票股利面額（股數 $\times 10$ 元）」依法合併試算。單次給付達 NT$ 20,000 元課 2.11% 補充保費，並強制全額由現金股利代扣（永豐金 31,000 股配息 1.1 + 配股 0.2 ➔ 所得 NT$ 40,300、健保代扣 NT$ 850、實收現金 NT$ 33,250）。
- **Receivable Stock Smoothing (待入帳配股與持倉損益平滑)**:
  - 於除權息日 (Ex-Date) 至發放日期間，持倉平滑損益自動納入「待入帳配股市值（$\text{股數} \times \text{即時市價}$）」與「應收現金」，徹底消除除權空窗期之損益假摔。
- **Three-Stage Temporal Separation (三階段時間軸分離入帳)**:
  - `DIVIDEND` 於現金發放日（Cash Pay Date）入帳並連動現金帳戶流入；`STOCK_DIVIDEND` 於新股上市發放日（Stock Pay Date）正式計入在庫可賣股數。

### 智慧掃描公司行動精準度、二代健保合併扣繳與現金帳本實收連動 (Smart Scan Accuracy & NHI Ledger Sync) _(新增於 V6.9.0)_

- **Unrestricted Stock Dividend Scanning (解除配股過濾與除權精準捕獲)**:
  - 徹底移除線上 API 對 2890 永豐金等個股之硬編碼過濾，將 `isAlreadyRecorded` 改為精確比對行動類型與除權基準日（相差 $\le 7$ 天），確保除權股票股利 100% 納入待補登清單。
- **Consolidated NHI Tax Auto-Deduction in Smart Scan (智慧補登二代健保自動扣除與稅費存入)**:
  - 智慧掃描在產生待補登股息時，自動執行 `calculateConsolidatedTwNhiTax` 試算現金股利與配股面額合併二代健保，將扣繳金額精確記錄於 `tax` 欄位，實收金額存入 `cashAmount`。
- **Net Cash Payout Priority in Cash Ledger (現金帳本實收金額優先連動)**:
  - 現金帳本自動流水產生引擎優先以 `trade.cashAmount`（若已定義且 $>0$）或 `gross - tax` 入帳，確保現金帳本 100% 反映扣除二代健保補充保費後的實收資金（如永豐金入帳 +NT$ 33,250），杜絕資金虛增。
- **Sequential Capital Reduction Deducting Guarantee (減資時序前置扣減與在庫恆等性)**:
  - 現金減資（如 9927 泰銘 28.28% 減資）與後續買賣交易在除息日前依時序精確計算，基準日持股精確反映減資後與後續買進之真實庫存（10,000 股），發放日與退款金額精確對齊官方基準。

### 智慧掃描真實持股對齊、強制重掃狀態重置與精準配息比對 (Smart Scan Real Holding & Rescan Precision) _(新增於 V6.9.1)_

- **Real Holdings Alignment & Reduction Pre-Deduction Exclusion (真實持股基準日對齊與未入帳減資預扣排除)**:
  - 智慧掃描公司行動的基準日持股數（`sharesHeldOnDate`）嚴格依據使用者帳本真實歷史交易（`trades`）在 `exDate - 1`（Last Cum-Date）之收盤在籍股數計算。
  - 虛擬時序引擎僅對實質增加股數之除權配股（`STOCK_DIVIDEND`）與股票分割（`STOCK_SPLIT`）動態累加股數；徹底廢除對未入帳歷史減資（`CAPITAL_REDUCTION`）的預扣，杜絕 9927 泰銘等標的除息持股被誤縮為 7,972 股之失真。
- **Rescan Progress Reset & IndexedDB Cache Penetration (重掃進度條即時重置與 IndexedDB 快取穿透)**:
  - 點擊「強制清除快取重掃」時，立即中斷前次任務並將 `progress` 重設為 `{ current: 0, status: 'scanning' }`，並透過微任務排程刷新 React 載入動畫。
  - 當 `forceRefresh === true` 時，引擎強制跳過 IndexedDB 本機快取讀取，向線上金融端點發起全新連線並覆寫更新本機快取。
- **High-Precision Cash Dividend Matching (現金股利高精準比對與單季刪除補登)**:
  - 取消粗暴的 60 天同類型模糊判定，改為比對 `exDate`/`payDate`，或在 45 天內同時驗證每股配息單價與總金額。手動刪除特定季配息後，重掃 100% 能精確識別為「✨ 待補登」。
- **Statutory Ex-Dividend Date Trading Exclusion (證券法規除息日買進排除)**:
  - 嚴格遵守證券交易法規：除息日（Ex-Date）當天買進之部位不享有該次配息（股數為 0），避免產生重複獲利 (Double Dip) 財務計算錯誤。

### Storage Inspector 快取統計指標解構與字典計數對齊 (Storage Inspector Reconciliation) _(新增於 V6.9.3)_

- **Corporate Action Cache Symbol Extraction & Event Flattening (公司行動快取標的提取與事件展平)**:
  - 解析 `STOCK_TRACKER_CA_CACHE_V1` 實體快取時，提取所有 symbol 鍵以計算真實涵蓋標的數（61 檔），並展平所有事件計算真實總筆數（183 筆），徹底消除 `0 檔 (61 筆)` 之結構性解析錯誤。
- **USD/TWD Historical FX Rate Points Accumulation (美元/台幣單一貨幣對歷史外匯數據點累加)**:
  - 將以日期為 Key 映射之歷史匯率結構正確識別為 `1 對 (USD/TWD)` 幣別對，並將總歷史天數正確累加為 `historicalFxDataPoints`（4,529 點），解決 `4529 對 (0 點)` 之顯示倒錯。
- **Stock Dictionary Cache Total Count Alignment (股票字典庫總收錄檔數全口徑對齊)**:
  - 在 `MarketCacheStats` 中新增 `stockDictionaryTotalCount`，快取檢視器卡片呈現包含內建官方與自訂同步增量在內之全量標的數（3,350 檔），與管理面板保持一致。

### 減資多源去重、虛擬時序動態扣減與交易帳本股息淨額對齊 (Capital Reduction Deduplication & Virtual Timeline Accuracy) _(新增於 V6.9.4)_

- **Multi-Source Capital Reduction Window Deduplication (多資料源減資區間合併去重)**:
  - 在 `fetchLiveCorporateEvents` 整合 Yahoo Finance（反向分割）與 TWSE（官方減資）時，以 $\le 90$ 天為時間視窗進行去重合併，優先採用官方精準基準日與每股退款金額；在 `isAlreadyRecorded` 中建立相近日期減資重複補登攔截防護。
- **Virtual Trades Dynamic Reduction Subtraction (虛擬時序交易池動態扣減減資股數)**:
  - 在 `scanCorporateActions` 內部，對於未入帳之減資事件自動生成 `{ type: 'CAPITAL_REDUCTION', shares: estimatedShares }` 推入 `virtualTrades`，確保後續配息回溯計算基準日持股時（如 9927 泰銘）動態扣減減資股數，徹底杜絕配息股數誤算。
- **Trade History Dividend Payout Net Alignment (歷史交易帳本股息淨額對齊與防重複扣稅)**:
  - `TradeHistoryTable` 呈現台股現金股利時，若已明確設定實收金額 `cashAmount`，直接取用 `cashAmount` 呈現結算金額，杜絕二次扣減二代健保稅費，使歷史交易帳本與台股現金流水帳 100% 吻合。
- **Official 6-Decimal Capital Reduction Precision (官方 6 位精準減資比率對齊)**:
  - 官方備援庫全面對齊集保 6 位精準減資比率（如 9927 泰銘 `0.2828051`），依集保換發新股無條件捨去規則，確保 10,000 股減資精準換發 7,171 股、銷除 2,829 股，消除 1 股浮點截斷誤差。

### 全域借款負債納入應計利息與規費及一鍵結清本利和 (Total Debt Payoff & Accrued Interest Settlement) _(新增於 V6.9.5)_

- **Total Debt SSOT Payoff Amount Alignment (全域借款負債本利和與規費對齊)**:
  - 升級 `calculateOverallLeverageMetrics` 與 `calculatePortfolioExposure`，每筆借款負債統一以 `calculateLoanInterestAndPayoff(loan, asOfDate).totalPayoffAmount`（本金 + 應計未付利息 + 設質三大規費）計算折合台幣總額。
  - 全域淨資產 $\text{NAV} = \text{股市總值} + \text{可用現金(含在途)} - \text{總借款負債}$，精準反映清償後真實淨資產，消除負債低估問題。
- **One-Click Full Payoff & Structured Breakdown Modal (借貸卡片一鍵結清與結構化明細彈窗)**:
  - 於 `CashLedgerWorkspace` 各筆借貸卡片新增「⚡ 一鍵結清」按鈕，彈窗清晰展示償還本金、計息天數與應計利息、設質三大規費細項（撥券/設質/手續費）與應付總額。
- **Split Cash Transactions Automation (現金帳本精準自動拆分記帳)**:
  - 執行一鍵結清確認後，系統自動依明細寫入獨立現金帳本流水：
    - `LOAN_REPAYMENT` (借貸還本)：扣除本金 `principal`
    - `FINANCING_FEE` (融資利息)：扣除利息 `accruedInterest`
    - `WIRE_FEE` (電匯/規費)：扣除設質規費總額 `pledgeFees`
  - 同步將借款未還本金歸零，更新結息日為當日，保持損益與稅務扣抵之可稽核性。

### 增強型 CSV 欄位對齊映射與逐行預覽匯入器 (Enhanced CSV Column Mapping & Row Preview Importer) _(新增於 V6.9.6)_

- **Broker Fingerprint Registry (券商表頭指紋辨識庫)**:
  - 內建國泰證券、富邦證券、永豐大戶投、元大證券、Firstrade、Charles Schwab、IB 等主流券商特徵庫，上傳 CSV 時自動匹配最佳範本並帶入欄位映射。
- **Financial-Grade CSV Sanitizer (金融級 CSV 資料清洗與容錯引擎)**:
  - `csvSanitizer.ts` 支援民國年 (`113/05/20`)、美式 (`05/20/2024`)、純數字 (`20240520`) 標準化。
  - 自動清洗貨幣符號 (`$`, `NT$`)、千分位逗號 (`,`) 與會計負數括號 `(1,000)`。
  - 智慧識別台美券商各類交易動作（買進/賣出/除權息/減資/拆股）並調用股票字典補全代碼與標的名稱。
- **Trade Fingerprint & Smart Deduplication (交易指紋智慧去重模型)**:
  - 以 `date_market_symbol_type_shares_price` 複合鍵計算交易特徵指紋，精確標記 `NEW`、`DUPLICATE`、`INVALID`。
  - 提供「智慧追加去重（推薦）」、「全量快照覆蓋」與「強制全數追加」三種入庫策略，並在全量覆蓋前自動建立時光機快照防呆。

### 除息公告背景自動同步、雙看板垂直拆分與配股配息合併健保扣除 (Background CA Sync & Consolidated NHI Tax) _(新增於 V6.9.7)_

- **Background Corporate Actions Preload Sync (背景靜默自動預載同步)**:
  - 在 `App.tsx` 啟動持股載入後，系統自動於背景發起 `handleSyncCorporateActions(false)`，利用 24H 本地快取與 150ms 節流延遲保護金融端點，無需手動進入「股利日誌」分頁，且介面保留手動強制同步按鈕。
- **Dual Corporate Actions Kanban Board Separation (雙看板獨立垂直拆分與排版占位)**:
  - 將原看板垂直拆分為「⚡ 除息待入帳行事曆 (`status !== 'UPCOMING_EX'`)」與「📢 即將除息公告看板 (`status === 'UPCOMING_EX'`)」兩組獨立 Glass Card。
  - 當無待入帳或無即將除息項目時，各自展示專屬空狀態占位提示卡片，確保版面結構穩定不塌縮。
- **Consolidated Stock & Cash Dividend NHI Tax SSOT (配股配息合併健保扣繳單一事實來源)**:
  - 在 `taxComplianceEngine.ts` 封裝 `resolveEffectiveDividendTaxAndNet`，依法將股票股利面額（每股 NT$10）併入單次給付申報所得計算 2.11% 二代健保，且保費自現金股利代扣。
  - 歷史明細表（`DividendLogView`）、待入帳計算引擎（`receivableDividendEngine`）、報表統計（`dividendAggregator`）與現金帳本自動連動流水（`cashLedgerEngine`）全面採用此 SSOT。
  - **2890 永豐金（持股 31,000 股現金 34,100 元 + 620 股配股面額 6,200 元）**：
    - 股利明細「扣繳稅款/健保」顯示 `-NT$ 850`，實領淨額顯示 `33,250 TWD`。
    - 現金帳本自動連動 `DIVIDEND_PAYOUT` 入帳流水金額精準記錄為 **`+NT$ 33,250`**。

### 資產配置目標偏離度試算與再平衡推薦器 (Target Allocation Drift & Rebalancing Optimizer) _(新增於 V7.0.0)_

- **Target Allocation Model (目標資產配置模型)**:
  - 支援市場大類 (`MARKET`: 'TW' | 'US' | 'CASH') 與個股標的 (`SYMBOL`) 雙軌自訂權重策略，內建「核心市場配置 (台股 40%、美股 40%、現金 20%)」與 $\pm 5\%$ 容忍區間。
- **Dual Rebalance Engine (雙模式再平衡決策引擎)**:
  - `CASH_IN`（定期注水加碼模式）：只買不賣，將新增注水現金依缺口權重分配至低配標的。
  - `FULL_REBALANCE`（全量買賣重置模式）：精確計算超配賣出金額與低配買入金額。
  - 適配台股整張 (1,000 股) 與盤中零股、美股碎股小數點，並估算摩擦成本。

### 樹狀圖納入現金部位與總資產權重統一架構 (Treemap Cash Position & Unified Weight Architecture) _(新增於 V7.1.0)_

- **Unified Total Asset Denominator (全資產分母統一)**:
  - 總資產公式統一為 $\text{TotalAssets} = \sum (\text{StockValue}_{\text{TWD}}) + \max(0, \text{CashBalance}_{\text{TWD}})$。
  - 樹狀圖 (Treemap)、權重清單 (Bars) 與頂部市場分佈條統一以此為分母計算佔比。
- **Dynamic Cash Node Injection (動態現金節點注入與語意分離)**:
  - 當現金餘額 $> 0$ 時自動注入 `CASH_TWD` 節點，採用中性深灰藍石板色（`hsla(215, 25%, 27%, 0.85)` / `#334155`）與板岩灰邊框（`#64748b`），損益固定標示 `0.0%`。
- **3-Way Market Allocation Progress Bar (三段式市場分佈進度條)**:
  - 整合 `🇹🇼 台股 XX.X%` (`#3b82f6`)、`🇺🇸 美股 XX.X%` (`#8b5cf6`)、`💵 現金 XX.X%` (`#10b981`)，提供全景資產配置透視。

### 持股技術指標警示膠囊與智慧操作建議引擎 (Holding Technical Signal Capsules & Action Advisor) _(新增於 V7.2.0)_

- **Technical Signal Capsules (技術與籌碼警示膠囊)**:
  - 專門針對當前持股列提供多維度、多色彩的即時標籤體系：
    - 🟢 偏多/強勢（如 `9日K大幅拉升`、`半年線之上`、`MACD黃金交叉`、`創週新高`）
    - 🔴 偏空/破位（如 `5日線之下`、`月線之下`、`季線之下`、`創單週新低`）
    - 🟡 量價/指標異動（如 `昨日量能注意`、`量縮窒息注意`、`MACD注意`）
    - 🟣 均線結構（如 `均線多頭排列`、`均線糾結`）
- **Deterministic Action Directive Matrix (確定性專家操作建議矩陣)**:
  - 依據訊號加權計分輸出四字定調（如 `【強勢續抱】`、`【逢高減碼】`、`【超跌留意】`、`【盤整觀望】`）與 1~2 句紀律性操作指南。
- **Offline-First Quant Calculation (離線優先量化運算)**:
  - 純前端基於歷史日 K 線計算 MA(5/20/60/120/240)、KD(9,3,3)、MACD(12,26,9)、成交量均量比與極值高低點，零額外 API 成本與零延遲。
- **Moving Average Bias (均線乖離率 Bias %)** _(新增於 V7.2.1)_:
  - 即時計算現價相對 20MA（月線）與 60MA（季線）之偏離幅度，當 $\text{Bias}_{20} \ge +8\%$ 標記短線過熱戒備，當 $\text{Bias}_{20} \le -6\%$ 標記負乖離超跌反彈機會。
- **Multi-Timeframe Confluence (多週期共振結構)** _(新增於 V7.2.1)_:
  - 結合短期（5MA）與長期（60MA）均線方向，自動判定「長空短多 (反彈減碼)」或「長多短空 (拉回止跌)」。
- **Structured Directive Tooltip (結構化定調資訊卡片)** _(新增於 V7.2.1)_:
  - 採 `align="left"` 徹底防截斷排版，分層呈現【四字定調 + 量化得分】➔【操作指南內文】➔【風控紀律標註】。

### 視覺設計系統與金融終端語言 (Design System & Visual Language) _(新增於 V7.3.0)_

**Modern Glassmorphism (現代深色玻璃擬態)**:
以 `--bg-primary: #080c14` 極深底色搭配半透明毛玻璃卡片（`backdrop-filter: blur(16px)`）、微漸變光暈與細緻邊框構成之現代專業金融介面。

**Segmented Pill Switcher (膠囊切換器)**:
將市場（ALL / TW / US）、會計口徑（券商核帳 / 總報酬）、持倉狀態（持倉中 / 已平倉 / 全部）與時間範圍收斂為流暢之膠囊按鈕群組，選中時具備發光漸變高光。

**Financial Tabular Typography (等寬金融排版)**:
全站金額、股數、報酬率與 XIRR 一律採用 `JetBrains Mono` 等寬字型與 `tabular-nums`，確保縱向數據快速掃描時無水平抖動。

**Live Pulse Indicator (即時心跳光點)**:
盤中即時狀態、連線狀態與健康指標採用 CSS 呼吸漸變光點（`pulse-dot-green`），提供即時性操作回饋。

### 漲跌配色切換與提示語意 (Symmetric Color Theme Toggle) _(新增於 V7.3.3)_

**Symmetric Color Theme Label (對稱色彩模式標籤)**:
頂部工具列切換按鈕一律完整呈現漲跌雙色球與標籤文字（台股模式為 `🔴 紅漲 🟢 綠跌`，國際/美股模式為 `🟢 綠漲 🔴 紅跌`），消除單色標籤造成的認知衝突。

**Dynamic Contextual Tooltip (動態情境式切換提示)**:
當滑鼠懸浮於調色盤按鈕時，動態展示雙行「目前生效模式」與「點擊切換目標」，提供透明且可預期的操作回饋。

### 樹狀圖納入借款與負債槓桿視覺化架構 (Treemap Debt & Leverage Visualization Architecture) _(新增於 V7.4.0)_

- **Capital Employed Positive Geometry (資本來源正幾何模型)**:
  - 樹狀圖維持以總資產 $\text{TotalAssets} = \sum \text{StockValue} + \max(0, \text{CashBalance})$ 為分母，當存在未結清借款（$\text{totalDebt} > 0$）時，以正數面積動態注入 `DEBT_TWD` 借款節點，直觀呈現負債相對總資產之槓桿份量。
- **Amber Warning Visual Semantics (琥珀警示視覺語意)**:
  - 借款節點採用專屬高對比琥珀金配色（`hsla(38, 92%, 50%, 0.85)` / `#f59e0b`）與深琥珀外框，標註負債金額與年化借款利率，與持股漲跌（紅/綠）及現金（深灰藍）形成明確視覺三態。
- **Auxiliary LTV Indicator Capsule (獨立 LTV 槓桿負債比膠囊)**:
  - 頂部市場進度條維持「台股 / 美股 / 現金」三段純資產百分比；右側比例欄位動態注入 `🏦 負債比 LTV: XX.X%` 琥珀色膠囊，零借款時自動隱藏。
- **Hierarchical Debt Contract Inspection (借貸合約階層式透視 Tooltip)**:
  - 懸浮於借款區塊時，彈出多層次結構化 Tooltip，羅列各筆借款名稱、類別（質押/融資/信貸）、本金、利率與擔保品狀況。

### 歷史現金股利入帳日與除息日時序分離架構 (Dividend Log View Temporal Separation) _(新增於 V7.6.0)_

- **Ex-Date vs Pay-Date Temporal Separation (除息日與入帳發放日時序徹底分離)**:
  - **除息日 (Ex-Date)**：債權成立與假性虧損平滑日。系統內部以 TradeRecord.date 或 TradeRecord.exDate 標示除息基準日。
  - **發放日 (Pay-Date)**：資金實質到帳日 (TradeRecord.payDate)。歷史現金股利入帳明細表第一欄主視覺醒目顯示實際入帳日，副視覺灰字標註除息基準日。
  - **入帳日倒序排列 (Effective Pay-Date Descending Sort)**：歷史明細表排序依據由原先之 date 改為優先依 effectivePayDate 由新到舊倒序排列，若發放日相同則依除息基準日排序。
  - **永豐金 (2890) 官方入帳日校正**：將 2890 現金股利預估/官方發放日基準校正為 2026-08-24。

### 籌碼與聰明錢動態觀察儀 (Smart Money Flow & Bubble View Architecture) _(新增於 V7.7.0)_

- **Beginner-Friendly Four-Quadrant Model (零基礎小白友善四象限動態模型)**:
  - 橫軸（X 軸）：個股實質漲跌動能 ($-100 \sim +100$)。
  - 縱軸（Y 軸）：大機構聰明錢進出強度評分 ($-100 \sim +100$)。
  - 四大生活化定調象限：
    - **🔥 主力抬轎飆股區 (右上 Breakout)**：大機構合力買進、股價強勢推升。
    - **🛡️ 逢低撿便宜區 (左上 Accumulation)**：股價回檔但大機構逆勢偷偷吃貨。
    - **⚠️ 割韭菜警戒區 (右下 Distribution)**：股價看似上漲但大機構逢高倒貨出逃。
    - **❄️ 冷凍提款區 (左下 Liquidation)**：股價下跌且大機構大舉提款撤退。
- **Cross-Market Official Data Pipeline (跨市場官方一手籌碼資料管線)**:
  - **台股 (TW)**：直連 TWSE 官方開放日報 `fund/T86`，單次拉取三大法人買賣超，搭配交易日自動回推與 IndexedDB 快取。
  - **美股 (US)**：採用 Chaikin Money Flow (CMF 20 日佳慶資金流向指標)，以官方日 K 向量化評估主力吸籌與出貨強度。
- **Timeline Motion Player & Trails (時序動態回放與彗星尾巴)**:
  - 提供播放、暫停、倍速與時序滑桿，以半透明虛線動態描繪個股過去多日的四象限資金位移軌跡。

### 泡泡圖自適應縮放、2D 防碰撞排斥與聚光燈佈局系統 _(新增於 V7.8.0)_

- **Adaptive Power-Law Scaling (自適應相對冪次縮放)**:
  - 廢除靜態寫死上限，自動取當前全清單中買賣超最大值 $|\text{flow}|_{\max}$ 與漲跌幅最大值 $|\Delta P|_{\max}$ 為基準動態歸一化。
  - 採用 $0.65$ 次方平滑曲線，將坐標限制於 $[-75, +75]$ 區間內，上下左右保留至少 25% 呼吸安全區，徹底根除貼壁現象。
- **2D Circle Collision Relaxation Engine (2D 圓形防碰撞排斥純函數演算法)**:
  - 純原生數學 8 輪物理放鬆迭代，檢測兩圓距離 $\text{dist} < r_1 + r_2 + 4\text{px}$，沿連心線方向平滑推開。
  - **Quadrant Invariant Guard (象限守恆守門員)**：推擠時加入中軸安全邊界約束（$X=0$ 與 $Y=0$），泡泡絕對不跨越中軸進入其他象限，保持多空分類 100% 精準。
- **SVG DOM Spotlight Ordering (DOM 頂層繪製排序與滑鼠聚光燈模式)**:
  - 滑鼠懸浮或選中泡泡時，自動排序至 SVG DOM 末尾渲染，保證最頂層顯示；其餘泡泡透明度降至 $0.25$，達成極致視覺聚焦。

### 籌碼時序動態播放、美股 CMF 日 K 管線與本地歷史增量庫 _(新增於 V7.9.0)_

- **Dynamic Temporal Playback Binding (時序動態位移綁定與漸進尾巴)**:
  - 泡泡渲染實體依 `currentDateIndex` 即時提取對應 `b.trail[currentDateIndex]` 坐標並經過防碰撞佈局，配合 CSS 0.4s 平滑移動；彗星尾巴隨時間前進漸進展開 `slice(0, index + 1)`，徹底修復播放器假跑 Bug。
- **US 20-Day Daily Candles CMF Pipeline (美股 20 日量價 Candles 注入管線)**:
  - 為美股標的注入具備實質量價結構之日 K 棒（高低開收量），使 Chaikin Money Flow 演算法真實反應機構吸籌與出貨動能，擺脫 Y=0 死線。
- **US Focus Top 30 Universe (美股機構焦點 Top 30 宇宙)**:
  - 全市場模式切換至美股時，完整支援 NVDA, AAPL, MSFT, TSLA, PLTR, TSM 等 30 檔高流動性代表股之四象限籌碼星圖。
- **Local Incremental Chips Ingestion Engine (本地歷史籌碼增量持久化引擎)**:
  - 由近到遠比對 IndexedDB `TWSE_T86_CHIPS_{YYYYMMDD}`，僅對缺少之交易日發起輕量拉取，以時間換資料，在本地累積專屬真實籌碼庫。

### 聰明錢二維空間正交排斥散度、時序影格圖卡同步與機構共振決策系統 _(新增於 V8.0.0)_

- **2D Orthogonal Spatial Dispersion (二維空間正交排斥散度)**:
  - 在物理放鬆迭代中，若相鄰重疊泡泡在 Y 軸上高度極度接近 ($|\Delta y| < 6$)，演算法主動注入垂直正交微擾動 $dy = \text{orthoSign} \times \max(6, \text{minDist} \times 0.45)$，打破水平單向推擠造成的「一字排開烤肉串」視覺問題，自然展開為二維蜂巢狀錯落。
  - 同時將泡泡半徑上限自適應收斂於 `16px ~ 36px`，避免極端巨型泡泡遮蔽視線。
- **Small-Bubble Top-Layer Ordering (小球優先頂層繪製)**:
  - SVG 渲染時，將非 active 泡泡依半徑降序排序（大球先畫於底層，小球後畫於頂層），確保交疊邊界中小球 100% 位於頂層，滑鼠移上去時能精確拾取與 Hover，徹底消滅「大球吞小球」的訊息遺漏。
- **Temporal Frame Sync Tooltip (時序影格同步圖卡)**:
  - 透過 `getTemporalBubbleFrameData(bubble, dateIndex, dateStr)`，當時間軸前進時，Tooltip 懸浮浮窗中的日期標籤（如 `📅 2026-09-03`）、當日實質漲跌幅、動態四象限標籤與生活化診斷結論隨影格即時跳動，杜絕數值鎖死在最新一天的靜態假象。
- **Institutional Synergy Decision Model (機構共振決策模型)**:
  - 專業券商與經理人視角之籌碼力道辨析：
    - **🚀 DUAL_BUY (土洋合買抬轎)**：外資與投信多頭強烈共振，籌碼鎖定力道最為堅固。
    - **⚡ TUG_OF_WAR (土洋對作激戰)**：外資買投信賣（或外資賣投信買），盤面激烈換手，多空分歧巨大，嚴禁因代數加總為零而誤判為「進出平衡」。
    - **💣 DUAL_SELL (土洋同步調節)**：法人雙向大舉提款，短線賣壓沉重。
    - **NEUTRAL (中立平穩)**：無顯著機構共振。
  - 在圖卡中以獨立徽章醒目呈現，白話診斷明確揭示主力多空對決與換手實況。

### TPEx 櫃買三大法人管線、圖卡對角智慧避讓與雙向正交蜂巢排斥 _(新增於 V8.1.0)_

- **TPEx Institutional Daily Report Pipeline (櫃買中心上櫃三大法人日報雙軌管線)**:
  - 透過 `parseTpexInstitutionalReport` 解析櫃買中心官方日報，將 `8299 群聯` 等上櫃股票股數轉換為張數。
  - 增量抓取時並行請求 TWSE 與 TPEx 並合併聯集，徹底解決上櫃標的數據為 0 的資料盲區。
- **Smart Diagonal Pinning Tooltip (圖卡象限對角智慧避讓)**:
  - 透過 `calculateTooltipPlacement(cx, cy, width, height)`，依據目標泡泡坐標動態對角定位（左半側停靠右側、下半部停靠頂部），徹底消滅浮窗遮蔽目標泡泡的自蓋盲區，100% 露出泡泡本體。
- **Bidirectional Orthogonal Dispersion (雙向正交蜂巢排斥)**:
  - 在 `resolveBubbleCollisions` 中同時支援水平串與垂直串排斥：$|\Delta y| < 6$ 時注入垂直正交力，$|\Delta x| < 6$ 時注入水平正交力，徹底消除債券/反向 ETF 垂直串成一列的糖葫蘆現象。
- **Zero-Volume Neutral Guard (法人零量能中立保護診斷)**:
  - 當三大法人買賣超為 0 張時，標籤顯示為「散戶/量縮偏弱區」，文案說明三大法人進出平緩，杜絕驚悚矛盾詞彙。

### TPEx 櫃買三大法人 24 欄解析器升級、V3 快取換代與畫布點擊取消選取 _(新增於 V8.2.0)_

- **Official 24-Column TPEx Parser (官方 24 欄日報標準解析器)**:
  - 修正資料提取路徑為 `rawData.tables?.[0]?.data`，相容 `data` 與 `aaData`。
  - 精確解析外資及陸資合計 `row[8..10]`、投信 `row[11..13]`、自營商合計 `row[20..22]` 與三大法人合計 `row[23]`，並以除以 1,000 四捨五入換算為張數，8299 群聯展現實質法人數據，徹底消除虛假 0 張。
- **V3 Cache Invalidation & Isolation (三大法人日報 V3 快取換代與污染隔離)**:
  - 快取鍵名前綴升級為 `TWSE_TPEX_CHIPS_V3_`，自動淘汰與作廢過去殘缺的舊快取，確保全市場上市櫃股票均獲取最新雙軌籌碼。
- **Canvas Blank Click Unselect & Stop-Propagation (畫布空白點擊取消選取與事件冒泡隔離)**:
  - 主 SVG 畫布區域及其 `<svg>` 元素綁定 `setSelectedBubble(null)`，點擊任何畫布空白處即可清空選取。
  - 標的泡泡節點 `<g>` 加入 `e.stopPropagation()`，防止選取泡泡時事件冒泡觸發畫布取消事件。
- **Pinned PointerEvents & Close Button (浮窗固定指針穿透配置與 ✕ 快捷關閉按鈕)**:
  - `calculateTooltipPlacement` 支援 `isPinned` 參數：未固定 (Hover) 時 `pointerEvents: 'none'`，固定模式時 `pointerEvents: 'auto'`。
  - 浮窗內點擊加入 `e.stopPropagation()` 避免誤觸關閉，右上角提供顯著「✕」按鈕，賦予直覺的關閉體驗。

### 證交所 TWSE 本地代理管線接入與時序影格三大法人張數動態跳動 _(新增於 V8.3.0)_

- **TWSE Proxy Pipeline (證交所官方網域 Vite 本地代理路由接入)**:
  - 在 `vite.config.ts` 增設 `/api/twse-www` 反向代理對準 `https://www.twse.com.tw`，並於 `src/engine/priceFetcher.ts` 接入 `targetUrl.startsWith('https://www.twse.com.tw')` 路由轉換。
  - 徹底根除前端瀏覽器 CORS 政策阻擋，上市（TWSE）與上櫃（TPEx）雙軌日報全面透過本地代理高速穩定拉取，徹底解決上市股票法人張數為 0 的痛點。
- **Temporal Institutional Shares Sync (時序影格三大法人張數動態跳動)**:
  - 擴充 `SmartMoneyBubbleData.trail` 與 `SmartMoneyInputItem.historicalDailyFlows` 型別：納入各日 `foreignNetShares`、`trustNetShares`、`dealerNetShares`、`cmf`。
  - `ChipsWorkspace.tsx` 生成時序位移點時注入動態推算之各日法人數據。
  - `getTemporalBubbleFrameData` 從當前影格動態抽取出該日法人張數與 CMF，並傳入當日實質淨流向金額以重新評估生活化診斷。
  - `SmartMoneyBubbleChart.tsx` 中 `formatInstitutionalDetailText` 改為接收當前影格資料，隨時間軸推進（T-4 ➔ T-3 ➔ T-2 ➔ T-1 ➔ T）即時跳動更新，徹底消滅張數鎖死在最後一天的靜態假象。

### TWSE 全市場覆蓋健全檢查、V4 快取換代、美股 CMF 診斷隔離與時序象限動態連動 _(新增於 V8.4.0)_

- **TWSE Market Coverage Guard & Sentinel (全市場覆蓋健全檢查與上市哨兵)**:
  - 透過 `isMarketCoverageValid` 以 `2330 台積電` 作為上市資料健康哨兵。若讀取快取發現缺少 2330，代表先前僅有上櫃資料回傳，判定為殘缺快取並拒絕使用，強制重新拉取全市場日報。
  - 同時升級 IndexedDB 快取前綴為 `TWSE_TPEX_CHIPS_V4_`，徹底作廢過去被殘缺日報污染的舊快取。
- **US CMF Isolated Diagnosis & Anti-Hallucination Guard (美股 CMF 專屬診斷與三大法人字眼絕對隔離)**:
  - `getBeginnerDiagnosis` 擴充 `market?: MarketType` 與 `cmf?: number` 參數。
  - 美股 (US) 標的絕對阻斷任何「三大法人」、「外資」、「投信」、「自營商」字眼，依據 CMF 數值（吸籌 >+0.15、出貨 <-0.15、觀望中立 ±0.15）與漲跌幅輸出大白話生活化說明。
- **US Dynamic CMF Temporal Trajectory (美股量價時序軌跡 CMF 注入)**:
  - 在 `ChipsWorkspace` 持倉模式中，美股先生成量價日 K 棒並計算基礎 CMF，並於 5 日時序軌跡注入各日 `cmf` 與 `netFlowAmount`（`cmf * volume * price`），使 VT 等美股標的在時序播放時呈現真實的機構資金推升位移。
- **Reactive Temporal Quadrant Indicator Cards (頂部四象限指標卡即時響應動態連動)**:
  - 頂部「🔥 主力抬轎區、🛡️ 逢低撿便宜區、⚠️ 割韭菜警戒區、❄️ 冷凍提款區」統計卡，綁定 `currentFrameCounts`，依據 `currentDateIndex` 滑桿位置即時重算當日影格中各標的所處之四象限檔數，徹底消除時序切換時指標數字凍結在最新一天的脫鉤現象。

### 動態影格象限色彩同步、象限邊界守門員與時序籌碼一致性 _(新增於 V8.5.0)_

- **Dynamic Frame Quadrant Coloring (動態影格象限色彩同步)**:
  - 徹底解決第三象限（左下角「❄️ 冷凍提款區」）氣泡呈現黃色之錯亂問題：`SmartMoneyBubbleChart.tsx` 中 `placedBubbles` 依據當前影格坐標即時重新換算 `dynQuadrant`，且 `getBubbleFillColor` 與 `getBubbleStrokeColor` 支援 `overrideQuadrant` 傳入當日真實象限。
  - 只要泡泡坐標落於第三象限（$x < 0, y < 0$），顏色 100% 強制為冰霜冷灰藍色 (`rgba(100, 116, 139, 0.4)` / `#94a3b8`)，**絕對杜絕出現黃色**。
- **Strict Quadrant Boundary Guard (象限邊界零軸守門員)**:
  - 修正 `smartMoneyEngine.ts` 中象限邊界判定：嚴格限定 $x < 0$ 且 $y > 0$（實質法人大買）才歸入第二象限 `ACCUMULATION`（逢低吸籌黃色）；$y \le 0$（零法人動作或倒貨）且 $x < 0$ 嚴格歸入 `LIQUIDATION`（冷凍提款區，灰色），消滅零籌碼動作被誤判為吸籌黃色的根本病根。
- **Temporal Neutral Fallback (時序流向缺損平滑中立降級)**:
  - 修正 `ChipsWorkspace.tsx` 中 `baseFlow`：當外部籌碼數據缺損時，設為 `0` 而非 `(todaysPnLPercent)/5`，避免在法人數據尚未加載時將下跌股票偽造為大舉倒貨負向位移。

### 象限色彩動態連動使用者習慣燈號與籌碼資料本地化增量補足 _(新增於 V8.6.0)_

- **Adaptive Color Theme Quadrant Sync (象限顏色動態連動使用者燈號習慣)**:
  - 透過 `getQuadrantWatermarkColors(colorTheme)` 與 `getChipsQuadrantCardStyles(colorTheme)`，將四象限浮水印 SVG 文字及頂部統計指標卡片全面連動使用者的色彩心智模式。
  - 當設定為「🟢 綠漲 🔴 紅跌」(`international`) 時：
    - 「🔥 主力抬轎飆股區」全面切換為多頭代表綠色 (`#10b981` / `#34d399`)。
    - 「⚠️ 割韭菜警戒區」全面切換為危險/空頭代表紅色 (`#ef4444` / `#f87171`)。
  - 當設定為「🔴 紅漲 🟢 綠跌」(`taiwan`) 時：
    - 「🔥 主力抬轎飆股區」為紅色，「⚠️ 割韭菜警戒區」為綠色。
- **Local Incremental Chips Hydration (籌碼資料本地化儲存背景增量補足 - 時間換空間)**:
  - 頁面掛載時優先以 IndexedDB 既有日報完成毫秒級首屏渲染，背景非同步發起 `fetchRecentTwseReports(5)` 漸進向後探尋並沉澱最近 5 個交易日之 TWSE + TPEx 全市場法人日報至本地 IndexedDB。
  - 透過 `buildHoldingHistoricalFlows` 輔助函式，當本地已沉澱歷史日報時，時序播放器各影格（T-4 ~ T）100% 精準對齊真實歷史日報的外資、投信、自營商買賣超張數與量化分數，未補齊前平滑降級為係數模擬。
  - 頂部資訊列增設本地歷史籌碼增量儲存狀態徽章，明確回饋使用者「時間換空間」的本地日報沉澱天數與狀態。

### 籌碼動態星圖市場篩選隔離與 Header 狀態雙向同步 _(新增於 V8.8.0)_

- **Market Focus Isolation (市場標的嚴格隔離輸出)**:
  - 抽離純函數 `filterMarketFocusList`：在「全市場法人焦點 Top 30」模式下，`US` 模式保證輸出純美股 Top 25 標的，零台股混雜；`TW` 模式保證輸出純台股 Top 30 標的，零美股混雜；`ALL` 模式則由台股焦點 Top 20 與美股巨頭 Top 10 均衡呈現。
- **Bidirectional Header Sync (頂部市場切換雙向連動)**:
  - `<ChipsWorkspace>` 與頂部 `<Header>` 之 `currentMarket` 建立雙向狀態綁定，解決跨視圖切換市場狀態脫鉤痛點，並解鎖工作區內市場切換按鈕於所有模式常駐可見。

### 台股加權指數 Benchmark 全歷史日線與全市場股票字典補全 _(新增於 V8.9.0)_

- **TAIEX Official Benchmark (台股加權指數官方大盤基準)**:
  - 在 `BenchmarkType` 正式擴充 `'TAIEX'`，並於 `benchmarkConstants.ts` 引入 `TW_TAIEX_BENCHMARK_HISTORY`（收錄自 2020 年至今完整每日加權指數日線收盤價），同時補齊 `0050` 每日收盤點位。
  - `PortfolioGrowthChart.tsx` 擴充支援加權指數基準切換按鈕與歸一化時間序列對齊，使夏普值、Beta 係數、詹森阿爾法 (Alpha) 計算具備真實市場日線精度。
- **Full Market Stock Dictionary Sync (全市場 2,280+ 檔股票字典離線補全)**:
  - 整合外部官方全市場數據庫，透過 `isValidTaiwanSecurity` 嚴格過濾短期權證與可轉債，將 `src/data/stockDictionary.ts` 台股標的全面擴充至 2,285 檔（含新興主動型 ETF 如 00400A、00403A，債券 ETF 與中小型上櫃股票）。
  - 達成 100% 離線繁體中文名稱解析，零依賴外部 OpenAPI 網路同步。

### 客戶端 API 速率限制與 429 熔斷防禦架構 _(新增於 V8.9.0 / ADR #0090)_

- **Token Bucket Rate Limiting (網域獨立權杖桶速率節流)**:
  - 核心模組 `ClientRequestScheduler` (`src/engine/rateLimiter.ts`) 針對外部金融 API 實施網域獨立平滑節流（Yahoo Finance 最大 5 突發/每秒補 3，TWSE/TPEx 最大 3 突發/每秒補 2），防止並發請求衝垮外部伺服器。
- **Concurrency Pool (連線並發槽位限制)**:
  - 限制單一網域或全域同時間在線的 HTTP 請求數上限（預設 2~3），防止大量非同步請求佔滿瀏覽器同源連線池並導致主執行緒卡頓。
- **Circuit Breaker & 429 Backoff (HTTP 429 自動熔斷與指數退避冷卻)**:
  - 當外部 API 回傳 `HTTP 429 Too Many Requests` 或 `503` 時，自動觸發熔斷器進入 30 秒冷卻期，在冷卻期內自動阻斷或排隊延遲向該網域的新請求，並內建指數退避與隨機抖動 (Jitter)，徹底阻絕連環轟炸導致 IP 被封鎖數小時的系統性癱瘓風險。
- **Zero-Disruption Proxy Adapter (無痛代理中介層整合)**:
  - 深度整合於 `fetchWithCORSProxy`，自 URL 自動解析真實目標主機名稱，既有報價抓取、歷史價格同步與公司行動掃描模組零改動即刻獲得全域速率防護。

### 本地全量歷史技術指標庫與肌肉書僮量化體系 _(新增於 V8.10.0 / ADR #0091)_

- **Darvas Box Theory (肌肉書僮箱子戰術與三日法則)**:
  - 連續 3 日未創新高確認有效箱頂阻力，連續 3 日未創新低確認有效箱底支撐。依據當前收盤點位即時判定 `BREAKOUT_UP` (強勢突破)、`BREAKOUT_DOWN` (弱勢跌破) 或 `INSIDE_BOX` (箱內盤整)。
- **MA Deduction & Time-Telescope (均線扣抵望遠鏡與底穿上假跌破)**:
  - 精確計算 5 日與 20 日（生命線）扣抵價格，提前 1~3 天推導均線翻揚 (`UP`) 或下彎 (`DOWN`) 拐點。
  - 盤中跌破支撐但收盤強勢收復且下影線 $\ge 50\%$ 振幅時，自動標記為「底穿上 (Bottom Penetration Rebound)」主力獵殺反轉型態。
- **Bollinger Squeeze (布林通道極致壓縮)**:
  - 動態計量帶寬 $\text{BW} = \frac{\text{Upper} - \text{Lower}}{\text{Mid}} \times 100\%$，當 $\text{BW} \le 8\%$ 時標記為極致壓縮狀態，預警主力蓄勢變盤。
- **ATR Trailing Defense (ATR 動態移動防守價)**:
  - 依據 14 日真實波動區間 (ATR)，計算 $\text{波段最高價} - 2.5 \times \text{ATR}_{14}$，為短線波段提供客觀量化防守停損線。
- **Trust-to-Net-Volume Ratio (投量比與當沖水分過濾)**:
  - 公式 $\frac{\text{投信買超張數}}{\max(1, \text{成交量} - \text{當沖量})} \times 100\%$，過濾短線虛胖量能，洞察投信主力真實鎖碼強度。
- **Historical OHLCV & Indicators Store (全量日 K 與指標本地持久化)**:
  - IndexedDB 升級至版本 3，新增 `historicalOhlcv` 與 `technicalIndicators` 物件庫，實現掛牌以來全量數據離線秒開與增量回補。

### 雙重動能與跨資產趨勢輪動評分架構 _(新增於 V8.11.0 / ADR #0092)_

- **12-1M Weighted Momentum (長短週期加權動能評分)**:
  - 核心計算模型採用 Gary Antonacci 雙重動能與學術實證的 12-1M 複合動能架構：
    $$\text{Score} = 0.5 \times R_{12M} + 0.3 \times R_{6M} + 0.2 \times R_{3M}$$
  - 當設定 `skipRecentMonth = true` 時，以 $T-21$ 交易日為計算終點，剔除最近一個月的短期均值回歸雜訊，捕捉穩健的中期結構性趨勢。
- **Relative Momentum Leaderboard (相對動能跨資產強弱排序)**:
  - 在指定資產池中依加權綜合動能分數由高至低排列，精確定位表現最亮眼的領頭羊標的。
- **Absolute Momentum Safe Haven (絕對動能過濾與現金避風港狀態機)**:
  - 檢驗動能榜首標的之年化報酬是否高於無風險利率（預設 4% 或台美短債基準）。
  - 若榜首標的未能超越無風險報酬或全池資產動能均為負，系統自動判定進入防禦避險狀態 (`safeHavenActive = true`)，並建議退守至預設避風港標的（如 BIL / SGOV / 00712B / 現金）。
- **Predefined Strategic Universes (三大策略資產池)**:
  - 系統預先載入「全球巨觀 ETF 核心輪動 (SPY / QQQ / TLT / GLD)」、「台股高息與市值版塊輪動 (0050 / 0056 / 00713 / 00919 / 006208)」與「美股美債對沖輪動」，支援投資人進行多層次宏觀資產配置決策。

### 黑天鵝動態壓力測試矩陣與斷頭逃生模擬架構 _(新增於 V8.12.0 / ADR #0093)_

- **Ex-Dividend Jump-Drop Gap Model (除權息跳水空窗期扣減模型)**:
  - 公式：$P_{\text{stressed}} = \max(0, (P_{\text{current}} - D_{\text{cash}}) \times (1 - d))$。
  - 精確模擬除息日擔保品市值瞬間萎縮但現金股息尚未入帳之 2~4 週空窗期對維持率的實質衝擊。
- **Multi-Factor Dynamic Stress Matrix (多維動態壓力測試矩陣)**:
  - 內建 6 種標準壓力情境（常態回檔 -5%/-10%、深度修正 -20%、黑天鵝 -30%、純除息跳水、-20% + 除息跳水複合情境），動態輸出各情境下維持率等級、維持率點數變動與救生圈資金需求。
- **Liquidation Price Solver (單一/多標的斷頭臨界價格逆推求解器)**:
  - 嚴格閉環求解：$P_T^* = \frac{M \times L - V_{\text{other}}}{S_T \times \text{FX}_T}$。
  - 精確逆推觸發 $130\%$ 斷頭追繳、$140\%$ 警戒預警與 $166\%$ 安全水位的股價與最大耐受跌幅；當其餘持股市值已大於 $1.30 \times L$ 時，自動標記為「斷頭免疫 (Immune)」，耐受跌幅為 100%。
- **Emergency Capital Infusion Solver (斷頭逃生雙軌救生圈求解器)**:
  - **方案 A（償還借款本金）**：$\Delta C_{\text{repay}} = \max(0, L - \frac{V_{\text{stressed}}}{M_{\text{target}}})$，透過減少借款分母快速拉升維持率。
  - **方案 B（補充現金擔保品）**：$\Delta C_{\text{deposit}} = \max(0, M_{\text{target}} \times L - V_{\text{stressed}})$，增加擔保品分子。
  - **方案 C（指定標的加質股數）**：計算增質指定現股所需的精確張數/股數。

### 宏觀戰情室與 AI 智慧每日作戰方針決策架構 _(新增於 V8.13.0 / ADR #0094)_

- **Portfolio Macro Shield (個人投資組合宏觀防護盾)**:
  - 整合實質現金購買力比率（緊繃 `<10%`、適中 `10%~30%`、充裕 `>30%`）、質押借貸維持率安全等級（安全 `\ge 166%`、警戒 `130%~166%`、追繳 `<130%`、零借款 `NO_LOAN`）與資產配置最大偏離度。
- **Upcoming Financial Catalysts (關鍵財經催化劑倒數計算)**:
  - 動態計算 FOMC、美國 CPI、非農與央行理監事會議之倒數天數，提前預警市場波動外溢。
- **Dual-Track AI Strategy Advisor Engine (雙軌制 AI 每日作戰方針引擎)**:
  - **軌道一（100% 離線確定性專家規則系統）**：
    - 基於「市場情緒環境 × 個人現金彈藥 × 質押維持率 × 配置失衡度」四維交叉矩陣，輸出四字定調（如 `【防禦蓄勢・分批低接】`、`【獲利調節・拉高現金】`、`【極端避險・嚴守防線】`、`【安全巡航・維持紀律】`）與客觀紀律要點，保證零幻覺、零資費消耗。
  - **軌道二（結構化 LLM 提示詞載荷）**：
    - 輸出語法嚴謹的 JSON Payload，支援未來接入 Gemini / Claude API 進行客製化對話。

### 市場四柱在地持久化資料庫與雙動能實戰擴展架構 _(新增於 V8.16.0 / ADR #0097)_

- **Market Pulse Local Persistence Database (市場四柱在地持久化資料庫)**:
  - 核心模組：`src/utils/macroPulseStorage.ts`。
  - 建立本地時間序列資料庫，完整收錄美債 10Y/2Y 殖利率、利差、CBOE VIX 恐慌指數、CNN 恐懼貪婪指數、黃金現貨、WTI 原油、美元指數 (DXY)、USD/TWD 匯率與 M2 年增率。
  - 具備離線優先讀取機制，避免重複網路呼叫與 API 限流，支援一鍵匯出 CSV 格式（`macro_pulse_history_YYYY-MM-DD.csv`）供投資人離線量化分析。
- **Dual Momentum Adaptive Temporal Sampling (雙重動能自適應時間取樣演算法)**:
  - 修復歷史資料在離散少數快照點時的步長退化問題，自適應動態插值，確保 3M、6M、12M 數據呈現真實階梯層次。
  - 移除 UI 渲染重複乘算錯誤（修正百分比暴增 100 倍 Bug）。
  - 擴展個股動能輪動資產池：「台股權值巨頭動能池」與「美股科技巨頭動能池 (Magnificent 7)」。
  - 引入「📆 每月調倉倒數窗口 (Monthly Rebalance Countdown)」與「在庫持股適配指引」，強化投資人長線紀律執行力。
- **Muscle Booker Market Scoping (肌肉書僮市場動態隔離)**:
  - 支援 `currentMarket` 跨工作區聯動，台美股在倉持股、焦點候選池與權值 50 大池徹底切分，杜絕美股模式下混入台股代號之瑕疵。

### 肌肉書僮三色操作矩陣與事件驅動動態晨報架構 _(新增於 V8.17.0 / ADR #0098)_

- **Traffic-Light Action Matrix (三色實戰操盤動能戰術導航儀)**:
  - 核心模組：`src/engine/muscleBookerEngine.ts` 之 `evaluateMuscleBookerAction`。
  - 將技術指標（達瓦斯三日箱體、月均線扣抵斜率、布林極致壓縮、破底翻反轉）直接轉譯為投資人一眼看懂的實戰動詞：
    - `🟢 BUY (建議買進)`：三日箱頂有效站穩且 20MA 翻揚助漲，或破底翻假跌破收復下影線主力吃貨；輸出買進防守線與風益比 (R:R)。
    - `⛔ AVOID (觀望不碰)`：布林極致壓縮（帶寬 `<8%`）等待出方向，或 20MA 下彎蓋頭反壓；嚴禁接刀凹單。
    - `🔴 SELL (建議賣出)`：跌破三日箱底防守線，防守失效；破線立即停損，保全本金。
    - `⚪ HOLD (區間觀望)`：箱內常態整理。
  - UI 支援三色快速切換標籤（`🔥 全部` / `🟢 建議買進` / `⛔ 觀望不碰` / `🔴 建議賣出`），並提供每檔標的可展開的「實戰小抄（Action Reason）」。
- **Event-Driven AI Morning Brief Engine (多因子真實帳戶事件驅動 AI 晨報引擎)**:
  - 徹底告別假大空廣告看板與泛用雞湯。
  - 核心模組：`src/engine/macroAdvisorEngine.ts` 之 `generateAiMorningBrief`。
  - 輸入矩陣由原本的純宏觀四柱擴充為：
    - 在倉標的箱體突破/破底訊號 (`holdingSignals`)
    - 關鍵財經催化劑倒數 (`urgentCatalysts`)
    - 待發放股息現金流進度 (`upcomingDividends`)
  - 每日方針動態點名具體個人資產：
    - 具體點名破線個股代號、防守價與停損警示（標題動態升級為 `【破線警戒・汰弱留強】`）。
    - 具體點名強勢站上箱頂之持股與加碼防守點位（標題動態升級為 `【強者恆強・突破進攻】`）。
    - 距離重大事件（CPI / FOMC）3 天內發出防守注碼預警。
    - 預告近期即將入帳之現金股息金額，規劃再平衡資金活水。

### 在倉/已平倉持股分流過濾與小白動能百科架構 _(新增於 V8.18.0 / ADR #0099)_

- **Active vs. Closed Holdings Separation (在倉與歷史平倉嚴格物理隔離)**:
  - 核心機制：
    - 在倉持股 (Active Holdings)：`shares > 0`。
    - 歷史平倉 (Closed Holdings)：`shares === 0 && (realizedPnL !== 0 || totalDividends > 0 || originalBuyShares > 0)`。
  - 影響範疇：
    - **戰情室 AI 每日晨報**：`holdingSignals` 僅掃描 `shares > 0` 之在倉標的，徹底杜絕已清空平倉之歷史持股（如 00746B、1717 等）誤出現在「破線停損」清單中。
    - **肌肉書僮動能雷達**：資產池切換列物理級拆分為「在倉持股」與「歷史平倉」獨立按鈕並標示即時標的數，解決過去 60 檔混合一團導致使用者無法辨識當前曝險之痛點。
- **Beginner-Friendly Momentum Tooltips (股市小白專屬動能與操盤術語百科)**:
  - 字典常數：`BEGINNER_TOOLTIPS`（收攏於 `src/engine/muscleBookerEngine.ts`）。
  - 白話文科普術語包括：
    - **風益比 (Risk-Reward Ratio, R:R)**：每承受 1 塊錢停損風險能賺幾塊錢潛在獲利。
    - **箱頂防守價 (Box Upper Defense)**：帶量突破整理壓力線後，箱頂轉為最強支撐防守線。
    - **破底翻反轉 (Bottom Penetration Reversal)**：主力假跌破誘空、當天強勢拉抬吃貨之反轉訊號。
    - **布林極致壓縮 (Bollinger Squeeze)**：帶寬 < 8%，多空高度收斂，即將爆發大變盤。
    - **跌破箱底防守線 (Box Breakdown Stop Loss)**：跌破箱底防線，多方棄守，嚴格停損保命第一。
    - **MA20 扣抵望遠鏡 (MA Deduction Telescope)**：以歷史扣抵價預測月線未來 3~5 日之翻揚或下彎方向。
  - UI 呈現：採用 `<Tooltip>` 與 `textDecoration: underline dotted; cursor: help`，小白懸浮即可秒懂操盤意涵。

### 引擎純邏輯解耦、Fast Refresh 規範化與開發代理異常防護 _(新增於 V8.19.0 / ADR #0100)_

- **Engine-UI Decoupling & Fast Refresh Compliance (引擎純邏輯解耦與 HMR 熱重載規範化)**:
  - 模組職責劃分：
    - `src/engine/muscleBookerEngine.ts`：領域邏輯單一真實來源 (SSOT)，包含 `AssetPoolType`、資產池標的代碼集合（`TW50_BLUE_CHIP_SYMBOLS`、`US_MEGA_50_CORE_SYMBOLS` 等）、百科名詞字典 `BEGINNER_TOOLTIPS`、`getScopedUniverseSymbols` 與 `scanMuscleBookerItem`。
    - `src/components/MuscleBookerWorkspace.tsx`：純粹展示層，僅匯出 React 元件與 Props 介面，100% 符合 `@vitejs/plugin-react` Fast Refresh 規範。
  - 效益：杜絕非元件混合匯出所引發之全頁強迫重載 (Full Reload)，將元件修改更新延遲壓至毫秒級，並提升量化運算之單元測試隔離度。
- **Proxy Socket Error Resilience (Vite 開發代理異常彈性防護)**:
  - 機制：在 `vite.config.ts` 中的各外部 API 代理掛載 `proxy.on('error', ...)` 事件攔截器。
  - 效益：在本機斷網、DNS 故障或遠端伺服器（Yahoo Finance、證交所、櫃買中心）連線逾時（`ENOTFOUND`, `ETIMEDOUT`）時，優雅攔截底層 socket 異常並回傳 HTTP 502，杜絕終端機未捕獲異常堆疊，平滑觸發前端降級備援機制。
- **Markdownlint Workspace Compliance (工作區規格與文件格式全面合規)**:
  - 全量遵循 MD012、MD022 與 MD032 規範，確保 PRD、ADR、本地票券與領域脈絡文件的格式嚴謹度與自動化審核無瑕疵。

### 三色導航儀動作歸併對齊、借貸卡片雙欄佈局與未到除息日預估股息動態重算 _(新增於 V8.20.0 / ADR #0101)_

- **Traffic-Light Action Matrix Alignment (三色導航儀動作歸併與總數對齊)**:
  - 核心機制：在紅黃綠交通燈號體系下，達瓦斯箱體常態整理之 `HOLD`（區間觀望）標的統一歸併入黃燈「觀望待變／不碰」陣營。
  - 效益：篩選列與導航儀黃色區塊之標的數量精確統計，達成「建議買進 + 觀望待變 + 建議賣出 = 全部標的」100% 精準對齊（如 $10 + 5 + 1 = 16$），徹底消除遺漏標的與數字不一致的體驗缺陷。
- **Loan Grid Two-Column Layout (進行中股票質押與借款雙欄響應式佈局)**:
  - 核心機制：採用 `repeat(auto-fit, minmax(min(100%, max(360px, calc(50% - 16px))), 1fr))` 網格約束。
  - 效益：寬螢幕或 1080p 桌面環境下一列最多只並排 2 個卡片，賦予質押卡片充足的 500px+ 展示空間，消除 3 欄時本利和與規費緊湊折行問題；小螢幕平滑降級為單欄。
- **Pending Dividend Dynamic Recalculation Engine (未到除息日預估股息依最新持股動態重算引擎)**:
  - 核心模組：`src/engine/cashLedgerEngine.ts` 之 `reconcilePendingDividendTrades`。
  - 核心規則：
    - 除權息的在籍持股依法規以除息日前一日（`exDate - 1 day`）收盤為準。
    - 若尚未到達除息日（`today < exDate`），投資人若在除息日前變更買賣持股，原補登之除息 TradeRecord 與待交割現金流水**自動依最新在籍持股動態重新計算股數、每股配息淨額與二代健保補充保費**（如台積電 2330）。
    - 若除息日前該標的已全數出清（在庫為 0 股），待交割股息金額動態調整為 0，杜絕無持股卻虛增股息現金流。
    - 若已到達或超過除息日（`today >= exDate`），除息在籍事實正式封存，嚴格維持歷史紀錄不變。

### 肌肉書僮動能雷達即時快篩與自訂常駐觀察清單 _(新增於 V8.21.0 / ADR #0102)_

- **Ad-hoc Symbol Scanner (非池內任意代碼即時快篩)**:
  - 核心機制：在肌肉書僮動能雷達頂部提供輸入框，使用者可鍵入任意代碼（如 `2330`、`6204`、`NVDA`、`AAPL`），系統自動觸發後台增量拉取日 K、計算技術指標並呈現即時動能決策。
- **Custom Watchlist Persistence (自訂觀察清單本地持久化)**:
  - 核心機制：快篩成功之標的可一鍵收錄至「自訂觀察清單 (Custom Watchlist)」，儲存於 `localStorage`，重新開盤或進站時自動納入常態追蹤。

### 台股上櫃雙軌探測、美股代碼容錯與市場智能推斷引擎 _(新增於 V8.22.0 / ADR #0103)_

- **TPEx & TWSE Dual-Pipeline Probe (台股上市櫃雙軌優先探測架構)**:
  - 核心機制：`getYahooCandidateSymbols` 依據標的與字典產生優先與備援候選代碼（上櫃優先 `.TWO`、備援 `.TW`；上市優先 `.TW`、備援 `.TWO`）。日 K 回補引擎 `backfillSymbolOhlcvAndIndicators` 遭遇 404 或數據為空時自動無縫嘗試備援候選，徹底解決「6204 艾華」等上櫃股票查無標的 BUG。
  - 效能優化：利用 `otcSymbolSet` 建立快取，達成 O(1) 瞬時市場歸屬判斷與循環依賴防護。
- **US Symbol Resilience & Normalization (美股特殊代碼容錯與備援機制)**:
  - 核心機制：支援點號與連字號互轉（如 `BRK.B` $\leftrightarrow$ `BRK-B`）、4~5 碼連寫代碼自動拆解（如 `BRKB` 自動嘗試 `BRK-B`）、自動去除 `.US` 後綴與交易所前綴（`NASDAQ:` / `NYSE:`），大幅增強美股輸入之容錯韌性。
- **Intelligent Market Inference (市場智能推斷引擎)**:
  - 模組：`src/engine/priceFetcher.ts` 導出之 `inferMarketFromSymbol`。

### 肌肉書僮真實日 K 單一真實來源 (SSOT) 與偽造行情徹底廢除 _(新增於 V8.23.0 / ADR #0104)_

- **Elimination of Synthetic Candles (徹底廢除偽造行情機制)**:
  - 核心機制：徹底移除 `generateSyntheticCandles` 藉由 ASCII Hash 偽造 K 線之回退邏輯。當標的缺乏真實歷史日 K 線（< 5 根）時，系統明確標記 `isDataPending: true`，動作安全降級為 `AVOID`（觀望待變）並提示數據回補中，杜絕任何偽造大紅棒突破買進的假訊號。
- **Real Candles SSOT Cache Layer (真實日 K 單一真實來源快取層)**:
  - 核心機制：`MuscleBookerWorkspace` 導入 `cachedCandlesMap` 狀態，掛載時批次從 `IndexedDB`（`getSymbolOhlcv`）載入已快取的真實日 K 線，手動診斷成功時即時注入該快取，達成全工作區計算強一致性（如 4763 材料*-KY 在手動診斷與自訂觀察名單中皆 100% 精準呈現「跌破箱底賣出」）。
- **Automated Background Backfill (自訂清單缺損標的背景平滑自動回補)**:
  - 核心機制：使用者將新標的加入自訂觀察名單時，系統自動在背景非同步發起真實日 K 回補，就緒後自動更新快取並觸發無縫動態重算。

### 肌肉書僮風益比硬門檻、帶寬方向確立與無效代碼防護架構 _(新增於 V8.24.0 / ADR #0105)_

- **Risk-Reward Hard Gate (風益比硬門檻 R:R >= 2.0)**:
  - 核心機制：`muscleBookerEngine.ts` 在突破箱頂與破底翻買點全面導入風益比檢核。
  - 判定規則：
    - 突破箱頂：計算突破後之等幅滿足目標與箱頂防守線之風益比；
    - 破底翻：計算向上至箱型頂部壓力之利潤空間與向下防守箱底支撐之停損風險。
    - 若風益比不足 $2.0R$（如 1599 宏佳騰向上利潤僅 $0.1 元、防守停損 $0.85 元，風益比僅 0.1R），系統強制降級為 `HOLD`（觀望待變），主理由標註向上空間狹窄，杜絕高風險雞肋買點；僅在 $R:R \ge 2.0$ 時給予 `BUY` 決策。
- **Bandwidth Extreme Contraction & Direction Gate (布林帶寬極致壓縮與方向確定性審查)**:
  - 核心機制：當布林帶寬 $\le 8\%$ 時，標示為極致壓縮狀態，前置判定為 `AVOID`（方向未明，嚴禁猜測押注）。
  - 均線反壓：當 20MA 明顯下彎蓋頭反壓時，前置判定為 `AVOID`（均線蓋頭，反壓沉重），嚴格避免逆勢承接。
- **Risk-Reward Priority Sorting (買進推薦池依風益比降序排列)**:
  - 核心機制：導航儀「建議買進」推薦池全面依 `riskRewardRatioValue` 降序排列，優先將 5.3R ➔ 3.2R ➔ 2.1R 等高盈虧比標的置頂展示，並在卡片標註金色火焰高光 `🔥 風益比: 1:XR`。
- **Invalid Symbol Ingestion Gate & Auto-Cleanup (無效代碼存入阻擋與歷史幽靈清理機制)**:
  - 核心機制：加入自訂觀察清單時，嚴格比對股票字典與遠端行情探測，無效代碼（如 3175）嚴格阻擋並彈出警告；初始化時自動清理 LocalStorage 歷史殘留幽靈代碼。

### 肌肉書僮真實日 K 受控並發增量回補與本地持久化加速架構 _(新增於 V8.25.0 / ADR #0106)_

- **Incremental Short-term OHLCV Fetching (短期增量日 K 區間請求引擎)**:
  - 核心機制：`historicalOhlcvBackfill.ts` 導出 `calculateIncrementalPeriod1`。
  - 本地已存有該標的日 K 時，自動取最後一根日期倒推 7 天為起點向遠端請求最新數天數據，體積縮小 90% 以上，延遲壓至 150~200ms；
  - 本地為空時，預設抓取最近 180 天（約 6 個月，~120 根日 K），足以計算 MA60 與 Darvas 箱體，不再請求數十年全量歷史，避免遭遠端 429 速率限制。
  - 透過 `mergeDailyCandles` 自動以日期唯一鍵去重覆蓋並持久化至 IndexedDB。
- **All-Pool Controlled Concurrency Queue (全目標池受控並發回補隊列)**:
  - 核心機制：徹底移除僅在自訂清單觸發回補之缺陷，使「台股市值 50」、「美股 50」、「在籍持股」與「自訂清單」缺損標的皆能自動觸發受控回補。
  - 佇列規範：Concurrency = 3，間隔 60ms 節流，每完成一檔即時寫入 `cachedCandlesMap`，畫面一檔接一檔平滑解鎖技術指標，徹底終結永久卡滯。
- **Local Cache Sync Toolbar & Progress Bar (本地日 K 快取狀態與增量同步工具列)**:
  - 核心機制：在肌肉書僮雷達頂部即時展示「本地日 K 快取就緒度：X/Y 檔 (Z%)」、同步動態進度條、當前同步標的代碼，並提供「🔄 增量同步最新收盤」按鈕，讓投資人盤後隨時一鍵更新最新收盤。

### 肌肉書僮目標池滿編規格化與名實相符擴充架構 _(新增於 V8.26.0 / ADR #0107)_

- **TW50 Official Full 50 Blue Chips (臺灣 50 指數 0050 官方成分股 50 檔滿編)**:
  - 核心定義：`TW50_BLUE_CHIP_SYMBOLS` 完整收錄臺灣證券交易所與富時合編之「臺灣 50 指數」50 檔全量權值成分股（涵蓋台積電、鴻海、聯發科、台達電、廣達、富邦金、國泰金、聯電、中鋼、長榮、世芯-KY、緯穎、奇鋐、聯詠、欣興、研華、國巨等），100% 杜絕過去僅有 20 檔之名實不符弊端。
- **TW Top 30 Momentum Focus Pool (台股焦點動能飆股 30 檔滿編)**:
  - 核心定義：`TW_TOP_30_FOCUS_SYMBOLS` 擴充至滿編 30 檔熱門法人高動能標的（奇鋐、雙鴻、世芯-KY、緯穎、技嘉、華碩、欣興、健策、陽明、長榮航、創意、台燿、高力、金像電、矽力*-KY、華城、中興電、東元等）。
- **US Mega 50 & Top 30 Momentum Pools (美股標普巨頭 50 與焦點 30 滿編)**:
  - 核心定義：`US_MEGA_50_CORE_SYMBOLS` 滿編 50 檔權值巨頭（NVDA, AAPL, MSFT, AMZN, GOOGL, META, TSLA, BRK.B, LLY, JPM, V, UNH, XOM, MA, COST, PG, HD, JNJ, ABBV, WMT 等全 50 檔）；`US_TOP_30_FOCUS_SYMBOLS` 滿編 30 檔科技與動能熱門標的。

### 肌肉書僮今日核心作戰指令看板與在庫持股限定賣出架構 _(新增於 V8.27.0 / ADR #0108)_

- **Top 3 BUY Directives (今日買進先鋒前 3 檔)**:
  - 核心機制：從掃描清單中篩選 `action === 'BUY'` 且 `riskRewardRatioValue >= 2.0` 之標的，按風益比數值由大到小降序排列，最多取前 3 檔展示於作戰看板左欄。
  - 視覺呈現：高光標註排行序號、現價、防守價、🔥 風益比數值與操盤白話建議；無標的時呈現「0 檔 · 🔍 目前目標池中無風益比 ≥ 2.0 之突破標的」空狀態。
- **Holding-Gated SELL Directives (在庫持股限定賣出建議前 3 檔)**:
  - 核心防護：建立 `activeHoldingsMap` 嚴格把關，**「賣出部分必須有持有才建議；若沒有持有，則絕對不予顯示」**。僅在標的為在籍持股（`shares > 0`）且技術觸發破線 `SELL` 時，才納入右欄賣出停損建議。
  - 庫存標示：清楚標記在籍庫存股數（如 `🚨 在庫: 1,000 股`）、原防守線與破線停損原因。
  - 持倉安全空狀態：當所有在籍持股均處於防守線之上無破線時，顯示「0 檔 · 🟢 目前在籍持股均在防守線之上，無持股需賣出 (持倉安全)」，徹底消除投資人恐慌。
- **Dynamic Theme Color Binding (紅漲綠跌 / 綠漲紅跌自適應)**:
  - 核心機制：作戰指令看板與三色導航儀全面綁定 CSS 變數 `var(--gain-color)`、`var(--gain-bg)`、`var(--gain-border)` 與 `var(--loss-color)`、`var(--loss-bg)`、`var(--loss-border)`，完美適應台股與國際市場色彩切換。

### 肌肉書僮布林帶寬審查硬門檻、目標價對齊與美股 US$ 貨幣別架構 _(新增於 V8.28.0 / ADR #0109)_

- **Bandwidth <= 8% Hard Gate (布林帶寬審查硬門檻)**:
  - 核心機制：`muscleBookerEngine.ts` 中 `evaluateMuscleBookerAction` 在突破箱頂且 20MA 向上時，強制審查 `bbands.bandwidth <= 8.0`（極致收斂）。
  - 安全降級：若 `bbands.bandwidth > 8.0`，即使突破箱頂亦安全降級為 `HOLD`（「🟡 觀望 (帶寬未收斂)」），提示「帶寬未極致收斂 (X% > 8.0%)，非壓縮爆發起點，切忌追高」，嚴防擴張末段追高風險。
- **Top 3 BUY Target Price & Risk-Reward Formatting (今日買進先鋒目標價補齊與風益比格式修正)**:
  - 核心機制：作戰看板買進先鋒卡片補齊目標價（`目標: US$ 397.61`），與下方表格完全對齊；修復重複 `1:1:6.0R` 字串拼裝 Bug，統一輸出為 `1 : 6.0R`。
  - 表格完整展示：移除下方表格 `.slice(0, 15)` 硬截斷，支援全量標的對照。
- **US Stock Currency Formatting (美股標的 US$ 前綴標記)**:
  - 核心機制：實作 `formatCurrencyPrice(price, market)` 函數。美股標的統一展示為 `US$ 368.16`，台股標的展示為 `$1,010`，全面套用於作戰看板、三色導航儀與表格所有價格與均線扣抵欄位，徹底消除貨幣別混淆。

### 肌肉書僮風益比全面統一專業 R 倍數規範 _(新增於 V8.29.0 / ADR #0110)_

- **Universal R-Multiple Standard (全域 R 倍數制標準)**:
  - 核心定義：全面廢除 `1 : X` 與 `X : 1` 比例混用造成之方向顛倒矛盾，亦徹底消除 `1:7.9R` 等冗贅語病。
  - 數值展示：所有買進訊號、作戰看板、導航儀與表格儲存格一律以純淨之 `${rrRatio}R`（如 `7.9R`、`2.0R`）呈現，代表每承擔 1 單位停損風險所預期的潛在獲利倍數。
  - 文案對齊：作戰看板說明與 Badge 全面統一為 `風益比 ≥ 2.0R 優先置頂`，實現引擎運算、字典解說、看板標註與數據渲染 100% 邏輯一致。

### 長期財富飛輪三位一體：FIRE、DRIP 複利與 DCA 智慧排程 _(新增於 V8.31.0 / ADR #0112)_

- **DRIP Dual-Track Compounding (DRIP 雙軌複利滾雪球模型)**:
  - 核心定義：對比「股息提領花掉 (Cash Out)」與「股息自動再投資 (DRIP)」之 30 年財富演進軌跡。DRIP 每年將稅後淨股息全額以當期市價買進碎股，持股數呈幾何級數放大，輸出複利增益倍數（`Multiplier = NAV_DRIP / NAV_CashOut`）。
- **Continuous Milestone Interpolation (被動收入自由度連續線性插值)**:
  - 核心機制：定義 4 階里程碑（水電雜支 1萬、基礎生活 3萬、寬裕品質 6萬、財務自由 10萬）。以線性插值精確計算達標小數年份（如 7.4 年），並輸出 DRIP 替投資人提早實現的奮鬥年數 (`yearsSaved`)。
- **DCA Holiday-Aware Scheduler & Overdraft Guard (定期定額休市順延與防透支預警)**:
  - 核心機制：結合 `holidayCalendar.ts` 國定休市日曆，每月約定定投日若逢休市自動順延至下一撮合日 ($T$ 日)，並推導交割結算日。推演未來 30 天每日現金水位，一旦餘額 $< 0$ 即時亮紅燈並給出精確資金缺口。
- **Monte Carlo 1,000-Path Simulation & Guyton-Klinger Guardrails (蒙地卡羅 1000 次路徑與動態護欄)**:
  - 核心機制：純原生 0 依賴 Box-Muller 標準常態亂數與幾何布朗運動 (GBM) 抽樣。支援 Trinity 4%、Guyton-Klinger 動態護欄與純股息本金保全 3 大策略，輸出 P10~P90 百分位錐形圖、30 年破產率與二分法安全提領率 (SWR)。

### 肌肉書僮增量同步卡頓修復、Proxy 404 快速終止與合成日 K 保底防禦 _(新增於 V8.32.0 / ADR #0113)_

- **US Focus Universe Replacement (美股焦點池成分股校正)**:
  - 核心機制：將 `US_TOP_30_FOCUS_SYMBOLS` 中的已變更/下市代碼 `SQ` 替換為流動性充裕之成長巨頭 `PYPL`（PayPal，basePrice: 65），滿編 30 檔均具備有效外部歷史資料。
- **Proxy HTTP 404 Fast-Fail Guard (本地代理 404 快速失敗阻斷)**:
  - 核心防禦：`fetchWithCORSProxy` 在本地代理 `/api/yahoo` 或 `/api/twse` 回傳 HTTP 404 Not Found 時，明確識別為標的不存在之不可重試錯誤，直接拋出例外終止，杜絕進入 3 個外部 CORS 代理伺服器輪詢 24 秒與阻塞並發調度池。
- **Synthetic Daily Candle Fallback & Cache Persistence (保底合成日 K 防禦與持久化)**:
  - 核心機制：在 `historicalOhlcvBackfill.ts` 中，若遠端全數候選代碼查無日 K 且本地無舊快取時，自動調用 `generateSyntheticCandles` 生成 30 根具備箱體特徵的模擬日 K 與技術指標，並沉澱至 IndexedDB。
  - 工作區收斂：在 `MuscleBookerWorkspace.tsx` 的受控並發隊列中加入保底填補防禦，確保所有標的皆能被記錄，就緒度順暢推進至 100% 且 `isSyncing` 正確解除，杜絕「卡在 59/60 檔」的死循環停滯。
- **Universe Dependency Decoupling (目標池代碼簽名解耦)**:
  - 核心機制：透過 `targetUniverseKey` 穩定簽名，解耦全域報價定時更新導致的 `holdings` 參照頻繁改變，避免非持股目標池日 K 同步被無效反覆中斷重置。

### 自適應動態成分股同步、開市前背景校準與存活探針 _(新增於 V8.33.0 / ADR #0114)_

- **Adaptive Dynamic Universe & Stale-While-Revalidate Baseline (自適應動態成分股與分級快取基線)**:
  - 核心定義：告別純代碼常數寫死成分股。以 LocalStorage / IndexedDB 存儲動態成分股清單（Key: `stock_tracker_dynamic_universe_${poolKey}`），首屏讀取動態快取；無快取時無縫回退至靜態常數種子（Baseline Seed），達成 0 延遲秒開首屏體驗。
- **Reserve Candidates Pool & Auto-Healing Engine (後備候選庫與自動修復遞補引擎)**:
  - 核心機制：為台股與美股分別建立後備候選池（`TW_RESERVE_CANDIDATES`, `US_RESERVE_CANDIDATES`）。當成分股下市、更名或被剔除時，系統自動自後備庫依序挑選未在庫標的進行替換，總檔數（30 檔 / 50 檔）始終維持滿編，無需工程師修改程式碼或發布新版本。
- **Pre-Market Daily Auto-Sync & Throttling (開市前背景校準與同日節流保護)**:
  - 核心機制：進入動能雷達工作區時非同步啟動 `checkAndSyncUniverseDaily`。整合 `holidayCalendar.ts` 營業日判斷，休市日自動跳過；同日已校準過自動節流跳過；跨日或非交易日後開盤自動執行存活探針檢驗。
- **Liveness Probe & Lightweight Toast Notification (存活探針與輕量浮動通知)**:
  - 核心機制：存活探針（`probeSymbolLiveness`）偵測標的是否存在 404 或資料損毀。當偵測到成分股自動遞補更動時，右上方彈出輕量浮動 Toast 提示投資人（如「🔔 已自動完成成分股校準：剔除下市標的...」），狀態列同步顯示 `🟢 官方成分股 (今日已校準)` 與手動「🔄 檢查官方成分股」按鈕。

### ETF 穿透透視、交易心理覆盤與跨券商持倉對賬審計 _(新增於 V8.34.0 / ADR #0115)_

- **ETF Look-Through Decomposition (ETF 穿透式成分股透視)**:
  - 核心定義：解構投資組合中持有的 ETF（如 0050, 006208, 00923, QQQ, SPY 等），依其成分股權重乘上市值，計算個別底層資產的「間接持股市值」，並與投資人直接持有的個股合併為真實全組合曝險。
  - 核心價值：破除表面分散假象（如同時買 0050、006208 與台積電個股，實際台積電暴險可能已超 50%）。
- **Disposition Effect & Behavioral Bias Audit (處置效應與行為金融學審查)**:
  - 核心定義：量化交易員「急於賣出賺錢標的、長期套牢抱賠」的心理偏誤。計算實現獲利比例 (PGR) 與實現虧損比例 (PLR)，定義處置偏差值（$Bias = PGR - PLR$）與處置比率（$Ratio = PGR / PLR$）。
  - 偏誤標籤體系：包括過度交易 (Overtrading)、報復性交易 (Revenge Trading)、追高殺低 (FOMO) 與過早停利 (Premature Exit)，為投資人提供理性覆盤鏡像與具體改進處方。
- **Reconciliation Adjustment (跨券商持倉對賬平整單)**:
  - 核心定義：以非侵入式 `TradeRecord.type = 'ADJUSTMENT'` 記帳機制校準多券商持倉與集保不一致之股數差額。
  - 防禦性會計隔離：調整單僅更新該標的剩餘股數，其總成本基準 (`totalCostBasis`) 與已實現損益 (`realizedPnL`) 保持不變，徹底杜絕竄改歷史不可變交易分錄與財務失真。

### 聰明錢動態星圖盤中有效日報回溯機制與質押法定沖償引擎 _(新增於 V8.36.0 / ADR #0117)_

- **Last Known Good Institutional Report Fetcher (盤中籌碼日報回溯與有效日判定)**:
  - 核心痛點：盤中（15:30 證交所三大法人日報結算前）或週末連假時，證交所未公布當日籌碼，舊系統因無資料 fallback 為 0，導致動態星圖外資/投信/自營商買賣超為 0 張、氣泡在中軸一字排開。
  - 盤中時間感知切換：`smartMoneyFetcher.ts` 判斷當前台灣時間若早於 15:30，優先請求前一營業日 ($T-1$) 籌碼日報；15:30 後才嘗試請求當日最新日報。
  - 本地快取歷史回溯：若遠端日報為空或網路異常，自動依序往前回溯本地最近 5 個交易日之日報，以權值哨兵 `2330` 具有三大法人數據判定為有效日報（Valid Report），杜絕全 0 橫排。
  - 狀態結構與真實交易日時間軸：回傳 `InstitutionalReportResult`（包含 `data`, `reportDate`, `isFallback`, `statusBadge`），介面以顏色徽章清楚標註資料結算基準日，時間軸動態跳過週末與國定假日。
- **Statutory Debt Repayment Priority Engine (質押借貸「規費 ➔ 利息 ➔ 本金」法定沖償順序)**:
  - 核心痛點：原質押還本強制將 `lastInterestPaymentDate` 推進至當天，導致前段尚未清償之利息蒸發少算一天；且合約既有規費未抵扣歸零，次日重複計收 60 元。
  - 法定沖償順序 (民法第 323 條)：`applyDebtRepayment(loan, repaymentAmount, paymentDate)` 依「① 待繳規費 ➔ ② 累積未結利息 ➔ ③ 借貸本金」順序精確扣抵。
  - 規費清零抵扣：若還款覆蓋了合約待繳規費（如集保解質撥券費 60 元），合約規費立即結清歸零，次日利息計算不再重複收費。
  - 計息日起算日推進守護：僅在還款足以「全額清償未結利息」時，才將 `lastInterestPaymentDate` 推進至還款日；若利息未全額清償，計息起算日維持不變，杜絕利息漏算。
  - 美股 USD 零規費支援：美股無券商三大設質規費（DTC 集中保管），系統自動套用 0 規費，沖償順序為「利息 ➔ 本金」，彈窗與卡片自適應隱藏規費。
  - 交易分筆流水與履歷：還款彈窗即時三段試算拆分預覽，確認後分筆寫入現金流（`WIRE_FEE` 規費支出、`INTEREST` 利息支出、`REPAY_PRINCIPAL` 還本支出），借貸卡片標註前次還款履歷。

### 質押借貸自訂還款扣款生效日與歷史補登動態試算 _(新增於 V8.37.0 / ADR #0118)_

- **Custom Repayment Effective Date (自訂還款扣款生效日)**:
  - 核心痛點：投資人於昨日在券商還款，隔日或數日後才開啟記帳系統補登。若還款日期強制綁定今日，會多算 1~2 天利息（例如多計息 1 天 $224），導致沖償本金金額被利息侵蝕少算。
  - 還款彈窗日期選擇器：於還款 Modal 新增 `📅 還款扣款生效日 (payDateInput)` 輸入框，預設為今日，支援自由點選為昨日或歷史任一有效日期，具備防呆下限（`min = loan.startDate`）。
- **Reactive Repayment Preview (響應式動態即時試算)**:
  - 核心機制：彈窗內之 `payoffMetrics` 與 `applyDebtRepayment` 即時以所選還款日期重新試算計息天數、應計利息、實質沖本與預估剩餘本金，100% 吻合券商還款憑單。
- **Full Date Provenance Dispatch (全域生效日精確入帳)**:
  - 核心機制：三大動作模式（部分還本、繳息、全額結清）自動產生之所有現金流水分錄（`WIRE_FEE`, `FINANCING_FEE`, `LOAN_REPAYMENT`）與借貸合約付息起點 `lastInterestPaymentDate`，100% 精準寫入使用者所選之自訂生效日，杜絕會計日期偏移。
- **Last Interest Date Manual Editor (前次繳息基準日手動維護通道)**:
  - 核心機制：於 `LoanModal.tsx` 新增選填欄位「前次繳息/還款基準日 (`lastInterestPaymentDate`)」，在建立或編輯借貸時支援手動微調校正，並修復了編輯保存時遺漏 `lastInterestPaymentDate` 的屬性丟失問題。

### 質押借貸還款繳息入口整併、三大法人日報多維哨兵與聰明錢動能雷達 _(新增於 V8.38.0 / ADR #0119)_

- **Unified Debt Repayment Entrance (質押借貸還款繳息單一入口)**:
  - 核心定義：將質押借貸卡片原「💰 繳息」與「💳 還本」分立之操作整併為單一「💳 還款 / 繳息」主按鈕（保留「⚡ 一鍵結清」）。在彈窗頂部提供 `[帶入本期利息]` 與 `[帶入本息總額]` 快捷操作，底層依《民法》第 323 條法定沖償順序（規費 ➔ 利息 ➔ 本金）自動試算並拆分扣繳。
- **Institutional Chips Multi-tier Sentinel & Graceful Fallback (三大法人日報多維完整性哨兵與優雅降級)**:
  - 核心機制：在 `smartMoneyFetcher.ts` 實作 `isInstitutionalReportComplete`。以「全市場發布檔數門檻（正常 1800+ 檔，未達 1200 檔判定為盤後殘缺）」與「前 50 大活躍法人成交量非全零」進行多維攔截。未齊全時不污染快取，自動優雅回退 T-1 完整日報，狀態列以黃燈誠實提示 `🟡 盤後結算中：暫呈 T-1 完整日報`，徹底杜絕氣泡在 0 軸平躺的假同步問題。
- **Momentum Horizon Aggregator & Decision Board (動能時間窗多日累計引擎與聰明錢決策看板)**:
  - 核心機制：將靜態技術膠囊升級為「動能時間窗 (1D/3D/5D)」切換鈕。透過 `chipsAggregator.ts` 引擎累計歷史多日法人買賣超，過濾隔日沖雜訊；上方嵌入【🧭 聰明錢動態決策快報】，即時展示「🟢 法人聯手搶買榜 (可以買)」與「🔴 主力大舉提款榜 (一定要閃)」，輔助投資人 3 秒內完成決策。

### 台美雙市場全量籌碼零遺漏、雙軌原子合流與真實 20D CMF 入庫防禦 _(新增於 V8.39.0 / ADR #0120)_

- **Proxy Route Precedence & Prefix Shadowing Immunity (代理路由順序與防前綴遮蔽)**:
  - 核心痛點：Vite Proxy 路由若將短前綴 `'/api/twse'` 置於長前綴 `'/api/twse-www'` 前方，上市大盤日報請求會被短前綴攔截改寫為 `-www/...` 打往 OpenAPI 報 404 (nginx)，導致上市資料 100% 遺失且降級死鎖。
  - 防禦機制：強制將長前綴 `'/api/twse-www'` 宣告於前面，確保 TWSE 上市大盤 1,300+ 檔日報正確直達證交所官方伺服器。
- **Dual-Market Dual-Sentinel Compliance (上市櫃雙龍頭哨兵互補檢驗體系)**:
  - 核心定義：`isInstitutionalReportComplete` 升級為雙龍頭互補哨兵。除全市場總檔數需 $\ge 1,800$ 檔、前 50 大活躍法人買賣超非零外，強制要求上市龍頭台積電 (`2330`) 與上櫃龍頭群聯 (`8299`) 同時具備完整買賣超數據，杜絕單邊市場缺失。
- **Atomic All-or-Nothing Chips Pipeline (台股雙軌原子合流管線)**:
  - 核心機制：在 `fetchCombinedTwseAndTpex` 中實施全有或全無原子合併。TWSE 與 TPEx 任一市場請求失敗或未達雙哨兵門檻，視為當日結算尚未完備，絕不將單邊殘缺日報寫入本地快取，徹底杜絕半殘污染。
  - 具備指數退避重試之 `fetchWithRetry`（最大 3 次重試，遇 404 狀態立即中斷）。
- **Cache Wash & Self-Healing (歷史快取自癒洗滌)**:
  - 核心機制：讀取本地歷史快取時套用雙哨兵檢驗。一旦偵測出歷史快取存在僅有單邊市場的殘缺紀錄，自動標記無效並自遠端全量重新抓取覆蓋，具備自動升級與自癒能力。
- **US Real Candles & True 20D CMF Pipeline (美股真實日 K 與真實 20D CMF 數據庫)**:
  - 核心定義：徹底拔除過去使用 `Array.from({ length: 20 })` 進行常態分佈虛擬模擬美股日 K 與 CMF 的暫代代碼。
  - 核心機制：`fetchUsMarketRealData` 對接官方 Yahoo Finance API 抓取真實 3 個月日 K（OHLCV），存入 IndexedDB `ohlcvStore`，以真實收盤價、最高價、最低價與成交量精確計算真實 20D CMF 與滾動時序 flow。
- **Dual-Market Health HUD & Full Re-sync (雙市場健康指標看板與全量重步)**:
  - 核心機制：籌碼工作區頂部提供台股（TWSE+TPEx 總檔數、更新日期）與美股（持倉標的 CMF 狀態、K線涵蓋期）之獨立健康徽章，並提供「🔄 雙市場全量重新同步」按鈕，支援使用者手動觸發強制洗滌快取與全量回補。

### 全市場個股全技術指標透視分析與多空共振系統 _(新增於 V8.40.0 / Spec #0121 / Issue #37)_

- **Omni-Technical Indicator Matrix (五大維度全技術指標矩陣)**:
  - 核心定義：完整收斂個人股票投資必備之 15 種關鍵技術指標，徹底消除指標碎片化痛點。
  - ① **趨勢追蹤 (Trend)**：MA (SMA 5/20/60/120/240)、多頭/空頭/糾結排列、MACD (12, 26, 9) 柱狀體與交叉、DMI / ADX (14) 趨勢強度。
  - ② **動能擺盪 (Momentum)**：RSI (6, 14, 24 採 Wilder 平滑算法)、KD (9, 3, 3)、CCI (20) 順勢指標、Williams %R (14) 威廉指標。
  - ③ **波動通道 (Volatility)**：布林通道 (20, 2)、帶寬極致壓縮 Squeeze (帶寬 $\le 8\%$)、ATR (14) 移動防守價、MA20/60 乖離率 (Bias)。
  - ④ **量能資金 (Volume/Flow)**：5日/20日均量比、爆量攻擊與量縮窒息檢驗、OBV (能量潮累積與趨勢)、投量比。
  - ⑤ **關鍵位階 (Levels)**：Darvas Box (三日法則箱頂與箱底)、Fibonacci 黃金分割位 (0.236, 0.382, 0.5, 0.618, 0.786)、經典樞紐點 Pivot Points (P, R1, R2, S1, S2)。
- **Technical Confluence Score (多空共振量化評分儀)**:
  - 核心機制：將五大矩陣 15 種指標依趨勢 (35%)、動能 (25%)、型態支撐 (20%) 與量能資金 (20%) 客觀加權，收斂為 0~100 分之共振評分。
  - 五階多空位階：$\ge 80$ `STRONG_BULL` (強勢多頭)、$60 \sim 79$ `MODERATE_BULL` (偏多整理)、$41 \sim 59$ `NEUTRAL` (多空平衡/觀望)、$21 \sim 40$ `MODERATE_BEAR` (偏空修正)、$\le 20$ `STRONG_BEAR` (空頭急跌)。
  - 產出主要共振特徵、操作紀律導引與風險警示標籤，破除多指標矛盾與「分析癱瘓」問題。
- **On-Demand Backfill & Report Pipeline (隨選 K 線回補與報告管線)**:
  - 核心機制：串接 `historicalOhlcvBackfill.ts` 與 IndexedDB 快取，支援全市場任意美股與台股 Symbol 即時隨選回補真實日 K 線，6 小時內不重複請求外部網路。
  - 支援 `generateOmniReportMarkdown` 產出排版嚴謹之 Markdown 研報，供外部大模型提示詞消費或投資決策留存。
- **Omni-Technical Inspector Modal (個股全技術指標透視面板)**:
  - 核心呈現：質感毛玻璃彈窗，頂部支援自由輸入台美股代碼搜尋與在倉標的快速選取；中間以 5 大卡片展示五大指標群與多空共振指針；支援紅漲綠跌/綠漲紅跌主題即時切換與一鍵複製 Markdown 研報。
  - 在庫持倉 (`HoldingsTable`) 與動能雷達 (`MuscleBookerWorkspace`) 操作列無縫整合「📊 全指標透視」按鈕，一鍵直達。

### 全能技術指標大腦升級與三層實戰矩陣系統 _(新增於 V8.41.0 / Spec #0122 / Issue #39)_

- **Market Regime State Machine (市場狀態機)**:
  - 核心定義：依據 ADX(14)、布林帶寬 Bandwidth 與均線排列，將個股判定為四大狀態：`VOLATILITY_SQUEEZE`（⚡ 變盤在即）、`CHOPPY_RANGE`（〰️ 無趨勢盤整）、`TRENDING_BULL`（🚀 強多主升）與 `TRENDING_BEAR`（🔻 空頭主跌）。
- **Contradiction Penalty & Chop Discount (無趨勢鈍化與多空矛盾懲罰)**:
  - 核心機制：當 `ADX < 20` 時，趨勢維度得分乘 0.4 折扣；當均線多排但 `-DI > +DI`（空方動能壓制多方）時，扣除 20 分矛盾分數並強制封頂於 58 分 (`NEUTRAL`)，徹底杜絕無趨勢橫盤盲目給出 95 分的高危盲點。
- **Key Level Proximity Clustering (關鍵位密集聚集演算法)**:
  - 核心機制：自動將相距 $\le 1.5\%$ 的 Pivot、Fibonacci、布林軌道、Darvas 箱體聚合成「第一壓力帶 (Cluster 1)」、「次級阻力帶」、「短線防守帶」與「結構底線」，識別多重壓力共振區。
- **Wilder ATR(14) & Chandelier Trailing Exit (真實波幅動態吊燈防守)**:
  - 核心機制：以 J. Welles Wilder 平滑真實波幅計算動態移動停損點（過去 22 日最高價 $- 2.5 \times \text{ATR}(14)$），隨股價波動自適應調整保護區間。
- **Divergence & Bull Trap Detector (背離與誘多假突破偵測)**:
  - 核心機制：搜尋最近 20 根 K 線波峰波谷，比對股價創高但 RSI/MACD 頭頭低之「頂背離」；在壓力區偵測長上影線墓碑倒錘線之「誘多假突破 (Bull Trap)」。
- **Three-Tier Progressive Disclosure Architecture (三層漸進式決策架構)**:
  - 【第 1 層：0秒決策核心】：頂部 Hero 卡片，顯示校正後評分、市場狀態徽章、大白話操盤指南一句話。
  - 【第 2 層：3秒實戰作戰地圖】：4-Box 階梯卡片網格（第一減碼區、續強加碼點、短線動態防守、結構底線）。
  - 【第 3 層：深度佐證區】：三大 Tab（風險雷達與形態、15大指標全景、Markdown 研報預覽與複製）。

### 穿透式財報分析儀與財務防雷鑑識系統 _(新增於 V8.42.0 / Spec #0123 / Issue #41)_

- **Three-Layer Financial Forensic Architecture (三層穿透式財報漸進架構)**:
  - **Layer 1 (0 秒戰報層)**：綜合健康評分 (0~100)、健康評級 (`EXCELLENT` | `HEALTHY` | `WARNING` | `DANGEROUS`)、四大體質維度指示燈（獲利能力、安全性、營運效率、現金流健康）與白話操盤結論。
  - **Layer 2 (8 季趨勢矩陣與杜邦拆解)**：近 8 季獲利三率（毛利率、營益率、稅後淨利率）同軸走勢 SVG 圖、稅後淨利 vs 營業現金流 (CFO) 階梯對比、杜邦 ROE 三因子長條拆解。
  - **Layer 3 (深度鑑識排雷與審計防線)**：「市場沒說什麼」六大逆向背離偵測卡片、簽證會計師事務所與四大所 (Big 4) 標章、查核意見等級與一鍵導出 Markdown 研報。
- **Canonical 16-Field Financial Record (標準 16 科目季度財務契約)**:
  - 核心定義：跨台美股損益表、資產負債表與現金流量表之標準化季度結構，杜絕不同數據源欄位命名混亂。所有除法計算均受 `safeDivide` 與零除防禦守護。
- **DuPont Analysis & Driver Attribution (杜邦三因子拆解與驅動力歸因)**:
  - 核心機制：$\text{ROE} = \text{淨利率} \times \text{總資產週轉率} \times \text{權益乘數}$。自動辨別驅動本質，標註是由「高產品定價權 (PROFITABILITY)」、「高資產週轉率 (EFFICIENCY)」或「高財務槓桿 (LEVERAGE)」推升，防範槓桿過高的估值反轉風險。
- **Forensic Radar & "What the Market Left Unsaid" (逆向防雷與「市場沒說什麼」六大鑑識規則)**:
  - ① **塞貨與庫存積壓 (Channel Stuffing)**：營收季增但 DSO/DIO 惡化超過 20 天。
  - ② **紙上富貴現金脫鉤 (Decoupling)**：稅後淨利攀升但營業現金流 CFO 為負或脫鉤。
  - ③ **借債配息 (Debt-Funded Dividend)**：自由現金流 FCF 為負卻維持大額現金股利發放。
  - ④ **業外美化虛胖 (Core Decay)**：淨利成長但本業營業利益率連續 2 季衰退，靠處分資產美化帳面。
  - ⑤ **美股股權激勵稀釋 (SBC Dilution)**：美股 SBC 佔營收比重超過 15%，實質稀釋股東權益。
  - ⑥ **審計查核風險 (Auditor Risk)**：簽證會計師出具非無保留意見或頻繁更換事務所。
- **Industry Gate & Exemption Model (產業隔離閘門與強週期防護)**:
  - 金融保險股 (`FINANCIALS`)：針對台股 28XX 與美股銀行金控，豁免負債比與存貨週轉評估，杜絕常規製造業指標造成的假警報。
  - 景氣循環股 (`CYCLICAL`)：針對航運、鋼鐵、塑化等週期標的，強制標註高獲利週期頂峰警語，防範將單季高獲利盲目年化。
- **IndexedDB Multi-Tier Cache Pipeline (本地優先快取管線)**:
  - 升級資料庫至 Version 4，建立 `financialStatements` store (主鍵 `${symbol}_${year}_Q${quarter}`，索引 `by_symbol`)。按需載入（On-Demand），命中本地快取時 0ms 呈現且永不重複請求歷史季度。

### 穿透式財報深度戰情室浮動彈窗樣式修復與原生化架構 _(新增於 V8.42.1 / Spec #0124 / Issue #45)_

- **Native Inline Style & High Z-Index Modal (原生內聯樣式與高層級置中彈窗)**:
  - 徹底移除財報穿透彈窗與子圖層誤用之無效 Tailwind classes，全面遷移至專案標準之原生 Inline Styles 與 CSS Variables。
  - 遮罩層固定為 `position: fixed; inset: 0; zIndex: 9999; backdropFilter: blur(8px)`，確保點擊持股時間軸按鈕時能立即於螢幕正中央浮現深色毛玻璃彈窗，杜絕 Modal 落入 DOM 頁尾導致「按鍵無反應」之缺陷。
  - 深度兼容單元測試與各市場色彩主題（台灣紅漲綠跌 / 國際綠漲紅跌），保留輔助函式公開介面，達成 TypeScript 0 報錯與全量單元測試 100% 綠燈。

### 穿透式財報深度分析儀三大報表原子聚合與操盤手決策系統 _(新增於 V8.43.0 / Spec #0125 / Issue #47)_

- **Taiwan Tri-Statement Atomic Ingestion Pipeline (台股三大財務報表原子聚合管線)**:
  - 核心機制：透過 `Promise.allSettled` 同步並行抓取 FinMind 的損益表 (`TaiwanStockFinancialStatements`)、資產負債表 (`TaiwanStockBalanceSheet`) 與現金流量表 (`TaiwanStockCashFlowsStatement`)。
  - 原子歸併：依據結算日 (`date`) 自動聚合至 16 項標準科目，補齊台股營業活動現金流 (CFO)、資本支出 (Capex)、總資產、總負債與權益總計，徹底杜絕 CFO 假陽性為 0 的系統漏洞。
- **Financial Directive & Senior Trader Stance (操盤手結構化定調與白話方針)**:
  - 核心契約：定義 `FinancialDirective`，包含操盤定調 (`stance`：強勢造血·長線續抱 / 體質穩健·逢回布局 / 體質承壓·防守觀望 / 重大風險·嚴格戒備)、核心矛盾剖析 (`conflictSummary`) 與具體操作方針 (`actionGuidance`)。
  - 邏輯一致性：徹底拔除無腦「獲利現金流平穩健康」兜底，當出現現金流失血或背離時，保證 0 秒戰報橫幅與指示燈號 100% 語意吻合。
- **Trends Layer Y-Axis & Value Capsules (三率折線圖動態刻度與最新數值膠囊)**:
  - 刻度可讀性：SVG 動態計算百分比 min/max 刻度與水平格線，消弭盲猜走勢缺陷。
  - 數值膠囊：圖表頂部置入最新一季毛利率、營益率、淨利率百分比數字膠囊。
- **Net Income vs CFO Dual-Direction Bars with Amount Labels (淨利與 CFO 雙向階梯柱與金額標籤)**:
  - 支援雙向正負柱狀排版（負 CFO 明確向下延伸並呈醒目紅柱），柱身直接標註每季金額（百萬/億），背離時顯著呈現「⚠️紙上富貴」警示標籤。
- **Hero Layer Metric Cards Enrichment (四大體質卡片數據化)**:
  - 獲利能力（毛利率、ROE、淨利率）、安全性（負債比、速動比、淨現金）、營運效率（DSO、DIO/豁免）、現金流（最新季 CFO、FCF 金額）均內嵌最新數據，提供具體決策佐證。

### 穿透式財報券商級常態同步、審計季度錨定與完整性門禁系統 _(新增於 V8.44.0 / Spec #0126 / Issue #50)_

- **Adaptive Amount Formatter (金額自適應換算器)**:
  - 核心定義：基於「元 (TWD)」為基底，嚴格依據真實券商報表規範轉換：$\ge 1$ 億元換算為 `X.X 億`，100 萬～1 億元換算為 `X.X 百萬`，$< 100$ 萬元輸出千分位整數，徹底消滅因單位誤判導致的「499,910 億」天文數字。
- **Cache Integrity Sentry & Auto-Healing (快取完整性檢驗與自癒管線)**:
  - 核心機制：`isFinancialRecordsCacheValid` 檢驗本地快取是否具備有效資產負債與現金流數據。若偵測到 CFO 與總資產全數為 0 之殘缺快取，自動判定失效並無縫發起遠端全量重撈與覆蓋更新，杜絕使用者手動清空資料庫之困擾。
- **Audited Quarter Sentry & Metric Normalization (審計季度過濾哨兵與指標錨定)**:
  - 核心機制：`isQuarterRecordComplete` 自動過濾尚未申報完整季報（無淨利與資產負債）的自結空殼季度（如 26Q2）。將 0 秒戰報、四大體質卡片、杜邦分析嚴格錨定於「最新完整申報季」，並在頂部明確標記【審計基準季：YYYY-QX】，徹底消滅 `0.0%`、`負債比 -`、`CFO 0 億` 等假陽性真空。
- **Broker-Grade Glassmorphism Skeleton & Fade-In Gate (券商級深色毛玻璃骨架屏與延遲淡入門禁)**:
  - 核心體驗：資料同步或解析期間，維持版面結構固定（Zero-CLS）的深色毛玻璃骨架屏，嚴禁未完備數據提前渲染；待三大報表 100% 聚合驗證完成後，以 0.2 秒平滑淡入（Fade-In）點亮呈現，達成券商級沉浸式操作體驗。

### 股票健診系統診斷引擎、穿透報告與專屬工作區 _(新增於 V8.45.0 / Spec #0127 / Issue #55)_

- **Stock Health Diagnosis Engine (股票健診純運算引擎)**:
  - 核心定義：純函式 (`computeStockHealthDiagnosis`)，輸入 20 季財務報表、歷史股利與即時報價，100% 本地端即時計算，無任何外部網路連線依賴與狀態副作用。
- **Four Core Health Check Dimensions (四大核心健診幫手與 21 項指標)**:
  - **排除地雷股健診 (Safe Guard - 6 項)**：5 年自由現金流 (FCF) 至少 3 年 $>0$、5 年平均 FCF $>0$、CFO/淨利比 3 年 $>100\%$、5 年平均 $>100\%$、最新一季應收帳款天數 (DSO) 與存貨天數 (DIO) 同期比對。
  - **定存股健診 (Dividend Value - 5 項)**：近 1 年殖利率 $>6\%$、近 5 年平均殖利率 $>6\%$、連續 5 年配息、配息發放率 3 年 $>50\%$、5 年平均發放率 $>50\%$。
  - **成長股健診 (Growth Momentum - 4 項)**：近一季毛利、營業利益、稅前利益、稅後淨利之年增率 (YoY) $>0\%$。
  - **便宜股健診 (Cheap Valuation - 6 項)**：本益比 5 年區間最低 20% 分位、低於自身 5 年歷史中位數、PB 5 年最低 20% 分位、低於自身 5 年中位數、殖利率指標連動。
- **Financial Industry Exemption (金融股自動豁免機制)**:
  - 當標的產業類別為金融保險控股 (`industryAttribute === 'FINANCIALS'`) 時，系統自動豁免存貨週轉天數與應收帳款週轉天數兩項指標，總檢驗項目自動調整為 4 項，並據此計算公正通過率，杜絕金控股被誤判為地雷股之假陽性。
- **Extensible 7-Slot Architecture (7 大插槽擴充架構)**:
  - 預留 `SOLVENCY` (安全性)、`PROFITABILITY` (獲利能力) 與 `FREE_CASH_FLOW` (自由現金流) 三個額外插槽，利於後續迭代無痛啟用。
- **Health Score Gauge & Forensic Modal (雙層圓環評分進度條與穿透報告彈窗)**:
  - 動態 SVG 雙層圓環進度條，中央大字標註通過條件數（如 $4/6$）與百分比。
  - 穿透式詳細報告彈窗提供對齊業界標準之高對比綠勾「✔ 通過」與紅叉「✖ 沒過」詳細指標檢驗清單與文字門檻說明。
- **Dedicated Stock Health Workspace (專屬股票健診一級工作區)**:

### 個股深度分析工作區與關鍵量化估值體系 _(新增於 V8.46.0 / Spec #0129 / Issue #59)_

- **Stock Analysis Workspace (個股深度分析一級工作區)**:
  - 核心定義：一站式深度分析環境，整合 8 大一級主題（最新動態、股票健診、財務報表、獲利能力、安全性分析、成長力分析、價值評估、關鍵指標）與 45 項單一微切片指標。
- **Stock Pills & Quick Switcher (標的快捷膠囊列)**:
  - 核心機制：動態整合即時持倉股、自訂追蹤清單與台美市場龍頭股（台積電、聯發科、鴻海、Apple、Nvidia、Microsoft），支援一鍵點擊切換，自動快取歷史 20 季報表並自適應更新。
- **ETF Look-Through Safety Gate (ETF 智慧防呆遮罩)**:
  - 核心機制：自動辨識 0050、0056、VOO 等指數型 ETF，當進入個股財報或財務指標時，渲染智慧指引遮罩，引導使用者前往「持股穿透 (Look-Through)」視圖，杜絕將 ETF 誤判為無財報的個體企業。
- **Two-Tier Hierarchical Topology (雙層導航拓撲)**:
  - 側邊欄採用 Tier 1（一級主題按鈕列）與 Tier 2（二級單一微指標清單）的立體分離導航架構，支援使用者專注於單一財務視角，無干擾深入審計。
- **Quantitative Valuation Engine (`src/engine/keyMetricsEngine.ts`)**:
  - **Piotroski F-Score (9 分卡)**: 評估獲利能力 (ROA、CFO、ROA變動、Accrual)、資本結構 (槓桿比率變動、流動比率變動、稀釋股份變動) 與營運效率 (毛利率變動、資產週轉率變動)。嚴格約束虧損且現金流惡化企業判定，提供 0~9 分評級 (STRONG, MODERATE, WEAK)。
  - **FCF Yield (自由現金流報酬率)**: 每股 FCF 與當前股價之收益率比，衡量企業現金回報能力。
  - **Peter Lynch Valuation & PEG (彼得林區合理價與成長動能指標)**: 以 TTM EPS 乘上每股淨利年複合成長率計算合理價，並推算 PEG 判定 UNDERVALUED / FAIR / OVERVALUED。
  - **Interactive DCF Model (現金流折現模型與雙滑桿即時試算)**: 具備加權平均資金成本 (WACC) 與永續成長率 (Terminal Growth Rate) 互動滑桿，即時動態折現企業價值與股權價值。
  - **Gordon Growth DDM (股利折現模型)**: 依據近 5 年現金股利發放水準與折現門檻，推算定存收息股之理論安全邊際價值。

### 個股分析全面體檢、公開市場歷年股利與全量指標補齊 _(新增於 V8.46.1 / Spec #0130 / Issue #61)_

- **Navigation Convergence & Legacy Redirection (頂部導航收斂與相容重定向)**:
  - 核心定義：一級導航列全面移除獨立的「股票健診」頁籤，收斂由「個股分析 (analysis)」統一承載；若使用者訪問舊路徑 `health` 則自動重定向至 `analysis` 保持無痛相容。
- **21-Metric Health Check Flat View (21項量化指標平鋪全覽)**:
  - 核心定義：左側二級導航切換至「21項量化指標 (`health_radar`)」時，以全量檢驗清單（含四大維度通過率、各項門檻、實測值、綠勾/紅叉與特許豁免標籤）免開彈窗直接一覽無遺平鋪展開。
- **FinMind Subject Alignment & Balance Sheet Self-Healing (財報科目對齊與會計自癒平衡)**:
  - 核心機制：自動對齊 FinMind 真實欄位別名（`Liabilities`、`Equity`、`ShorttermBorrowings`、`LongtermBorrowings`），並導入會計恆等式自癒平衡（$Assets = Liabilities + Equity$）；若本機快取存在總資產非零但負債權益歸零之殘缺狀態，自動判定快取失效並發起遠端重撈自癒。
- **Public Market Dividend History Pipeline (`src/engine/dividendService.ts`)**:
  - 核心機制：獨立串接 FinMind `TaiwanStockDividend` 獲取上市公司真實公開歷年每股現金（盈餘分配 + 公積）與股票配息，徹底拔除讀取個人記帳 trades 之嚴重數值偏差；內建 24 小時 TTL 與 100 筆上限容量守衛（FIFO 淘汰）。
- **Dynamic Baseline Bar Scaling (圖表高度動態浮動底線)**:
  - 核心機制：在柱狀圖採用自適應浮動底線演算法（$\text{baseMin} = \min \times 0.85$），將 4500 億至 6200 億之總資產起伏以立體階梯比例拉大呈現，告別齊平假象。
- **Full Coverage of 45 Secondary Metrics (45 項二級指標 100% 完整視覺化)**:
  - 核心定義：完整實作費用率拆解、業外佔比、ROE/ROA 雙走勢、週轉能力、利息保障倍數、四大年增率 YoY 柱狀圖、PE/PB 河流圖通道、借款結構與重大事件日曆，徹底消滅未串接黑屏。

### 個股分析成長率基期補齊、極端值視覺防禦、真實河流圖與估值模型審計 _(新增於 V8.46.2 / Spec #0131 / Issue #61)_

- **Growth Baseline Expansion & Baseline Flattener (成長率基期擴充與缺失平整化)**:
  - 核心機制：API 抓取起始日擴充至 `2021-01-01`，補齊 2022 年 4 季之完整前期同期基期；當因資料庫剛上市或其他因素導致缺乏前期基期時，嚴格輸出 `displayValue: '-'` 並將柱高歸零，徹底杜絕誤導投資人為持平的 `0%` 假綠柱。
- **Outlier Visual Capping Engine (離群極端值自適應可視封頂防禦)**:
  - 核心機制：針對台泥 23Q2 毛利暴衝 `+5326.2%` 等歷史低基期爆發事實，提取非離群值（$<300\%$）上限作為正常季度縮放基準，使常態季度（如 +14.5%, +52.1%）保有真實起伏與可比性；極端值高度封頂於 100%，並標註 `⚡+5326.2%` 與低基期效應說明，兼顧數據真實性與圖表走勢美感。
- **True SVG Valuation River Bands Engine (真實 SVG 估值河流圖引擎)**:
  - 核心機制：揚棄寫死 18% 藍色假方塊，改以 SVG 多邊形 (`<polygon>`) 繪製 4 階彩色漸層河流帶（超跌便宜、合理偏低、合理偏高、昂貴），隨各季真實獲利（TTM EPS、每股淨值 BVPS、平均股息）動態波動；疊加即時現價線、最新落點脈衝光點與評級徽章（如 `落點評估：合理偏高 (18x ~ 22x)`），並提供歷季通道價位數據對照矩陣。
- **Comprehensive Redesign of 7 Valuation Subtabs (價值評估 7 大獨立子頁面重構)**:
  - `pe_valuation` (本益比評價)：滾動近 4 季 TTM EPS、五檔本益比通道階梯卡片、現價評估與 P/E 分布。
  - `pe_river` (本益比河流圖)：真實 SVG 本益比河流圖。
  - `pb_valuation` (股價淨值比評價)：真實每股淨值 BVPS、當前 P/B、五檔淨值比通道。
  - `pb_river` (股價淨值比河流圖)：真實 SVG 淨值比河流圖。
  - `dividend_yield` (現金股利殖利率)：當前現金殖利率卡片與近 5 年股息發放歷程表。

### 每日收盤全市場定時同步、本地快取秒讀與零遺漏稽核 _(新增於 V8.47.0 / Spec #0132 / Issue #63)_

- **Market Batch Sync Engine (`scripts/market-sync/`)**:
  - **TW Market Batch (`sync-tw-market.cjs`)**: 每日 16:00 定時整包抓取 TWSE/TPEx 三大法人籌碼 (T86) 與 MI_INDEX 收盤行情，本地 CPU 增量計算技術指標（MA5/10/20/60、RSI14、MACD、Darvas 箱體），免打個別 API 杜絕 429 封鎖。
  - **US Tiered Queue (`sync-us-market.cjs`)**: 每日 08:00 定時以雙層優先隊列抓取持股、自選股與大型指數成份股，搭配帶抖動的指數退避重試防禦限流。
- **Zero-Latency Cache Loader (`src/engine/marketCacheLoader.ts`)**:
  - 核心機制：打開網頁時立即熱讀取本地持久化快取（`tw_market_summary.json`、`us_market_summary.json`），達成毫秒級瞬間讀取且 0 網路延遲；隨後在背景閒置時將日 K 與指標批量沉澱至 IndexedDB。
- **Zero-Data-Loss Verification & Audit (`audit-verifier.cjs`)**:
  - 核心機制：整合台灣與美國法定休市日曆，國定假日自動標註 `MARKET_CLOSED`；交易日實施實收率檢驗與 Dead-Letter Queue 3 次重試，生成 `sync_audit_report.json`。
- **Windows Task Scheduler Automation (`setup-windows-task.bat`, `run-sync-silent.vbs`)**:
  - 核心機制：透過 VBS 隱藏黑視窗技術，在 Windows 工作排程器自動註冊每日 16:00 (台股) 與 08:00 (美股) 靜默背景執行，實現全自動無感排程。
- **Market Sync Status Badge (`src/components/MarketSyncStatusBadge.tsx`)**:
  - 頂部導航控制列即時展示台股與美股盤後同步時間與涵蓋檔數，點擊開啟毛玻璃彈窗查看完整審計報告與手動測試提示。

### 頂部 Header 盤後快取膠囊視覺重構與設定中心 Windows 排程管理中樞 _(新增於 V8.47.1 / Spec #0133 / Issue #68)_

- **Header Sync Badge Visual Convergence (頂部盤後快取狀態膠囊視覺收斂)**:
  - 核心機制：全面拔除 Tailwind CSS 樣式與生硬白邊，改採與頂部 Header 一致之深色毛玻璃晶片風格（`rgba(19, 29, 49, 0.7)`、`var(--border-color)`）；文字精簡為緊湊膠囊格式（`🇹🇼 16:00 · 🇺🇸 08:00`），並自左側按鈕區移至右側狀態晶片組，與「台股盤中」狀態並列，恢復左側留白與黑金呼吸感。
- **Windows Task Scheduler Hub (`MarketScheduleHubSection.tsx`)**:
  - 核心定義：在「設定中心」獨立建立盤後自動化與 Windows 排程管理面板，提供台股（16:00）與美股（08:00）排程水線、一鍵複製 CMD/PowerShell 卸載指令（`schtasks /delete ... /f`）、批次檔選單執行指南以及專案路徑更名/搬遷重綁定防禦指引，恪守純前端沙盒安全邊界與 KISS 原則。

### 全市場全歷史數據回補與四層容錯修復管線 _(新增於 V8.48.0 / Spec #0134 / Issue #73)_

- **Trading Calendar SSOT Alignment (大盤加權指數交易日曆對齊引擎)**:
  - 核心機制：以台股大盤加權指數歷史日曆（`TAIEX_history_all.csv`）的 7,158 個有效交易日作為全市場唯一事實來源，嚴格校驗各檔標的日期連續性，解決長線回測時的日期漂移問題。
- **Four-Tier Reconciliation & Healing (四層容錯與靶向修復機制)**:
  - **第 1 層（差距稽核 Gap Audit）**：主動比對個股日 K 與大盤日曆，精確識別日期斷層、落後天數，輸出 `backfill_gaps_audit.json`。
  - **第 2 層（停牌無量前值填補 Trading Halt Auto-Fill）**：遇減資或無量停牌時，開高低收沿用前一有效收盤價，成交量補 0 並標記 `isHalted: true`，籌碼補 0，確保 MA5/20/60、RSI14 與 MACD 數列計算不產生 NaN 斷裂。
  - **第 3 層（按日單次批次補漏 Targeted Batch Healing）**：針對全市場缺漏日，統一調用交易所全市場單日總表 API（TWSE `MI_INDEX`+`T86`、TPEx `stk_wn1430`+`daily_trade`），單日僅 4 次 HTTP 請求即補齊 2,200+ 檔標的，徹底阻斷 429 速率封鎖。
  - **第 4 層（除檔隔離 Quarantine Gate）**：下市或失效標的（HTTP 404）自動歸入黑名單，終止無效重試。
- **Dual Persistence Architecture (雙目的地沉澱管線)**:
  - **目的地 1**：產出 `public/market-cache/tw_market_summary.json`（1.26MB 全市場秒讀總表）與 `tw_market_ohlcv_compact.json`（16.7MB 緊湊日 K 數列），供前端 0 延遲瞬間秒讀並沉澱至 IndexedDB。
  - **目的地 2**：回寫至本地磁碟歷史 CSV 數據庫，產出驗收報告 `backfill_audit_report.json`。
- **Batch Automation Integration (`setup-windows-task.bat`)**:
  - 修復 Windows cmd UTF-8 指針跳行 Bug，修正 TPEx T86 單數路徑 (`daily_trade`) 與 `o=json`，並新增選項 `[5]` 一鍵執行全歷史回補。

### 盤後同步彈窗 CSS 包含塊陷阱修復與視窗邊界防溢出約束 _(新增於 V8.48.1 / Spec #0135 / Issue #77)_

- **CSS Containing Block Trap Fix (`MarketSyncStatusBadge.tsx`)**:
  - 核心機制：根治祖先元素 `<header className="glass-card">` 的 `backdrop-filter: blur(16px)` 劫持 `position: fixed` 定位參照點之 CSS 包含塊陷阱。引入 React 原生 `createPortal` 將 Modal 傳送至 `document.body` 頂層，徹底脫離 Header 容器。
- **Viewport Boundary Auto-Adaptation (`MODAL_VIEWPORT_STYLES`)**:
  - 核心定義：彈窗遮罩外層設定 `padding: 24px 16px` 與 `overflowY: auto`；卡片本體限制 `maxHeight: min(90vh, 620px)`、`overflowY: auto` 與 `margin: auto`，確保在任何螢幕解析度或縱向窄視窗下，彈窗標題、台股/美股卡片與關閉按鈕 `X` 均完整可見可點。
- **Keyboard Accessibility Guard (無障礙與 ESC 快捷鍵)**:
  - 核心機制：註冊鍵盤事件監聽器，按下 `Escape` 鍵或點擊外部遮罩時自動關閉彈窗，並在卸載或關閉時精準釋放監聽器，落實鍵盤無障礙操作與防禦性開發。

### 頂部 Header 自封閉即時台北市場時鐘與股利勾稽校準體系 _(新增於 V8.51.0 / Spec #0138 / Issue #87)_

- **Self-Contained Realtime Market Clock (`RealtimeMarketClock.tsx`)**:
  - 核心機制：在頂部導覽列狀態膠囊內封裝獨立子元件，每 1000ms 自動跳動當前台北標準時間（`HH:mm:ss`，強制鎖定 `Asia/Taipei` 時區）。
  - 零重繪外溢 (Zero Re-render Bleed)：利用自封閉狀態管理，每秒定時更新僅限自身 DOM 節點重新渲染，徹底阻絕父層 Header 與整個應用程式/圖表的重複繪製，兼顧極致流暢與動態真實感。
- **Quote Update Time Decoupling (`formatQuoteUpdateTime`)**:
  - 核心定義：將原先容易引發「時鐘卡死」誤解之市價更新時戳與走動時鐘徹底解耦，以獨立標籤 `市價更新 {HH:mm:ss}` 呈現；點擊可手動觸發最新市價全量輪詢，刷新中伴隨旋轉動畫。
- **Accurate Dividend Reconciliation & SSOT Pay-Date Anchor**:
  - **泰銘 (9927) 實質到帳日定錨**：於 `OFFICIAL_TW_PAY_DATE_MAP` 登錄 `'9927:2025-11-13': '2025-12-01'`，對齊銀行存摺真實入帳日。
  - **全量券商明細 100% 勾稽**：校準 2025 年度 2890 永豐金（毛額 22,750 元、實領 22,260 元）與 0050 元大台灣50（毛額 1,400 元、實領 1,390 元），確立全量含泰銘 2025 台股應發毛額 625,508 元與實領淨額 615,480 元，完全吻合永豐金大戶投 APP 歷史紀錄與銀行存摺。
  - **透明對帳指示器 (`DividendLogView.tsx`)**：於首張 KPI 卡片提供雙口徑（券商應發毛額 vs 存摺實領淨額）切換與清晰懸浮提示，杜絕稅費扣繳與到帳時間之誤解。

### AI 主力行為判讀與全功能量化決策儀表板 _(新增於 V8.53.0 / Spec #0140 / Issue #93)_

- **AI Force Decision Dashboard (主力戰情室 4 排 Bento-Grid 佈局)**:
  - 核心定義：整合 18 張多維度分析卡片、5 大任務視圖切換與 5 大格式匯出之高階量化分析戰情室，單一聚合資料契約為 `AiForceDashboardReport`。
  - **4 排 Bento-Grid 視覺矩陣**：
    - **Row 1 (5 卡)**：01 主 K 線（MA 均線與三大關鍵水線）、02 AI 決策核心（警告橫幅與 8 大項目）、03 多維度雷達（6 軸綜合評分）、04 垂直籌碼熱區（價格階梯熱力圖）、05 風險雷達（5 軸風險蛛網）。
    - **Row 2 (4 卡)**：06 預測路徑圖（60日統計扇形錐體）、07 主力成本結構（波形堆疊圖）、08 法人行為計量（雙軸柱狀圖與近 3 日明細表）、09 隔日沖風險（5 大風險進度條與籌碼過手率）。
    - **Row 3 (6 卡等寬)**：10 AI 多空能量棒（水平對比條與紅黑 K 量能比）、11 健康度綜合評估（5 環並排進度儀）、12 動態信號判斷（5 行狀態與紅綠燈號）、13 台股市場情緒儀表板（彩虹半圓指針速度計）、14 AI 信心維度（5 項演算法信心條）、15 籌碼異動摘要（法人淨額與 2300/1300 Sparkline）。
    - **Row 4 (3 卡)**：16 買賣力分布圖（並排 3 個獨立進度環：大戶買盤、散戶買盤、散戶賣盤）、17 多空強度分布（並排 3 環進度與 1~5 級信號）、18 主力追蹤總評判（超大字語意看板、法人動作按鈕與情境分析文案）。
- **Dual-Row Integrated Header Bar (頂部雙列整合列)**:
  - **第 1 列**：整合 4 大狀態指示膠囊（AI SCAN ACTIVE、MAIN FORCE TRACKING、MARKET STATUS、VOLATILITY ALERT）、發光代號即時輸入框、股票名稱、分析按鈕與 10 大即時行情指標（收盤價、漲跌額、漲幅、成交量、成交筆數、開盤、最高、最低、最新交易日、資料筆數）。
  - **第 2 列**：左側展示資料來源說明標籤（日 K TWSE | 法人 TWSE | 融資券 FinMind 與統計區間），右側排列 5 大匯出工具按鈕。
- **Vertical Heatmap Volume Profile (垂直價格階梯熱區圖)**:
  - 核心機制：透過 `volumeProfileEngine` 統計歷史成交量在 Y 軸價格階梯（如 1600~2400）之分佈密度，標示壓力區、大量成交區、密集成交區、價平區與去撐區 5 大分佈百分比。
- **Wave Area Stack VWAP Cost Structure (主力成本結構波形堆疊圖)**:
  - 核心機制：以平滑三次貝茲波形堆疊呈現倉儲成本、買平成本、主力成本區與大量成交區在時間軸上的動態滲透，並計算 20 日 VWAP 偏離強弱指標。
- **Day Trade Risk Index (隔日沖風險指數)**:
  - 核心機制：透過 `dayTradeRiskEngine` 計算主力賣出異常、籌碼過手率、沖銷比例、隔日回檔風險與日內波動率 5 大量化指標，輸出低/中/高風險等級與風險指數。
- **Market Sentiment Gauge (台股市場情緒儀表板)**:
  - 核心機制：校正標題移除多餘合字，透過 `marketSentimentEngine` 推估整體情緒指數，並細分散戶、法人與主力參與者情緒水平條。
- **MLP-AI Main Force Semantic Synthesis (主力語意分析合成)**:
  - 核心機制：由 `mainForceSemanticEngine` 綜合法人 5 日買賣超、VWAP 偏離與 RSI，動態生成核心語意動作動詞（調節減碼、積極進貨等）與自然語言研判結論，右側提供法人動作彈窗互動。
- **Task Views Switcher (5 大任務視圖切換器)**:
  - 包含任務一（綜合分析報告 18 卡 Bento Grid）、任務二（技術警示報告）、任務三（KD+MA 圖表）、任務四（MACD 圖表）與任務五（原始量化數據總表）。
- **Safe Export Pipeline (5 大安全匯出管線)**:
  - 包含儀表板 PNG 快照、全部圖表 PNG、具備 DDE 巨集防禦之安全 CSV 數據報表、單檔離線 HTML 總結報告與原生 `@media print` PDF 匯出。

### AI 主力戰情室即時資料管線與專業互動升級 _(新增於 V8.54.0 / Spec #0140 / Issue #97)_

- **Live Market & Historical Candle Pipeline (即時行情與歷史日 K 真實資料管線)**:
  - 核心機制：透過 `backfillSymbolOhlcvAndIndicators` 連接 Yahoo Finance 與本地 IndexedDB 快取，使用者在頂部輸入任意台美股代號（如 2330、2360、AAPL、TSLA）點擊分析時，自動載入真實 OHLCV 歷史日 K 數列與即時最新交易日行情（開高低收、真實成交量、漲跌額與漲跌幅），徹底終結寫死致茂假資料之展示狀態。
  - 容錯防護：若外部網路受阻或無網路，自動啟動優雅降級（Graceful Fallback）載入最後有效快取或結構化防禦資料，維持界面穩定不崩潰。

- **Interactive Crosshair & Candle Inspector (主 K 線十字游標與互動查價浮窗)**:
  - 核心機制：在卡片 01 主 K 線圖 SVG 畫布中實作滑鼠懸停 (Hover) 動態吸附與雙軸虛線十字光標 (Crosshair)，精準對齊游標下方對應之歷史交易日，並於懸浮 Tooltip 中完整展示該日日期 (Date)、開盤價 (Open)、最高價 (High)、最低價 (Low)、收盤價 (Close)、漲跌額與幅度、真實成交量 (Volume) 及 MA5 / MA10 / MA20 / MA60 各均線數值。

- **Multi-Period Viewport Selector (多週期視窗切換器)**:
  - 核心機制：於主 K 線圖右上端提供 `30D` / `60D` / `120D` / `250D`（一個月、一季、半年、一年）動態切片視窗選擇器。切換時自動重新計算該區間之價格極值 (PriceRange) 與 Y 軸標尺，提供投資人不同時間尺度的趨勢視野。

- **Subchart Technical Indicator Switcher (副圖技術指標切換器)**:
  - 核心機制：主 K 線圖下方副圖區域支援「成交量 (Volume) / KD (隨機指標) / MACD (平滑異同移動平均線) / RSI (相對強弱指標)」快速切換顯示，支援雙色柱狀圖與多線向量走勢，解決單一副圖資訊貧瘠之問題。

- **Dynamic Volume Profile & VWAP Level Projections (動態關鍵水線投影)**:
  - 核心機制：高檔壓力區、主力成本線與支撐區告別靜態常數，由真實歷史日 K 之 Volume Profile 大量密集成交帶與 20 日 VWAP 即時計算推導，動態投影至 SVG 畫布並附帶數值引線標籤。

### AI 主力戰情室三大法人真實籌碼管線與全卡片/任務視圖連動 _(新增於 V8.56.0 / Spec #0143 / Issue #103)_

- **Institutional Historical Chips Ingestion Pipeline (三大法人歷史籌碼管線)**:
  - 核心定義：透過 `smartMoneyFetcher` 之 `fetchRecentTwseReports` 與 TWSE / TPEx 官方每日盤後日報資料庫，於標的載入時動態萃取當前個股歷史 20 日外資、投信、自營商買賣超張數（`RawInstitutionalRecord`），並以單一資料流傳遞至 `generateAiForceReportFromCandles`，杜絕寫死假數據。
  - **Proxy Volume Momentum Fallback (多空量能代理降級模型)**：針對美股（US）或查無法人進出之台股特殊標的，以真實日 K 成交量乘以實體紅黑 K 多空係數生成代理數值，確保 SVG 座標投影與數列運算 100% 穩定，永不除以零或拋錯。

- **Institutional Flow & Chips Summary Dual-Card Synergy (08 法人行為卡與 15 籌碼摘要雙卡動態連動)**:
  - **08 法人行為計量卡**：左側真實呈現外資（藍）、投信（黃）、自營商（綠）歷史長條圖與三大法人累計折線；右側明細表格動態列出近 3 日張數（最新日在最上方，顯示 `MM/DD` 格式）；底部即時彙總 20 日與 5 日累計量能文字。
  - **15 籌碼異動摘要卡**：同步綁定真實最新交易日之外資、投信、自營商張數與合計值，右側微型 Sparkline 繪製真實 10~20 日累計法人走勢，並動態產出短線研判標籤（如「土洋合買」、「土洋齊賣」、「土洋對作」等）。

- **Quant Cards Dynamic Weighting & Signal Synthesis (中間量化卡片群 Card 10~17 動態加權與信號合成)** _(新增於 V8.56.0 / Spec #0143 / Issue #105)_:
  - **Card 10 (bullBearEnergy)**：以近 20 日紅黑 K 成交量動態計算多空能量百分比與多空比值（`bullBearRatio`），具備黑 K 為 0 時自動封頂 `99.99` 之安全除零防護。
  - **Card 11 (healthSummary)**：整合籌碼健康、均線多頭排列度、資金動能、流動性風險與法人支撐力 5 維度動態評分，綜合計算整體評等標籤（優良/良好/普通/偏弱）。
  - **Card 12 (dynamicSignals)**：依據最新收盤價相對 20 日 VWAP 主力成本乖離率、KD、RSI 與法人買賣超動態生成趨勢/籌碼/動能信號；破位警戒時亮 `RED`、多頭順風時亮 `GREEN`、其餘維持 `YELLOW`。
  - **Card 16 (forceDistribution)**：依據 20 日紅黑 K 量能比例動態推算大戶買盤、散戶買盤與散戶賣壓三環佔比。
  - **Card 17 (bullBearStrength)**：依據 RSI、KD、月線位置與量能強度推算多空強度比與 1~5 級信號。

- **Task Views Dynamic Binding & Native SVG Indicator Charts (底部 5 大任務視圖動態資料綁定與原生 SVG 繪圖)** _(新增於 V8.56.0 / Spec #0143 / Issue #107)_:
  - **任務二 (TechnicalAlertsView)**：純函式 `generateTechnicalAlerts` 動態掃描均線排列發散、主力 VWAP 乖離突變、KD/RSI 動能過熱/超跌與隔日沖換手率，顯示真實數值與時戳，徹底消滅致茂寫死假數據。
  - **任務三 (KdMaView)**：`deriveKdMaMetrics` 即時計算最新 K/D/MA20 數值與交叉狀態，以純原生 SVG 繪製近 30 日粉紅 K 線與橙黃 D 線折線及 80/20 刻度線。
  - **任務四 (MacdView)**：`deriveMacdMetrics` 即時綁定最新 DIF/MACD/OSC 數值與紅綠柱擴張狀態，以純原生 SVG 繪製零軸、直方柱與雙線軌跡。
  - **任務五 (RawDataView)**：`paginateCandles` 支援按日期降序排列與每頁 10 筆之客戶端分頁切換，顯示完整歷史日 K、成交量與多維指標明細。

### AI 主力戰情室卡片 06 與 07 照片精準對齊、動態波形面積圖與雙色發散錐 _(新增於 V8.57.0 / Spec #0144 / Issue #109)_

- **Split Forecast Cone Geometry & Price Y-Axis (卡片 06 雙色發散扇形錐與價格座標軸體系)**:
  - 核心機制：透過 `buildSplitConePaths` 以中央中位數曲線 (`medianPoints`) 為幾何分界，向上與上邊界 (`upperPoints`) 閉合形成紅色/橙色漸層「上漲發散扇形」；向下與下邊界 (`lowerPoints`) 閉合形成翠綠色漸層「下跌發散扇形」，直觀對齊圖例的多空機率。
  - 座標與標籤：左側動態計算極值並渲染價格數值刻度（如 2500, 2000）與水平參考格線；主力方向機率標籤依多空動態映射色彩（多頭為鮮紅色 `#ef4444`）。

- **Dynamic Stacked Mountain VWAP Cost Structure (卡片 07 多時段多層堆疊波形面積圖)**:
  - 核心機制：在 `vwapCostEngine` 中建立時間序列採樣演算法，基於近 60 日歷史日 K 採樣 4 個時點（如 06/25, 07/10, 08/10, 08/31），計算各時點相對於當時 20 日 VWAP 的 4 階成本帶成交量分佈（倉儲區 >5%、套牢區 -2~-5%、主力成本區 ±2%、大量成交區 ±2~5%）。
  - SVG 平滑堆疊路徑：由 4 階累積高度透過三次貝茲曲線平滑閉合，呈現「橙黃 ➔ 翠綠 ➔ 天藍 ➔ 深藍」之起伏山峰；右上圖例、Y 軸量能刻度 (60k~0k)、標題校正為「07 主力成本結構分佈圖」，強弱指標色彩對齊天藍色。

- **Financial Terminology Precision (卡片 09 財經術語標準化)**:
  - 核心校準：隔日沖風險分析卡片第 2 項指標文案由「籌碼過手率」精準校正為標準金融術語「**籌碼換手率**」。

### AI 主力戰情室響應式 Bento-Grid 重構與雙層繁中行情列 _(新增於 V8.58.0 / Spec #0145 / Issue #112)_

- **Two-Tier Header Market Bar (雙層全功能即時行情列)**:
  - **Upper Bar (操作輸入與系統狀態)**：左側整合大字體股票代號輸入框、股票名稱與「分析」按鈕；右側橫排 4 大全繁體中文科技感狀態膠囊燈號（`AI 智慧掃描` 帶呼吸燈、`主力行為追蹤`、`市場即時狀態`、`波動異常預警`），徹底消滅英文術語與視覺擠壓。
  - **Lower Bar (寬幅即時行情大面板)**：今日收盤價（1.3rem 特大粗體）、今日漲跌/漲幅（高對比雙色發光）、成交量(張)、成交筆數、開盤、最高、最低、最新交易日、資料筆數整齊橫排，告別橫向捲軸。

- **Full-Width Row 1 K-Line Stage (01 主 K 線獨立全寬滿版)**:
  - 將 `01 主 K 線圖` 抽離原本 5 卡擁擠 row，單獨設為第 1 排（100% 滿版獨立寬度），賦予完整橫向呼吸視野與專業看盤深度，週期與副圖指標自由切換不受側邊卡片擠壓。

- **Content-Driven Sequential Bento-Grid (01➔18 內容導向自然流 Bento-Grid)**:
  - 突破死板 4 行限制，依據每張卡片的圖表形態與資訊密度量身配置專屬寬度權重，且嚴格維持 01 ➔ 18 由左至右、由上而下自然順序：
    - **Row 1**：`01 主 K 線圖` (100% 滿版獨立)
    - **Row 2**：`02, 03, 04, 05` (4 卡均勻分佈，戰略決策與位階雷達)
    - **Row 3**：`06, 07, 08` (3 卡，`08 法人行為計量` 獨享 1.8fr 寬幅，柱狀圖與 3 日表徹底隔開)
    - **Row 4**：`09, 10, 11` (3 卡，`11 健康度綜合評估` 獨享 1.6fr 寬幅，5 環放大至 54px 且標籤清晰)
    - **Row 5**：`12, 13, 14, 15` (4 卡緊湊型指標監控)
    - **Row 6**：`16, 17, 18` (3 卡，`18 主力追蹤總評判` 獨享 1.8fr 壓軸決策大面板)

### AI 主力戰情室「03 多維度判讀」、「13 市場情緒」與「14 AI 信心度」全量化資料管線動態整合 _(新增於 V8.59.0 / Spec #0146 / Issue #115)_

- **Multi-Dimension Radar Quant Engine (卡片 03 多維度判讀 6 軸量化引擎)**:
  - 核心機制：透過獨立純函式模組 `multiDimensionRadarEngine`，基於真實歷史日 K、技術指標、主力成本與三大法人歷史記錄動態推算 6 大軸向分數（0~100）：
    - **法人 (`institutional`)**：近 20 日法人累計買賣超與土洋合買/齊賣加減分，美股無資料平滑回退 50 基準分。
    - **趨勢 (`trend`)**：均線多頭排列度 (MA5>10>20>60) 與收盤價相對 VWAP 主力成本之乖離率修正。
    - **籌碼 (`chips`)**：近 5 日法人合計量能變化與大戶集中度。
    - **流動 (`liquidity`)**：5 日 / 20 日均量門檻映射（台股大於 3000 張獲 88+ 分，小於 300 張獲 25 分）。
    - **波動 (`volatility`)**：20 日日波幅標準差，健康波動 (1.0%~4.0%) 獲 85 高分，極端劇烈 (>6.0%) 或死水盤 (<0.5%) 折算得分。
    - **動能 (`momentum`)**：KD(9,3,3) 黃金交叉、RSI(14) 區間與當日成交量放大倍數。
    - **等級判定**：6 軸等權平均取整，`>=80: 'A'`、`>=65: 'B'`、`>=50: 'C'`、`<50: 'D'`，徹底消除切換股票時卡死在 56 分 C 級之問題。

- **AI Confidence 4-Metric Engine (卡片 14 AI 信心度 4 大指標量化引擎)**:
  - 核心機制：透過獨立模組 `aiConfidenceEngine`，依據樣本充足度與訊號品質動態推算：
    - **資料完整度 (`dataCompleteness`)**：日 K 數列長度 (>=120 根且有法人為 98%)。
    - **訊號穩定度 (`signalStability`)**：依近 10 日價格波幅標準差與雜訊比評估。
    - **模型準確度 (`modelAccuracy`)**：檢驗短中長期均線同向性，樣本過短自動折算。
    - **策略適用度 (`strategyApplicability`)**：流動性充足與波段明確度評估。
    - **總體信心度 (`overallConfidence`)**：4 項指標加權平均取整。

### AI 主力戰情室新手白話決策字典與全模組自適應浮動提示視窗 (TermTooltip) _(新增於 V8.60.0 / Spec #0147 / ADR #0147 / Issue #117)_

- **Beginner Decision Glossary (新手白話決策字典單一來源真相)**:
  - 核心模組：`src/constants/aiForceGlossary.ts`。
  - 核心規格：全面收錄 30+ 個關鍵量化與交易名詞，涵蓋頂部行情 Bar、18 張 Bento-Grid 卡片與 5 大任務視圖。
  - **三段式直觀結構**：
    - **【💡 白話比喻】**：以日常生活淺顯概念解釋本質（如「主力成本」是批發大老闆進貨的底牌進價）。
    - **【📊 指標含義】**：說明統計公式與物理量化原理。
    - **【🎯 買賣操作指引】**：明確標明「🟢 偏多買訊（何時買或抱）」、「🔴 偏空賣訊（何時賣或停損）」與「🟡 觀望警戒」，新手一秒看懂當下該買該賣。
  - **動態個股穿透診斷**：提供 5 大即時評估純函式（`diagnoseMainForceCost`、`diagnoseDayTradeRisk`、`diagnoseForecastCone`、`diagnoseBullBearEnergy`、`diagnoseHealthScore`），結合當前個股數據即時運算專屬買賣建議。

- **TermTooltip (自適應防抖動浮動提示元件)**:
  - 核心元件：`src/components/common/TermTooltip.tsx`。
  - **Zero-Dependency & Zero-Layout-Shift**：零外部大型庫依賴，外層 Trigger 設為 `display: 'inline-flex'`、`position: 'relative'`，Popup 設為 `position: 'absolute'`，嚴禁動態插入 block 容器引起周圍 flex/grid 跳動。
  - **Smart Flip & Anti-Overflow (邊界智慧翻轉演算法)**：透過 `calculateTooltipPlacement`，頂部空間不足 280px 自動翻轉至下方，右側超出螢幕時靠右對齊向左展開，杜絕內容被截斷。
  - **多端支援**：支援滑鼠 Hover、行動端 Tap 點擊鎖定、ESC 鍵退出與外層點擊自動關閉。

### AI 主力戰情室卡片視覺保真還原與說明小視窗抗遮蔽架構 _(新增於 V8.61.0 / Spec #0148 / ADR #0148 / Issue #121)_

- **Volume Profile Adaptive Ticks & Dynamic Heatmap (卡片 04 AI 籌碼熱區圖自適應價格刻度與 4 欄週期熱力矩陣)**:
  - 徹底拔除寫死的 `2400~1600` 價格刻度與靜態顏色十六進位陣列。
  - 由歷史 K 線極值動態計算 5 階自適應價格刻度（最高價至最低價），並依近 5、10、20、60 日真實成交量密度動態映射 9 階垂直色階（深藍 ➔ 亮青 ➔ 鮮綠 ➔ 黃綠），確保輸入任何價格之標的均有即時反映。

- **AI Decision Core Adaptive Banner (卡片 02 AI 決策核心多態橫幅狀態機)**:
  - 終結靜態寫死紅色 `AI WARNING` 盲點。建立決策核心狀態評估器：
    - 多頭優良（健康度 ≥ 70，隔日沖 < 40%）：翠綠色橫幅 `🚀 AI BULLISH`。
    - 區間中性（健康度 50~69）：天藍色橫幅 `⚡ AI BALANCED`。
    - 警戒防禦（健康度 < 50 或隔日沖 ≥ 60%）：紅色警告橫幅 `⚠️ AI WARNING`。

- **High-Fidelity Visual Alignment for Cards 06 & 07 (卡片 06 與 07 像素級視覺還原)**:
  - **卡片 06 累積型 AI 預測路徑圖**：圖例重構為左上角半透明深底小方塊，主體採用三色半透明扇形擴散充填 (Forecast Cone)，中央震盪軌道改為實線帶圓點。
  - **卡片 07 主力成本結構分佈圖**：還原高聳波峰山脈堆疊面積圖 (Mountain Stacked Area)，四層色階與圖例由頂至底校準為：衰竭區(藍) ➔ 套牢區(綠) ➔ 主力成本區(黃) ➔ 大量成交區(橘)。

- **TermTooltip Anti-Crop & Max Height Guard (字典說明視窗最大高度限制與平滑滾動保護)**:
  - 設定 `maxHeight: '280px'` 與 `overflowY: 'auto'`，搭配細緻暗色自定義滾動條，確保長文案在任何視窗解析度下絕不遭裁切，並杜絕大面積覆蓋底層走勢圖表。

### AI 主力戰情室真實數據連動與視覺對齊重構 _(新增於 V8.63.0 / Spec #0151 / ADR #0151 / Issue #131)_

- **Adaptive Dynamic Fallback & Base Price Scaling (數據管線自適應連動與基準價等比縮放)**:
  - 核心模組：`src/engine/aiForceDashboardEngine.ts`。
  - 徹底根除 `createDefaultAiForceReport` 寫死 2,290 元致茂假資料殘留，支援 `basePrice` 與 `realtimeQuote` 動態注入。
  - 標的（如 `0050`）日 K 不足 5 根時，自動以即時報價（或基準價）為原點，等比例動態生成開高低收、成交量、支撐壓力帶、成交量熱區（Volume Profile）、預測扇形（Forecast Cone）與 VWAP 成本，保證 18 張卡片數值與頂部 MarketBar 100% 同步連動。

- **KLine Temporal Direction Normalization (卡片 01 主力 K 線時間軸升冪校正)**:
  - 核心模組：`src/components/aiForceDashboard/cards/KLineChartCard.tsx`。
  - 實作 `normalizeAndSortCandles` 純函式，強制數列依據時間戳記由舊到新（升冪）排列，校正示範資料生成迴圈（09/01 ➔ 09/30），確保左側為歷史軌跡、右側為最新交易日，嚴格對齊專業金融技術線圖標準。

- **Multi-Dimension Radar Chart Magnification (卡片 03 六角雷達圖尺寸與清晰度放大)**:
  - 核心模組：`src/components/aiForceDashboard/cards/MultiDimensionRadarCard.tsx`。
  - 建立 `RADAR_CHART_CONFIG` 集中管理圖表規格，有效半徑由 70px 擴大至 100px。
  - 維度標籤（法人、趨勢、籌碼、流動、波動、動能）放大至 13px 加粗高對比，數值提升至 12px 科技藍高亮，中心綜合評級字級等比擴展，大幅提升可讀性與判讀效率。

- **Health Gauge Doughnut Expansion & High Density (卡片 11 健康度綜合評估甜甜圈飽滿化)**:
  - 核心模組：`src/components/aiForceDashboard/cards/HealthSummaryCard.tsx`。
  - 建立 `DONUT_GAUGE_CONFIG`，圓環外直徑由 54px 擴大至 78px（半徑 31px、線寬 7px）。
  - 中心健康度百分比放大至 15px，下方項目文字 0.82rem，縮減圖形水平間距無重疊，實現飽滿緊湊的專業儀表板視覺對齊。

- **Main Force Verdict Equal Height & Bento Visual Hierarchy (卡片 18 總評判等高齊平與層次重構)**:
  - 核心模組：`src/components/aiForceDashboard/cards/MainForceVerdictCard.tsx`、`src/components/aiForceDashboard/AiForceDashboardView.tsx`。
  - Card 18 根容器與 Row 6 Grid 子項目設定 `height: 100%`，與 Card 16（籌碼集中度）、Card 17（多空力道平衡）底部完美齊平。
  - 實作 `parseVerdictMetrics` 提煉「5日法人合計」、「20日 VWAP 乖離」、「RSI 強度」關鍵數據膠囊，重構為「頂部多空狀態 ➔ 核心決策看板 ➔ 量化指標膠囊 ➔ AI 深度論述」之層次分明排版。

### AI 主力戰情室單一真實數據來源校準、淘汰衝突硬編碼假資料與優雅 Empty State _(新增於 V8.64.0 / Spec #0152 / ADR #0152 / Issue #133)_

- **Eliminate Hardcoded Price Spoofing (徹底淘汰價格造假與偽造 K 線)**:
  - 核心模組：`src/engine/aiForceDashboardEngine.ts`、`src/components/aiForceDashboard/cards/KLineChartCard.tsx`。
  - 徹底移除 `createDefaultAiForceReport` 內寫死的 `price = 150.0` 與依此推算之 +1.80、成交量 2,681 張等捏造數值；無資料時安全標記 `isDataPending: true`，各數值回退為破折號 `-`。
  - 徹底移除 `KLineChartCard` 內 `normalizeAndSortCandles` 之 `basePrice = 2100` 生成 30 根假 K 線的邏輯，終結 2100 元 K 棒與 138 元支撐線於同一 SVG 畫布衝突破圖之根本病灶。

- **Last-Known-Close Anchor & Settlement Compliance (最後已知收盤價定錨與盤中未結算防禦)**:
  - 核心模組：`src/engine/aiForceDashboardEngine.ts`、`src/engine/marketSettlementEngine.ts`。
  - `createDefaultAiForceReport` 接入 `getMarketSettlementStatus`，當前時段為盤中（15:00 前）時一律標記 `isSettled: false`，頂部標籤呈現「前日收盤價」，並定錨於上一交易日。
  - `generateAiForceReportFromCandles` 與 `AiForceDashboardView` 支援 `>= 1` 根日 K 即可提取「最後一根有效歷史日 K」填補昨收與日期，杜絕歷史資料因少於 5 根而全盤拋棄跳入假資料。

- **Graceful Tech Empty State & Range Text Dynamic Binding (科技感 Empty State 與資料說明列真實綁定)**:
  - 核心模組：`src/components/aiForceDashboard/cards/KLineChartCard.tsx`、`src/components/aiForceDashboard/HeaderExportBar.tsx`、`src/components/aiForceDashboard/AiForceDashboardView.tsx`。
  - 當查詢標的完全查無歷史日 K 時，K 線圖繪製「📊 尚無歷史交易日 K 數列·數據回補中」毛玻璃面板，不渲染破圖線條。
  - `AiForceDashboardView` 將 `dataSourceText` 與 `dataRangeText` 完整傳入 `HeaderExportBar`，中間資訊列徹底終結寫死「2026-05-04 ~ 2026-09-18」，與當前標的及最新交易日保持 100% 同步。

### 全市場歷史日 K 本地緊湊快取注入 IndexedDB 與 Yahoo 代理防限流降級 _(新增於 V8.65.0 / Spec #0154 / ADR #0154 / Issue #136)_

- **On-Demand Compact History Hydration & Cache (按需緊湊歷史日 K 提取與單例記憶體快取)**:
  - 核心模組：`src/engine/marketCacheLoader.ts`。
  - 函式：`loadSymbolCompactHistory(symbol: string): Promise<DailyCandle[] | null>`、`getLatestSummaryQuote(symbol: string): Promise<DailyCandle | null>`。
  - 突破過去 17.5 MB `tw_market_ohlcv_compact.json` 斷鏈未被前端消費之架構孤島，支援按需提取指定台股個股（涵蓋 00403A 等 2,356 檔標的）並格式化為標準 `DailyCandle`。
  - 採用模組級單例 Promise 快取，避免同一 Session 內重複觸發大型 JSON 之網路拉取與反序列化消耗；失敗時自動釋放快取支援後續自癒。

- **History + Daily Summary Fusion & 429 Fast-Fail (歷史日 K 與當日收盤無縫合流與防限流降級)**:
  - 核心模組：`src/engine/historicalOhlcvBackfill.ts`、`vite.config.ts`。
  - 於 `vite.config.ts` 的 `/api/yahoo` 加入桌面瀏覽器 User-Agent 與 Referer 標頭，降低被 ATS 邊緣節點阻擋之機率。
  - 當外部 Yahoo API 遭遇 429 限流或斷網且 IndexedDB 歷史不足（< 5 根）時，自動調用本地 compact 歷史日 K 與每日 16:00 盤後更新之 `tw_market_summary.json` 當日收盤價，透過 `mergeDailyCandles` 去重升冪合併，重新計算指標並持久化沉澱至 IndexedDB，提供 100% 不破圖、不空白之本機高可用底座。

- **Invalid Symbol Diagnosis & Adaptive Guidance (無效標的代碼智慧診斷與指引)**:
  - 核心模組：`src/components/aiForceDashboard/AiForceDashboardView.tsx`。
  - 當使用者輸入查無資料且無官方對應名稱之代碼（如筆誤之 `004EA`）時，系統明確標註「⚠️ 查無此台股標的代碼，請確認代碼是否輸入正確（如 00403A、2330）」，消除使用者對系統故障之猜忌。

### 全市場歷史數據本地 SQLite 湖倉與主力戰情室端到端量化管線 _(新增於 V8.66.0 / Spec #0155 / ADR #0155 / Issue #138)_

- **Node 22 Native SQLite Lakehouse Architecture (Node 22 原生 SQLite 湖倉架構)**:
  - 核心模組：`scripts/market-sync/lakehouse/sqliteLakehouseEngine.cjs`、`src/types/marketLakehouse.ts`。
  - 採用 Node.js 22 內建 `node:sqlite` (`DatabaseSync`)，以 WAL 模式與 `NORMAL` synchronous 實作高效能、零原生 addon 依賴的本機單一真實資料庫 (`market-lakehouse.db`)。
  - 建立 8 張正規化資料表，涵蓋台美股全市場代碼 (`symbols`)、收盤行情日 K (`daily_quotes`)、三大法人籌碼 (`institutional_flows`)、融資券與借券賣出 (`sbl_margin_trades`)、處置與注意事件 (`disposition_attention_events`)、斷點續傳 (`sync_checkpoints`)、日誌與湖倉元數據。

- **Rolling Retention & Disk Vacuum Guard (滾動 250 日保留與空間防禦機制)**:
  - 核心模組：`scripts/market-sync/lakehouse/retentionGuard.cjs`。
  - 每次數據匯入自動修剪過期舊資料，嚴格維持最新 250 個交易日滾動視窗；累積修剪超過門檻筆數時自動觸發 `VACUUM`，徹底杜絕磁碟容量膨脹。

- **Official Ingestion Pipelines & US Checkpoint Recovery (官方多源全量匯入與美股斷點續傳)**:
  - 核心模組：`scripts/market-sync/lakehouse/twseBulkIngestion.cjs`、`scripts/market-sync/lakehouse/t86InstitutionalIngestion.cjs`、`scripts/market-sync/lakehouse/sblMarginIngestion.cjs`、`scripts/market-sync/lakehouse/dispositionStockTagger.cjs`、`scripts/market-sync/lakehouse/usYahooFetcher.cjs`、`scripts/market-sync/lakehouse/usSyncCheckpointEngine.cjs`。
  - 涵蓋 TWSE/TPEx 官方收盤行情、T86 三大法人、借券賣出/融資券、處置與注意股票標籤全量寫入。
  - 美股引入 Rate-Limited Yahoo Fetcher 搭配指數退避與斷點續傳狀態機；強制採用 Yahoo `adjclose`，徹底解決美股因除權息造成 VWAP 與主力成本斷崖跳空之瑕疵。

- **Vite Connect Middleware API & Client Hydration (Vite 原生中介層 API 與客戶端平滑降級)**:
  - 核心模組：`vite.config.ts`、`src/api/lakehouseMiddleware.ts`、`src/engine/marketCacheLoader.ts`。
  - 於 Vite Dev Server 掛載 `/api/lakehouse/*` 端點，以高效能 SQL 提供行情與籌碼查詢。
  - 前端 `marketCacheLoader` 優先讀取本地 Lakehouse API，離線或無服務時平滑降級至 IndexedDB/compact 快取，實現高可用自癒。

- **US Microstructure Quant Engine & Main Force Replacement (美股微觀量價主力替代演算法)**:
  - 核心模組：`src/engine/multiDimensionRadarEngine.ts`。
  - 函式：`calculateUsMicrostructureInstitutionalScore(candles: MicrostructureCandleItem[]): number`。
  - 針對美股無官方集中法人報表特性，以 20D/60D VWAP 成本階梯乖離率、14D MFI 資金流量、10D OBV 能量潮趨勢與近 3 日異常大單爆量偵測，合成 0~100 之客觀機構主力評分，讓美股標的於六維雷達法人軸獲得無縫量化映射。

- **AI Force Bento UI Integration & Causal XAI (主力戰情室端到端整合、處置警示與白話文 XAI)**:
  - 核心模組：`src/components/aiForceDashboard/HeaderMarketBar.tsx`、`src/engine/aiForceDashboardEngine.ts`、`src/types/aiForceDashboard.ts`。
  - 支援處置股票（🚨 分盤撮合）與注意股票（⚠️ 注意）警示徽章渲染。
  - 幣別與單位動態切換（台股 TWD / 張；美股 USD / 股）。
  - 注入 7 條市場因果白話文 XAI 解讀文案，讓散戶一眼看懂籌碼結構與主力動態。

### 全市場個股 7 步深度投研、處置警示端到端與 Canvas 快照匯出 _(新增於 V8.67.0 / Spec #0156 / ADR #0156)_

- **Equity Deep-Dive 7-Step Framework (個股 7 步深度投研決策閉環)**:
  - 核心模組：`src/engine/equityDeepDiveEngine.ts`、`src/components/equityDeepDive/EquityDeepDiveModal.tsx`。
  - 貫穿「商業定性 ➔ 財務定量 ➔ 同業對照 ➔ 風險避雷 ➔ 估值推演 ➔ 籌碼微觀 ➔ 交易紀律」的機構級分析框架。
  - 整合本地湖倉數據（即時行情、本益比、殖利率、三大法人累計買賣超、箱底/箱頂關鍵防線、注意/處置警示），一鍵自動裝配生成結構化 Markdown Prompt Payload。

- **Prompt Factory & Investment Memo Dual-Track Delivery (提示詞工廠與投資筆記雙軌交付)**:
  - 核心模組：`src/engine/equityDeepDiveEngine.ts`、`src/utils/investmentMemoStorage.ts`。
  - **模式 A (提示詞工廠)**：支援全量與分步複製，完美相容主流 LLM（ChatGPT、Claude、Gemini、DeepSeek），實現零 Token 外部消耗之本機安全分析。
  - **模式 B (投資筆記本地沉澱)**：於本地儲存持久化 200 字極簡交易卡（買進理由、目標價、停損價、預計週期、3 大跟蹤指標）；若標的已在庫，支援一鍵雙向同步至持倉風控線。

- **Disposition Effective Window (處置與注意有效判定視窗)**:
  - 核心模組：`src/components/aiForceDashboard/AiForceDashboardView.tsx`、`src/engine/aiForceDashboardEngine.ts`。
  - 嚴格比對參考基準日與資料庫處置事件起訖區間 (`[start_date, end_date]`)，解決處置到期後假警報問題，將真實 `statusTag` 注入戰情室 `generateAiForceReportFromCandles` 的 `options` 參數，點亮 `HeaderMarketBar` 警示徽章。

- **Native Canvas Decision Memo Snapshot Exporter (原生 Canvas 決策快照圖檔匯出器)**:
  - 核心模組：`src/engine/dashboardCanvasExporter.ts`、`src/components/aiForceDashboard/HeaderExportBar.tsx`。
  - 純前端零外部套件依賴，以 HTML5 原生 `<canvas>` 向量繪製 1920x1080 (2x Retina) 機構級「主力戰情 × 7 步決策卡」高解析度合成圖片，支援一鍵直接下載 PNG。

### 金融級前端縱深防禦與離線主權體系 _(新增於 V8.70.0 / Spec #0157 / ADR #0157)_

- **Content Security Policy & Browser Hardening (內容安全策略與瀏覽器防禦加固)**:
  - 核心模組：`src/engine/cspSecurity.ts`、`index.html`、`vite.config.ts`。
  - 實作最小權限 CSP Meta 與伺服器端 HTTP 標頭（`X-Frame-Options: DENY`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`frame-ancestors 'none'`）。
  - 精準鎖定已授權之金融行情 API（Yahoo、TWSE、TPEx、FinMind、FMP、AlphaVantage）與 CORS 代理池，徹底阻斷非授權外連數據外洩 (Data Exfiltration) 與點擊劫持 (Clickjacking)。

- **Input Boundary Prototype Pollution & Schema Guard (輸入邊界原型防禦與數值熔斷)**:
  - 核心模組：`src/engine/securitySanitizer.ts`、`src/utils/db.ts`、`src/utils/storage.ts`。
  - 原生零依賴遞迴過濾並剝除 `__proto__`、`constructor`、`prototype` 惡意鍵名，保證全域原型鏈純淨。
  - 數值邊界硬性熔斷：股數限制正數與十億股上限、價格與稅費非負數、備忘字串截斷至 2,000 字元以防 DoS 記憶體炸彈；全庫備份還原 (`importFullDatabaseJSON`) 強制執行前置安全查驗。

- **PWA Offline-First & Native Service Worker (離線優先 PWA 與原生服務工作線程)**:
  - 核心模組：`public/manifest.json`、`public/sw.js`、`src/main.tsx`。
  - 配置 `standalone` 獨立視窗模式與深色主題 `#0f172a`，提供桌面與手機原生 App 般之無網址列體驗。
  - 實作輕量級 `Stale-While-Revalidate` 快取策略，快取核心靜態資產與字型，實現無網路時秒開。

- **Zero-Knowledge E2EE Client-Side Backup (零知識主密碼端對端加密備份)**:
  - 核心模組：`src/engine/e2eeBackupEngine.ts`、`src/components/SettingsWorkspace.tsx`。
  - 基於原生 Web Crypto API (`AES-GCM-256` + `PBKDF2 100,000` 次疊代)，將全庫 JSON 快照封裝為 `.e2ee.json` 密文備份檔。
  - 密文檔中絕不含任何可讀之交易與持倉明文；錯誤密碼安全阻斷並防範數據篡改，提供極致隱私保護。

### 美股全市場標的湖倉採集與斷點續傳體系 _(新增於 V8.71.0 / Spec #0158 / ADR #0158)_

- **Full-Universe US Symbols Seed (美股全市場 1,790+ 檔標的種子庫)**:
  - 核心模組：`scripts/market-sync/us-market-universe-data.cjs`、`scripts/market-sync/seed-symbols-universe.cjs`。
  - 整合 `STATIC_US_STOCKS` (599 檔) 與 S&P 1500 / NASDAQ 100 / 熱門成長股與主題 ETF，打破原先僅 44 檔的限制，一鍵事務注入 SQLite `symbols_meta`。

- **Dual-Mode Lifecycle Pipeline (生命週期雙模態採集管線)**:
  - 核心模組：`scripts/market-sync/sync-us-market.cjs`。
  - **模態一 (Bootstrap 首次全量補齊)**：`--mode=bootstrap`，全量拉取 1,795 檔標的最近 250 天歷史日 K (含還原價) 寫入 SQLite `daily_candles`，一次性建置基準線。
  - **模態二 (Daily 定時排程增量更新)**：`--mode=daily`，每日 08:00 定時排程無聲喚醒，僅追加當日收盤與滾動指標，極速刷新 `us_market_summary.json`。

- **Three-Tier Prioritized Universe (三層動態優先級隊列)**:
  - 核心模組：`scripts/market-sync/sync-us-market.cjs` (`buildPrioritizedUsUniverse`)。
  - **Tier 0**：自動偵測本機持股與自選名單 (Watchlist)，強制置頂於隊列最前列（30 秒內秒級就緒）。
  - **Tier 1**：核心指數與大型藍籌（44 檔，60 秒內就緒）。
  - **Tier 2**：全市場擴充標的（1,700+ 檔，背景平滑執行）。

- **Adaptive Throttling & Circuit Breaker (自適應抖動限流與熔斷退避狀態機)**:
  - 核心模組：`scripts/market-sync/sync-us-market.cjs` (`calculateAdaptiveJitterDelay`, `calculateBackoffSleepMs`)。
  - 請求間隔強制休眠 `800ms ~ 1200ms`（隨機 Jitter），限制單 IP 每秒請求 <= 1.2 次。
  - 429 階梯式冷卻休眠（10s ➔ 30s ➔ 60s），連續 4 次 429 自動熔斷退出，保全寬頻公網 IP。

- **Resumable SQLite Checkpointing Engine (SQLite 斷點續傳狀態機)**:
  - 核心模組：`scripts/market-sync/us-sync-checkpoint-engine.cjs`。
  - 記錄標的最新成功時間與狀態；重啟排程時調用 `getPendingUsSymbols()` 自動過濾今日已 SUCCESS 之標的，100% 斷點續傳，零浪費請求。

### 主力戰情室台股湖倉管線貫通與介面缺陷修復 _(新增於 V8.72.0 / Spec #0159 / ADR #0159)_

- **SQLite Lakehouse TW Ingestion & History Backfill (台股每日同步與歷史數據寫入本地湖倉)**:
  - 核心模組：`scripts/market-sync/sync-tw-market.cjs`、`scripts/market-sync/backfill-local-csv.cjs`。
  - 每日 16:00 執行 `sync-tw-market.cjs` 時，同步調用 `saveTwQuotesToSqlite` 與 `saveTwT86ToSqlite`，將當日全市場個股收盤行情報價與三大法人買賣超直接以事務寫入 SQLite `daily_candles` 與 `tw_institutional_chips`。
  - `backfill-local-csv.cjs` 提供 `saveTwHistoryToSqlite`，將台股全市場 2,361 檔歷史 CSV 數據（14 萬+ 筆歷史日 K，含 2886 兆豐金 61 筆完整記錄）批量寫入 SQLite 數據湖倉，根除 SQLite 台股空庫問題。

- **Lakehouse-First Real-Data Hydration (戰情室湖倉優先秒讀機制)**:
  - 核心模組：`src/engine/marketCacheLoader.ts` (`loadSymbolFullLakehouseData`)、`src/engine/historicalOhlcvBackfill.ts`。
  - 前端回補日 K 時，將本地湖倉 API (`/api/market/history/:symbol?limit=250`) 作為最高優先級 Layer 1。命中後可 0 網路延遲直接取得 60~250 根完整日 K 與法人籌碼，徹底終結查詢台股時「日 K 線短缺」的誤報。

- **Sanitized Fallback & Honest Empty State (假數據徹底淘汰與誠實空狀態)**:
  - 核心模組：`src/engine/aiForceDashboardEngine.ts` (`createDefaultAiForceReport`, `generateAiForceReportFromCandles`)。
  - 徹底剔除先前殘留寫死之 `47.97 開盤 / 1,200 張量 / 30 日筆數` 偽造數據。當標的完全無歷史日 K 時，誠實呈現 `dataPointsCount: 0`、`dataRangeText: '尚無歷史交易日資料'`，開高低量回退為 `undefined`，與下方主 K 線圖的 Empty State 保持 100% 協同透明。

- **Real All Charts PNG Batch Downloader (全圖表實體 PNG 批次匯出管線)**:
  - 核心模組：`src/engine/exportReportPipeline.ts` (`triggerAllChartsDownload`, `filterChartSvgElements`)、`src/components/aiForceDashboard/HeaderExportBar.tsx`。
  - 淘汰純 Toast Mock，透過 `XMLSerializer` 與 HTML5 Canvas，深度遍歷主力戰情室全部 SVG 圖表（主 K 線圖、均線、法人買賣超雙軸圖、多空能量比、籌碼雷達等），批次序列化轉為高解析度 PNG 圖檔並觸發瀏覽器實體下載。

- **K-Line Header Options Menu & Overlay Toggles (主 K 線圖選項選單與關鍵價位引線開關)**:
  - 核心模組：`src/components/aiForceDashboard/cards/KLineChartCard.tsx`。
  - 修復右上角無響應之死按鈕，實裝 Popover 互動選單，支援「顯示/隱藏關鍵價位引線（高檔壓力、主力成本、支撐區）」動態切換，以及「重設為 60D 週期與成交量副圖」一鍵復位。

- **Startup & Online Catch-up Engine (啟動與在線自適應追趕同步器) (Spec 0160)**:
  - 核心模組：`scripts/market-sync/vite-market-middleware.cjs` (`/api/market/sync-status`, `triggerCatchupTask`)、`src/hooks/useMarketCatchupSync.ts`。
  - 在 Vite Connect 中介層啟動時非同步巡檢資料庫最新日期，若台美股落後當前市場已結算之錨定交易日，背景自動啟動追趕 Worker 補齊缺漏。
  - 前端以 `useMarketCatchupSync` 監聽分頁甦醒 (`visibilitychange`) 與網路連線 (`online`)，電腦喚醒時自動重查 `/api/market/sync-status`，追趕完成時戰情室靜默重載。

- **Kline SSOT Auto-Stitch & Anti-Mosaic Guard (主 K 線圖單一真實來源自適應縫合與防拼裝) (Spec 0160)**:
  - 核心模組：`src/engine/aiForceDashboardEngine.ts` (`generateAiForceReportFromCandles`)、`src/components/aiForceDashboard/AiForceDashboardView.tsx`。
  - 主力戰情室預載標的切換為旗艦指數 ETF「0050 (元大台灣50)」。
  - 當市場已結算且外部即時報價已取得今日收盤價時，若湖倉日 K 稍有落後，引擎自動將該收盤行情作為最新一根日 K 縫合至主 K 線圖，確保頂部看板與主 K 線最後一根 100% 絕對對齊。
  - 杜絕跨日期假數據拼裝：若即時報價缺乏開高低量且日期跨日落後，嚴禁舊日 K 開高低量冒充今日數值。

### 市場新鮮度服務解耦與中介層依戀重構 _(新增於 V8.74.0 / Spec #0161 / ADR #0161)_

- **Market Freshness Domain Service (市場時區新鮮度領域服務)**:
  - 核心模組：`scripts/market-sync/market-freshness-service.cjs` (`getMarketAnchorDate`, `checkMarketFreshness`)。
  - 徹底抽離中介層原先所屬的 Feature Envy 依戀情結，純化交易日結算錨定與 SQLite 資料庫新鮮度判定為獨立領域服務，提供可受背景 Worker、CLI 工具與 HTTP 傳輸層共同調用之單一真實來源。
  - 測試縫隙：`src/engine/marketFreshnessService.test.ts` 提供 100% 確定性跨時區與週末邊界單元測試。

### AI 主力戰情室全光譜 250+ 交易日數據湖倉與零假資料管線 _(新增於 V8.75.0 / Spec #0162 / ADR #0162 / Issue #156)_

- **Full-Spectrum 250D Lakehouse Deep Ingestion (全光譜 250+ 交易日湖倉深層入庫)**:
  - 核心模組：`scripts/market-sync/backfill-local-csv.cjs`、`scripts/market-sync/ingest-tw-t86.cjs`、`scripts/market-sync/ingest-tw-extended-chips.cjs`。
  - 解除歷史回補僅截取最近 60 根之舊設計，全面自本機 2,361 檔歷史庫讀取並入庫最近 250~300 個交易日之真實日 K 至 `daily_candles`，原生支援 MA250（年線）、全年度 Volume Profile 與長期 Darvas 箱體。
  - 全量深層入庫本機 642 檔三大法人全歷史 CSV 與 591 檔融資融券全歷史 CSV，將最近 250 日買賣超與餘額寫入 `tw_institutional_chips`，終結法人表 0 筆問題。

- **Zero-Mock Policy & Pure Real-Data Seam (零假資料方針與純真實數據縫隙)**:
  - 核心模組：`src/engine/aiForceDashboardEngine.ts` (`generateAiForceReportFromCandles`, `createDefaultAiForceReport`)、`src/components/aiForceDashboard/AiForceDashboardView.tsx`。
  - 徹底拔除 5 根模擬日 K 的假 fallback。若市場查無此標的，誠實標註 `isDataPending = true` 並提供更正引導；若標的在線可查，優先在線即時拉取 250 日真實日 K 並沉澱入庫。
  - 主力戰情室 18 張卡片與「任務五：原始量化數據總表 (RawDataView)」均以 250 筆真實數據為單一事實來源，支援 25 頁流暢分頁檢視。

### 券商法人級全維度數據湖倉稽核、歷史籌碼斷層回補與台美雙軌自動化日更管線 _(新增於 V8.76.0 / Spec #0163 / ADR #0163 / Issue #159)_

- **Historical Chips Gap Backfill Engine (歷史籌碼斷層回補引擎)**:
  - 核心模組：`scripts/market-sync/backfill-historical-chips-gap.cjs`。
  - 自動偵測本機 SQLite 數據湖倉內籌碼資料最新日期至當前日期之間的所有有效交易日，按日拉取全市場三大法人 T86 買賣超，並具備非阻塞批次入庫、指數退避與防封鎖機制，徹底縫合 34 個交易日的籌碼歷史斷層。

- **Bidirectional T86 Key Mapping Repair (T86 鍵名雙向相容映射)**:
  - 核心模組：`scripts/market-sync/ingest-tw-t86.cjs`。
  - 修復每日同步腳本將 `foreignNetShares` 傳入但接收端僅讀取 `foreignNet` 導致數值被洗為 0 之重大缺陷，採雙向兼顧相容映射，確保三大法人籌碼寫入精確性。

- **Extended Chips Daily Stream Integration (擴展籌碼每日管線串聯)**:
  - 核心模組：`scripts/market-sync/sync-tw-market.cjs`。
  - 每日盤後同步管線自動整合 TWSE 融資融券 (MI_MARGN)、借券賣出 (TWT93U) 與當沖率 (TWTB4U) API，日更時即時計算並同步沉澱至 `tw_institutional_chips` 湖倉。

- **US Dot-Symbol Yahoo Normalizer & Checkpoint Reset (美股特殊符號轉譯與斷點重置)**:
  - 核心模組：`scripts/market-sync/market-sync-core.cjs` (`normalizeUsSymbol`)、`scripts/market-sync/ingest-us-quotes.cjs`。
  - 將 Yahoo Finance 不相容之含點符號（如 `BRK.A`, `BRK.B`, `BF.B`）自動轉譯為連字符格式（`BRK-A`, `BRK-B`, `BF-B`），並提供重置 348 檔 FAILED 標的為 PENDING 之安全恢復工具。

- **TDCC Distribution & Monthly Revenue Dimensions (集保千張大戶持股與月營收成長數據庫)**:
  - 核心模組：`scripts/market-sync/sqlite-db-core.cjs`、`scripts/market-sync/ingest-tw-tdcc.cjs`、`scripts/market-sync/ingest-tw-monthly-revenue.cjs`。
  - 新增 `tw_tdcc_distribution`（千張大戶比例、總持股比例與股東人數）與 `tw_monthly_revenue`（月營收、MoM、YoY 與累計營收），建立複合索引提供毫秒級基本面與籌碼面多維度交叉檢索。

- **Dual-Market Windows Task Scheduler & Spectrum Verifier (台美雙軌排程與全光譜審計報告)**:
  - 核心模組：`scripts/market-sync/setup-windows-task.bat`、`scripts/market-sync/audit-verifier.cjs` (`auditFullLakehouseSpectrum`)。
  - 支援 Windows 工作排程器一鍵建立「台股盤後日更 (15:30)」與「美股開盤前日更 (06:00)」，並可透過審計驗證器一鍵輸出 `sync_audit_report.json` 數據湖倉健康度報告。

### 美股已下市標的智慧標記加速、台股集保大戶與月營收全量入庫及戰情室湖倉 API 整合 _(新增於 V8.77.0 / Spec #0164 / ADR #0164 / Issue #163)_

- **US Delisted Checkpoint Skipping Engine (美股已下市標的智慧隔離與跳過輪詢機制)**:
  - 核心模組：`scripts/market-sync/us-sync-checkpoint-engine.cjs`、`scripts/market-sync/sync-us-market.cjs`。
  - 當 Yahoo Chart 回傳 404 (No data found, symbol may be delisted) 時，自動標記 Checkpoint 為 `status = 'DELISTED'`。`getPendingUsSymbols` 自動排除已下市標的，排程採集時間由 452 秒降至 20 秒，並在稽核看板精準計算活躍標的實質涵蓋率 (99.79%)。

- **TDCC Full-Universe Ingestion (台股全市場集保股權分散表批次入庫)**:
  - 核心模組：`scripts/market-sync/ingest-tw-tdcc.cjs` (`runTdccIngestion`)。
  - 批次入庫全市場 7,833 檔台股之最新千張大戶持股比、400 張持股比與總股東人數至 `tw_tdcc_distribution`。

- **Monthly Revenue Full-Universe Ingestion (台股全市場月營收成長數據批次入庫)**:
  - 核心模組：`scripts/market-sync/ingest-tw-monthly-revenue.cjs` (`runMonthlyRevenueIngestion`)。
  - 批次入庫全市場 7,833 檔台股之最新年月、營收、MoM、YoY 及歷史新高標記至 `tw_monthly_revenue`。

- **Lakehouse Full-Spectrum History API & Frontend Hydration (湖倉全光譜 HTTP API 與前端雙向載入)**:
  - 核心模組：`scripts/market-sync/vite-market-middleware.cjs` (`/api/market/history/:symbol`)、`src/engine/marketCacheLoader.ts` (`loadSymbolFullLakehouseData`)。
  - 單一端點一次性提供「日 K + 三大法人與資券 + 最近 10 週 TDCC 集保 + 最近 12 個月營收」，前端支援秒讀全光譜量化決策維度。

### 市場新鮮度週一定錨修復與追趕回補冷卻防線 _(新增於 V8.78.0 / Spec #0165 / ADR #0165 / Issue #167)_

- **Monday Market Anchor Fix (週一定錨交易日回退缺陷修復)**:
  - 核心模組：`scripts/market-sync/market-freshness-service.cjs` (`getMarketAnchorDate`)。
  - 修復週一盤前與盤中（未滿 15:00 / 17:00 結算）無條件減 1 天回退至週日（非交易日）之缺陷；修正為若當日為週一（`day === 1`）則回退 3 天至上週五，確保交易日基準與資料庫真實日 K 對齊，終結永久判定資料庫過期之誤判。

- **Catchup Cooldown Guard (背景追趕回補冷卻防禦門檻)**:
  - 核心模組：`scripts/market-sync/vite-market-middleware.cjs` (`triggerCatchupTask`, `isCatchupInCooldown`)。
  - 引入 10 分鐘（`CATCHUP_COOLDOWN_MS = 600000`）最低執行間隔防線。若兩次觸發未滿冷卻時間，自動防禦性略過回補任務，徹底終結前端組件反覆打查引發之無窮背景回補死循環。

### AI 主力戰情室法人籌碼與 TDCC 大戶端到端貫通、月營收與 ETF 自適應、美股微觀結構獨立化與搜尋體驗全面補強 _(新增於 V8.82.0 / Spec #0169 / ADR #0169 / Issue #188)_

- **Card 19 TDCC Distribution Trend Card (TDCC 集保千張大戶趨勢卡)**:
  - 核心模組：`src/components/aiForceDashboard/cards/TdccDistributionCard.tsx`、`src/engine/aiForceDashboardEngine.ts` (`buildTdccDistribution`)。
  - 終結 Debt #0042。端到端貫通本地 SQLite 湖倉 `tw_tdcc_distribution` 資料，實裝雙軸圖（左軸千張大戶持股比折線 + 右軸總股東人數柱狀圖）、波段起漲徽章（大戶增+散戶減 ➔ 籌碼高度集中）與 As-of Date 發布基準日說明。美股則誠實標示「美股不適用/無集保機制」空狀態。

- **Card 20 Monthly Revenue & ETF Adaptive Card (月營收成長走勢與 ETF 規模河流自適應卡)**:
  - 核心模組：`src/components/aiForceDashboard/cards/MonthlyRevenueCard.tsx`、`src/engine/aiForceDashboardEngine.ts` (`buildMonthlyRevenue`, `isEtfSymbol`)。
  - 終結 Debt #0044 存股痛點。端到端貫通本地 SQLite 湖倉 `tw_monthly_revenue` 資料，個股展示等比長條圖、YoY 顏色區分與 ATH 創歷史新高標籤。當識別為 ETF（以 `00` 開頭或名稱含 `ETF/元大台灣50`）時，智慧自適應為 AUM 規模、受益人人數與歷季配息河流圖，徹底解決 0050 無營收報錯問題。

- **US Microstructure Institutional Decoupling & Zero-Mock Policy (美股微觀動能結構獨立化與零假數據)**:
  - 核心模組：`src/engine/aiForceDashboardEngine.ts` (`buildInstitutionalFlow`, `calculateUsMicrostructureInstitutionalScore`)、`src/components/aiForceDashboard/cards/InstitutionalFlowCard.tsx`、`src/components/aiForceDashboard/cards/ChipsSummaryCard.tsx`。
  - 徹底剔除舊架構對美股以 `Math.round(volume * 0.12 * 0.6)` 捏造假外資投信張數之不良設計。美股標的切換為機構量價評分、資金流量 MFI、OBV 趨勢、量能比，計價單位嚴格標定為 USD、數量單位為股，恪守零假數據 (Zero-Mock Policy)。

- **Client-Side Multi-Timeframe Kline Aggregation (主 K 線多週期純函式聚合引擎與基準日標籤)**:
  - 核心模組：`src/engine/klineAggregationEngine.ts` (`aggregateCandlesToTimeframe`)、`src/components/aiForceDashboard/cards/KLineChartCard.tsx`。
  - 提供【日 K | 週 K | 月 K】毫秒級動態切換，純函式精準聚合 Open/High/Low/Close/Volume 並重算 MA5/MA10/MA20/MA60/MA250 均線，十字游標動態同步支援，並於標題列右上角顯式標示「基準日: YYYY-MM-DD (As-of Date)」，透明呈現數據時效。

- **30ms Debounced Autocomplete Search & Quick Switch Chips (頂部搜尋防抖下拉與熱門快捷標籤)**:
  - 核心模組：`src/components/aiForceDashboard/HeaderMarketBar.tsx`。
  - 整合本地 SQLite `/api/market/symbols` 端點，實裝 30ms 防抖即時模糊搜尋（代碼與中文名稱模糊比對），彈出浮動下拉清單秒選即跳轉；常駐 `0050`、`2330`、`2454`、`NVDA`、`AAPL` 五大熱門快捷膠囊標籤。

### 零本地 CSV 依賴、全自主聯網回補管線與櫃買代碼撕裂治理 _(新增於 V8.83.0 / Spec #0170 / ADR #0170 / Issue #191)_

- **Algorithmic Trading Calendar Engine (純演算法法定交易日曆引擎)**:
  - 核心模組：`scripts/market-sync/trading-calendar-engine.cjs` (`isTwTradingDay`, `getPreviousTradingDay`, `getNextTradingDay`, `generateTwTradingDaysList`)。
  - 徹底除役對本地 `HISTORICAL_BASE_DIR` 目錄與 CSV 檔案掃描的強依賴。實裝純演算法計算台灣國定假日（元旦、春節、二二八、清明、端午、中秋、國慶）及彈性補假/補班規則，零外部 I/O 讀寫，耗時 < 1ms。

- **Safe Local CSV Retirement & Ingestion Resilience (本地 CSV 平滑除役與入庫防呆)**:
  - 核心模組：`scripts/market-sync/backfill-local-csv.cjs`、`scripts/market-sync/ingest-tw-quotes.cjs`、`scripts/market-sync/market-sync-core.cjs`。
  - 本地目錄不存在時優雅警告跳過，不拋出未捕獲錯誤；日 K 行情解析時強制為 TWSE/TPEx 標的補齊 `symbol` 屬性並過濾 `O` 尾綴；SQLite 入庫改為遍歷 `Object.entries(quotesMap)`，缺少代碼時自動自鍵值填補。

- **Transactional OTC Split Symbol Migration (櫃買上櫃標的去 O 事務性安全遷移)**:
  - 核心模組：`scripts/market-sync/merge-otc-split-symbols.cjs` (`mergeOtcSplitSymbolsInDb`, `normalizeOtcSymbolString`)。
  - 解決技術債 0043 遺留之 `GLOB '[0-9]*O'` 歷史代碼斷層。在單一資料庫 Transaction 內將 1,000 檔上櫃標的與 257,087 筆日 K 安全 upsert 至標準乾淨代碼（取極值與最新值），並徹底刪除帶 `O` 的孤兒紀錄。

- **Intraday Live Candle Splicing & Dynamic Pinning (戰情室盤中即時 K 棒動態縫合與置頂)**:
  - 核心模組：`src/engine/aiForceDashboardEngine.ts`、`src/types/aiForceDashboard.ts`、`src/components/aiForceDashboard/TaskPanels.tsx`。
  - 嚴格相容 Spec 0150 主定錨隔離：未結算時態下 `marketBar.currentPrice` 定錨前一結算日；同時若傳入 `liveQuote`，動態構造當日 `isIntraday: true` K 棒縫合至 `klineSystem.candles` 最末端。任務五原始資料表首行置頂展示「⚡ 即時」徽章。

### 技術債批次清理、同步檢查點複合狀態索引與金鑰管理員視圖解耦 _(新增於 V8.83.0 / Spec #0171 / ADR #0171 / Issue #193)_

- **Sync Checkpoints Composite Index Optimization (同步檢查點複合狀態索引)**:
  - 核心模組：`scripts/market-sync/sqlite-db-core.cjs`、`src/engine/sqliteLakehouseCore.test.ts`。
  - 終結 Debt #0041。於 SQLite 湖倉核心資料庫追加 `idx_sync_checkpoints_lookup(market, status, last_success_date)` 複合索引，使全市場斷點續傳機制在萬級標的規模下，待同步標的查詢完全利用覆蓋索引掃描，保持 $O(1)$ 常數時間效能。

- **Unified Api Key Manager Subcomponent Decomposition (金鑰管理員視圖模組化解耦)**:
  - 核心模組：`src/components/GlobalProxyConfigCard.tsx`、`src/components/ApiKeyProviderCard.tsx`、`src/components/UnifiedApiKeyManager.tsx`。
  - 終結 Debt #0045。依單一職責原則 (SRP) 拆解原逾千行之巨石視圖：提取獨立之全域反向代理伺服器端點配置元件 (`GlobalProxyConfigCard`) 與通用供應商金鑰池呈現元件 (`ApiKeyProviderCard`)。主元件聚焦於金鑰池生命週期與加密存儲排程，行數自 1,014 行縮減至 390 行，公開 Props 與匯出物件維持 100% 向後相容。

- **Zero Open Technical Debts Milestone (技術債全數結清里程碑)**:
  - 技術債看板 (`docs/debts/README.md`) 中之 Debt #0041 與 Debt #0045 正式標記為 `RESOLVED`，專案達成未結架構技術債歸零 (0 OPEN Debts) 里程碑。

### 主力戰情室 7 層 Bento-Grid 全景佈局重構、量化引擎修復與專業任務視圖升級 _(新增於 V8.84.0 / Spec #0172 / ADR #0172 / Issue #195)_

- **AI Force War Room 7-Layer Bento-Grid Layout (主力戰情室 7 層 Bento-Grid 架構)**:
  - 核心模組：`src/components/aiForceDashboard/AiForceDashboardView.tsx`。
  - 符合交易心理學由宏觀至微觀、由防禦至進攻之 7 層資訊動線：
    1. Layer 1: 全盤態勢與趨勢主圖（卡片 01 主 K 線獨立全寬大視野）
    2. Layer 2: AI 核心定調與雙雷達全景（卡片 03 體質六角大雷達 + 卡片 05 風控五角大蛛網，雙欄 `minmax(440px, 1fr)` 展開，字體不折行）
    3. Layer 3: 價格位階與籌碼戰場（卡片 02 AI 決策核心 + 卡片 04 AI 籌碼熱區圖）
    4. Layer 4: 主力籌碼與基本面大數據（卡片 08 法人行為 + 卡片 19 TDCC 集保千張大戶 + 卡片 20 月營收 YoY 柱圖，3 卡寬幅矩陣）
    5. Layer 5: 預測路徑與成本結構（卡片 06 AI 預測 Cone + 卡片 07 主力 VWAP 成本結構）
    6. Layer 6: 短線能量、市場情緒與風控指標（卡片 10 多空能量棒 + 卡片 11 健康度 + 卡片 12 動態信號 + 卡片 13 台股市場合情緒 + 卡片 14 AI 信心）
    7. Layer 7: 籌碼收斂與終極作戰指令（卡片 15+09 籌碼/隔日沖、卡片 16+17 買賣力/多空強度 68px 緊湊欄、卡片 18 主力追蹤總評判操盤指令）

- **Multi-Timeframe Resonance & Win-Rate Statistics (多級別共振判定與勝率統計)**:
  - 核心模組：`src/components/aiForceDashboard/TaskPanels.tsx` (`KdMaView`, `deriveKdMaMetrics`)。
  - 整合日 KD、週 KD、月 KD 多級別共振判定徽章（如「日週月中長線三重共振」、「日週雙金叉」或「日金週死弱反彈」），並依據歷史低檔黃金交叉回測樣本計算未來上漲勝率與平均預期報酬。

- **Automated MACD Divergence Quant Engine (MACD 自動頂底背離量化偵測器)**:
  - 核心模組：`src/components/aiForceDashboard/TaskPanels.tsx` (`MacdView`, `deriveMacdMetrics`)。
  - 依據近 20 交易日極值自動掃描「頂背離警戒」（股價創高但 DIF 未過高）與「底背離醞釀」（股價破底但 DIF 墊高），結合零軸多空分水嶺與動能擴張/收斂預警。

- **Regulatory Disposition & Margin Maintenance Stress Matrix (處置股票管制與信用維持率壓力測試)**:
  - 核心模組：`src/components/aiForceDashboard/TaskPanels.tsx` (`TechnicalAlertsView`, `generateTechnicalAlerts`)。
  - 整合證交所處置股票機制（5 分鐘/20 分鐘分盤撮合、預收款券要求與出關日預估）與注意股票列管監控，並呈現券商融資 130% 追繳警戒線與 140% 斷頭防守警戒線壓力測試。

- **Dynamic Volume Profile Focus & Price Pointer (籌碼熱區動態聚焦與現價指針線)**:
  - 核心模組：`src/components/aiForceDashboard/cards/VolumeProfileCard.tsx`、`src/engine/volumeProfileEngine.ts`。
  - 籌碼熱區圖自適應當前 60 交易日之最高價與最低價動態劃分價位區間，縱軸價格刻度自動縮放；利用 `currentPriceYRatio` 精確繪製水平現價指針線與右側氣泡標籤。

- **TW Market Historical Lakehouse Backfill Pipeline (台股歷史湖倉交易筆數與多週期回補管線)**:
  - 核心模組：`scripts/market-sync/market-sync-core.cjs`、`scripts/market-sync/ingest-tw-tdcc.cjs`、`scripts/market-sync/ingest-tw-monthly-revenue.cjs`。
  - 盤後批次同步管線正式補齊 TWSE/TPEX 成交筆數 (`transactions`) 入庫，並擴充 TDCC 10 週持股比例序列與近 12 個月營收 YoY 歷史序列回補機制。

- **Hardened Dual-Pipeline Clipboard & Institutional Workflow (全市場個股 7 步深度投研高容錯雙軌剪貼簿與法人風控閉環)**:
  - 核心模組：`src/utils/clipboard.ts`、`src/utils/memoSmartParser.ts`、`src/components/equityDeepDive/EquityDeepDiveModal.tsx`、`src/engine/equityDeepDiveEngine.ts`。
  - 規範依據：Spec 0173 (v8.85.0) 與 ADR 0173。
  - 核心特性：
    1. **雙軌剪貼簿工具 (Dual-Pipeline Clipboard)**：實作 `copyTextToClipboard`，優先使用非同步原生 `navigator.clipboard`，於非安全上下文（如 NAS HTTP 局域網環境）自動降級採用隱藏 `textarea` + `document.execCommand('copy')` 容錯機制，杜絕按鈕靜默失效。
    2. **端到端數據管線無縫注入**：於父層 `App.tsx` 與 `AiForceDashboardView.tsx` 注入即時 `quote`、歷史 `candles`、當前在庫 `holdings` 與 `reportContext`，消除現價為 0、停損目標價被重置與持倉無法同步之問題。
    3. **券商買方法人級風控升級**：在 `InvestmentMemoRecord` 擴充核心論點失效條件（證偽開關 `thesisInvalidation`）與即時 R-Multiple 風報比徽章（$\ge 3.0R$ 綠色優質、$< 2.0R$ 警示），Prompt 模板全面納入外資借券賣出、券資比與流動性折價評估。
    4. **外部研報智慧解析回填器 (Smart Paste)**：以正則表達式快速解析外部 LLM 生成之長篇投研報告，一鍵自動萃取回填至備忘錄表單各欄位，建立導出 ➔ 推理 ➔ 智慧回填 ➔ 歸檔建倉操盤閉環。

- **AI Force War Room Visual Master Layout & TermTooltip 500px Flagship (主力戰情室視覺大師級版面重構與 TermTooltip 500px 旗艦升級)**:
  - 核心模組：`src/components/aiForceDashboard/AiForceDashboardView.tsx`、`src/components/common/TermTooltip.tsx`、`src/components/aiForceDashboard/cards/InstitutionalFlowCard.tsx`、`src/components/aiForceDashboard/cards/VolumeProfileCard.tsx`。
  - 規範依據：Spec 0174 (v8.86.0) 與 ADR 0174。
  - 核心特性：
    1. **卡片 08 法人行為計量上下結構重構**：雙軸走勢 SVG 圖表 100% 寬幅橫向延展；明細表格升級為近 5 日全寬清單，日期精簡為 `MM/DD`，字體加大至 `0.80rem`，徹底解決舊版左右分欄之圖形擠壓。
    2. **TermTooltip 500px 寬幅旗艦彈窗**：寬度擴展至 500px、最大高度 580px，標題 16px、內文 13~14px，行高 1.65；重構 `calculateTooltipPlacement` 智慧防出界邊界算法，配置 80ms 懸浮進入防抖與 `overscrollBehavior: 'contain'` 滾動穿透隔離防護。
    3. **戰情室 Layer 6 & Layer 7 Bento-Grid 佈局重整與疊字缺陷根治**：卡片 11 (健康度綜合評估) 移至 Layer 7 中間欄，與買賣力 (16)、多空強度 (17) 構成 3 卡垂直矩陣，寬度由 240px 擴展至 340~420px，內距精修為 `10px 12px`，徹底根除圓環下方文字互相重疊遮蔽缺陷；Layer 6 收斂為 4 卡等寬（10, 12, 13, 14）。
    4. **AI 籌碼熱區圖時間軸翻轉與 1:1 像素置中垂直對位**：熱區天期由遠及近排序（`近60日 ➔ 近20日 ➔ 近10日 ➔ 近5日`）嚴格對齊日 K 線時間流向；底層時間標籤改用 `auto 1fr auto` Grid 佈局，中間以 4 個 `flex: 1` 居中對位，達成熱力方塊與文字標籤 1:1 垂直像素精確對位。

- **Card 18 Main Force Verdict Playbook, 5-State Spectrum & Institutional Gate (Card 18 主力追蹤總評判操盤指引升級、5 態作戰光譜圖例與機構級風控門檻)**:
  - 核心模組：`src/components/aiForceDashboard/cards/MainForceVerdictCard.tsx`。
  - 規範依據：Spec 0176 (v8.88.0) 與 ADR 0176。
  - 核心特性：
    1. **5 態主力作戰微型光譜圖例條 (Micro Spectrum Bar, 方案 A)**：核心語意看板下方嵌入 26px 微型導航條（`超跌反彈 ➔ 低接吸籌 ➔ 鎖碼推升 ➔ 高檔調節 ➔ 區間震盪`），當前週期高亮發光，非命中週期半透明並支援定義 Tooltip。
    2. **中央留白荒漠重塑為雙層 Bento 結構**：上方「語意微觀解析 (Market Context)」解讀量價因果；下方「實戰操盤指引 (Action Playbook)」整合操作週期膠囊、建倉步調、關鍵錨點（停損/目標價/風報比）與模型失效條件 (Invalidation Gate)。
    3. **三軌色彩認知體系全面校正**：軌道一（多頭攻擊 `#ef4444`「● 偏多集結」）、軌道二（吸籌蓄勢 `#38bdf8`「● 偏多承接」、超跌轉折 `#c084fc`「● 跌深反抽」）、軌道三（風險警戒 `#f59e0b`「● 區間警戒」、盤整中性 `#94a3b8`「● 空手觀望」），徹底根除「低接吸籌」顯示為觀望的錯誤斷層。
    4. **量化研判深度指南彈窗 (360px Deep-Dive, 方案 B)**：整合 5 態量化門檻對照表、日均量 < 300 張流動性守門員防作線警示與合規免責宣告。
    5. **關鍵指標膠囊正則修復**：精準萃取收盤價、20日 VWAP 主力成本與成本乖離率，向下相容舊版法人與 RSI 指標。

- **TDCC & Revenue Auto Freshness Pipeline & K-Line Institutional Spectrum (TDCC 集保與月營收自動新鮮度管線、主 K 線雙灰線修復與券商法人均線色譜)**:
  - 核心模組：`scripts/market-sync/market-freshness-service.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`src/components/aiForceDashboard/cards/KLineChartCard.tsx`。
  - 規範依據：Spec 0177 (v8.89.0) 與 ADR 0177。
  - 核心特性：
    1. **動態擬真時間序列推進 (Dynamic Settlement Anchors)**：集保大戶每週五 21:00 動態錨定最新週五基準日（`getLatestSettledTdccFriday`）；月營收每月 10 日 17:30 動態截止上月申報（`getLatestSettledRevenueMonth`）；`checkMarketFreshness` 整合多源新鮮度指標。
    2. **中介層靜默入庫與 10 分鐘冷卻保護**：Vite 中介層後台異步排隊靜默入庫，並透過 `CATCHUP_COOLDOWN_MS = 600,000` 防禦性避免高頻重複更新，對外暴露 `/api/market/sync-status` 透明指標。
    3. **主 K 線雙平行灰線徹底消除**：移除 Y=220 主圖多餘底部分界線，保留 Y=230 副圖單一微光分割線，視覺純淨化。
    4. **券商法人級 5 軌 MA 標準光譜 (`KLINE_MA_COLORS`)**：定義 `ma5` (#eab308 亮黃)、`ma10` (#06b6d4 青藍)、`ma20` (#ec4899 洋紅)、`ma60` (#f97316 亮橘實線)、`ma250` (#a855f7 尊爵紫) 完全色相互斥體系，並將圖例、查價列與 Polyline 100% 同步。

- **TDCC Card Stale State Sanitization & Multi-Perspective Dynamic Signals (TDCC 集保卡片狀態殘留修復與 AI 動態信號四重視角全維度重構)**:
  - 核心模組：`src/components/aiForceDashboard/AiForceDashboardView.tsx`、`src/components/aiForceDashboard/cards/DynamicSignalsCard.tsx`、`src/components/aiForceDashboard/cards/TdccDistributionCard.tsx`、`src/engine/aiForceDashboardEngine.ts`。
  - 規範依據：Spec 0179 (v8.90.0) 與 ADR 0179。
  - 核心特性：
    1. **鍵值綁定狀態洗淨 (Key-Bound State Sanitization)**：為 `TdccDistributionCard` 綁定 `key={symbol}`，阻斷跨標的渲染時之舊狀態殘留；在查詢觸發當下洗淨待命狀態，美股與無資料標的嚴格實施 Honest Empty State。
    2. **四重視角全維度信號模型 (Four-Perspective Dynamic Signal Model)**：全面整合交易所（注意/處置狀態、集合競價撮合、當沖過熱）、券商（融資維持率斷頭警戒、借券賣出異動）、法人（多因子百分制得分、VWAP 20日成本標準差乖離）與個人使用者維度。
    3. **多空矛盾智能仲裁機制 (Conflict Resolution Matrix)**：實作純領域仲裁演算法，精準識別「洗盤破底翻」、「誘多高檔出貨」、「共振主升」與「共振主跌」，為個人投資人提供情境化白話指引與關鍵防守價。
    4. **動態呼吸光暈燈號**：徹底廢除硬編碼純紅燈，依據綜合量化總分動態對齊綠燈（偏多 $\ge 60$）、黃燈（觀望 $40\sim 59$）與紅燈（偏空 $< 40$）。

- **Strategic Prompt & Six Thinking Hats Decision Engine (智策精煉多維提示詞引擎與六頂思考帽決策體系)**:
  - 核心模組：`src/types/strategicPrompt.ts`、`src/engine/strategicPromptDigest.ts`、`src/engine/strategicPromptEngine.ts`、`src/components/analysis/StrategicPromptPanel.tsx`。
  - 規範依據：Spec 0153 (v8.91.0) 與 ADR 0153。
  - 核心特性：
    1. **個股與 ETF 雙軌特徵壓縮 (Dual-Track Semantic Compression)**：將行情量價、法人籌碼、月營收成長、總體經濟與個股基本面/ETF治理穿透指標高密度濃縮，缺失指標一律標註 `N/A`，遵循 Zero-Mock Policy。
    2. **六頂思考帽多維投資決策框架 (Six Thinking Hats Framework)**：
       - 白帽 (White Hat)：客觀事實與量化數據審計。
       - 紅帽 (Red Hat)：直覺情緒、恐慌貪婪與市場心理。
       - 黑帽 (Black Hat)：魔鬼代言人反向質詢、最壞情境壓力測試與脆弱性批判。
       - 黃帽 (Yellow Hat)：樂觀價值發現、成長催化劑與最佳情境上檔空間。
       - 綠帽 (Green Hat)：創新戰術、另類對沖與非對稱性回報方案。
       - 藍帽 (Blue Hat)：全局決策收斂、操作指引、倉位控管與覆盤回饋機制。
    3. **雙層 Token 預算防護守門 (Token Budget Gatekeeper)**：單頂思考帽 < 1,200 tokens（單帽採用緊湊型 Fact Sheet 精簡至 700~1,000 tokens）；全量 Master Prompt < 4,500 tokens。
    4. **零信任海關與隱私部位脫敏 (Zero-Trust Customs & Privacy Desensitization)**：純前端組合組裝，預設部位金額脫敏，僅導出市場與量化事實，杜絕個人敏感財務隱私外洩。

- **Forensic Accounting, ETF Isolation & Analysis UI Repair (個股深度財報法務會計排雷、ETF 物理隔離與智策引擎 UI 重構)**:
  - 核心模組：`src/components/analysis/StockAnalysisWorkspace.tsx`、`src/components/analysis/AnalysisMetricView.tsx`、`src/components/analysis/StrategicPromptPanel.tsx`。
  - 規範依據：Spec 0180 (v8.93.0) 與 ADR 0180。
  - 核心特性：
    1. **智策多維提示詞引擎 UI 原生重構**：清除無效 Tailwind classes，採用原生深色 Glassmorphism 與 CSS 變數體系，水平 6 欄思考帽自適應網格。
    2. **個股分析標的快捷列清理與 ETF 物理隔離**：移除冗餘快捷標的膠囊列；標的選單物理阻斷 ETF 標的；若誤查 ETF 提示改為「此標的為 ETF，不具備個股財務報表，建議前往【主力戰情室】檢視」並附轉發跳轉按鈕。
    3. **零偽造原則 (Zero-Mock)**：徹底移除營運週轉天數 (42/56/68 天)、借款科目 (台泥 227.6 億 / 1,454.2 億)、現金轉換循環 (68 天) 寫死數值，缺漏科目誠實顯示 `-` 或 `N/A`。
    4. **會計計算與年化修正**：杜邦總資產週轉率年化 ($\times 4$)、營業週轉率年化、現金股利發放率改以全年 4 季累計 EPS 為分母、美股季配息殖利率年化 ($\times 4$)、金融保險業負債比率專業豁免、景氣循環股 P/B 河流圖優先引導。
    5. **法務會計五大排雷排毒燈**：跨表勾稽應收帳款剪刀差、營業現金流獲利純度 (CFO/NI < 80%)、自由現金流連續失血、存貨週轉壓力與高槓桿負債結構。

- **War Room Prompt Hub & Grounding Architecture (主力戰情室外聯 AI 提示詞中樞、防幻覺定錨與純粹化架構)**:
  - 核心模組：`src/components/aiForceDashboard/WarRoomPromptCard.tsx`、`src/components/aiForceDashboard/AiForceDashboardView.tsx`、`src/engine/aiForcePromptAdapter.ts`、`src/engine/strategicPromptEngine.ts`。
  - 規範依據：Spec 0181 (v8.94.0) 與 ADR 0181。
  - 核心特性：
    1. **個股分析純粹化 (StockAnalysis Decoupling)**：從 `StockAnalysisWorkspace.tsx` 徹底移除提示詞面板與冗餘計算，讓個股分析 100% 聚焦於財報三表、河流圖估值與排雷燈號。
    2. **外聯 AI 戰情提示詞中樞 (WarRoom Grounding Hub)**：遷移至 `AiForceDashboardView.tsx` 最底層（Sticky 吸附列上方避讓，`marginBottom: 16px`），跨 5 大任務視圖常駐可用。
    3. **時態分割防幻覺協議 (Temporal Grounding Protocol)**：注入 `<market_time_dimension>`，明確分割盤中即時 (Intraday Live) 與昨日盤後結算 (Settled EOD)，阻斷外部 LLM 時空錯亂。
    4. **前端確定性算術代勞 (Precalculated Pivots)**：精準預算 -3%/-5% 停損價與 1:2.0/1:2.5 風報比目標價，注入 `<pre_calculated_pivots>`，封死 LLM 浮點數算術翻車。
    5. **反討好紅隊指令 (Anti-Sycophancy Directive)**：注入 `<adversarial_red_team_instruction>`，強制外部 AI 扮演冷酷風控官，打破迎合偏見，揭露下檔暴雷風險。
    6. **台美雙軌自動隔離 (US Market Isolation)**：美股標的 (US) 自動剔除三大法人與融資券字樣，切換為美股機構持倉。
- **War Room Prompt Grounding, Stale State & Portfolio Isolation (戰情室提示詞防幽靈定錨、庫存自動錨定與時態籌碼細化)**:
  - 核心模組：`src/components/aiForceDashboard/AiForceDashboardView.tsx`、`src/components/aiForceDashboard/WarRoomPromptCard.tsx`、`src/engine/aiForcePromptAdapter.ts`、`src/engine/strategicPromptEngine.ts`、`src/types/strategicPrompt.ts`。
  - 規範依據：Spec 0182 (v8.95.0) 與 ADR 0182。
  - 核心特性：
    1. **標的切換狀態原子重置 (Stale State Elimination)**：徹底修正 `AiForceDashboardView` 在標的切換時的狀態殘留，以 `createDefaultAiForceReport` 阻斷 0050 預設價格與歷史資料幽靈拷貝。
    2. **方案 1：全自動庫存比對與雙態分流 (Auto-Portfolio Grounding & Dual-Pivots Mode)**：
       - 自動跨帳戶精算持有成本 (`avgCost`) 與保本價 (`breakevenPrice`)。
       - **在庫持有 (`IN_POSITION`)**：生成 `<pre_calculated_pivots mode="HOLDING_DEFENSE">` 指令評估持倉防禦與保本移動停利；脫敏開關預設保護，僅輸出未實現報酬率 `%` 與部位佔比 `%`，杜絕金額外洩。
       - **空手觀望 (`ZERO_POSITION`)**：生成 `<pre_calculated_pivots mode="HYPOTHETICAL_ENTRY">`，明確宣告部位佔比為 0%，從買方視角評估潛在建倉位階，嚴禁發出停損割肉指令。
    3. **時態籌碼物理拆分與單位明載 (Chips Timeframe Separation & Explicit Units)**：
       - 嚴格分離單日三大法人買賣超 (`totalNetShares1D`) 與基於歷史真實累計之 20 日法人數據 (`totalNetShares20D`)，避免外部大語言模型時態錯亂。
       - 所有量價與籌碼欄位明確標記單位（台股：`unit="張"`，美股：`unit="股"`；成交額：`unit="億元"`）。
    4. **日 K 均線真實驗算與景氣循環股紅隊質詢 (True MA Calculation & Cyclical Peak Risk)**：
       - 日 K 均線 MA20/MA60 由日線歷史資料動態驗算，嚴禁依賴現價重複填值。
       - 自動感知記憶體（如華邦電）、晶圓代工、航運等景氣循環股標籤，在黑帽質詢中強制啟動「循環高峰殺估值陷阱」排查。
    5. **數據同步防呆與複製微降級保障 (Data Sync Guard & Copy Fallback)**：
       - 標的切換或回補期間，戰情室複製按鈕進入禁用待命態（提示「⏳ 數據同步校準中...」），防範複製未就緒資料；複製失敗時自動展開抽屜並顯示提示橫幅。

- **Personal Investor Institutional Edge & Lean Enhancements (個人投資者法人級微觀防禦、現金流預算與極簡風控強化)**:
  - 核心模組：`src/engine/projectedCashflowEngine.ts`、`src/engine/marginRescueCalculator.ts`、`src/engine/behavioralAuditEngine.ts`、`src/engine/taxOptimizationGuard.ts`、`src/components/HoldingsTable.tsx`、`src/components/DividendLogView.tsx`、`src/components/MarginStressModal.tsx`、`src/components/BehavioralAuditWorkspace.tsx`、`src/components/TradeModal.tsx`。
  - 規範依據：Spec 0183 (v8.96.0) 與 ADR 0183，對應 GitHub Issue #254。
  - 核心特性：
    1. **本機數據擴展與無損遷移 (SQLite Lakehouse Extension)**：
       - 擴充 `etf_daily_nav` 儲存 TWSE/TPEx 官方 ETF 淨值與折溢價；擴充 `macro_sentiment_daily` 支援期交所三大法人台指期未平倉 OI；擴充 `corporate_action_calendar` 支援融券最後回補日與停止過戶過期防禦。
    2. **未來 12 個月現金流投影與枯水期互補 (Projected Cashflow & Dry-Season Balancing)**：
       - 依持股配息頻率（月配/季配/半年配/年配）精算未來 12 個月現金流日曆；自動標記收入顯著低於均值之枯水月份（預算不足 3,000 元）；動態推薦補水標的配息組態。
    3. **質押解質先還本金精算與補水救援 (Margin Rescue & Collateral Release Calculator)**：
       - 支援股票質押在維持率大於 130% 時，精算欲領回指定股票所須先行償還之最小本金：$\text{Required Payoff} = \lceil \text{Principal} - (\text{Remaining Collateral} / 1.30) \rceil$，無縫整合維持率補水金額試算。
    4. **行為金融審計：交易初衷連動與凹單標籤 (Trade Intent & Bag-Holding Defense)**：
       - 記帳彈窗新增交易初衷（`DIVIDEND` 存股 / `SWING` 短波段 / `DAY_TRADE` 當沖）；波段單長抱超過 60 天且虧損超過 15% 時於庫存清單自動觸發「⚠️ 凹單警示」紅標，存股標的豁免；提供實體化摩擦成本對照（iPhone / 高級聚餐）。
    5. **稅務微調護欄：二代健保 2 萬拆單防禦與所得稅 8.5% 抵減監控 (Tax Optimization Guard)**：
       - 單筆現金股利達 20,000 元時提示 2.11% 補充保費，於 20,000 ~ 25,000 元敏感區間自動提供微調賣出或借券建言；實時監控 8.5% 綜合所得稅 8 萬元上限使用進度。

- **Full-Market All-History Decoupling & Lakehouse-First Routing (全市場全歷史數據湖倉架構解耦、250日預載視窗與跨模組本地優先整合工程)**:
  - 核心模組：`scripts/market-sync/sqlite-db-core.cjs`、`scripts/market-sync/retention-cleaner.cjs`、`scripts/market-sync/backfill-local-csv.cjs`、`scripts/market-sync/ingest-historical-chips.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`scripts/market-sync/backfill-full-market-history.cjs`、`scripts/market-sync/backfill-tw-history-web.cjs`、`src/engine/benchmarkData.ts`、`src/engine/historicalPriceFetcher.ts`、`src/engine/dividendService.ts`、`src/components/MarketScheduleHubSection.tsx`。
  - 規範依據：Spec 0188 (v8.101.0) 與 ADR 0188，對應 GitHub Issue #271。
  - 核心特性：
    1. **儲存深度徹底解耦 (Append-Only Lakehouse)**：解除歷史 CSV 與籌碼入庫腳本的 260 根截斷（`limit=0` 全量入庫），修剪器永久封印日 K 與籌碼之 `DELETE` 語句，確保十餘年歷史行情終身永存。
    2. **應用層 250 天預載視窗秒開 (250-Day Preload Window)**：API 中介層預設回傳最新 250 根日 K，支援 `limit=all` 或動態天數查詢，確保主力戰情室在全歷史百萬筆資料下維持 <10ms 零延遲。
    3. **大盤基準直讀真實日 K (Zero-Mock Benchmark)**：拔除手動寫死數值，`benchmarkData.ts` 直讀本機 SQLite 湖倉之 SPY 與 TAIEX 真實歷史行情。
    4. **跨模組 Lakehouse-First 本地路由**：歷史淨值回推 (`historicalPriceFetcher`) 與歷年除權息政策 (`dividendService`) 優先直查本地湖倉，消除外部 Yahoo Finance 與 FinMind 網路逾時破圖。
    5. **進度口徑分離與看門狗尾盤自動補漏**：全域回補狀態與前端卡片清楚分離總進度與台股單軌進度天數；主循環加入尾盤熔斷天數（$\le 5$ 天）冷卻後自動單輪補漏重試，達成 100% 收斂閉環。
    6. **降序複合索引優化**：建立 `tw_institutional_chips(symbol, date DESC)` 複合索引，提升併發寫入逾時至 15,000ms。

- **Unified Financial Calendar & Temporal Engine (統一金融時序日曆與全市場營業日引擎)**:
  - 核心模組：`src/data/market-holidays.json`、`scripts/market-sync/trading-calendar-engine.cjs`、`src/engine/holidayCalendar.ts`、`src/engine/marketStatusEngine.ts`、`scripts/market-sync/sync-tw-market.cjs`、`scripts/market-sync/sync-us-market.cjs`、`scripts/market-sync/backfill-tw-history-web.cjs`、`src/components/MarketScheduleHubSection.tsx`。
  - 規範依據：Spec 0190 (v8.103.0) 與 ADR 0190，對應 GitHub Issue #275。
  - 核心特性：
    1. **單一真理來源字典 (SSOT Calendar JSON)**：建立 `src/data/market-holidays.json`，涵蓋法定假日、修法節日（教師節、光復節補假、行憲紀念日）與不可抗力天災停市（巴威颱風）；分離美股黑色星期五半日市 (`EARLY_CLOSE`)，杜絕營業日跳轉誤判。
    2. **法人券商級時序演算法 (Temporal Engine Algorithms)**：
       - `getSettlementDate`：台股 T+2、美股 T+1 跨休市跳轉。
       - `getHoldingInterestDays`：融資跨春節/連假精確自然日計息。
       - `isDerivativesExpiryDay`：台指期每月第 3 週三、美股月選第 3 週五及四巫日。
       - `getLatestTdccPublishDate`：集保股權週五遇國定連假自動前推至週四。
       - `getRevenueDeadlineDate`：每月 10 號營收發布若遇休市順延至次一營業日。
    3. **排程與回補零 I/O 守衛 (Zero I/O Guards)**：台股與美股盤後定時排程在休市日秒級退出，徹底杜絕 1,500+ 次盲發請求；250 天歷史回補 0 異常略過，`failedDates` 零污染。
    4. **前端即時營業狀態與夏令/冬令時區感知 (Live Market Status & Clock Engine)**：
       - `marketStatusEngine.ts` 結合原生 `Intl.DateTimeFormat` 精準計算台美兩地即時狀態（盤前、盤中、盤後、休市、半日市）。
       - 在排程監控中心渲染即時營業狀態徽章與中文休市標籤。

- **Upcoming Catalysts Auto-Update & War Room Calendar (宏觀戰情室關鍵財經催化劑倒數日曆修復、自適應滾動種子與外部免費資料中樞)**:
  - 核心模組：`src/types/macro.ts`、`src/engine/periodicCatalystEngine.ts`、`src/data/defaultCatalysts.ts`、`src/utils/catalystStorage.ts`、`src/engine/catalystSyncService.ts`、`src/engine/macroAdvisorEngine.ts`、`src/components/WarRoomWorkspace.tsx`。
  - 規範依據：Spec 0192 (v8.105.0) 與 ADR 0192，對應 GitHub Issue #281。
  - 核心特性：
    1. **催化劑倒數日曆留白徹底修復**：徹底移除寫死過期常數，結合純 Date 原生數學推算週期性事件（台指結算、四巫日、非農、CPI）與 2026~2027 官方種子，無論任何基準日開啟戰情室皆有足量未來事件。
    2. **在庫持股除息匯流 (Holdings Dividend Integration)**：自動將使用者在除權息行事曆中登記之預計配息日轉換為催化劑節點，並標註股票代號與每股金額，彌補個人現金流缺口。
    3. **外部免費資料中樞 (TWSE OpenAPI Sync)**：解析證交所公開除權息預告 (`TWT48U`)，支援本地 Vite 代理模式優先規避 CORS，全流程 0 API Key、0 成本。
    4. **風控警戒與持股質押聯動**：距高衝擊事件（`HIGH` impact）<= 3 天且維持率 < 160% 時，觸發質押保證金警示 (`MARGIN_EXPIRY_COLLISION`)。
    5. **宏觀戰情室 UI 重構**：加入快速分類標籤（央行利率、經濟數據、期權結算、持股除息）、Empty State 導引卡片與自訂事件新增彈窗，賦予完全自主權。

- **War Room Strategic Prompt Temporal & Cyclical Alignment (戰情室外聯提示詞時態一致性、景氣循環判定與法人風控對齊)**:
  - 核心模組：`src/engine/industryGate.ts`、`src/engine/aiForcePromptAdapter.ts`、`src/engine/strategicPromptEngine.ts`。
  - 規範依據：Spec 0194 (v8.107.0)，對齊 GitHub Issue #288。
  - 核心特性：
    1. **盤中量價一致性護欄**：在盤中未結算時，若即時報價有成交量，強制優先提取累積成交張數，徹底終結「現價上漲但成交量為 0」之風控海關矛盾。
    2. **記憶體模組景氣循環股歸屬**：將威剛（3260）與群聯（8299）補入 `CYCLICAL_SYMBOLS`，精準觸發黑帽紅隊之週期高峰殺估值防禦。
    3. **時態隔離與 N/A 待同步免責宣告**：於系統宣告中強制隔離今日盤中走勢與昨日結算籌碼之因果，並宣告 N/A 僅代表管線待同步，杜絕假帳與舞弊幻覺。
    4. **停損防線實質觸發預算**：在庫庫存現價跌破保守停損線時，明確標註 `is_triggered="true"`，引導外部 AI CRO 給予直球防守決策。
    5. **外資借券賣出 (SBL) 維度擴充**：於台股籌碼補齊借券賣出標記，防範僅以散戶融券評估市場空方壓力的盲區。

- **AI Force Dashboard Layout Reorganization, Card 21 Valuation & Chips Sparkline Alignment (戰情室 Layer 6 雙子堆疊重構、Card 21 估值卡導入與 Card 15 寬幅 Sparkline 對稱)**:
  - 核心模組：`src/components/aiForceDashboard/cards/ValuationMetricsCard.tsx`、`src/components/aiForceDashboard/cards/EnergySentimentTwinCard.tsx`、`src/components/aiForceDashboard/cards/ChipsSummaryCard.tsx`、`src/components/aiForceDashboard/cards/TdccDistributionCard.tsx`、`src/components/aiForceDashboard/cards/MarketSentimentCard.tsx`、`src/components/aiForceDashboard/AiForceDashboardView.tsx`、`src/engine/aiForcePromptAdapter.ts`、`src/engine/strategicPromptEngine.ts`。
  - 規範依據：Spec 0195 (v8.108.0) 與 ADR 0195，對齊 GitHub Issue #290。
  - 核心特性：
    1. **Card 19 TDCC 標的確認與美股 13F / 放空籌碼**：台股標題鎖定 `{symbol} TDCC 集保趨勢` 並引入散戶持股剪刀差；美股自適應為機構持股、空單佔流通比 (Short Float) 與內部人持股，>10% 觸發軋空警戒，徹底根除美股空白佔位符。
    2. **Card 15 籌碼摘要 50%:50% 寬幅對稱與美股微觀量價**：重構為 `1fr 1fr` 等寬對稱，monospace 數值防折行，Sparkline 加入 0 軸水平分水嶺基準線；美股呈現 RVOL、VWAP 偏離、MFI 機構量能與 ATR 日振幅。
    3. **Card 13 美股宏觀情緒激活 (Zero New Dependencies)**：直讀本地 SQLite `macro_sentiment_daily`，展示 CNN Fear & Greed (半圓指針映射)、VIX 恐慌指數與 10Y 美債殖利率。
    4. **Card 21 估值與殖利率量化矩陣四態自適應**：台股個股（盤中動態 PE/PB/年化殖利率 + 歷史位階條）、美股個股（Forward PE/PB/扣 30% IRS 稅後殖利率）、虧損轉機股（市銷率 PS）、ETF 標的（即時折溢價率 >0.5% 警戒、總費用率、年化配息率）。
    5. **Layer 6 雙子容器 (`EnergySentimentTwinCard`) 封裝與 250px 鎖定**：垂直緊湊封裝 Card 10 + 13，中段計算產出 Alpha 共振仲裁標籤（如逆勢抗跌、拉指數出個股）；Layer 6 四欄高度鎖定 250px 像素級齊平，消除拉長破版。
- **War Room Strategic Prompt Web Hunt Protocol & TPEx Official Valuation Pipeline (戰情室外聯提示詞受控聯網獵犬協議、上櫃資券與官方 PE/PB 湖倉管線)**:
  - 核心模組：`scripts/market-sync/ingest-tw-extended-chips.cjs`、`scripts/market-sync/ingest-tw-valuation.cjs`、`scripts/market-sync/sqlite-db-core.cjs`、`src/types/aiForceDashboard.ts`、`src/types/strategicPrompt.ts`、`src/engine/aiForcePromptAdapter.ts`、`src/engine/strategicPromptEngine.ts`、`src/components/aiForceDashboard/AiForceDashboardView.tsx`。
  - 規範依據：Spec 0196 (v8.109.0) 與 ADR 0196，對齊 GitHub Issue #292。
  - 核心特性：
    1. **2026 時空錨點 (<temporal_grounding_anchor>)**：鎖定世界基準時間為 2026 年，提供錨定日期與盤中撮合時間戳，嚴禁外部 AI 倒退至 2024~2025 年推論。
    2. **受控聯網獵犬協議 (<web_retrieval_instructions>)**：限定僅在【待同步】或 N/A 欄位觸發搜尋；限定官方白名單來源（MOPS、TWSE、TPEx、Yahoo 股市、權威財經日報）；資訊發布日必須為 2026 年自證；禁止覆蓋本地現價/均線/VWAP SSOT；強制隔離機構推估與官方實績。
    3. **輸出格式契約升級與 Token 門禁**：強制第一行唯一方向燈號（🟢/🟡/🔴）；Markdown 3 欄式點位作戰表（進場/目標/停損/失效）；下檔致命暴雷點質詢；精煉文本確保 Master Prompt 嚴格 < 4,500 tokens。
    4. **TPEx OpenAPI 官方融資融券同步**：介接櫃買中心官方 OpenAPI 全市場整包同步，補齊 4979、3260 等上櫃標的之信用交易數據孤島。
    5. **TWSE / TPEx 每日官方 PE / PB / 殖利率沉澱至 SQLite**：建立 `tw_valuation_daily` 資料表，每日盤後全市場整包存入 SQLite 並整合進 `tw_market_summary.json`。
    6. **戰情室單季財報貫通與籌碼均量比**：非阻塞提取最新單季 EPS 與毛利率；計算外資/投信佔 20 日均量比率；盤中量 <= 0 時自動回退標記前一交易日收盤量。

- **War Room Subsecond Progressive Rendering, Lakehouse Valuation & Units Normalization (戰情室次秒級漸進式渲染、官方估值連通與度量衡校準)**:
  - 核心模組：`scripts/market-sync/vite-market-middleware.cjs`、`src/engine/marketCacheLoader.ts`、`src/engine/taiwanFinancialPipeline.ts`、`src/engine/industryGate.ts`、`src/engine/aiForcePromptAdapter.ts`、`src/components/aiForceDashboard/AiForceDashboardView.tsx`。
  - 規範依據：Spec 0197 (v8.110.0) 與 ADR 0197，對齊 GitHub Issue #297。
  - 核心特性：
    1. **兩階段次秒級秒開架構 (Subsecond Progressive Rendering)**：本地 SQLite 數據湖倉（< 300ms）優先首屏開出，即時報價、處置狀態與單季財報改由背景非同步增量增強，輸入新標的徹底告別 > 90 秒白屏假死。
    2. **3 秒超時保護與熔斷 (3s Timeout Circuit Breaker)**：外部 FinMind 單季財報請求注入 3000ms `AbortController` 守衛，防止外部 API 延遲或 429 阻礙介面渲染。
    3. **官方每日估值中介層連通 (Vite Valuation Daily Route)**：`/api/market/history/:symbol` 擴展查詢 `tw_valuation_daily` 表並附掛回傳，直連戰情室 Card 21 與外聯 AI 提示詞，徹底消滅幽靈標籤與 PE/PB N/A。
    4. **日 K 股數/張數自適應度量衡 (Adaptive Metric Units)**：台股日 K volume 原始單位為股數（>= 10,000 判定為股數自動除以 1000 轉為張數），與三大法人張數對齊，外資佔均量比率與 20 日量增比恢復真實客觀數據（不再為 0% 或 0 倍）。
    5. **月營收最新月份取值修復**：取營收歷史陣列最新一筆，杜絕由舊到新排序導致取到一年前舊營收之時序倒退。
    6. **光通訊/景氣循環標的識別**：補入 4979 華星光至 `CYCLICAL_SYMBOLS`，強化外聯提示詞之週期高峰殺估值防禦。

- **War Room Strategic Prompt Semantic Grounding, Macro Pipeline & Strategy Loopback Pinning (戰情室外聯提示詞語意防護、宏觀資券穿透與實戰裁決釘選回流)**:
  - 核心模組：`scripts/market-sync/vite-market-middleware.cjs`、`src/engine/marketCacheLoader.ts`、`src/engine/strategicPromptEngine.ts`、`src/types/strategyPin.ts`、`src/engine/strategyPinEngine.ts`、`src/components/aiForceDashboard/WarRoomPromptCard.tsx`。
  - 規範依據：Spec 0200 (v8.113.0)，對齊 GitHub Issue #312。
  - 核心特性：
    1. **宏觀數據中介層順路附掛 (Vite Connect Macro Row)**：在 `/api/market/history/:symbol` 順路連帶查詢 `macro_market_daily` 最新一筆宏觀紀錄（CNN 恐懼貪婪指數、美債 10Y 殖利率、VIX）並回傳，戰情室 Card 19 與外聯提示詞直連真實宏觀體制，徹底告別宏觀 N/A。
    2. **最新有效資券向前回溯機制 (Margin Non-Null Fallback)**：當前交易日為盤中或剛收盤、官方信用交易尚未結算發布（null）時，向前回退尋找最近一個非 null 的有效資券交易日，並標註 `marginAsOfDate`，徹底消除資料天窗。
    3. **外聯提示詞語意防護與真脫敏守護**：
       - 籌碼累計標籤改為明確的 `<foreign_net_shares_cumulative period="LAST_20_TRADING_DAYS">`，消滅 20d 縮寫誤讀。
       - 官方本益比標明 `calculation_basis="TRAILING_TWELVE_MONTHS_TTM"`，避免外部 AI 與單季 EPS 混淆。
       - 60 日支撐壓力重命名為 `swing_range_60d_resistance` / `support`，排除靜態歷史極值誤導。
       - 脫敏模式 (`desensitized: true`) 徹底隱藏 `exact_cost_basis` 與 `breakeven_line`，僅輸出百分比，杜絕個人財務真實成本洩漏。
       - 注入 `<external_audit_contract>` 與 `<loopback_protocol_directive>`，要求外部 AI 於文末輸出標準 JSON 代碼區塊。
    4. **外部 AI 裁決回流協議引擎 (strategyPinEngine)**：
       - `parseLoopbackContent`：正則秒級抽取長篇 Markdown 中的 JSON 代碼區塊，支援標的代號自動校驗。
       - `sanitizePriceNumber`：防呆去除「元」、「$」、逗點與空白，精確清洗停損、停利與翻多點位。
       - 時效天數動態倒數（預設 5 天），過期自動標註建議重新診斷。
       - 盤中即時觸價評估（跌破停損、達到停利、突破翻多點位）。
    5. **戰情室策略釘選列與智囊團實戰勝率榜**：
       - 一鍵讀取系統剪貼簿或展開手動貼入解析抽屜。
       - 盤中高對比度觸價警報橫幅，支援一鍵確認已知悉（防提示疲勞）。
       - 結案回報按鈕（獲利達標 WIN / 停損出場 LOSS / 時間逾期 EXPIRED），以 LocalStorage 保存最近 20 筆戰績，自動統計 Claude / ChatGPT / Gemini 等外部模型的實戰勝率榜。

- **War Room Multi-AI Syndicate Loopback & Consensus Defense (戰情室外部 AI 多智囊團並行回流、模型去重覆蓋與法人風控共識防線)**:
  - 核心模組：`src/types/strategyPin.ts`、`src/engine/strategyPinEngine.ts`、`src/components/aiForceDashboard/WarRoomPromptCard.tsx`。
  - 規範依據：Spec 0201 (v8.114.0) 與 ADR 0201，對齊 GitHub Issue #318，PR #319, #320。
  - 核心特性：
    1. **AI 模型名稱語意正規化 (normalizeAiModelName)**：採用正規表達式字典，將常見變體標準化映射至 `Claude 3.5 Sonnet`, `ChatGPT-4o`, `Perplexity`, `Gemini 1.5 Pro`，未知模型保留清洗字串，同名去重覆蓋率 100%。
    2. **多模型並存與同名覆蓋儲存 (savePinnedStrategy)**：同標的下以 `normalizedModel` 為鍵值，同名模型後者覆蓋更新，異名模型追加並存於 LocalStorage，杜絕單一模型覆蓋遺失。
    3. **向下相容讀取機制 (getPinnedStrategies)**：自動將舊版 Legacy 單一物件包裹為陣列回傳，零資料庫遷移成本、零升級白屏風險。
    4. **全域正則批次抽取 (parseLoopbackContentBatch)**：支援單次貼入包含多家模型長篇 Markdown 回覆，一次提純多個 JSON 策略代碼塊。
    5. **法人風控最嚴格停損優先警報 (evaluateMultiStrategyTriggers)**：盤中取所有有效模型中最高停損價（`Math.max(...stopLosses)`）作為第一道保命防線，市價跌破即刻高對比閃爍報警並指名發起模型，徹底封死主觀凹單。
    6. **智囊團共識與分歧度量化 (Consensus Level)**：停損落差比率 $<2\%$ 評定為「🛡️ 智囊團共識防線」；$>5\%$ 評定為「⚡ 智囊團分歧警告 (建議縮小部位)」。
    7. **獨立與全員結案回報**：支援單卡模型獨立結案與全隊一鍵結案（WIN / LOSS），戰績精確歸屬累積勝率榜。
    8. **緊湊條列排版 (Compact Layout)**：單行約 38px 緊湊呈現，提取樣式常數 Tokens，保護上方戰情室 K 線與籌碼視野。

- **Stock Analysis Forensic Accounting Cleanse & Lakehouse Alignment (個股分析深度財報全域資料治理、湖倉對齊與極簡重構)**:
  - 核心模組：`src/engine/taiwanFinancialPipeline.ts`、`src/engine/usFinancialPipeline.ts`、`src/engine/financialCacheValidator.ts`、`src/engine/financialSafetyEngine.ts`、`src/components/analysis/StockAnalysisWorkspace.tsx`。
  - 規範依據：Spec 0202 (v8.115.0) 與 ADR 0202，對齊 GitHub Issue #322, #323。
  - 核心特性：
    1. **Zero-Mock 與真脫敏**：徹底剷除 Piotroski F-Score、河流圖假資料與寫死會計師事務所等偽數，查無資料誠實填入 N/A。
    2. **會計真實勾稽與母公司淨利第一優先**：以「歸屬於母公司業主淨利」優先評級，存貨與應收剪刀差嚴格以去年同季 (YoY) 為比對基準。
    3. **五大專業視圖極簡收斂**：將原本碎裂之 46 個標籤收斂為「三表全貌、獲利純度與杜邦、營運週轉、實戰估值、排雷燈」，降低認知負擔。

- **Lakehouse Full Bootstrap, API Probe Relay Middleware & Tiingo Backup Integration (數據湖倉全量補足、API 金鑰測活代理中繼與 Tiingo 備援整合)**:
  - 核心模組：`scripts/market-sync/vite-market-middleware.cjs`、`src/engine/apiKeyHealthProbe.ts`、`src/components/UnifiedApiKeyManager.tsx`、`scripts/market-sync/ingest-macro-sentiment.cjs`、`scripts/market-sync/ingest-tw-pledge.cjs`、`scripts/market-sync/seed-symbols-universe.cjs`、`src/engine/lakehouseFinancialClient.ts`、`scripts/market-sync/ingest-us-quotes.cjs`、`scripts/market-sync/backfill-tw-history-web.cjs`、`scripts/market-sync/backfill-full-market-history.cjs`。
  - 規範依據：Spec 0203 (v8.116.0) 與 ADR 0203，對齊 GitHub Issue #329，PR #330。
  - 核心特性：
    1. **本地中繼測活代理端點 (`POST /api/market/probe-key`)**：利用 Vite 原生 Connect 中介層在 Node.js 執行階段代發請求，完美穿透第三方 HTTP Status 與 Response Body，消滅瀏覽器 CORS 物理阻斷。
    2. **API 金鑰探針錯誤穿透與 FMP 免費端點修正**：FMP 切換至免費 profile 端點，遭遇 CORS 時降級為 `COOLING_DOWN` 並提供友善說明，不誤判為 `INVALID`。
    3. **Tiingo 備援供應商與專屬測活探針**：擴充 `ProviderType = 'tiingo'`、金鑰池管理、UI 設定卡片與專屬行情探針，美股同步遭遇 Yahoo 429 時無縫降級切換至 Tiingo，保護公網 IP。
    4. **證交所 ETF 每日淨值修復 (消滅 0 筆)**：解包 `all_etf.txt` 巢狀 `{ a1: [{ msgArray }] }` 結構，精準映射市價、淨值與折溢價率。
    5. **官方開放資料注水 (徹底消滅 5 檔寫死 Mock)**：介接證交所 OpenAPI `t187ap11_L` 批次注水全市場董監持股設質，落實 Zero-Mock 原則。
    6. **證交所官方產業分類代碼注入**：字典表 `symbols_meta` 擴充 `industry TEXT` 欄位並無損遷移，介接 `t187ap03_L` 自動注水產業代碼。
    7. **標準化 16 核心財務三表湖倉表與雙向路由**：建立 `financial_statements_quarterly` 表與複合主鍵，提供 `GET /api/market/financials/:symbol` 高速查詢與 `POST /api/market/financials` 批次寫入端點。
    8. **台美雙軌財報 Lakehouse-First 重構**：優先毫秒級自本地湖倉載入，未命中時抓取外部 API 並自動非同步回填 SQLite，具備離線可用性與防止重送。
    9. **台股 250 交易日官方日報歷史全注水**：一次性注水 250 交易日價量（含真實成交筆數）、三大法人 T86、融資融券資券與 BWIBBU 估值日報。
- **War Room Morning Brief Data Seal, Isolated Stops, Privacy Masking & Lean Alignment (戰情室宏觀晨會數據認證戳記、獨立防守價修復、隱私脫敏與實戰極簡對齊)**:
  - 核心模組：`src/types/macro.ts`、`src/engine/macroAdvisorEngine.ts`、`src/components/WarRoomWorkspace.tsx`。
  - 規範依據：Spec 0204 (v9.01.0) 與 ADR 0204，對齊 GitHub Issue #332。
  - 核心特性：
    1. **系統認證戳記與 CRO 提示詞前綴 (Data Seal)**：晨會簡報開頭前綴 `System Directive`，明確賦予外部 LLM 首席風險官 (CRO) 角色，並標明此為封閉本地模型推演快照，嚴格杜絕外部 AI 質疑歷史時效性與重複要求核實之循環。
    2. **根除跨標的幽靈共用防守價 Bug (Isolated Stops)**：重構 `generateAiMorningBrief`，將陣列取首項之 Bug 全面修復為逐檔嚴格提取各自之 `stopLossPrice` 或箱底價格，徹底根除 18 檔標的共用 $10.9593 及 00919 共用 0056 之 $56.56 防守價。
    3. **實戰風控資料注入與真實權重計算 (Real Weights & PnL)**：全面清除 `volume: 10000` 與 `±1%` 偽造 K 線，為 `MacroHoldingSignalInput` 注入股數、成本基準、部位市值、帳戶權重百分比與未實現損益百分比。
    4. **權重差異化賣出訊號 (Differentiate Sell Signals)**：依據部位權重自動區分處置層級（超大型權重股優先掛限價單階梯減碼，防大單滑價；小型股破線果斷市價停損），並加入台股 ETF (0050/00923/2330) 穿透集中度風控警戒。
    5. **情境股票倉位超配減碼試算單 (Scenario Trade Blotter)**：當實際股票倉位高於建議上限時，自動依權重佔比精確試算需削減之金額（$\Delta \text{TWD}$）或減碼比例，外部 AI 無需通靈猜測。
    6. **質押維持率法規死線警示 (Margin Statutory Deadlines)**：個人質押維持率跌破 130% 斷頭線時，自動標註「T+2 日 12:00 補回 166%」之法規死線與追繳金額試算。
    7. **全市場籌碼與信用指標結構化外聯 (LLM Payload CRO System Prompt Expansion)**：將 OAS 信用利差、CDS 指數、外資台指期未平倉淨口數、全市場融資維持率、1-Day 95% VaR、外匯敏感度 (FX Delta) 及 3 階急速壓力測試無損序列化。
    8. **隱私脫敏模式與 10 秒快速校準 (Privacy Masking & Quick Calibration Modal)**：支援一鍵複製脫敏晨報（隱藏千萬資產真實金額，僅輸出權重% 與損益%），並提供 10 秒快速校準彈窗，隨時動態更新美債、VIX、台指期空單與維持率。
- **Technical Debt Batch 1: Guardrails, Compound Timeout, Component Decomposition & Style Cleanup (第一梯隊高性價比架構技術債清理與精實重構)**:
  - 核心模組：`scripts/pre-push-guard.cjs`、`scripts/market-sync/backfill-tw-history-web.cjs`、`scripts/market-sync/sync-tw-market.cjs`、`src/components/warRoom/MacroQuickCalibrationModal.tsx`、`src/components/WarRoomWorkspace.tsx`、`src/components/analysis/EightQuarterStatementTable.tsx`。
  - 規範依據：Spec 0205 (v9.02.0) 與 ADR 0205，對齊 GitHub Issue #336。
  - 核心特性：
    1. **Pre-push Guard 整合文檔完整性守門 (技術債 0047)**：於本地推送阻斷防線加入 `verify-docs.cjs` 驗證，確保 630+ 份文檔零死鏈。
    2. **defaultFetchJson 雙重信號複合支援 (技術債 0052)**：使用 `AbortSignal.any` 複合外部取消信號與 20 秒逾時熔斷，具備優雅降級。
    3. **戰情室快速校準 Modal 抽取與狀態自治 (技術債 0054)**：將分散之 8 個 State 泥團封裝至 `MacroQuickCalibrationModal.tsx`，達成父元件零無效重繪。
    4. **財務三表樣式常數與純展示儲存格抽取 (技術債 0053)**：抽取 `STATEMENT_TABLE_STYLES` 與 `<StatementDataCell />`，消滅重複內聯樣式。
    5. **技術債看板更新**：`docs/debts/README.md` 將 0047, 0052, 0053, 0054 標記為 `RESOLVED`。

- **Portfolio NAV Unitized Accounting & Quant Risk Engine (資產成長與單位淨值會計及量化風控引擎重構)**:
  - 核心模組：`src/engine/historicalNav.ts`、`src/engine/quantMetrics.ts`、`src/engine/benchmarkData.ts`、`src/engine/benchmarkConstants.ts`、`src/components/PortfolioGrowthChart.tsx`。
  - 規範依據：Spec 0206 (v9.03.0) 與 ADR 0206，對齊 GitHub Issue #338。
  - 核心特性：
    1. **單位淨值會計法 (GIPS Unit NAV / TWR) 狀態機**：以 $NAV_0 = 100.00$ 與初始份額起算，大額外部出入金等比縮放累積總份額，單位淨值保持連續，徹底消滅大額入金導致報酬率跳水、大額出金導致績效虛增之扭曲。
    2. **除息空窗應收股利平滑補償 (Receivable Dividends)**：在除息日與發放日之間以權責發生制認列應收資產加計至當日總淨值，發放日自動沖銷，撫平除息假凹洞。
    3. **融資賣出利息精確扣除與逐日水下深度計算**：平倉時維護 FIFO 融資批次，依天數與利率扣除利息支出；逐日追蹤歷史最高淨值 (Peak ATH) 推演 `underwaterDrawdownPercent` 數列。
    4. **大盤真數據直連本機 SQLite 湖倉 API 與動態無風險利率 ($R_f$)**：清除 2025/2026 年捏造的 SPY 偽常數，直連 `/api/market/history/:symbol?limit=all` 並具備記憶體快取；依計價幣別 (USD 4.5%, TWD 1.8%) 與外部 FRED 動態注入無風險利率。
    5. **量化風控指標時間除數校準與索提諾比率 (Sortino Ratio)**：時間除數統一校準為 `days / 365.25`，新增下行波動度與索提諾比率計算與多階層智能診斷（>2 🌟 極致抗跌、1~2 🟢 防禦良好、<1 🟡 防禦偏弱、<0 🔴 下行脆弱）。
    6. **資產走勢金額 (AUM) 與淨值 (Unit NAV %) 雙模切換視圖**：提供膠囊切換按鈕，Unit NAV 模式下資產與大盤起點歸一化為 100%，Y 軸切換為百分比刻度（如 `+15.2%`）。
    7. **SVG 畫布穿倉負淨值防禦與破產警戒紅線 (Y = 0)**：移除 `Math.max(0, ...)` 負淨值截斷，當融資穿倉淨值破產時繪製紅色虛線基準線，座標計算防禦 NaN 崩潰。
    8. **原生向量 SVG 實戰水下回撤圖與落水修復天數指標**：面板支援展開/收合、向下面積陰影、0.0% 基準線，即時統計當前水下深度與落水天數，並與上方主圖指針連動。
    9. **風控指標看板雙指標升級**：新增第 6 張「索提諾 (Sortino)」卡片；最大回撤卡片升級為雙重動態指標，同時展示「歷史最大回撤」與「當前距新高水下深度」，新高時標註綠色 `ATH 新高`。
    10. **操作管線閉環（透視金流移位、帳戶篩選器、一鍵隱私遮罩）**：將「透視金流」移至「累計投入本金」卡片右上角並連動選取週期傳入；打通券商篩選器 (`selectedAccountId`)；頂部新增 `[ 👁️ 隱私遮罩 ]` 開關按鈕，一鍵將全頁敏感金額（總資產 NAV、本金、損益金額、ATH 峰值）遮蔽為 `NT$******` 且保留報酬率百分比，滿足社群分享需求。

- **Portfolio & Inventory Institutional Accounting, Scope Isolation & Risk Attribution (投資組合與庫存法人級會計修復、跨帳戶隔離、斷頭管線貫通與風控歸因升級)**:
  - 核心模組：`src/App.tsx`、`src/engine/calculator.ts`、`src/engine/lotEngine.ts`、`src/engine/receivableDividendEngine.ts`、`src/engine/riskExposureEngine.ts`、`src/engine/rebalancingEngine.ts`、`src/engine/lookThroughEngine.ts`、`src/engine/behavioralAuditEngine.ts`、`src/components/HoldingsTable.tsx`、`src/components/SummaryCards.tsx`、`src/components/AllocationChart.tsx`、`src/components/TreemapChart.tsx`、`src/components/ReconciliationModal.tsx`、`src/components/TradeModal.tsx`。
  - 規範依據：Spec 0208 (v9.05.0) 與 ADR 0208，對齊 GitHub Issue #342。
  - 核心術語與特性：
    1. **Historical Total Invested Cost (歷史累計總買入成本)**：每檔標的歷次買進與增資之累計總投入本金（扣除分拆移轉成本）。作為已平倉 (`CLOSED`) 與含已實現損益之累計總報酬率 (`totalReturnPercent`) 的唯一分母，根除已清倉顯示 `+0.00%` 與部分減碼留零股導致的分母失真。
    2. **Weighted Cost FX Rate (加權買進成本匯率)**：美股持倉依據各批次買進日對齊 `historicalFx` 加權計算之真實換匯成本基準，廢除寫死之 `32.0` 常數，精確解耦美股本體 Alpha 與匯差損益。
    3. **Net Exposure Ratio vs. LTV (股票淨曝險率與負債槓桿比)**：明確定義股票淨曝險率為 `總股票市值 / 實質總淨值 (NAV)`（滿倉現貨無借貸為 `1.00x`，空手全現金為 `0.00x`），並將融資買進 (`isMargin`) 負債與待入帳應收股利納入整戶 NAV，消除無借貸強制 `0.00x` 的公式矛盾並與資產成長頁期末 NAV 100% 恆等。
    4. **Portfolio Attribution in Basis Points (今日損益基點貢獻 bps)**：個股今日損益除以昨日整戶總淨值乘以 $10,000$（$\text{bps}$），直觀量化單一持股對整體投組單日波動的實質拉動或拖累。
    5. **Herfindahl-Hirschman Index, HHI (赫芬達爾投組集中度指數)**：以各部位佔總資產權重百分比平方和（$\sum (w_i \times 100)^2$）量化集中風險（$<1,500$ 健康分散、$1,500\sim 2,500$ 中度集中、$\ge 2,500$ 高度集中）。
    6. **Total Capital at Risk, CaR (整戶停損最大承擔風險)**：匯總所有已設定停損價 (`stopLossPrice`) 之在倉部位，計算若同時觸及停損價時之總潛在回撤金額與佔總淨值比例，並標示未設停損之裸露部位佔比。

- **Macro War Room 3.0: Cross-Market SOX/ADR Transmission, Dual Thermometer & API Key Pool Pipeline (宏觀戰情室 3.0：台美費半跨市傳導鏈、總經波段雙溫度計、已配置 API 金鑰池全自動接線與跨模組孤島貫通)**:
  - 核心模組：`scripts/market-sync/vite-market-middleware.cjs`、`scripts/market-sync/ingest-macro-sentiment.cjs`、`scripts/market-sync/sqlite-db-core.cjs`、`src/types/macro.ts`、`src/engine/macroAdvisorEngine.ts`、`src/utils/macroPulseStorage.ts`、`src/engine/smartKeyRotator.ts`、`src/components/WarRoomWorkspace.tsx`、`src/components/warRoom/`、`src/App.tsx`。
  - 規範依據：Spec 0209 (v9.06.0) 與 ADR 0209，對齊 GitHub Issue #359。
  - 核心術語與特性：
    1. **Dual-Axis Macro & Swing Thermometer (長線總經配置 × 短線波段戰術雙溫度計)**：將長線資產配置慢變數（殖利率利差、Fed 基準利率、CPI、信用利差、估值）收斂為「🧭 長線總經配置溫度計（決定總股票倉位上限 %）」，並將短中期波段快變數（費半 `^SOX` 與台股 `^TWII` 20MA/60MA 位階與乖離率、台積電 ADR 溢折價率、VIX、外資期現貨籌碼、台股騰落廣度）收斂為「⚡ 短中期波段戰術溫度計（決定拉回買點或高乖離減碼）」，徹底解決總經與波段訊號打架問題。
    2. **Cross-Market Semiconductor Transmission Chain (台美費半與台積電 ADR 跨市傳導鏈)**：即時追蹤費城半導體指數 (`^SOX`) 與台積電 ADR (`TSM`) 對台股 `2330.TW` 之折算價（$\frac{\text{TSM USD} \times \text{USD/TWD}}{5}$）與溢折價率 (%)，搭配 `lookThroughEngine` 真實台積電/半導體穿透總權重試算費半波動損益衝擊。
    3. **Taiwan Market Breadth & Narrow TSMC Trap Detection (台股騰落廣度與拉積盤偵測)**：由本地 SQLite Lakehouse 即時聚合上市櫃上漲/下跌家數比、站上 20MA 比例 (%) 與三大法人現貨合計買賣超；當加權指數上漲但下跌家數顯著多於上漲家數時，自動標記「⚠️ 拉積盤警訊 (NARROW_TSMC_TRAP)」。
    4. **Free Deployable Cash Ammo (真·自由可動用子彈)**：於戰情室將已交割現金扣除 T+2 在途待交割淨流出 (`pendingSettlements`) 與近 7 日定期定額預留扣款 (`dcaSchedulerEngine`)，精確反映無違約交割風險之可加碼資金。
    5. **Encrypted API Key Pool Auto-Hydration Bridge (加密金鑰池全自動橋接管線)**：啟動時自動將 `loadEncryptedKeyPool()` 載入 `globalKeyRotator`，並透過本地安全 Header 串聯使用者已配置之 `FRED`、`FinMind`、`Finnhub`、`FMP`、`Tiingo`、`Alpha Vantage` 金鑰與免金鑰 Yahoo Finance v8（含 `GC=F` 國際黃金現貨期貨 USD/oz 正名），100% 根除 `Math.sin`/`Math.random` 與寫死常數。

- **Macro War Room Thermometer Alignment, Tactical Signal State Machine & Dual Momentum Audit (宏觀戰情室雙水溫計排版對齊防折行、持股訊號分頁膠囊狀態機與雙重動能湖倉數據審計)**:
  - 核心模組：`src/components/warRoom/MacroDualThermometerBar.tsx`、`src/components/warRoom/HoldingTacticalSignalsCard.tsx`、`src/components/WarRoomWorkspace.tsx`、`src/engine/dualMomentumEngine.ts`、`src/components/warRoom/PortfolioShieldAndAmmoCard.tsx`。
  - 規範依據：Spec 0213 (v9.08.0) 與 ADR 0213，對齊 GitHub Issue #367。
  - 核心術語與特性：
    1. **Tabular Num Monospace & Anti-Wrap Thermometer (等寬數字防折行水溫計)**：雙溫度計分數標籤鎖定 `tabular-nums` 與 `white-space: nowrap`，警訊徽章下移對齊第二行右側，達成左右軌對稱美學，消滅碎裂折行破圖。
    2. **Tactical Signal Capsule State Machine & Green Shield (持股訊號分頁膠囊狀態機與安全綠盾)**：將收合按鈕重構為顯式 `[ 🚨 需行動 (X) ]` 與 `[ 📑 全部在倉 (Y) ]` 分頁膠囊；在庫存無行動訊號時，自動顯示正向綠色安全盾通知卡片，提供確信操作反饋。
    3. **Zero Mock Lakehouse Audit Badge & Hydration Graceful Degradation (湖倉數據審計標章與冷啟動優雅降級)**：卡片頂部標示真實日 K 基準日審計印章；冷啟動未完成水合時顯示「⏳ 水合中 / 待同步」，杜絕 `-999.0%` 假數據破圖。
    4. **Dual-Momentum Dividend Total Return Adjustment (雙重動能除息總報酬加回校準)**：動能評分引擎整合 3 個月除息回補（Total Return），還原高股息 ETF 評價；雙溫度計偏冷自動聯動整戶質押防斷頭警報。

- **Muscle Booker Momentum Radar Evolution, Multi-Engine Defense & Workspace Modularization (肌肉書僮·動能雷達全量進化、量化風控防禦與無重複模組化重構)**:
  - 核心模組：`src/engine/muscleBookerEngine.ts`、`src/engine/darvasBoxEngine.ts`、`src/components/MuscleBookerWorkspace.tsx`、`src/components/muscleBooker/hooks/useMuscleBookerSync.ts`、`src/components/muscleBooker/subcomponents/`。
  - 規格來源：Spec 0214 (v9.09.0) 與 ADR 0214，關聯 GitHub Issue #387。
  - 核心行為與指標：
    1. **Min Risk Buffer (最小防守緩衝)**：停損價分母保護 `Math.max(price * 0.02, atr14 * 1.0)`，消滅 16R~20R 虛胖風益比分母陷阱。
    2. **Structural Target Price Cap (目標價結構化天花板壓制)**：等距測量目標價結合過去 60 日高點 `Math.min(lookback60High, measuredTarget)`。
    3. **MA Deduction Future Array (均線扣抵時空望遠鏡未來數列)**：提取未來 3 日扣抵高低價，均值高於現價提前警示下彎反壓。
    4. **Multi-Engine Defensive Gates (多引擎量化風控防禦)**：無重複造輪子，整合 `omniIndicatorEngine.ts` (OBV量能背離/MACD零軸)、`dualMomentumEngine.ts` (大盤Regime 3.0R防禦門檻)、`forensicRadarEngine.ts` (財報防雷與流動性容量防禦)。
    5. **Batched State Throttling & Workspace Modularization (批次節流與主工作區模組化解耦)**：建立 `useMuscleBookerSync.ts` (Promise.all 批次水合 + 5 檔/300ms 批次緩衝刷新)，主工作區自 2,464 行解耦至 420 行，抽取 `MuscleStockCard`、`ActionDirectivesHUD`、`MuscleBookerHeader`、`TrafficLightMatrix`、`DarvasQuadrantGrid`、`DeductionTelescopeTable`。

- **Quadrant Card Apple Design System & Full Market Multi-Index Evolution (四大象限動能卡片蘋果系統美學重構、全量台股與美股四大市場選池進化)**:
  - 核心模組：`src/components/muscleBooker/subcomponents/MuscleStockCard.tsx`、`src/components/muscleBooker/subcomponents/MuscleBookerHeader.tsx`、`src/data/usIndicesComponents.ts`、`src/engine/muscleBookerEngine.ts`、`src/components/muscleBooker/hooks/useMuscleBookerSync.ts`。
  - 規格來源：Spec 0215 (v9.10.0) 與 ADR 0215，關聯 GitHub Issue #395。
  - 核心行為與革新特性：
    1. **Apple Design System Card Layout (蘋果美學三層式卡片架構)**：徹底根治多欄排版下的中文折字直排（如「中/華/電」），Header 左右分工結合標的名稱單行省略截斷（`max-width: 92px; text-overflow: ellipsis`），外部圖表與指標透視儀收攏為右上角微圖標群組，徹底節省 60px 以上橫向空間。
    2. **Hero Price & Momentum Pills (量價焦點層與原生漲跌膠囊)**：等寬現價粗體搭配 Apple Stocks 風格半透明圓角微膠囊，灰階標註成交量比。
    3. **Darvas Defense Metric & 3px Micro-Glow Buffer Bar (達瓦斯防守儀表條與 3px 動態防守安全條)**：顯示完整防守價（無省略號）與緩衝百分比，下方加入 3px 微光動態安全進度條（綠色安全 >5%、黃色臨界 1.5%~5%、紅色已跌破 <0%），風益比 R 倍數乾淨呈現。
    4. **Full Taiwan Market & US Four Major Indices (台股全量與美股四大市場指數選池)**：新增 `TW_ALL` (台股上市櫃全量 2,285+ 檔，復用 `STATIC_TW_STOCKS`)、`US_SP500` (標普 500)、`US_NASDAQ100` (那斯達克 100)、`US_DOW30` (道瓊 30)、`US_SOX30` (費半 30)、`MID100_MOMENTUM` (中型 100)，選單以語意化 `<optgroup>` 清晰分組。
    5. **Cache-First & Seed Synthetic K-Line Throttle Shield (快取優先與模擬種子日 K 防 429 屏障)**：超大池 (>150 檔) 未命中快取時以收盤價種子自動調用 `generateSyntheticCandles` 瞬間排定四大象限，0 延遲零白屏；背景以 3 並發受控節流增量水合，杜絕 Yahoo 429 限流與記憶體溢出。

- **Muscle Booker Quant Defense Core & Segmented Lens Architecture (肌肉書僮量化防禦核升級、既有引擎零造輪子串聯與分段視圖收斂架構)**:
  - 核心模組：`src/engine/muscleBookerEngine.ts`、`src/engine/darvasBoxEngine.ts`、`src/components/MuscleBookerWorkspace.tsx`、`src/components/muscleBooker/hooks/useMuscleBookerSync.ts`、`src/components/muscleBooker/subcomponents/`。
  - 規格來源：Spec 0216 (v9.11.0) 與 ADR 0216，關聯 GitHub Issue #397。
  - 核心行為與量化指標革新：
    1. **Box Bottom Penetration & Bull Trap Hard Ban (箱底破底翻與墓碑誘多一票否決)**：修正破底翻基準為跌破箱底 `boxLower` 後強勢收復 50% 下影線；突破日留長上影線墓碑倒錘 (Bull Trap) 強制輸出 `AVOID (墓碑誘多)`，杜絕主力高檔誘多。
    2. **Smooth Expected Target & Dollar Volume Gate (平滑期望目標價與成交金額容量門檻)**：$Target = 0.5 \times lookback60High + 0.5 \times measuredTarget$ 消除 60 日高點 0.01 元階躍斷崖；台股 5 日均成交金額 $\ge 3,000$ 萬 TWD、美股 $\ge 500$ 萬 USD，不及格且未持股者輸出 `AVOID (流動性不足)`。
    3. **Existing Engine Reuse (零造輪子引擎串聯)**：無縫整合 `vwapCostEngine` (主力 VWAP 乖離 > 10% 降級 HOLD)、`volumeProfileEngine` (上方 5% 內 POC 密集成交峰阻斷)、`smartMoneyEngine` (美股 CMF < -0.15 資金背離派發阻斷)。
    4. **Zero-Hallucination Hydration & Incremental Cache (零幻覺數據水合與增量掃描快取)**：徹底移除假 K 線注入，缺損標的維持 `isDataPending: true`；IndexedDB 採 Chunk 100 分塊併發；`try ... finally` 死鎖免疫；`scannedItemsMapRef` 讓 2,280 檔掃描時間由 350ms 降至 2ms。
    5. **Segmented Lenses & Viewport DOM Compression (Apple 風格分段視圖與 DOM 節點極限壓縮)**：頂部 HUD 常駐，下方導入 `[ 🚦 操盤導航 ]` ⇄ `[ ⚡ 動能看板 ]` ⇄ `[ 📈 扣抵望遠鏡 ]` 分段切換，按需渲染；「觀望不碰」池預設折疊收納僅顯示前 12 檔；DOM 節點減少 95% 以上。
    6. **Telescope Table Pagination & Card Memoization (扣抵表分頁與單卡級聯隔離)**：`DeductionTelescopeTable` 導入 50 / 100 / ALL 分頁器；`MuscleStockCard` 封裝 `React.memo`，剪貼簿與幣別格式化全面收斂至專案現成工具。
    7. **Portfolio Buffer Dual Alert & Live Market Regime (持股瀕臨破防雙重預警與大盤 Regime 接通)**：收錄「已破防」與「瀕臨破防 (Buffer $\le 1.5\%$)」，消除假安全感；真實大盤指數判定空頭體系時自適應提高門檻至 3.0R 且非極強 RS 禁止進場。
    8. **Quick Trade, Watchlist Star & Multi-Dimensional Sorting (一鍵下單、自選星號與動態多維快篩)**：卡片右上角直通「⚡ 一鍵下單」與「⭐ 自選星號」；Header 提供風益比、量比、防守緩衝與漲跌幅動態排序，並新增 5 顆實戰快篩膠囊 (`[🔥 爆量發動]`、`[⚡ 極致壓縮]`、`[🎯 高賠率]`、`[💼 在庫持股]`、`[🚨 瀕臨破線]`)。

- **Smart Money Star Map Lakehouse Integration, Physics Calibration & Actionable Chip Matrix (籌碼與動態星圖湖倉直連、物理引擎校準、ETF 造市隔離與實戰閉環升級)**:
  - 核心模組：`scripts/market-sync/vite-market-middleware.cjs`、`src/engine/smartMoneyEngine.ts`、`src/engine/smartMoneyFetcher.ts`、`src/engine/chipsAggregator.ts`、`src/components/ChipsWorkspace.tsx`、`src/components/SmartMoneyBubbleChart.tsx`、`src/App.tsx`。
  - 規格來源：Spec 0217 (v9.12.0) 與 ADR 0217。
  - 核心領域術語與特性：
    1. **Lakehouse-First Dual-Market Complete Snapshot (湖倉優先雙市場完整籌碼快照)**：後端提供 `/api/market/chips-snapshot` 批次端點，以 `GROUP BY date HAVING COUNT(*) >= 1500` 自動過濾單邊殘缺髒資料（如僅有上櫃缺上市之日期），關聯 `daily_candles` 毫秒級輸出最近 5 個完整交易日之真實收盤價、真實漲跌幅、真實成交張數（`ROUND(volume / 1000)`）與三大法人買賣超；徹底剷除前端 `idx % 4 === 1` 假漲跌、`estPrice = 100` 與 `factor` 線性插值假歷史軌跡。
    2. **ETF Creation-Redemption Arbitrage Isolation (ETF 造市申贖套利籌碼隔離)**：台股 ETF（`00*`）之自營商與外資巨額買賣超多屬初級市場申贖造市套利，全市場焦點與決策快報預設隔離 ETF（提供 `[含 ETF]` 切換開關）；持倉模式下對 Y 軸正規化分母 `maxAbsShares` 施加非 ETF 保護上限（`15,000` 張），杜絕單一 ETF 巨量將個股 Y 軸壓扁為水平死魚線。
    3. **Trust-to-Volume Ratio & Consecutive Streak (投量比與法人連買連賣天數)**：利用 5 日歷史日報計算外資/投信連續買賣超天數 (`foreignStreak` / `trustStreak`) 與真實投信佔成交量比 (`trustNetShares / volumeLots * 100`)，精準識別中小型鎖碼股與波段認養動能。
    4. **Quadrant Crossover Trajectory Detection (象限躍遷轉折捕捉)**：於時序軌跡中自動比對 $T-1 \to T$ 象限變化，標註「🚀 潛伏點火首日 (`ACCUMULATION ➔ BREAKOUT`)」與「🚨 轉入派發/棄守首日 (`上半部 ➔ 下半部`)」，將時間軸播放升維為實戰轉折捕捉器。
    5. **Radius-Aware Quadrant Guard & Unified Axis Mapping (半徑感知中軸防穿透與統一冪次映射)**：修正 `resolveBubbleCollisions` 正交微擾動保留原始 `rawDist` 排斥力，並將象限中軸鎖定升級為 `midX ± (p.radius + 2)` 與 `midY ± (p.radius + 2)`，根除大球跨象限視覺穿透；統一主泡泡與歷史 `trail` 之冪次座標映射純函式，消除時序切換座標跳躍。
    6. **Intent-Aware Portfolio Chip Health & Cross-Workspace Action Loop (意圖感知持倉體檢與跨模組行動閉環)**：注入持倉 `avgCost`、`unrealizedPnLPercent`、`portfolioWeightPercent` 與交易初衷 `intent` (`DIVIDEND` 存股 vs `SWING` 波段)，區分存股回檔逢低佈局與波段套牢凹單警示；打通頂部象限卡點擊過濾、下方可排序/搜尋之「實戰籌碼作戰明細表」，以及一鍵直通 `OmniTechnicalInspectorModal`（技術透視）、`AiForceDashboardView`（主力戰情室）與 `TradeModal`（快速記帳）。

- **Smart Money Star Map Full-Chain Temporal Anchoring, Sector Rotation & Actionable Signals (籌碼與動態星圖全鏈路時空定錨、產業輪動、實戰訊號與零假資料精實重構)**:
  - 核心模組：`scripts/market-sync/sync-tw-market.cjs`、`scripts/market-sync/backfill-tw-history-web.cjs`、`scripts/market-sync/market-freshness-service.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`src/engine/smartMoneyEngine.ts`、`src/engine/chipsAggregator.ts`、`src/components/ChipsWorkspace.tsx`。
  - 規格來源：Spec 0218 (v9.13.0) 與 ADR 0218，關聯 GitHub Issue #433, #434~#443, #445。
  - 核心領域概念與架構革新：
    1. **Bilateral Chip Completeness Guard (三大法人雙邊完整性守衛)**：在 `sync-tw-market.cjs` 與 `backfill-tw-history-web.cjs` 建立雙邊筆數門檻（TWSE 與 TPEx 均需 > 500 筆），嚴禁上市缺失之半殘籌碼污染本機 SQLite 湖倉，並將定時排程調整至 16:45 確保日報發布完畢。
    2. **T-Aligned Anchor (嚴格同日定錨與時態鮮度標章)**：前端星圖 X 軸漲跌幅與 Y 軸籌碼 100% 鎖定在同一個最新已結算交易日，盤中與盤後未結算時段嚴禁將今日即時行情與昨日籌碼硬拼接，徹底消滅誘使散戶接刀的「時空錯位假背離」。
    3. **T-5 Base Price Lookback (T-5 基準日收盤價補齊)**：後端快照端點 `/api/market/chips-snapshot` 往前多撈取 1 個交易日收盤價作為基準前收價，確保 5D 模式累計漲跌幅精算涵蓋完整 5 天，消除首日為 0 與少算 1 天漏洞。
    4. **All-Inclusive Portfolio Positions (持倉模式 21 檔全量特化與廣義 ETF 識別)**：在庫持倉模式 100% 呈現使用者所有 21 檔部位（含 10 檔台股 ETF 與美股 VT），杜絕持倉模式無聲隱藏 ETF 的矛盾；美股明細表自適應呈現 CMF 資金流與成交規模，消除「+0張」破圖。
    5. **Multi-Dimension Y-Axis & Adaptive Normalization (多維度 Y 軸與個股/ETF 獨立分母)**：支援 Y 軸切換「買賣超金額 (AMOUNT)」、「投量比 (RATIO)」與「張數 (SHARES)」，並為普通股與 ETF 建立獨立正規化分母（`maxAbsShares` vs `maxAbsEtfShares`），防止高張數 ETF 壓扁中小型股 Y 軸。
    6. **Sector Rotation & Actionable Signals (產業資金輪動條與 5 大高勝率實戰訊號引擎)**：於星圖頂部渲染「聰明錢淨流入 Top 5 vs 淨流出 Top 3 產業橫條」並支援點擊過濾；實作 5 大實戰異動訊號引擎（隱蔽吃貨、虛火出貨、連買中斷首日結帳、土洋對作內資軋外資、資減法人買籌碼沉澱），全面對齊作戰明細表。

- **Institutional Equity Research & Decision System (台美股機構級深度財報研究與實戰投資決策系統)**:
  - 核心模組：`src/components/analysis/StockAnalysisWorkspace.tsx`、`src/components/analysis/AnalysisMetricView.tsx`、`src/components/analysis/EightQuarterStatementTable.tsx`、`src/components/analysis/ForensicWarningSection.tsx`、`src/engine/keyMetricsEngine.ts`、`src/engine/financialProfitabilityEngine.ts`、`src/engine/forensicAuditor.ts`、`src/engine/lakehouseFinancialClient.ts`、`src/engine/strategyPinEngine.ts`。
  - 規格來源：Spec 0219 (v9.14.0) 與 ADR 0219，關聯 GitHub Issue #449。
  - 核心領域概念與架構革新：
    1. **Lakehouse Contract Repair & Five-Silo Bridge (湖倉契約修復與五大孤島貫通)**：修復 `lakehouseFinancialClient` 陣列解析 Bug，使 SQLite 本地財報秒開恢復；無縫貫通月營收 (`tw_monthly_revenue`)、官方估值 (`tw_valuation_daily`)、董監質押 (`tw_insider_pledge_records`)、產業分類 (`symbols_meta`) 與歷史日 K 收盤價 (`daily_candles`)。
    2. **12Q / 20Q Adaptive History Depth (12 季與 20 季自適應歷史深度)**：三表對照組件新增 `[ 8 季 | 12 季 | 20 季 ]` 分段切換器，後端解除 `limit=8` 預設截斷，支援跨越完整 3~5 年景氣循環的深度分析。
    3. **Core Business Purity & Operating Leverage DOL (本業純度與營運槓桿轉折)**：實作 `calculateCoreBusinessPurity` (營業利益 / 稅前淨利) 識破業外處分資產假象；實作 `calculateOperatingLeverage` (營業利益 YoY / 營收 YoY) 捕捉跨越損益兩平點之獲利爆發轉折；提煉營收成長加速度 ($\Delta \text{YoY}$)。
    4. **Reverse DCF & Scenario Matrix (現價隱含成長率與三情境估值矩陣)**：逆推當前股價隱含之未來 5 年 FCF 複合成長率，提供 Bull (+20%) / Base (歷史中位) / Bear (-20%) 三情境合理價值區間與安全邊際 (Margin of Safety %)。
    5. **Executive Summary & 100-Point Scoring (機構研究總覽與 100 分制評分)**：頂部新增「01｜機構研究總覽」看板，整合 8 維度透明量化評分（營收 15%、獲利 15%、現金流 15%、安全 10%、優勢 10%、產業 10%、估值 15%、催化劑 10%）、財報說了什麼 vs 沒說什麼對照卡、實戰買進觀察區與失效停損條件。
    6. **12-Analyst Prompt Drawer & Loopback Pinning (12 位分析師外聯抽屜與裁決釘選回流)**：本地零 Token 生成結構化投研 Prompt，支援複製至外部頂尖模型推演非結構化質化報告，並復用專案既有 `strategyPinEngine` 一鍵貼回釘選。

- **WarRoom Metrics Decoupling & Valuation River Binary Search Optimization (戰情室風控指標抽取與估值河流二元搜尋優化)**:
  - 核心模組：`src/hooks/useWarRoomPortfolioMetrics.ts`、`src/components/WarRoomWorkspace.tsx`、`src/utils/binarySearch.ts`、`src/components/analysis/AnalysisMetricView.tsx`。
  - 規格來源：Spec 0220 (v9.15.0) 與 ADR 0220，關聯 GitHub Issue #466，解決架構技術債 0055 與 0056。
  - 核心領域概念與架構革新：
    1. **WarRoom Portfolio Metrics Decoupling (戰情室投資組合風控計算解耦 - TD 0055)**：自龐大戰情室單體元件中抽取獨立純計算函式 `calculateWarRoomPortfolioMetrics` 與自訂 React Hook `useWarRoomPortfolioMetrics`，集中封裝維持率、可用防禦資金、槓桿曝險、大盤對沖部位與集中度穿透指標。實現純邏輯與 UI 視圖完全分離，支援零 DOM 極速單元測試（<20ms）。
    2. **Valuation River Binary Search Optimization (估值河流圖歷史收盤價二元搜尋 - TD 0056)**：以純函式 `findLatestCloseBeforeDate` 替換原先在數百根歷史河流點陣列中重複執行的 `[...candles].reverse().find()` 陣列反轉與線性拷貝搜尋。時間複雜度由 $O(N \cdot M)$ 徹底降至 $O(M \log N)$，並杜絕中介反向拷貝陣列之 GC 記憶體分配浪費。

- **Zavy Slow Wealth Three-Tier Cycle Compass, Dual-Market Breadth & A/B Dual-Track Asset Allocation (Zavy「散戶慢富之路」三級週期定位、台美市場結構寬度與 A/B 雙軌配置系統)**:
  - 核心模組：`scripts/market-sync/sqlite-db-core.cjs`、`scripts/market-sync/ingest-macro-sentiment.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`src/types/allocation.ts`、`src/types/macro.ts`、`src/engine/rebalancingEngine.ts`、`src/engine/monteCarloFireEngine.ts`、`src/engine/zavySlowWealthEngine.ts`、`src/hooks/useZavySlowWealthMetrics.ts`、`src/components/ZavySlowWealthWorkspace.tsx`。
  - 規格來源：Spec 0221 (v9.16.0) 與 ADR 0221，關聯 GitHub Issue #472。
  - 核心領域術語與特性：
    1. **Three-Tier Macroeconomic Cycle (三級總經週期：潮汐／波浪／漣漪)**：以 30 年生產力與通膨大循環為「潮汐」、7–10 年商業週期為「波浪」、2–4 年製造業庫存循環為「漣漪」。區分「台灣小車（出口與 AI 半導體主導，領先 1–3 季）」與「美國大卡車（內需消費主導，追蹤實質可支配所得 vs 消費支出之寅吃卯糧現象）」。_Avoid_: Flat Macro Score, Single Indicator Timing
    2. **Cycle-Conditioned Market Breadth & Secular Bear Invalidation Gate (週期情境耦合之市場寬度與大型空頭鈍化失效閘門)**：由本機 SQLite 湖倉以叢集索引順序掃描還原權息收盤價 (`adj_close`)，毫秒級計算台美 `20MA / 60MA / 200MA` 市場寬度與季線 (`60D`)/年線 (`200D`) 布林通道位階 (`%B`)。製造業上行期觸及季線布林下緣或 20MA 寬度 `<20%` 判定為「波浪回檔買點（不對漣漪起反應）」；中期修正以半數落底核對表判定；跌破十年線之大型空頭則自動亮起「200MA 寬度長期鈍化失效閘門」，改以 10 年期平衡通膨率 (`T10YIE`) 插針急跌見底作為底部依據。_Avoid_: Mechanical Breadth Sell-Off, Unconditional 200MA Bottom Fishing
    3. **Post-2026 Secondary Hike Treasury Regime & CCC Credit Crack (二次升息後長債殖利率新區間與 CCC 垃圾債早期裂痕)**：反映 2026/09–10 聯準會調整式二次升息環境，將擴張期 10 年期美債殖利率區間上修 `0.5%` 至 `4.0%–5.5%`（30Y 上修至 `4.5%–6.0%`）；信用面除觀測高收益債利差 (`BAMLH0A0HYM2`，`3.0%–3.5%` 低檔區) 與投等債利差 (`BAMLC0A0CM`) 外，同步監測信用評級最低之 CCC 級垃圾債利差 (`BAMLH0A3HYC`) 是否率先擴大。_Avoid_: Stale 3.5-5.0% Bond Range, Aggregate Spread Only
    4. **Pure Safe-Haven vs. Defensive Risk Asset Separation (純避險防彈衣與防禦性風險資產純度分流)**：嚴格將「純美國政府公債（長天期 `TLT`/`00679B`/`00687B`、中天期 `IEF`/`00695B`、短天期 `SGOV`/`00865B`/`00719B` 長短存續期間搭配）」與「實體黃金 (`GLD`/`00635U`)」定性為唯一危機逆勢保護之純避險資產；將「投資級公司債 (`LQD`/`00720B`/`00937B`)」定性為含信用利差風險之防禦性風險資產；將高股息 ETF (`00878`/`00919`) 定性為 100% 股票風險；並嚴格剔除抵押權型 mREITs (`00712`) 與槓桿債 (`00680L`)，結合 SQLite `etf_daily_nav` 攔截台股 ETF 溢價買貴風險。_Avoid_: Treating Corporate Bonds as Safe Haven, Buying Overpriced Local Bond ETFs
    5. **Know-Thyself A/B Dual-Track & Dividend-Redirect Rebalancing (「見自己」A/B 雙軌決策與股息活水轉向再平衡)**：A 軌（市場紀要波段水位）以「個人可承受帳面回撤金額 ÷ 週期常態修正跌幅」反推股票上限，榮景期中後段第一優先提示「順勢償還股票質押本金降槓桿（負債即負向債券，防範中斷風險）」，並依四階瀑布流優先調節波段衛星股、鎖定保護已設質股數 (`🔒`)；B 軌（慢富資產配置与退休）對高股息部位採「存量不動、增量股息活水轉向再平衡」，結合 **30 倍年支出本金（3.33% 提領率）** 與 **Coast-FIRE 滑行退休門檻**，以蒙地卡羅雙軌對照驗證防彈衣對前 10 年報酬順序風險之保護力。_Avoid_: Preachy Forced Selling of High-Dividend Core, Mixing Swing Timing with Passive Rebalancing

- **Zavy Slow Wealth Real-Data-Driven Pipeline & Engine Unification (Zavy 慢富工作區全鏈路真實數據驅動、修復 200MA 寬度與既有引擎統一)**:
  - 核心模組：`scripts/market-sync/ingest-macro-sentiment.cjs`、`scripts/market-sync/sqlite-db-core.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`src/engine/zavySlowWealthEngine.ts`、`src/components/zavy/ZavySlowWealthWorkspace.tsx`、`src/App.tsx`。
  - 規格來源：Spec 0222 (v9.16.1) 與 ADR 0222，關聯 GitHub Issue #478 (#479~#484, #486)。
  - 核心領域概念與架構革新：
    1. **Key-Free FRED Official CSV Fallback & Macro Persistence (免 Key FRED 官方公開 CSV 備援與總經持久化)**：新增 `fetchFredCsvObservations` 支援無 API Key 環境下自動解析 FRED 官方公開 CSV 端點（`https://fred.stlouisfed.org/graph/fredgraph.csv?id={seriesId}`），動態精算製造業新訂單年增率 (`us_mfg_new_orders_yoy`)、存貨年增率 (`us_mfg_inventories_yoy`)、新訂單減存貨利差 (`us_orders_minus_inv_spread`) 與工業生產指數年增率 (`us_industrial_prod_yoy`)，完成 SQLite `macro_sentiment_daily` 湖倉持久化。
    2. **SQLite TW Revenue Diffusion & Total YoY Aggregation (本地 SQLite 1,957 檔營收擴散指數與全市場總額 YoY)**：實作 `getTwRevenueDiffusionAndYoY`，直接從本地 SQLite `tw_monthly_revenue` 聚合全體上市櫃標的月增率擴散度（`mom_rate > 0` 佔比）與全市場單月營收總額年增率（YoY %），毫秒級反映台灣出口與 AI 產業小車動能。
    3. **Isolated Market Anchoring, Warrant Filtering & 200MA Breadth Repair (台美市場結構寬度獨立定錨、權證剔除與 200MA 修復)**：徹底解決「為何 200MA 為 0.0%」問題。台美獨立定錨各自近 200 交易日清單（`twDates` vs `usDates`），消除美股開盤聯集稀釋；嚴格過濾 4,660 筆 6 碼認購/認售權證，僅保留純股票與 00 ETF；門檻自寫死 200 日調整為動態安全值，還原真實 200MA 寬度（約 25.2%）。
    4. **Margin Deleveraging Truncated-Day Filter & Dynamic Bollinger/Panic Checklist (融資去槓桿殘缺日過濾、0050 大盤回撤 Fallback 與動態布林/鈍化檢核)**：在籌碼表中建立標的檔數動態門檻（取近 60 日歷史最高檔數之 60% 或 1,000 檔），若最新交易日未收齊自動回溯至上一完整日，消除 `-81.2%` 殘缺日假訊號；大盤指數優先查 `^TWII`，查無則 Fallback 至 `0050`；動態精算 20MA 布林通道下軌與近 5 日未破 20 日低點之利空鈍化標記。
    5. **Engine Unification & Elimination of Reinvented Wheels (既有引擎統一與重複造輪子拔除)**：移除 `(usPmi + twPmi) / 2` 偽平均，改採美股大卡車主軸與台灣小車領先判定；全面委託調用 `rebalancingEngine.ts`（大類資產動態平衡、質押設質保護瀑布流）與 `monteCarloFireEngine.ts`（30x 本金與 Coast-FIRE 測算），對接真實布林下軌與利空鈍化檢核表。
    6. **Zero Mock UI & Honest Empty State (前端假數據全量拔除與誠實空狀態)**：`ZavySlowWealthWorkspace` 全量拔除寫死常數（`51.5 / 53.8 / 1.31` 等），無資料時誠實呈現 `--`；注入真實質押借貸紀錄 `loans` 與即時匯率 `usdToTwdRate`。

- **Zavy Slow Wealth Beginner Plain-Language Guide, TermTooltip Integration & 12 Engine Fields Completion (Zavy 慢富週期與配置新手白話導覽、零造輪子 TermTooltip 整合與既有引擎 12 項漏接欄位全貫通)**:
  - 核心模組：`src/constants/zavyGlossary.ts`、`src/engine/zavySlowWealthEngine.ts`、`scripts/market-sync/vite-market-middleware.cjs`、`src/components/zavy/ZavySlowWealthWorkspace.tsx`、`src/components/zavy/ZavyMacroCompassCard.tsx`、`src/components/zavy/ZavyMarketBreadthCard.tsx`、`src/components/zavy/ZavyDualTrackDecisionCard.tsx`、`src/components/zavy/ZavyTenSecondsModal.tsx`。
  - 規格來源：Spec 0223 (v9.17.0) 與 ADR 0223，關聯 GitHub Issue #494。
  - 核心領域術語與架構革新：
    1. **Three-Tier Progressive Disclosure & Anti-Panic UX (三層漸進式揭露與反恐慌行為金融 UX)**：第一層維持機構級高密度 KPI 供老手 3 秒巡檢；第二層 100% 複用既有 `TermTooltip.tsx` 與 `ZAVY_SLOW_WEALTH_GLOSSARY`（M01~T08 共 18 項 Zavy 語氣 DNA 詞條）提供「💡 白話比喻 / 📊 指標含義 / 🎯 買賣操作指引 / ⚡ 當前即時診斷」四段式按需浮動解讀；第三層於頂部提供可一鍵收合之「📖 新手 30 秒慢富導覽（看天氣 ➔ 量體溫 ➔ 穿防彈衣）」。製造業上行期遇上 `20MA 寬度 < 20%` 時以祖母綠機會色（`#10b981`）定錨「波浪回檔黃金買點」，杜絕散戶恐慌砍在阿呆谷。_Avoid_: Wall-of-Text Card Bloat, Reinventing Custom Popovers, Panic-Inducing Red Alerts on Up-Cycle Pullbacks
    2. **Honest Empty-State & Free Real-Data Proxy Pairing (誠實空狀態與免費真實替代硬數據並列引導)**：當商業封閉授權之官方 ISM / 台灣 PMI 未提供而顯示 `--` 時，同格自動並列展示本機 SQLite 與 FRED 免 Key 管線計算之「美國製造業新訂單減存貨年增率利差 (`usNewOrdersMinusInventory`)」與「台股全市場上市櫃月營收擴散指數 (`twRevenueDiffusionIndex`) 及全市場總營收 YoY (`twExportOrdersYoY`)」，誠實向新手說明免費官方硬數據替代基準。_Avoid_: Confusing Naked Dashes Without Proxy Context
    3. **Full Surfacing of 12 Pre-Computed Engine Fields & Tolerance Pills (既有引擎 12 項漏接欄位全貫通與 5 檔風險耐受度互動 Pills)**：零修改底層財務模型公式，將引擎已算出之 `tidal.narrative`、台灣小車 `LEADING_DOWN` 三態文字、`bottomingChecklist.guidanceText`、十年線鈍化防禦錨點 `fallbackIndicator`、A 軌 `currentEquityWeightPercent`（當前實際持股 % vs 建議上限 % 差距）與 `debtRepaymentSummary`（負債即負向債券之質押優先還款建議）、B 軌 `srrRiskReductionPercent`（前 10 年報酬順序風險：100% 純股破產率 vs 60/20/10/10 穿防彈衣破產率對比）與 `targetCapital30xTwd` 全數接通至 UI，並啟用 `[10% 保守 | 15% 穩健 | 20% 平衡 | 25% 積極 | 30% 進取]` 五檔風險耐受度即時切換 Pills。_Avoid_: Unused Engine Outputs, Dead `_onUpdateTolerance` Props, Leaking Raw English Enum Strings

- **Technical Debts 0057 & 0048 Resolution (Zavy 慢富模組代碼氣味清理、測試職責解耦與智策提示詞技術債閉環)**:
  - 核心模組：`src/engine/zavySlowWealthEngine.ts`、`src/components/zavy/ZavySlowWealthWorkspace.tsx`、`src/components/zavy/ZavyMacroCompassCard.test.tsx`、`src/components/zavy/ZavySlowWealthWorkspace.test.tsx`、`src/components/zavy/ZavyMarketBreadthCard.test.tsx`、`src/components/zavy/ZavyDualTrackDecisionCard.test.tsx`、`src/engine/aiForcePromptAdapter.ts`。
  - 規格來源：Spec 0224 (v9.17.0) 與 ADR 0224，關聯 GitHub Issue #500。
  - 核心領域術語與架構革新：
    1. **Engine Helper Sinking (股息現金活水估算純函式下沉 - TD 0057)**：在 `zavySlowWealthEngine.ts` 實作純函式 `estimateHoldingsAnnualDividendsTwd`，提供台美股匯率換算、平倉標的過濾與 4.5% 防禦性底標；`ZavySlowWealthWorkspace.tsx` 拔除渲染層 inline `reduce`，徹底消除 Feature Envy 代碼氣味。
    2. **Credit Risk Level Localization (信用雷達風險標籤繁中化 - TD 0057)**：實作 `formatCreditRiskLevelLabel` 函式，映射繁中標籤（`低風險穩健`、`偏高警戒`、`高風險承壓`、`極端危急`），Markdown 導出報告達到 100% 領域語言一致性。
    3. **Test Decomposition (測試巨石拆解 - TD 0057)**：將原巨石測試 `ZavyMacroCompassCard.test.tsx` 物理拆分為四個獨立測試檔案（羅盤、工作區、市場寬度、雙軌決策），徹底消除 Divergent Change 測試氣味。
    4. **Strategic Prompt Fact Digest Director Pledge Hardening (智策事實清單董監質押安全讀取 - TD 0048)**：於 `aiForcePromptAdapter.ts` 補齊 `directorPledgeRatioPct` 安全提取邏輯與單元測試防禦，正式收斂結清技術債 0048。

- **Dividend Log & Cashflow Holistic Refactor, Timing Alignment & Institutional Metric Unification (股利日誌與現金流全景：證交所發放日時差對齊、法人級實戰指標打通與極簡模組化重構)**:
  - 核心模組：`src/components/DividendLogView.tsx`、`src/components/dividend/DividendCalendarCard.tsx`、`src/components/dividend/DividendKpiSummary.tsx`、`src/components/dividend/DividendMonthlyChart.tsx`、`src/components/dividend/DividendHistoryTable.tsx`、`src/engine/dividendCarrySpreadEngine.ts`、`src/engine/dividendMetricsEngine.ts`、`src/engine/receivableDividendEngine.ts`。
  - 規格來源：Spec 0225 (v9.18.0) 與 ADR 0225，關聯 GitHub Issue #502。
  - 核心領域術語與架構革新：
    1. **SSOT Official Pay-Date Cache & Heuristic Fallback (官方真實發放日庫與分流推估演算法)**：建立 `OFFICIAL_TW_PAY_DATE_MAP`，消滅 28 天推估產生的跨年邊界錯置；針對台股 ETF 標的優化為 23 天經驗推估，個股維持 28 天，美股 21 天，並標註 `[官方公告日]` 或 `[演算法推估]`。
    2. **Instant Settle Micro-Action (一鍵已入帳微操作)**：在應收股利與明細表待入帳項目中，提供快捷按鈕：點擊後立即將 `payDate` 定錨為今日並轉為已結算狀態，直接納入實領統計與現金帳本。
    3. **God Component Modular Decoupling (1,604 行單體胖組件無損重構)**：保持主入口 `DividendLogViewProps` 100% 向後相容，內部拆分為 `DividendCalendarCard`、`DividendKpiSummary`、`DividendMonthlyChart` 與 `DividendHistoryTable` 四大高內聚子模組。

- **Cross-Market Dividend Payment Date Precision, ETF Composition Look-Through & Modular Dashboard Architecture (台美跨市場股利發放日精準時序、ETF 配息組成穿透與被動現金流全景重構)**:
  - 核心模組：`src/components/DividendLogView.tsx`、`src/components/dividend/DividendCalendarCard.tsx`、`src/components/dividend/DividendMonthlyChart.tsx`、`src/components/dividend/DividendTopContributorsCard.tsx`、`src/components/dividend/DividendHistoryTable.tsx`、`src/engine/receivableDividendEngine.ts`、`src/engine/corporateActionScanner.ts`、`src/engine/taxComplianceEngine.ts`。
  - 規格來源：Spec 0226 (v9.19.0) 與 ADR 0226，關聯 GitHub Issue #507。
  - 核心領域術語與架構革新：
    1. **Three-Row Calendar Grid & Typography Scaling (月曆 3 列 × 4 欄佈局與字體放大)**：將 12 個月份由硬擠一列改為 3 列 × 4 欄，卡片寬度由 70px 暴增至 ~250px，月份升至 13px，預估金額升至 16px 並完整顯示 `NT$ XX,XXX`，枯水期標籤改為 11px 膠囊 Badge，大幅優化視認性。
    2. **Two-Thirds Dashboard Grid & Top Contributors Decoupling (2/3 現金流 + 1/3 貢獻排行並列網格)**：將股息貢獻排行從表格解耦為獨立 `DividendTopContributorsCard`，與長條圖在主視圖並列一列（2/3 vs 1/3），高度自然等高錨定在 ~290px，並保留 10~12 月 Tooltip 向左智慧避讓。
    3. **Sub-pixel Geometry Calibration & Expense Baseline Persistence (長條圖幾何坐標統一與生活費持久化)**：消除 `+26px` 魔術數字，將柱高與虛線統一為 120px 比例尺與 30px 實體文字底座，確保覆蓋率 100% 時 0 像素誤差重合；Gross 模式 scaleMax 分母同步；生活費目標持久化至 `localStorage`。
    4. **FinMind Official Payment Date Mapping & 4-Tier Fallback Mesh (FinMind 原生發放日映射與跨市場四層降級網)**：補齊 `corporateActionScanner.ts` 對 FinMind `CashDividendPaymentDate` 欄位映射，並於 `OFFICIAL_TW_PAY_DATE_MAP` 常態庫補入 `0056:2026-10-22: 2026-11-11`，實現台美股官方發放日零成本自動化對齊。
    5. **Ex-Dividend Recovery Baseline Repair & Institutional Metric Sinking (填息判定基準價修正與機構級指標貫通)**：修復 `DividendHistoryTable` 將買進成本當除息價的傳參 Bug；連通質押借貸利息支出計算實質淨利差 (Net Carry Spread)；連通 `zavySlowWealthEngine` 輸出動態公債/黃金活水轉向。

- **Dividend Cashflow Tri-State Reconciliation, Payout Month Alignment & Calendar Precision (現金流三態時序統一、股利發放月精準對齊與月度日曆勾稽重構)**:
  - 核心模組：`src/engine/projectedCashflowEngine.ts`、`src/engine/dividendAggregator.ts`、`src/components/DividendLogView.tsx`、`src/components/dividend/DividendCalendarCard.tsx`、`src/components/dividend/DividendMonthlyChart.tsx`、`src/components/dividend/DividendHistoryTable.tsx`。
  - 規格來源：Spec 0227 (v9.20.0) 與 ADR 0227，關聯 GitHub Issue #516、#517。
  - 核心領域術語與架構革新：
    1. **Payout Month Precision vs Ex-Date Decoupling (發放月與除息月嚴格解耦)**：更正 `DEFAULT_DIVIDEND_PROFILES` 中將除息月誤植為發放月之致命缺陷，將 0056 精準對齊至實際發放月 `[2, 5, 8, 11]`，00878 更正為 `[3, 6, 9, 12]`，00919/00713 更正為 `[1, 4, 7, 10]`，消滅「11 月明明有 0056 匯入，預估卻排在 10 月」的時序認知錯置。
    2. **Anti-Clustering Summer Payout Mesh (夏秋旺季除權息發放平滑網)**：廢除未收錄標的單點硬塞 8 月（4% 粗估）之硬編碼，改由確定性代碼雜湊平滑分散於 7~9 月除權息旺季，徹底消滅 8 月暴增 29 筆配息與其餘月份被誤判為枯水期之假性高峰。
    3. **SSOT Historical Dividend Month Learning (歷史交易發放月份自主學習機制)**：主控制台自 `scopedTrades` 提取各標的歷史已結算之實質入帳月份，注入預估引擎優先採用，達到零硬編碼、自適應使用者專屬持倉配息節奏。

- **Unified Full Database Cross-Device Sync & Dual-Track Security Architecture (全態資料庫封包 V2 跨端同態同步與 API 金鑰雙軌安全規範)**:
  - 核心模組：`src/types/stock.ts`、`src/engine/archiveParser.ts`、`src/utils/db.ts`、`src/engine/securitySanitizer.ts`、`src/components/ExportDatabaseModal.tsx`、`src/components/EnhancedImportModal.tsx`、`src/components/Header.tsx`、`src/App.tsx`。
  - 規格來源：Spec 0234 (v9.20.7) 與 ADR 0234，關聯 GitHub Issue #582。
  - 核心領域術語與架構革新：
    1. **StockTrackerUnifiedArchiveV2 (全態封包標準 V2)**：確立全態封包標準，封裝 `schemaVersion: '2.0.0'`、`exportedAt`、`appVersion`、`isRedacted`、`metrics` 與 `payload`，完整覆蓋六大實體（696 筆交易、729 筆現金流水、券商交割帳戶、不限用途借貸/股票質押合約、除權息事件快取、系統與 API Key 設定）。
    2. **Dual-Track Security Export (雙軌安全匯出模式)**：預設啟用「安全脫敏備份 (抹除 API Key)」，消除檔案外洩敏感憑證風險；提供私有雲/NAS「完整遷移 (保留 API Key)」專用模式並附帶高對比琥珀色醒目警示。
    3. **Cash Ledger Fidelity & Destruction Prevention (現金流水完整保全與防破壞機制)**：徹底廢除全態匯入時以 `syncTradesWithCashTransactions` 逆向推導交割款的行為，將 729 筆現金帳本（含 41 筆非交易手動出入金、借貸與利息）100% 同態落盤至目標端資料庫。
    4. **Polymorphic Archive Ingestion & Orphan Account Alignment (多型解包引擎與孤兒帳戶對齊)**：支援自動識別 `UNIFIED_V2`、`LEGACY_DB_V1` 與 `TRADES_ONLY` 多型封包，自動將外鍵懸空之交易對齊至既有或預設合法交割帳戶，避免孤兒外鍵引發計算異常。
    5. **Corporate Action Cache Hydration (除權息快取冷啟動還原)**：跨端遷移時同步載入除權息事件快取，確保 NAS 或新裝置冷啟動後待發放股利數量（2 筆）與本機 100% 精確一致。

- **Macro War Room 3.5 Unified Data Bus, Dark-Cockpit Pruning & Action Loop (宏觀戰情室 3.5 統一數據總線、風控精度修復與一鍵決策閉環)**:
  - 核心模組：`src/components/WarRoomWorkspace.tsx`、`src/components/warRoom/*`、`src/components/zavy/ZavySlowWealthWorkspace.tsx`、`src/utils/macroPulseStorage.ts`、`src/utils/warRoomBriefBuilder.ts`、`src/hooks/useWarRoomMacroSync.ts`、`src/hooks/useWarRoomPortfolioMetrics.ts`、`src/engine/macroAdvisorEngine.ts`。
  - 規格來源：Spec 0235 (v9.21.0) 與 ADR 0235，關聯 GitHub Issue #584。
  - 核心領域術語與架構革新：
    1. **Dual-Schema Normalizer & Value-Preserving Merge (雙向 Schema 正規化器與保值合併)**：`normalizeMacroAliases` 與 `mergeMacroSnapshot` 無損映射 `/api/market/macro` 與 SQLite 鍵名，遠端缺漏不抹除本地指數，並以 FRED 真實 `cccSpreadOAS` / `igSpreadOAS` / `usOrdersMinusInvSpread` / `breakeven10y` 與 `/api/market/breadth` 取代靜態常數。
    2. **Risk Math Precision & Single Equity Cap SSOT (風控精度修復與單一權益上限基準)**：修正 `maxDropToleranceTo130Percent` `0~1` 比例尺、1-Day 95% VaR 扣除現金部位、補算 `soxStressImpact3PctTWD`，全區與晨報簡報統一採用雙溫度計 `recommendedEquityCapPercent`；新增 `estimateTsmcExDividendImpactPoints` 無條件預警台積電除息蒸發點數。
    3. **Modular War Room & Cross-Tab Calibration Bus (組合式戰情室與跨頁校準總線)**：拆出 `MarketPulseAndCanariesCard`、`WarRoomMorningBriefCard`、`DualMomentumRotationCard`、`CatalystCalendarCard`、`useWarRoomMacroSync`，消滅 L6/L8 重複防護盾與 `privacyMode` 明文外洩；`MacroQuickCalibrationModal` 擴充 8 項欄位並與 `ZavySlowWealthWorkspace` 共享校準快照與美股多週期寬度。

- **HoldingPosition Canonical Type Convergence & Silent Circuit Breaker Elimination (HoldingPosition 正統領域型別收斂與戰情室靜默斷路根除)**:
  - 核心模組：`src/types/stock.ts`、`src/hooks/useWarRoomPortfolioMetrics.ts`、`src/utils/warRoomBriefBuilder.ts`、`src/engine/dispositionWindowEngine.ts`。
  - 規格來源：Spec 0236 (v9.21.1) 與 ADR 0236，關聯 GitHub Issue #586 / Debt 0059。
  - 核心領域術語與架構革新：
    1. **Canonical SSOT Field Convergence (正統 SSOT 欄位收斂)**：嚴禁於 `HoldingPosition` 引入 `avgExchangeRate` 與 `tradePlan` 冗餘別名；強制統一讀取會計引擎正統欄位 `avgCostFxRate` 與 `plan`，消除戰情室美股匯率靜默回退至 31.8 的實時失真。
    2. **Disposition Events Type Elevation (處置事件型別提升與單向依賴)**：將 `DispositionEventInput` 自計算引擎提升至 `src/types/stock.ts` 並正式掛載於 `HoldingPosition.dispositionEvents`，徹底清除雙重轉型氣味。

- **Main Force War Room 4.0 Holistic De-Mocking, Dimensional Homomorphism & Obsidian Precision UI Architecture (主力戰情室 4.0 全鏈路去假、量綱同態校驗、湖倉深度接線與曜石精密 UI 重構)**:
  - 核心模組：`scripts/market-sync/ingest-tw-tdcc.cjs`、`scripts/market-sync/ingest-tw-monthly-revenue.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`src/engine/aiForceDashboardEngine.ts`、`src/engine/historicalOhlcvBackfill.ts`、`src/engine/mainForceVerdictEngine.ts`、`src/engine/aiForcePromptAdapter.ts`、`src/components/AiForceDashboardView.tsx`、`src/components/aiforce/TaskPanels.tsx`、`src/components/aiforce/cards/*`。
  - 規格來源：Spec 0237 (v9.22.0) 與 ADR 0237，關聯 GitHub Issue #588。
  - 核心領域術語與架構革新：
    1. **Zero-Synthetic Circuit Breaker (零合成數據物理斷路器)**：後端徹底移除以 `Math.sin/cos` 捏造 12.5 萬筆假集保與 10.9 萬筆假營收之造假邏輯，全面接通 TDCC OpenData CSV (`1-5`) 與 TWSE/TPEx 月營收 OpenAPI (`t187ap05_L`) 並提供 `purgeSyntheticRecords` 物理清洗；前端回補層拔除 `generateSyntheticCandles`，查無日 K 時誠實回傳空陣列進入 `isDataPending` 空狀態；Card 20 拔除寫死 420 億與 4.2% 之假 ETF 模板，改接真實淨值與除權息日曆。
    2. **Dimensional Homomorphism Gate (量綱同態校驗閘門)**：徹底解決台股日 K 成交量為「股」而法人買賣超為「張」之 1,000 倍量綱失真，健康度、風險蛛網、AI 信心度、六維雷達與市場情緒 `institutionalNetRatio` 統一在除法分母正規化為張數；Card 11 健康度總分正負向極性校正，負向 `liquidityRisk` 反轉為 `100 - liquidityRisk` 正向安全度；Card 07 VWAP 成本帶正負乖離標籤顛倒修正；`requestGuardRef` 阻斷快速切換標的時之過期非同步競態覆蓋。
    3. **Lakehouse Full-Depth Pipeline & Personal HUD (湖倉深層流水線與持倉感知抬頭顯示器)**：打通 `/api/market/history/:symbol` 回傳借券賣出 (`sblBalance`)、融資日增減 (`marginBalanceChange`)、董監質押 (`pledge`)、ETF 折溢價 (`etfNav`)、除權息日曆 (`corporateActions`)；接通 `synthesizeMainForceVerdict` (MLP 主力語意)、外資/投信連買連賣天數、美股微觀量價 4 指標 (`usMicroMetrics`: RVOL, VWAP Bias, MFI, ATR) 與 10 日 OBV Sparkline；頂部整合個人持倉 HUD（均價 vs VWAP 乖離對比、庫存張數）與 7 步深度投研彈窗全量參數。
    4. **Obsidian Precision UI Architecture (曜石精密反 AI Slop 視覺體系)**：物理拔除 15 張卡片無作用 `<MoreVertical />` 裝飾按鈕；100% 根除系統 Emoji，全數替換為 `lucide-react` 向量圖示；統一曜石深邃底色 (`#0B0F19`) + `1px solid rgba(255,255,255,0.07)` 極細石墨邊框 + 等寬微標籤 (`01`~`21`)；首屏重構「戰術摘要帶」與 Zone 01~04 戰術章節，消滅底部遮擋，實現「0 滾動直達結論」。

- **Main Force War Room 4.1 Lakehouse Self-Healing, ETF Asset Polymorphism & Ergonomic Typography (主力戰情室 4.1 — 湖倉欄位級自癒、ETF 資產多型與零微字人體工學重構)**:
  - 核心模組：`scripts/market-sync/market-freshness-service.cjs`、`scripts/market-sync/ingest-macro-sentiment.cjs`、`scripts/market-sync/backfill-tw-history-web.cjs`、`scripts/market-sync/ingest-tw-tdcc.cjs`、`scripts/market-sync/ingest-tw-monthly-revenue.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`src/engine/aiForceDashboardEngine.ts`、`src/engine/marketCacheLoader.ts`、`src/components/aiForceDashboard/typographyFloor.ts`、`src/components/aiForceDashboard/*`。
  - 規格來源：Spec 0238 (v9.23.0) 與 ADR 0238，關聯 GitHub Issue #590。
  - 核心領域術語與架構革新：
    1. **Column-Level Lakehouse Completeness (湖倉欄位級完好度)**：單一交易日同步狀態不得僅以日 K 筆數判定，必須驗證日 K、法人、上市櫃資券 (`margin_balance`)、借券賣出 (`sbl_balance`)、當沖 (`day_trade_rate`)、每日估值 (`tw_valuation_daily`) 與 ETF 淨值 (`etf_daily_nav`) 7 大子平面覆蓋率，自動偵測並補齊半殘日。_Avoid_: Row-Count Only Freshness, Blind Day Skip
    2. **Asset-Aware Card Polymorphism (資產型態感知卡片多型)**：遍歷證交所 `all_etf.txt` 全投信分組 (`a1[0..N]`) 寫入 `etf_daily_nav`；針對 ETF 自動路由至淨值折溢價、規模 AUM、總費用率與近一年歷史配息反推殖利率管線，不依賴個股 `BWIBBU_d` 本益比表，並提供按需 10 週集保 / 12 月營收 / 歷史配息補齊。_Avoid_: Stock-Only Valuation Assumption
    3. **Ergonomic Typography Floor (戰情室人體工學字級底線)**：全戰情室 29 個元件強制執行最小字級 `12px (0.75rem)` 與 WCAG AA 次要對比色 `#94a3b8` (`>= 4.5:1`)，消除含 `<text>` SVG 之 `preserveAspectRatio="none"` 橫向拉伸變形，並將 Layer 6 擴展為 `minmax(440px, 1fr)` 雙欄矩陣。_Avoid_: Micro-Typography (<12px), Non-Uniform Text Stretching, Muddy Gray-on-Dark (#64748b)

- **Main Force War Room 5.0 Dual-Market First-Class Parity, Unified Market Capability Adapter & ARINC 661 Zero-Mock Gate (主力戰情室 5.0 — 台美雙市場一等公民對等架構、統一市場能力適配層與 ARINC 661 零造假閘門)**:
  - 核心模組：`scripts/market-sync/vite-market-middleware.cjs`、`scripts/market-sync/us-fundamentals-ingestion.cjs`、`scripts/market-sync/sec-edgar-proxy.cjs`、`scripts/market-sync/ingest-macro-sentiment.cjs`、`scripts/market-sync/ingest-tw-extended-chips.cjs`、`src/engine/assetClassifier.ts`、`src/engine/marketSettlementEngine.ts`、`src/engine/aiForceDashboardEngine.ts`、`src/engine/aiForcePromptAdapter.ts`、`src/components/aiForceDashboard/AiForceDashboardView.tsx`、`src/components/aiForceDashboard/TaskViewsSwitcher.tsx`、`src/components/aiForceDashboard/TaskPanels.tsx`、`src/components/aiForceDashboard/cards/*`。
  - 規格來源：Spec 0239 (v9.24.0) 與 [ADR 0239](file:///d:/APP/股票紀錄/docs/adr/0239-main-force-war-room-dual-market-first-class-parity-and-arinc661-zero-mock-architecture.md)，關聯 GitHub Issue #592。
  - 核心領域術語與架構革新：
    1. **Dual-Market First-Class Parity (台美雙市場一等公民對等架構)**：嚴格隔離 `twMacroData` 與 `usMacroData`（依 `market` 專屬寫入），美股不再受台股張數門檻或紅漲綠跌硬編碼限制；中介層支援點號代碼路由（如 `BRK.B`）與單例快取，並透過 `us_fundamentals_daily`（Yahoo `quoteSummary` Crumb 雙軌）與本地 SEC EDGAR 代理 (`/api/market/sec-edgar/companyfacts/:symbol` 動態 CIK) 零付費供應美股 13F、Short Float、10-Q/10-K 季營收與 ETF 指標。_Avoid_: Implicit Regex Market Guess, TW-Centric Hardcoding, Paid API Lock-In
    2. **Unified Market Capability Adapter (統一市場能力適配層)**：隔離台股（`張`、`T+2`、10% 漲跌幅、三大法人、130% 維持率）與美股（`股`、`T+1`、LULD 熔斷、SEC 13F / `usMicrostructure`、Reg T）制度差異，將美股微觀量價結構（MFI/OBV/RVOL/VWAP 乖離 + 13F/Short Float）與股數流動性門檻對等接入核心評分引擎，解除美股分數封頂與 `+0 張` 退化。_Avoid_: Hardcoded 50% Institutional Fallback, 1000x Lot/Share Mismatch
    3. **Canonical Asset Classification SSOT (權威資產型態單一分類來源)**：收斂全專案衝突之 ETF 判斷至 [src/engine/assetClassifier.ts](file:///d:/APP/股票紀錄/src/engine/assetClassifier.ts) 的 `resolveAssetClass` / `isCanonicalEtfSymbol`（優先信任 `symbols_meta.type`，移除 `富邦`/`國泰` 誤殺規則，精準區分金融個股 `2881` 與主動/債券/美股 ETF `00403A`/`VT`）。_Avoid_: Fragmented ETF Regexes, Financial Stock Misclassification
    4. **ARINC 661 Zero-Mock Loading & Pending Gate (零幻覺載入與待命硬閘門)**：全面清除預設報表與子引擎內殘留之靜態假數值（`-64張`、`2131`、`2400~1600`、`60k~0k`、`168.5%`、美股靜態 ETF 回退）；當歷史日 K `< 5` 根（`isDataPending = true`）或 `isLoading` 時，全區封鎖 Executive Verdict Strip、`TASK_2~5` 子頁籤與 `WarRoomPromptCard` 提示詞複製按鈕，阻斷假數據外洩與 `currentPrice=0` 誤觸停損警報。_Avoid_: Silent Mock Fallback, Hallucinated Prompt Export on Empty Data

- **Main Force War Room & Lakehouse Wave 1 Debt Consolidation & Architectural Fitness Guard (主力戰情室與湖倉同步中樞 Wave 1 技術債清償與防復發架構守門)**:
  - 核心模組：`scripts/market-sync/sync-thresholds.cjs`、`scripts/market-sync/sqlite-db-core.cjs`、`scripts/market-sync/market-sync-core.cjs`、`scripts/market-sync/on-demand-backfill-orchestrator.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`src/types/strategicPrompt.ts`、`src/engine/aiForcePromptAdapter.ts`、`src/constants/designTokens.ts`、`src/engine/aiForceMarketAssembly.ts`、`src/engine/aiForceDashboardEngine.ts`、`src/components/equityDeepDive/EquityDeepDiveModal.tsx`、`src/engine/architecturalFitnessGuard.test.ts`。
  - 規格來源：Spec 0240 (v9.24.1) 與 [ADR 0240](file:///d:/APP/股票紀錄/docs/adr/0240-war-room-lakehouse-wave1-debt-consolidation-and-fitness-guard.md)，關聯 GitHub Issue #594 / Debt 0060, 0061, 0062。
  - 核心領域術語與架構革新：
    1. **SSOT Single Source of Truth (單一事實來源收斂)**：建立 `sync-thresholds.cjs` 統一管理 7 維健康度門檻；`sqlite-db-core.cjs` 唯一宣告 `corporate_action_calendar` DDL；`market-sync-core.cjs` 統一美股別名正規化。_Avoid_: Magic Number Duplication, Divergent DDL
    2. **Native AbortController Cancellation Chain (原生非同步取消鏈)**：按需補齊競速於 300ms 逾時時立即發動 `abort()`，將 `AbortSignal` 深度透傳至 TDCC 集保、月營收與美股基本面抓取，徹底杜絕無效 I/O 滲漏。_Avoid_: Unaborted Background Fetches, Zombie Socket Leak
    3. **Zero-Mock TDCC Semantics & Sound Typing (集保大戶 Zero-Mock 語意與型別健全)**：放寬提示詞籌碼介面為 `number | null | undefined`，徹底根除 `as unknown as` 型別逃逸；`bigHolderRatioChange1000` 與 `bigHolderRatioChange400` 嚴格依原始級距各自獨立推導，無數據時誠實給予 `null`，絕不以 400 張冒充 1000 張。_Avoid_: Double Type Assertion, Metric Duplication Pretending
    4. **Directional Palette SSOT & Obsidian Tokens (方向色票與曜石主題集中化)**：集中提供 `resolveDirectionalPalette`（台股紅漲綠跌、美股綠漲紅跌）與 `OBSIDIAN_CARD_CONTAINER` Token，消滅戰情卡片內散落之硬編碼三元色票。_Avoid_: Hardcoded Palette Ternary in Cards
    5. **Architectural Fitness Guard (防復發架構適應度測試)**：以靜態 AST/內容掃描測試自動在 CI 攔截門檻魔術數字、重複建表 DDL、裸寫色票與雙重型別斷言。_Avoid_: Manual-Only Architectural Review

- **Wave 2 UI Monolith Decomposition & Full-Market TW ETF Dynamic AUM/Meta Lakehouse (Wave 2 UI 巨石元件解耦與台股全市場 ETF 動態 AUM/費率湖倉閉環)**:
  - 核心模組：`scripts/market-sync/sqlite-db-core.cjs`、`scripts/market-sync/ingest-macro-sentiment.cjs`、`scripts/market-sync/ingest-tw-etf-meta.cjs`、`scripts/market-sync/on-demand-backfill-orchestrator.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`src/engine/marketCacheLoader.ts`、`src/engine/aiForceDashboardEngine.ts`、`src/components/aiForceDashboard/cards/DynamicSignalsCard.tsx`、`src/components/aiForceDashboard/cards/dynamicSignals/*`、`src/components/analysis/AnalysisMetricView.tsx`、`src/components/analysis/sections/*`、`src/engine/architecturalFitnessGuard.test.ts`。
  - 規格來源：Spec 0241 (v9.25.0) 與 [ADR 0241](file:///d:/APP/股票紀錄/docs/adr/0241-wave2-ui-decomposition-and-etf-meta-lakehouse.md)，關聯 GitHub Issue #596 / Debt 0049, 0050, 0061 (`RESOLVED`)。
  - 核心領域術語與架構革新：
    1. **Zero-Scraper Derived ETF AUM & Primary Creation/Redemption Flow (零爬蟲衍生實時 ETF 規模與初級市場申贖流)**：直接從 TWSE `all_etf.txt` 既有欄位 `c`（已發行單位數）× `f`（淨值）除以 $10^8$ 計算全台灣 367 檔 ETF 實時 AUM 並同步留存 `d`（單日淨申贖單位差）於 `etf_daily_nav`，徹底取代失真達 -80%~+94% 之靜態寫死基準表。_Avoid_: Hardcoded Stale ETF AUM, Fragile HTML Scraper
    2. **TW Suffix-Safe ETF Meta & Zero-Mock Negative Cache (台股後綴保護 ETF 元數據與零造假負快取)**：`etf_meta` 表結合 TWSE OpenAPI `t187ap47_L` 與保留 `.TW`/`.TWO` 後綴之 Yahoo Crumb 按需費率自癒（30D TTL）；查無官方費率者寫入 `expense_source = 'UNAVAILABLE'` 並誠實顯示空態，絕不捏造費率或反覆重打外部 API。_Avoid_: Suffix-to-Hyphen Mangling (0050-TW), Synthetic Expense Ratio
    3. **Presentation Partitioning & Monolith Line-Ceiling Guard (純展示分區隔離與單體行數紅線守門)**：`DynamicSignalsCard.tsx`（<= 160 行）與 `AnalysisMetricView.tsx`（<= 220 行）拆解為零新依賴之純 Props 子模組，並於 `architecturalFitnessGuard.test.ts` 機械化鎖定行數上限。_Avoid_: Unbounded Monolithic Components, Context Over-Abstraction

- **TW Market Lakehouse TDCC & Dividend History, NAS Autonomous Scheduler & War Room Command Deck (台股全市場集保與配息歷史數據湖倉、每週自動更新閉環暨主力戰情室司令台重構)**:
  - 核心模組：`scripts/market-sync/ingest-tw-corporate-actions.cjs`、`scripts/market-sync/ingest-tw-tdcc.cjs`、`scripts/market-sync/on-demand-backfill-orchestrator.cjs`、`scripts/market-sync/weekly-lakehouse-sync.cjs`、`scripts/market-sync/nas-autonomous-scheduler.cjs`、`scripts/nas-server.cjs`、`src/engine/aiForceDashboardEngine.ts`、`src/engine/aiForceMarketAssembly.ts`、`src/components/aiForceDashboard/cards/MainForceVerdictCard.tsx`、`src/components/aiForceDashboard/cards/MonthlyRevenueCard.tsx`、`src/components/aiForceDashboard/cards/ValuationMetricsCard.tsx`、`src/components/aiForceDashboard/AiForceDashboardView.tsx`。
  - 規格來源：Spec 0242 (v9.26.0) 與 [ADR 0242](file:///d:/APP/股票紀錄/docs/adr/0242-tw-lakehouse-tdcc-dividend-history-and-war-room-command-deck.md)，關聯 GitHub Issue #598。
  - 核心領域術語與架構革新：
    1. **Dual-Official Full-Market 10-Year Dividend Archive (台股全市場 10 年雙官方歷年配息庫)**：結合 TWSE `TWT49U` 與 TPEx `exDailyQ` 官方年份批次結果表，自動正規化為 ISO `YYYY-MM-DD` 並以複合主鍵 `(symbol, action_type, ex_date)` 冪等入庫；解除前端 4 筆寫死截斷，全面展現跨年度半年配/年配 ETF 之真實殖利率歷史。_Avoid_: Stock-Only Dividend Scraper, 4-Quarter Hardcoded Slice
    2. **51-Week Official TDCC Ingestion & Non-Blocking Timeout Decoupling (51 週官方集保回溯與非阻塞逾時解耦)**：廢棄第三方付費端點，改接 TDCC 官方 `qryStock` 免費歷史端點並精確聚合 15 級股權分散矩陣；`runWithNonBlockingTimeout` 將 300ms 首屏回傳與 15s 背景補齊解耦，徹底終結背景寫庫被逾時誤殺。_Avoid_: Paid TDCC API Lock-In, Zombie Abort Race Condition
    3. **NAS 24/7 Autonomous Scheduler & Single-Container Lakehouse (NAS 無人值守排程器與單容器持久化湖倉)**：提供純 Node.js 22 零依賴生產伺服器 `scripts/nas-server.cjs`、自動偵測台北時間週六 10:00 與每日盤後之無頭排程器，搭配 `LAKEHOUSE_DB_PATH` Docker Volume 持久化掛載。_Avoid_: Heavy Express/Cron Dependency, Headed Browser Dependency for Periodic Updates
    4. **War Room Vertical Stack Command Deck & ETF Quant Range (戰情室司令台置頂垂直作戰甲板與 ETF 估值量化補全)**：Card 18 躍升為首屏置頂司令台，三欄改為垂直三層作戰甲板，大字體判讀；Card 21 注入 30 日折溢價波動區間與合理容忍帶警示條，徹底消除 160px 空白黑洞。_Avoid_: Bottom-Buried War Room Verdict, Micro-Typography in Critical Decision Cards, Empty ETF Valuation Blackhole

- **QNAP NAS 24/7 Production SSOT Hardening, SQLite WAL Graceful Shutdown & Dual-Tag Release (QNAP NAS 24/7 生產伺服器 SSOT 收斂、WAL 優雅關機與雙標籤發版)**:
  - 核心模組：`scripts/nas-server.cjs`、`scripts/market-sync/sqlite-db-core.cjs`、`scripts/market-sync/nas-autonomous-scheduler.cjs`、`Dockerfile`、`docker-compose.yml`、`docs/deployment/docker/*`、`docs/deployment/server/prod-server.cjs`、`docs/deployment/manuals/QNAP_NAS_DEPLOYMENT_GUIDE.md`。
  - 規格來源：Spec 0243 (v9.26.1) 與 [ADR 0243](file:///d:/APP/股票紀錄/docs/adr/0243-nas-production-ssot-hardening-and-docker-hub-release.md)，關聯 GitHub Issue #600。
  - 核心領域術語與架構革新：
    1. **Production Server SSOT & SSRF Redirect Guard (生產伺服器單一權威與 SSRF 重導向防禦)**：全專案生產入口收斂至零依賴 `scripts/nas-server.cjs`，補齊 `/api/fred`、`/api/twse-www`、`/api/twse`、`/api/tpex`、`/api/yahoo` 與 8 大主機白名單 `/api/proxy`（強制 `redirect: 'manual'` 阻斷 Open Redirect 繞過並完整透傳 POST body/`Content-Type` 與 CORS/`OPTIONS`）。_Avoid_: Split-Brain Prod Servers, Unchecked 3xx Redirect Proxy
    2. **POSIX WAL Graceful Shutdown (POSIX 優雅關機與 SQLite WAL 強制落盤)**：攔截 `SIGTERM`/`SIGINT` 並依序停排程器 ➔ 關閉 HTTP 並主動釋放 Keep-Alive (`closeIdleConnections`) ➔ 執行 `PRAGMA wal_checkpoint(TRUNCATE)` ➔ 安全關閉 SQLite，於 Docker 10s 寬限期內以 Exit Code `0` 乾淨退出。_Avoid_: SIGKILL Dirty WAL on ZFS, Hanging Keep-Alive Drain
    3. **Autonomous Rolling Backup & Backward-Compatible Mount (自治滾動快照與向後相容掛載)**：每日排程獨立隔離並去重宏觀數據同步（`FRED_API_KEY` 選配降級）；每週同步成功後以 `VACUUM INTO` 產出 `<base>.backup-YYYYMMDD.db` 並精確保留最新 2 份；根目錄 Multi-Stage `Dockerfile` 預設對齊 `/app/.scratch/market-cache`，100% 無痛承接 QNAP 既有 `/share/Container/stock-data` 掛載。_Avoid_: Hardcoded /data Volume Drift, Unbounded Backup Bloat

- **War Room Spatial Topology & 12-Period ETF Dividend Expansion (主力戰情室 Layer 6 / Card 20 / ZONE 04 空間拓撲與 12 期配息無滑軌契約)**:
  - 核心模組：`src/components/aiForceDashboard/AiForceDashboardView.tsx`、`src/components/aiForceDashboard/cards/MonthlyRevenueCard.tsx`、`src/components/aiForceDashboard/AiForceDashboardView.test.tsx`、`src/components/aiForceDashboard/cards/MonthlyRevenueCard.test.ts`。
  - 規格來源：Spec 0244 與 [ADR 0244](file:///d:/APP/股票紀錄/docs/adr/0244-war-room-layout-topology-and-etf-dividend-grid.md)，關聯 GitHub Issue #603。
  - 核心領域術語與架構革新：
    1. **Dual-Bound 2×2 Decision Matrix (雙界限 2×2 決策矩陣)**：Layer 6 採用 `repeat(auto-fit, minmax(min(100%, max(440px, calc(50% - 12px))), 1fr))` 單行 CSS 雙界限防溢位軌寬，於桌面與超寬螢幕硬鎖最大 2 欄消滅 3+1 孤兒列、窄螢幕與行動端自動退回單欄零水平溢出；卡片順序定錨為 `12 → 21 → 10·13 → 14`（先結論與估值、後情緒與信心）。_Avoid_: Unbounded Auto-Fit Orphan Row, Buried Dynamic Signal Card
    2. **12-Period Adaptive Dividend Overflow Guard (12 期配息免滑軌與月配溢位護欄)**：Card 20 ETF 配息區塊改採 `justifyContent: 'flex-start'` 回收上下留白；$\le 12$ 期（4×3）零滑軌完整攤平顯示，$> 12$ 期（如月配息 ETF）自動啟用 `maxHeight: '288px'` 與 `overflowY: 'auto'` 防止撐爆 Layer 4 整列高度。_Avoid_: Hardcoded 190px Scroll Trap, Unbounded Monthly Dividend Bloat
    3. **Asymmetric Flush-Bottom ZONE 04 Matrix (ZONE 04 非對稱等高雙欄矩陣)**：右欄移除 `16`/`17` 橫向並排子網格改為 `11 → 16 → 17` 全寬單欄直排；左欄 `15` 鎖定自然高度 (`flex: 0 0 auto`)，由內建均分進度條之 `09` 獨佔剩餘高度 (`flex: 1`) 上下拉高切齊右欄底緣。_Avoid_: Compressed Side-by-Side Gauges, Equal-Flex Dead Space in Compact Card

- **Viewport-Portaled Modal Shell, Card 01B Technical Resonance & Calendar-Anchored TDCC Gap Healing (全域視口彈窗原語、主 K 四維量價動能共鳴解碼卡暨台股 TDCC 斷層自癒)**:
  - 核心模組：`src/components/common/ModalShell.tsx`、`src/components/ExportDatabaseModal.tsx`、`src/engine/klineOscillatorEngine.ts`、`src/engine/technicalResonanceEngine.ts`、`src/components/aiForceDashboard/cards/TechnicalResonanceCard.tsx`、`src/components/aiForceDashboard/cards/KLineChartCard.tsx`、`src/components/aiForceDashboard/AiForceDashboardView.tsx`、`scripts/market-sync/ingest-tw-tdcc.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`scripts/market-sync/backfill-portfolio-series.cjs`、`src/engine/aiForceMarketAssembly.ts`、`src/components/aiForceDashboard/cards/TdccDistributionCard.tsx`。
  - 規格來源：Spec 0245 與 [ADR 0245](file:///d:/APP/股票紀錄/docs/adr/0245-portal-modal-kline-resonance-and-tdcc-gap-healing.md)，關聯 GitHub Issue #605 / Debt 0063。
  - 核心領域術語與架構革新：
    1. **Viewport-Portaled Modal Shell (全域視口傳送彈窗原語)**：以零依賴 `createPortal(..., document.body)` 統一封裝 `.modal-overlay` + `glass-card`、無障礙 `role="dialog" aria-modal="true"`、`Escape`/遮罩關閉、`closeLocked` 防誤關保護與背景捲動鎖定，徹底免疫深色毛玻璃父層 `backdrop-filter` 層疊上下文劫持，並於 CI 永久禁止未定義之 `.modal-backdrop`。_Avoid_: Document-Flow Modal Fallback, Undefined .modal-backdrop
    2. **Regime-Gated Technical Resonance & Intraday Zero-Volume Anchor (體制閘控四維量價動能共鳴與盤中零量定錨)**：單趟 $O(N)$ 計算 `KDJ (含 J=3K-2D)`、`MACD`、`RSI(6/14)`，並以 `resolveVolumeAnchorCandles` 隔離盤中未結算 `volume = 0` 參考價避免假性量縮；Card 01B 置於 ZONE 01 主 K 線圖正下方原地升級 `executive-verdict-strip`，整合 ADX 體制權重、衝突裁決、250D 10 日歷史勝率並與主圖時框／副圖全雙向聯動。_Avoid_: Indicator Soup Without Regime Gate, Intraday Zero-Volume Contamination, O(N^2) Timeframe Recalculation
    3. **Calendar-Anchored TDCC Gap Healing & 10-Lot Retail SSOT (日曆定錨集保差集自癒與 10 張散戶單一口徑)**：官方 `qryStock` 解析改以第 2 欄文字語意辨識「合計」（`16/17` 雙通吃）並加 1~15 級保底，全鏈路 `under10Ratio` 嚴格收斂為級距 `1~3`（1~10 張）；以 `hasTdccSeriesGap` 驅動官方日曆差集重播與逐週即時 Upsert 抗超時中斷；前端改採真實 `28 ± 7` 天日曆窗計算大戶變動並以虛線段誠實標記 `> 11` 天斷層。_Avoid_: Hardcoded Level-17 Total Row, Array-Index 4-Week Subtraction, 20-Lot Mislabeled as 10-Lot

- **Lakehouse Sync SSOT Convergence, NAS Per-Lane Autonomous Watermarks & Card 01 Intraday OHLCV Stitch (外部資料更新中樞收斂、NAS 分軌水位線自治排程、靜態快取退役暨 Card 01 盤中實量縫合)**:
  - 核心模組：`scripts/market-sync/lakehouse-sync-coordinator.cjs`、`scripts/market-sync/sync-thresholds.cjs`、`scripts/market-sync/market-freshness-service.cjs`、`scripts/market-sync/nas-autonomous-scheduler.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`scripts/market-sync/backfill-tw-history-web.cjs`、`scripts/market-sync/backfill-full-market-history.cjs`、`scripts/market-sync/sync-tw-market.cjs`、`scripts/market-sync/sync-us-market.cjs`、`scripts/market-sync/weekly-lakehouse-sync.cjs`、`scripts/market-sync/market-sync-core.cjs`、`scripts/nas-server.cjs`、`Dockerfile`、`src/data/market-holidays.json`、`src/engine/marketSettlementEngine.ts`、`src/engine/priceFetcher.ts`、`src/engine/aiForceDashboardEngine.ts`、`src/hooks/useMarketCatchupSync.ts`、`src/components/MarketSyncStatusBadge.tsx`、`src/components/MarketScheduleHubSection.tsx`、`src/App.tsx`。
  - 規格來源：Spec 0246 (v9.28.0) 與 [ADR 0246](file:///d:/APP/股票紀錄/docs/adr/0246-lakehouse-sync-ssot-convergence.md)，關聯 GitHub Issue #607。
  - 核心領域術語與架構革新：
    1. **Gap-Set Lakehouse Reconciliation (缺口集合湖倉調諧)**：廢除僅觸發當日空跑的缺口盲視同步，收斂至單一協調中樞 `lakehouse-sync-coordinator.cjs` 與同行程 token-safe 全域互斥鎖 `withGlobalSyncLock`，將近 30 個日曆日內「完全缺失交易日」與「主副表半殘日」合併升冪重播，搭配台股兩階段盤後容錯收斂（Phase 1 價量 $\ge 14:40$、Phase 2 完整籌碼 $\ge 16:30$）與每軌每日 4 次冷卻重試配額。_Avoid_: Gap-Blind Single-Day Catchup, Unbounded Retry Loop, Split-Lock Sync Race
    2. **Per-Lane Watermark Convergence (分軌水位線收斂)**：NAS 自治排程器廢除跨市場共用單日鎖，將 `twDaily`、`usDaily`、`macro`、`weekly` 四條軌道解耦為獨立水位線狀態機，澈底消除週二至週五美股清晨結算鎖死台股午後盤後同步之餓死缺陷，並於 `/healthz` 完整暴露四軌狀態與協調器遙測。_Avoid_: Shared Cross-Market Daily Lock, Morning US Starving Afternoon TW
    3. **SQLite-Only Sync Telemetry SSOT (SQLite 單一同步遙測事實來源)**：採 Expand–Contract 退役靜態 JSON 市場快取，由 `/api/market/sync-status` 統一供應 SQLite 分軌結算日、缺口數、重試配額與每週維護遙測；移除 `App.tsx` 開機靜態下載與 IndexedDB 250 日歷史單根覆寫，改掛載支援追趕自動輪詢之 `useMarketCatchupSync`；取消 `nas-server.cjs` 對 `.json` 之 `immutable` 標頭，並於 `architecturalFitnessGuard.test.ts` 不變量 7 永久封鎖靜態快取回流。_Avoid_: Static JSON Cache Split-Brain, Immutable JSON Cache Header, Single-Candle IndexedDB Overwrite

- **System Immunity Wave 0 Hardening, Unified SSRF Guard & Full-Stack CI Gate (系統免疫強化 Wave 0 — 統一 SSRF 守衛、鎖內逾時防死鎖、快照深度脫敏與全端 CI 免疫閘門)**:
  - 核心模組：`scripts/market-sync/ssrf-origin-guard.cjs`、`scripts/market-sync/market-sync-core.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`scripts/nas-server.cjs`、`scripts/market-sync/ingest-tw-tdcc.cjs`、`scripts/market-sync/ingest-tw-monthly-revenue.cjs`、`scripts/market-sync/ingest-tw-corporate-actions.cjs`、`scripts/market-sync/ingest-tw-etf-meta.cjs`、`scripts/market-sync/ingest-macro-sentiment.cjs`、`scripts/market-sync/ingest-tw-pledge.cjs`、`scripts/market-sync/tag-tw-stock-status.cjs`、`scripts/market-sync/us-fundamentals-ingestion.cjs`、`scripts/market-sync/sec-edgar-proxy.cjs`、`scripts/run-backend-tests.cjs`、`scripts/pre-push-guard.cjs`、`.github/workflows/ci.yml`、`vite.config.ts`、`docs/deployment/docker/Dockerfile`、`src/utils/db.ts`、`src/engine/csvSanitizer.ts`、`src/utils/storage.ts`、`src/engine/marketCacheLoader.ts`、`src/engine/historicalOhlcvBackfill.ts`、`src/constants/designTokens.ts`、`src/engine/architecturalFitnessGuard.test.ts`。
  - 規格來源：Spec 0247 與 [ADR 0247](file:///d:/APP/股票紀錄/docs/adr/0247-system-immunity-wave0-security-timeout-ci-hardening.md)，關聯 GitHub Issue `#609`。
  - 核心領域術語與架構革新：
    1. **Unified SSRF Origin Guard (統一 SSRF 來源安全守衛)**：以單一 `ssrf-origin-guard.cjs` 收斂 NAS `/api/proxy` 與中介層 `POST /api/market/probe-key` 之出站檢查，強制 HTTPS-only（限預設 443 埠）、9 大官方金融白名單、私網/非標準數值 IPv4/IPv6/尾點域名/Loopback/Cloud Metadata/憑證嵌入阻斷與 `redirect: 'manual'` 3xx 攔截 (`403`)，並對 NAS 代理施加 1 MB 請求體硬上限 (`413`)、20 MB 回應體防 OOM 上限 (`502`) 與 15 秒上游逾時 (`504`)。_Avoid_: Unchecked Probe Relay, HTTP Downgrade Proxy, Unbounded Body Buffering
    2. **Deadlock-Free Lock-Scoped Fetch (無死鎖鎖內逾時抓取)**：透過 `market-sync-core.cjs` 之 `fetchWithTimeout`（Node 22 原生 `AbortSignal.timeout` + `AbortSignal.any` 涵蓋標頭與回應體全程）覆蓋全部 9 條全域鎖內採集管線零裸抓取，並統一 `us-fundamentals-ingestion.cjs` 之 `fetchImpl`/`fetchFn` 鍵名，確保上游 TCP 半開絕不卡死 `withGlobalSyncLock`。_Avoid_: Bare Timeout-less Fetch Inside Global Lock, Mismatched Fetch Option Keys
    3. **Full-Stack CI Immunity Gate (全端 CI 免疫閘門)**：以 `scripts/run-backend-tests.cjs` 納管全數後端同步測試至 CI 與 Pre-push Guard（確保 Node CLI 非同步測試皆經順序 `await`），於 CI 補齊 `npm run build` 與 `npm run lint:docs`，關閉 Vitest `dangerouslyIgnoreUnhandledErrors`，同步將 `architecturalFitnessGuard.test.ts` 擴充至 10 條不可繞過不變量並以 `redactApiKeysMap` SSOT 深度清洗快照明文金鑰與清除硬編碼個人交易。_Avoid_: Orphan Backend Tests, Ignored Unhandled Rejections, Unredacted Snapshot API Keys

- **Lakehouse Date-First Indexing, Persistent Scheduler Lane Ledger & Tri-Lane Watermark Guard (湖倉高頻表日期索引、持久化單一排程帳本與三軌水位線防禦)**:
  - 核心模組：`scripts/market-sync/sqlite-db-core.cjs`、`scripts/market-sync/lakehouse-sync-coordinator.cjs`、`scripts/market-sync/nas-autonomous-scheduler.cjs`、`scripts/market-sync/sync-thresholds.cjs`、`scripts/market-sync/ingest-macro-sentiment.cjs`、`scripts/market-sync/weekly-lakehouse-sync.cjs`、`scripts/market-sync/sync-us-market.cjs`、`scripts/market-sync/audit-verifier.cjs`、`scripts/market-sync/ingest-tw-quotes.cjs`。
  - 規格來源：Spec 0248 與 [ADR 0248](file:///d:/APP/股票紀錄/docs/adr/0248-lakehouse-index-scheduler-ledger-and-watermark-guard.md)，關聯 GitHub Issue `#611`（清償 Debt 0065 & Debt 0066）。
  - 核心領域術語與架構革新：
    1. **SQLite Date-First Index Convergence (高頻表日期首欄索引收斂)**：為集保分佈、月營收、每日估值與 ETF 每日淨值四大高頻表補齊日期／年月首欄索引，確保健康檢查與新鮮度探針於 `EXPLAIN QUERY PLAN` 達成零全表 `SCAN`。_Avoid_: Full-Table Healthz Scan, Symbol-Only Index on Date Probes
    2. **Persistent Scheduler Lane Ledger SSOT (持久化單一排程帳本)**：以 SQLite `scheduler_lane_state` 單表統一保存五個配額／軌道鍵值（`twDaily`、`twPhase1`、`usDaily`、`macro`、`weekly`）之水位線、當日重試計數、冷卻時間戳與狀態，由協調中樞單一讀寫並供排程器唯讀查詢，徹底消滅記憶體雙重帳本、手動回扣與容器重啟暴衝迴圈。_Avoid_: Duplicated In-Memory Retry Ledger, Manual Retry Decrement Compensation, OOM Restart Quota Reset
    3. **Tri-Lane Watermark Poisoning Guard (三軌假性成功水位線防禦)**：針對宏觀（台北日期定錨＋至少 1 項有限數值）、每週維護（顯式失敗或無快取標記之 0 筆入庫禁止推進與備份）與美股日線（有效完成率 $\ge 0.8$）三條軌道設立硬性成功閘門，徹底阻斷殘缺或全空回傳毒化排程水位線。_Avoid_: All-Null Macro Watermark Advance, Silent Zero-Row Weekly Backup, Single-Symbol US Success False Positive

- **Quant Indicator & Friction SSOT, Four-State Resonance Triage & TTM Cashflow Hierarchy (量化指標與稅費 SSOT 收斂、共鳴引擎四態檢傷解耦與 TTM 動態現金流學習)**:
  - 核心模組：`src/engine/klineOscillatorEngine.ts`、`src/engine/omniIndicatorEngine.ts`、`src/engine/technicalResonanceEngine.ts`、`src/engine/rebalancingEngine.ts`、`src/engine/projectedCashflowEngine.ts`、`src/engine/dividendAggregator.ts`、`src/engine/aiForceMarketAssembly.ts`、`src/components/aiForceDashboard/cards/KLineChartCard.tsx`、`src/components/aiForceDashboard/cards/TechnicalResonanceCard.tsx`、`src/components/aiForceDashboard/cards/TdccDistributionCard.tsx`、`src/components/DividendLogView.tsx`、`scripts/market-sync/on-demand-backfill-orchestrator.cjs`。
  - 規格來源：Spec 0249 與 [ADR 0249](file:///d:/APP/股票紀錄/docs/adr/0249-quant-indicator-ssot-resonance-hardening-and-ttm-cashflow.md)，關聯 GitHub Issue `#613`（清償 Debt 0067、Debt 0064 & Debt 0051）。
  - 核心領域術語與架構革新：
    1. **Oscillator Single Source of Truth (擺盪指標單一事實來源)**：確立單趟 $O(N)$ `klineOscillatorEngine.ts`（含共用 `createWilderRsiStepper`）為全站 KDJ（含 $J=3K-2D$）、MACD 與 Wilder RSI(14/6) 之唯一事實來源，Card 01 主圖於日／週／月 K 全時框一致採用並使 Card 01 vs 01B 偏差達成 $\Delta = 0.00$，且全平盤無漲跌 RSI 一律回傳 `50`。_Avoid_: Daily-Timeframe Oscillator Bypass, Flatline RSI 100, Inline J Fallback Math
    2. **Four-State Resonance Triage (四維共鳴四態檢傷裁決)**：將 `buildTechnicalResonance` 解耦為四獨立支柱純函式與 `arbitrateResonanceSummary`，盤中零量全四維統一退回前收定錨、KDJ 顯式交叉優先於鈍化、獨立計數 `warnCount`（四態恆和為 4）、`VOLATILITY_SQUEEZE` 賦予獨立權重矩陣 (`VOL 1.4 / MACD 1.2 / KDJ 0.7 / RSI 0.7`)，並補齊空頭 `!hasConflict` 降級與 `WARN` 失效防線方向校準。_Avoid_: Warn Count Evaporation into Neutral, Dulling Shadowing Crossovers, Reversed Warn Invalidation Rule
    3. **TTM Cashflow Projection Hierarchy (TTM 真實配息三層投影階梯)**：重構未來 12 個月現金流解析為嚴格四階（`customPayoutRates` > `TTM 真實每股配息與慣性月份` > `DEFAULT_DIVIDEND_PROFILES` > `0`），全面廢除 `4.5%` 假殖利率猜測，並擴展湖倉按需同步在席美股近 2 年真實現金股利至 `corporate_action_calendar`（受因果屏障保護）。_Avoid_: Static Profile Overriding TTM, Fake 4.5% US Yield Inflation, Unbounded Future Dividend Leakage

- **Settings Control Plane Reorg, Backup Storage Registry & Obsidian Dark Cockpit (設定中心全域重組、全站備份白名單註冊表、NAS Vault 單腦收斂與暗艙控制平面)**:
  - 核心模組：`src/utils/backupStorageRegistry.ts`、`src/styles/settings.css`、`src/components/SettingsWorkspace.tsx`、`src/components/settings/BrokersFrictionTab.tsx`、`src/components/settings/DataVaultTab.tsx`、`src/components/settings/ConfirmActionModal.tsx`、`src/components/UnifiedApiKeyManager.tsx`、`src/components/ApiKeyProviderCard.tsx`、`src/components/MarketScheduleHubSection.tsx`、`src/engine/apiKeyHealthProbe.ts`、`src/engine/stockNameResolver.ts`、`src/engine/stockDictionarySync.ts`、`scripts/market-sync/vault-db-core.cjs`、`scripts/market-sync/vault-proxy-mesh.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`scripts/market-sync/lakehouse-sync-coordinator.cjs`、`scripts/market-sync/backfill-full-market-history.cjs`。
  - 規格來源：Spec 0252 與 [ADR 0252](file:///d:/APP/股票紀錄/docs/adr/0252-settings-control-plane-reorg-and-obsidian-cockpit.md)，關聯 GitHub Issue `#619`。
  - 核心領域術語與架構革新：
    1. **Backup Storage Registry (全站備份白名單註冊表)**：集中宣告並納管全部 13 個 IndexedDB 儲存區與 24 個高價值使用者 `localStorage` 設定鍵（含脫敏分級與離線加密金鑰），升級至向下相容之 `schemaVersion: '2.1.0'`，配合 `dbReplaceStoreAtomic` 與 `localStorage` 鏡像同步清空／寫回，徹底消除 `shares === 0` 交易靜默丟失、空集合還原殭屍復活與 `priceMetadata` 錯置。_Avoid_: Ad-Hoc Key Backup List, Silent Zero-Share Drop, Zombie LocalStorage Resurrection
    2. **Obsidian Dark Cockpit Control Plane (暗艙四域控制平面)**：以零外部依賴語意樣式表（`settings.css`、90-8-2 色票紀律、48px 健康摘要條與 220px 左軌固定導覽 / $\le 900\text{px}$ 橫向膠囊）收斂設定中心為 `brokers` / `credentials` / `lakehouse` / `vault` 四大職責分頁，廢除 3 顆重複 Header 彈窗與 492 行 `ApiKeyPoolManager` 死碼，100% 移除設定區裸原生 `alert()`/`confirm()` 改採 `ModalShell` (`ConfirmActionModal`) 與 0 功能性 Emoji。_Avoid_: Vertical Waterfall Settings Page, Duplicate Header Modals, Raw Alert/Confirm Dialogs
    3. **Single-Brain Vault Authority & Honest Health Probe (單腦金鑰庫主權與誠實測活探針)**：NAS 模式下所有金鑰寫入、啟用／停用切換（`PATCH /api/vault/keys/:id`）、刪除與測活皆以 `vault.db` 為唯一真相，失敗絕不靜默落盤本地池，已遮罩字串（`•` 前綴）不再二次遮罩；前後端測活強制檢驗 HTTP 4xx/5xx 與 HTTP 200 業務錯誤 JSON（FMP 升級 `/stable/`），介面收斂為 5 個真實活躍供應商並剔除 4 幽靈供應商與孤兒代理。_Avoid_: Split-Brain Vault Sync, Double-Masked Key String, False-Green Health Probe
    4. **User Custom Stock Dictionary Isolation (使用者自訂股名物理隔離)**：將官方台股同步快取（`stock_official_sync_cache_v1`）與使用者自訂股名（`USER_CUSTOM`，`stock_custom_dictionary_v1`）物理分離，掛載時非同步等待 `loadFullStockDictionary()` 消除冷啟動 0 檔假象，官方同步與重設快取均永不覆寫或刪除自訂股名，並獨立計數興櫃 (`esbCount`)。_Avoid_: Single-Bucket Dictionary Overwrite, Cold-Start Zero-Count Illusion

- **V10 Noir Keynote Single-Rail Carbon Shell & Zero-Debt Token Ratchet (V10 炭黑單軌外殼、頂部四域設定膠囊與全站視覺棘輪鎖零)**:
  - 核心模組：`src/index.css`、`src/styles/noir-shell.css`、`src/styles/settings.css`、`src/constants/designTokens.ts`、`src/components/shell/CarbonAppShell.tsx`、`src/components/shell/CommandPaletteModal.tsx`、`src/components/shell/actionSurfaceLedger.ts`、`src/components/shell/shellPreferences.ts`、`src/components/shell/noirSurfaceAuditTestHelper.ts`、`src/components/SettingsWorkspace.tsx`、`src/engine/architecturalFitnessGuard.test.ts`、`src/App.tsx`。
  - 規格來源：Spec 0253 與 [ADR 0253](file:///d:/APP/股票紀錄/docs/adr/0253-v10-noir-keynote-shell-and-token-ratchet.md)，關聯 GitHub Issues `#621`–`#633`（清償 Debt 0070）。
  - 核心領域術語與架構革新：
    1. **Noir Keynote Carbon Ladder & WCAG AA Convergence (三階炭黑階梯與對比度收斂)**：確立 `--bg-primary: #09090b`、`--bg-secondary / --bg-card: #111114`、`--bg-card-hover / --bg-elevated: #18181b` 與 `--accent-primary: #ff7a1a` 為全站單一事實來源，校正 `--text-muted: #82828b`（對 `#111114` 對比度 `4.88:1` 達 WCAG AA），統一漲跌極性主紅為 `#f43f5e`，並經三波段 Expand–Contract 將全站 `backdrop-filter`、硬編碼暗藍底色與 `<12px` 微字全數清零。_Avoid_: Inline Slate Hardcoding, Low-Contrast Muted Gray, GPU Backdrop Blur Sprawl
    2. **CarbonAppShell 18-Action Three-Tier Ledger & Single-Rail Governance (`CarbonAppShell` 18 項動作三層映射與單軌治理)**：透過 `actionSurfaceLedger.ts` 將 14 個工作區歸納為 4 大作戰群組（4+5+4+1）並將原 18 項頂部控制無損映射至 48px 頂部遙測條、左軌底部狀態列與 `⋯` 作業選單；`1024px–1366px` 自動折疊外軌為 `60px`（本機裝置視口偏好，排除於 `BackupStorageRegistry`），`S14` 設定中心於 `settings.css` 永久收斂為頂部橫向四域膠囊（無雙側欄碰撞、無 `--cockpit-*` 冗餘別名）；V9 舊外殼 (`Header.tsx`、`WorkspaceTabs.tsx`、`?shell=v9`) 已於 Wave 3b (`#633`) 物理刪除。_Avoid_: Dual Left-Rail Collision, Evaporated Header Controls, Post-Migration Dual-Shell Debt
    3. **Zero-Dep Command Palette (`Zero-Dep Cmd/Ctrl+K` 零依賴指令面板)**：複用 `ModalShell`（`layer="nested"`）實作即時模糊檢索 14 工作區、4 設定子域、全域動作（含跨工作區 `isPrivacyMasked` 切換）與持倉標的直達戰情室／個股財報，僅綁定帶修飾鍵之 `Cmd/Ctrl + K` 並在 `closeLocked` 鎖定彈窗下避讓焦點。_Avoid_: Bare Single-Key Hotkeys, External Cmdk Dependency, Unmasked Privacy Trap
    4. **Visual Token Ratchet & Fitness Guard Invariants 24–29 (視覺債務單調遞減棘輪與架構不變量 24–29)**：於 `architecturalFitnessGuard.test.ts` 將模糊合成數（71→0）、硬編碼暗藍底色（612→0）、非測試 TSX 微字（468→0）鎖死為 `0`，禁止外部 Tailwind／Material Symbols CDN（不變量 26）並永久守衛 V9 外殼刪除與設定中心單軌收斂（不變量 29）；Wave 1–3 共用靜態掃描器收斂至 `noirSurfaceAuditTestHelper.ts`。_Avoid_: Ratchet Regression, Divergent Wave Test Scanners, External CDN Leakage

- **Orthogonal War Room Cockpit & TDCC Gap Self-Healing Contract (主力戰情室正交作戰座艙收斂與 TDCC 集保斷層自癒契約)**:
  - 核心模組：`scripts/market-sync/market-freshness-service.cjs`、`scripts/market-sync/ingest-tw-tdcc.cjs`、`scripts/market-sync/backfill-portfolio-series.cjs`、`scripts/market-sync/on-demand-backfill-orchestrator.cjs`、`scripts/market-sync/vite-market-middleware.cjs`、`scripts/market-sync/weekly-lakehouse-sync.cjs`、`scripts/market-sync/nas-autonomous-scheduler.cjs`、`src/engine/aiForceMarketAssembly.ts`、`src/engine/marketCacheLoader.ts`、`src/components/aiForceDashboard/AiForceDashboardView.tsx`、`src/components/aiForceDashboard/HeaderMarketBar.tsx`、`src/components/aiForceDashboard/TaskViewsSwitcher.tsx`、`src/components/aiForceDashboard/TaskPanels.tsx`、`src/components/aiForceDashboard/cards/MainForceVerdictCard.tsx`、`src/components/aiForceDashboard/cards/InstitutionalChipsDeckCard.tsx`、`src/components/aiForceDashboard/cards/TdccDistributionCard.tsx`、`src/components/aiForceDashboard/cards/DualRadarHealthCard.tsx`、`src/components/aiForceDashboard/cards/MomentumDayTradeCard.tsx`。
  - 規格來源：Spec 0254 與 [ADR 0254](file:///d:/APP/股票紀錄/docs/adr/0254-orthogonal-war-room-cockpit-and-tdcc-gap-self-healing.md)，關聯 GitHub Issue `#643` / PR `#644`（剩餘舊子卡收斂登錄於 [Debt 0071](file:///d:/APP/股票紀錄/docs/debts/0071-war-room-legacy-subcards-noir-tokens-and-header-bar-cleanup.md)）。
  - 核心領域術語與架構革新：
    1. **TDCC Gap Self-Healing Contract (TDCC 集保斷層三層自癒契約)**：以 `detectTdccGapWeeks` 偵測近 12 週覆蓋檔數 `< 500` 之結構性漏週並透過 `tdcc.gapWeeks` 串接 `weekly-lakehouse-sync`、追趕同步與 NAS 排程觸發 `backfillPortfolioSeries`（連續 3 次 `403/429` 熔斷＋FinMind `FINMIND_TOKEN || FINMIND_API_KEY` 相容＋限流標記）；單檔提供受 `In-Flight Guard` 與 `AbortController` 保護之 `POST /api/market/tdcc-backfill/:symbol`；前端以 `startEnrichmentPolling`（`15.5s` 退避輪詢＋`SymbolRequestGuard` 防競態）與 `detectMissingTdccWeekDates` 誠實標記缺週並提供手動補齊鈕，絕不線性內插假數據。_Avoid_: Linear Interpolation Mock, Unthrottled Full-Market Scraping, Stale 4.5s Poll Cutoff
    2. **Orthogonal War Room Cockpit (正交作戰座艙 `22 → 10` 模組、`5 → 3` 頁籤收斂)**：在不變更 `aiForceDashboardEngine` 計分公式的前提下，於視圖層重組為 `ZONE 01`（`M1` 主力總判 HUD ＋ `M2` 主 K 線共鳴中樞）、`ZONE 02`（`M3` 法人籌碼戦區、`M4` TDCC 自癒趨勢、`M5` 量價熱區、`M6` VWAP 成本）、`ZONE 03`（`M7` 月營收、`M8` 估值矩陣、`M9` 雙雷達健康表、`M10` 多空動能×隔日沖風控）及預設收合之 `ZONE 04` 抽屜（`06 預測路徑` + `WarRoomPromptCard`），並將頁籤收斂為 3 頁籤、於 `RawDataView` 新增 TDCC 週頻原始稽核表。_Avoid_: Duplicate Bull/Bear Gauges, Redundant Oscillator Tabs, Scoring Engine Drift







