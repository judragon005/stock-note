# Spec 0254: 主力戰情室正交作戰座艙重構與 TDCC 集保斷層自癒契約（Noir Keynote V10 視覺統一）

## Problem Statement

主力戰情室（`AiForceDashboardView`）與 TDCC 集保管線在歷經多代功能疊加後，出現兩大核心結構痛點：

1. **TDCC 集保斷層「後端已補、前端停滯」與全市場漏週盲區**：
   - TDCC 官方 OpenData (`id=1-5`) 僅提供最新單週快照；一旦週五盤後排程漏跑（實測湖倉 `2026-12-04` 全市場僅 `27` 檔，前週 `11-27` 與次週 `12-11` 皆約 `2,338` 檔），全市場逾 `2,300` 檔即出現 `14` 天斷層（`> TDCC_GAP_THRESHOLD_DAYS = 11`）。
   - 新鮮度檢查僅判定 `MAX(date) < tdccAnchor`，只要 `12-11` 入庫即永久判定新鮮，系統不會主動修補前週缺口。
   - 單檔按需補齊雖已串接免費官方 `qryStock`（上限 `15s` 背景執行），但前端輪詢僅 `4.5s`（`3 × 1.5s`）即靜默放棄，且卡片無補齊中狀態、缺週日期提示與手動觸發補齊按鈕，導致使用者即便在資料庫已寫入後仍卡在舊斷層畫面。
   - FinMind 備援路徑讀取環境變數 `FINMIND_TOKEN`，與專案其餘管線之 `FINMIND_API_KEY` 不一致。
2. **主力戰情室認知過載、同質分數卡重複與 Noir Keynote V10 表面未收斂**：
   - 綜合分析頁累積高達 `22` 塊卡片與 `5` 個頁籤（垂直高度逾 `3,500px`），其中 `8` 張卡片重複表述同一組多空分數／方向結論（`02`, `03`, `10`, `11`, `12`, `13`, `16`, `17`, `18`），而 `Task 3 (KD+MA)` 與 `Task 4 (MACD)` 頁籤與主 K 線內建副圖切換及共鳴解碼卡 `100%` 重疊。
   - 頂部行情列與匯出列佔據雙層首屏高度，4 顆常亮靜態系統燈號形成視覺噪音，外聯 AI 戰情提示詞中樞被埋於頁面最底端。
   - 戰情室多處元件仍殘留偏藍底色（如 `#0B101B`）、非標準邊框與靜音灰對比色，尚未 100% 對齊 [DESIGN.md](../design-v10/DESIGN.md) 之 `Noir Keynote Carbon Ladder` 視覺憲法。

---

## Solution

執行 **Spec 0254：主力戰情室正交作戰座艙（Orthogonal War Room Cockpit）重構與 TDCC 集保斷層自癒契約（TDCC Gap Self-Healing Contract）**，在不遺失任何既有量化指標與 Zero-Mock 鐵律的前提下，同步完成資料自癒與介面正交收斂：

1. **TDCC 斷層自癒三層閉環**：
   - **前端狀態感知輪詢與熱重繪**：將 `enrichmentPending` 輪詢時窗拉齊至覆蓋後端 `15s` 背景上限（動態退避至完成或 `15s`），寫庫後自動無感熱重繪消除虛線；並於 TDCC 卡片提供缺漏週次日期標註、補齊中微狀態與「立即補齊」手動觸發鈕（呼叫專屬單檔補齊端點，受 `In-Flight Guard` 與冷卻保護）。
   - **持倉／自選股漏週自動批次自癒**：湖倉新鮮度檢查新增「近 12 週覆蓋率斷崖偵測」（單週筆數 `< 500` 視為漏週）；週同步或手動觸發補漏時，複用既有持股補齊管線對持倉與自選標的批次補齊（不對全市場 2,300 檔暴力爬蟲，並設連續 `≥ 3` 次 403/429 熔斷回退）。
   - **環境變數一致性修復**：FinMind 備援同時相容 `FINMIND_TOKEN || FINMIND_API_KEY`。
2. **主力戰情室正交作戰座艙（`22 → 10` 模組、`5 → 3` 頁籤）**：
   - **單列整合指揮列 (Top Bar)**：將原本雙層頂部列收斂為單列，整合標的搜尋、快選膠囊、動態處置／注意警燈、即時報價與個人成本／VWAP 差值、湖倉新鮮度膠囊、一鍵「戰情 Prompt」快捷鈕、「7 步深度投研」入口與「匯出 ▾」下拉選單。
   - **3 大正交頁籤**：收斂為「`1. 綜合戰情座艙`」、「`2. 風控與壓力測試`」、「`3. 原始數據與稽核`（新增 TDCC 週頻原始明細表）」；淘汰與主圖副圖重複之 `KD+MA` 與 `MACD` 獨立頁籤。
   - **4 大正交戰區（`M1`–`M10` + 進階折疊抽屜）**：
     - `ZONE 01 // 行動指令與價格結構`：`M1 主力總判司令台 HUD`（吸收原 `18` + `02` XAI/支撐壓力 + `12` 戰術 + `14` 信心分數可展開明細）+ `M2 主 K 線與技術共鳴中樞`（原 `01` + `1B`）。
     - `ZONE 02 // 籌碼大數據與成本結構 (2×2)`：`M3 法人行為與籌碼異動戰區`（原 `08` + `15` 頂帶摘要）、`M4 TDCC 集保自癒趨勢 / 美股 13F`（原 `19` 升級）、`M5 籌碼熱區 POC`（原 `04`）、`M6 主力 VWAP 成本結構`（原 `07`）。
     - `ZONE 03 // 基本面估值與量化體質 (2×2)`：`M7 月營收動能 / ETF 折溢價`（原 `20`）、`M8 估值與殖利率量化矩陣`（原 `21`）、`M9 體質 × 風控 雙雷達與健康表`（原 `03` + `05` + `11` 內切對照）、`M10 多空動能情緒 × 隔日沖風控`（原 `10`+`13`+`16`+`17` 四合一 + `09`）。
     - `ZONE 04 // 進階折疊抽屜`：預設收合承載 `06 AI 預測路徑圖 (Forecast Cone)` 與 `WarRoomPromptCard`（可由 Top Bar 一鍵展開或複製）。
3. **100% 遵循 `Noir Keynote V10` (`DESIGN.md`) 視覺憲法**：
   - 全模組統一採用純中性炭黑三階梯（`#09090b` / `#111114` / `#18181b`）、`1px solid rgba(255,255,255,0.08)` 與 `inset 0 1px 0 rgba(255,255,255,0.05)` 頂光。
   - 徹底清零藍偏底色（如 `#0B101B`）、`backdrop-filter` 模糊、紫藍背景光暈與功能性 Emoji。
   - 文字階梯嚴格對齊 `#fafafa` / `#a1a1aa` / `#82828b`（WCAG AA `≥ 4.61:1`），唯一品牌信號色 `#ff7a1a`，漲跌極性統一綁定 `--profit-color` / `--loss-color`（`#f43f5e` / `#10b981`）與 `▲`/`▼` + `tabular-nums`。

---

## User Stories

1. As a 台股投資者, I want 開啟任一出現 TDCC 斷層虛線之標的時，系統在背景補齊完成後無需手動重新整理即自動重繪為連續實線，並明確標示缺漏週次日期, so that 我能即時信任大戶持股趨勢而非誤以為資料無法補齊。
2. As a 台股投資者, I want 在 TDCC 集保卡片上若仍存在缺口時能看到「補齊中」進度提示或點擊「立即補齊」按鈕觸發單檔官方回補, so that 即使遇暫態網路延遲也能主動取得最新完整 12 週紀錄。
3. As a 擁有多檔持倉與自選股的用戶, I want 系統在偵測到前週全市場集保快照漏抓（單週覆蓋不足 500 檔）時，自動為我的持倉與自選股批次補齊缺週，同時具備限流熔斷保護, so that 日常打開核心持股戰情室皆呈現 0 斷層。
4. As a 波段交易者, I want 主力戰情室首屏在 3 秒內由單一置頂司令台 HUD 呈現主力態勢、停損價、目標價、風報比、部位上限、XAI 一句話因果與 AI 信心分數, so that 不必在 6 張互相複述分數的卡片間反覆比對。
5. As a 技術分析用戶, I want 主 K 線與四維動能共鳴解碼列整合為單一中樞，直接聯動切換 VOL/KD/MACD/RSI 副圖，並移除多餘的獨立 KD+MA 與 MACD 頁籤, so that 看盤動線精簡無冗餘切換。
6. As a 籌碼分析用戶, I want 法人 20 日買賣超與籌碼異動摘要併為同一張戰區卡，並與 TDCC 集保趨勢、量價熱區 POC、VWAP 主力成本組成 2×2 黃金對照矩陣, so that 籌碼流向與成本價位可一眼交叉驗證。
7. As a 基本面與風控審計者, I want 月營收動能與估值矩陣並排、6 維體質與 5 維風控雙雷達結合健康度明細整合為單一對照卡、且多空動能情緒四合一結合隔日沖風控呈現, so that 頁面垂直高度縮減近半且無資訊流失。
8. As a 高頻使用外聯 AI 覆盤的投資者, I want 頂部指揮列提供一鍵「戰情 Prompt」快捷操作與精簡「匯出 ▾」下拉選單，並將預測路徑與提示詞主體收折於進階抽屜, so that 常用功能觸手可及而不佔用主戰區黃金版位。
9. As a 核帳與除錯用戶, I want 在「Tab 3：原始數據與稽核」檢視日 K 指標與新增的 TDCC 週頻原始數據表, so that 任何圖表斷層或計算細節皆可追溯原始數字。
10. As a 重視夜間盯盤舒適度的用戶, I want 整個主力戰情室 100% 符合 `DESIGN.md` Noir Keynote 炭黑三階梯、WCAG AA 文字對比與零模糊零藍偏規範, so that 視覺與全站 V10 外殼無縫一體。

---

## Implementation Decisions

1. **TDCC 斷層自癒與覆蓋率偵測契約**：
   - 擴充市場新鮮度稽核回傳 `tdccGapWeeks`（近 12 週中覆蓋檔數 `< 500` 之週次清單），但不改變既有 `tdcc.isStale` 語意以避免破壞排程門檻。
   - 新增受控單檔 TDCC 補齊 API 端點（沿用既有 `In-Flight Guard` 與 `AbortController` 15s 保護，並於手動觸發時允許繞過失敗冷卻但維持並發互斥），供 Card M4 「立即補齊」按鈕呼叫。
   - 前端 `enrichmentPending` 輪詢改為受控退避序列（如 `1.5s → 2.5s → 3.5s → 4s → 4s`，總覆蓋 `≥ 15.5s`），並附帶 `RequestGuard` 防切換標的競態與元件卸載清理。
   - 持倉／自選批次自癒沿用既有官方 `qryStock` 逐週 Upsert 引擎，強制設定連續 `≥ 3` 次 403/429 熔斷停機；FinMind 備援統一讀取 `FINMIND_TOKEN || FINMIND_API_KEY`。
   - 嚴守 Zero-Mock 鐵律：絕不以線性內插填補缺週數字；在 `TdccDistributionData` 擴充 `missingWeekDates?: string[]` 與 `isBackfilling?: boolean` 欄位，供 M4 誠實顯示缺漏週次與補齊中狀態。
2. **正交作戰座艙模組拓撲與零流失契約**：
   - `AiForceTaskTabKey` 收斂為 3 態（`TASK_1_COMPREHENSIVE`、`TASK_2_TECHNICAL_ALERTS`、`TASK_5_RAW_DATA`），保留型別相容轉換以防外部深連結異常。
   - 維持 `aiForceDashboardEngine` 核心計算輸出契約不變，僅於視圖層執行正交組合與收斂（`M1`–`M10` + 進階折疊抽屜），確保匯出管線（CSV/HTML/PNG/PDF）與 `createWarRoomPromptDigest` 100% 向後相容無損。
   - `M9`（體質 × 風控雙雷達）與 `M10`（多空動能情緒 × 隔日沖風控）各自建立獨立高凝聚組合元件，原有子卡片數據欄位全數映射保留。
3. **Noir Keynote V10 (`DESIGN.md`) 表面強制規格**：
   - 全戰情室卡片與頂部列移除所有 `#0B101B`、`rgba(15, 23, 42, ...)` 等藍偏底色，統一使用 `--bg-primary (#09090b)`、`--bg-card (#111114)`、`--bg-elevated (#18181b)`。
   - 靜音文字統一為 `--text-muted (#82828b)` 或 `--text-secondary (#a1a1aa)`，字級不得低於 `12px` (`0.75rem`)，數值一律標註 `fontVariantNumeric: 'tabular-nums'`。
   - 品牌信號橙 `#ff7a1a` 僅用於主要 CTA、頁籤焦點指示或關鍵操作高亮；雙市場漲跌色票透過 `resolveDirectionalPalette` 統一解析 `#f43f5e` / `#10b981`。

---

## Testing Decisions

- **測試原則**：嚴格遵循公開介面縫隙（Highest Test Seams）與行為驗證，不針對內部 private state 編寫脆性測試。
- **核心測試縫隙**：
  1. **TDCC 自癒與輪詢縫隙**：單元測試覆蓋 (a) `missingWeekDates` 精準推算與 `TDCC_GAP_THRESHOLD_DAYS` 邊界；(b) `enrichmentPending` 退避輪詢在 `6s` 後寫庫完成時自動更新畫面且清除虛線、切換標的時正確取消舊輪詢；(c) 批次補缺遭遇連續 3 次 429 立即熔斷中止；(d) `FINMIND_TOKEN || FINMIND_API_KEY` 雙變數相容。
  2. **戰情室正交座艙與零流失縫隙**：元件整合測試覆蓋 (a) 單列 Top Bar（搜尋、快選、報價、Prompt 快捷、深度投研、匯出下拉）全功能可達；(b) 3 頁籤切換與 Tab 3 新增 TDCC 週頻原表渲染；(c) `M1`–`M10` 關鍵數據欄位 100% 呈現（含停損/目標/XAI/信心展開、副圖共鳴聯動、法人+摘要、TDCC 手動補齊鈕、雙雷達切換、四合一動能與隔日沖）；(d) `ZONE 04` 折疊抽屜展開/收合 `ForecastCone` 與 `WarRoomPromptCard`。
  3. **視覺與架構守門縫隙**：`architecturalFitnessGuard.test.ts` 維持模糊合成 `= 0`、硬編碼暗藍底色 `= 0`、非測試 TSX 微字 `= 0` 之零退化鎖定。
- **Prior Art**：沿用既有 `AiForceDashboardView.test.tsx`、`TdccDistributionCard.test.ts`、`tdccDistribution.test.ts` 與 `architecturalFitnessGuard.test.ts`。

---

## Out of Scope

- 不對全市場 `2,300+` 檔股票執行一次性暴力 `qryStock` 歷史全爬（沿用 Spec 0245 合規與反限流邊界）。
- 不新增任何外部 npm 依賴套件（零新增圖表庫、UI 庫或狀態管理庫）。
- 不變更 `aiForceDashboardEngine` 既有量化公式與計分權重（本規格專注於資料自癒與介面正交重構）。
- 不修改其他 13 個工作區之外殼或業務邏輯。

---

## Further Notes

- 關聯 ADR：[ADR 0254](../adr/0254-orthogonal-war-room-cockpit-and-tdcc-gap-self-healing.md)
- 關聯視覺憲法：[DESIGN.md](../design-v10/DESIGN.md)（屏號 `S02`：`aiforce`）
- 關聯前置規格：[Spec 0245](./0245-portal-modal-kline-resonance-and-tdcc-gap-healing-spec.md)、[Spec 0253](./0253-v10-noir-keynote-zero-loss-three-wave-rollout-spec.md)
