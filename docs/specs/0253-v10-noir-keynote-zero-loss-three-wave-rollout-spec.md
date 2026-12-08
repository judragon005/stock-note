# Spec 0253: 零功能流失 React V10 Noir Keynote（Wave 0 旁路契約 + 三波段 Expand–Contract 落地）

## Problem Statement

全站視覺系統已於 V10 完成 15 屏繁體中文設計定稿，但現有 React 前端仍存在嚴重架構阻抗，若直接依設計稿逐頁硬改，將觸發功能流失、CSP 違規與版面破版：

1. **大量行內樣式遮蔽全域 CSS 變數**：全站 175 支介面元件合計逾 5,700 處行內 `style={{}}`、約 600 處硬編碼暗藍底色、以及約 70 處 `backdrop-filter` / `backdropFilter` 模糊合成與半透明暗藍玻璃卡片。僅修改根樣式表變數無法透穿行內寫死色碼，且 GPU 模糊合成於捲動與 60 秒盤中更新時持續消耗合成資源。
2. **設計稿與現有安全／工程守門衝突**：參考靜態稿含外部 Tailwind CDN 腳本、外連字型與逾兩百處小於 12px 的微字，直接移植會違反現行嚴格內容安全政策（CSP）、零新增外部套件規範，以及既有靜態字級守門員測試。
3. **WCAG AA 對比度與雙極性色票雙重分裂**：設計稿之靜音灰在炭黑卡片底色上對比度僅約 4.0:1，未達 WCAG AA `4.5:1` 門檻；漲跌色票與文字標籤在全域令牌、設定控制平面及既有用戶端測試間存在 `#ef4444` 與 `#f43f5e`、亮青與信號橙、以及功能性 Emoji 與無 Emoji 的分歧。
4. **頂部控制項蒸發風險與雙側欄寬度碰撞**：現行頂部工具列承載 18 項金融操作與同態過濾控制（市場切換、券商帳戶、雙會計視角、市價刷新、湖倉遙測、匯率、極性、匯出匯入與智慧掃描），若直接縮減為 48px 極簡單列會造成控制項消失；同時 V10 的 `244px` 外層左側導覽軌若與設定中心既有的 `220px` 內層左軌疊加，將在中尺寸桌面壓縮主力戰情室雙欄大視野門檻。
5. **全站導航與彈窗視覺割裂**：14 個工作區頁籤橫向平鋪導致切換搜尋成本高，隱私遮罩按鈕僅存在於持股表格內，且統一視口彈窗套件若拖至最後一波才翻新，會使前期工作區與彈窗呈現炭黑配暗藍玻璃的撕裂感。

---

## Solution

執行 **Spec 0253：零功能流失 React V10 Noir Keynote 三波段落地計畫**，採 **Expand–Contract（擴展—遷移—收縮）** 與 **Wave 0 雙軌旁路契約**，在不引入任何外部執行期套件、零修改業務計算引擎的前提下，安全完成全站 14 個工作區與視口對話層向 `Noir Keynote Carbon Ladder` 收斂：

1. **Wave 0 契約與雙軌旁路基座（含 `S15` 提前落地）**：
   - 建立 `Action Surface Ledger` 行為測試鎖定全部 18 項頂部控制、14 個工作區切換與 12 顆延遲載入彈窗的存活與同態過濾語境，並建立只降不升的 `Visual Token Ratchet` 靜態守門。
   - 建立單一真相來源 `Noir Keynote Carbon Ladder` 令牌（修正 `--text-muted` 為符合 WCAG AA 之 `#82828b`，收斂雙極性主紅為 `#f43f5e`，移除 `OBSIDIAN_CARD_CONTAINER` 藍漸層與模糊，並為設定中心樣式建立雙向變數別名橋接）。
   - 建立支援 `v10 | v9` 切換之 `CarbonAppShell` 雙軌外殼（`244px / 60px` 四群組左軌 + `48px` 頂部遙測條 + 行動端抽屜），透過三層確定性槽位無損承接全部 18 項原頂部控制；同步將 `S15` 提前至 Wave 0，升級 `ModalShell` 為純黑銳邊無模糊表面，並複用 `ModalShell` 建置零依賴 `Zero-Dep Command Palette`（`Cmd/Ctrl + K`）與跨工作區隱私遮罩切換。
2. **三波段漸進式表面遷移與棘輪鎖緊（Wave 1 – Wave 3）**：
   - **Wave 1（指揮中心 `S01`–`S04` 與高頻核心彈窗）**：遷移投資組合與庫存、主力戰情室（嚴格守護雙欄大視野與字級底線）、宏觀戰情室、肌肉書僮及下單／維持率／明細／全技術透視等高頻彈窗，同步收緊棘輪上限。
   - **Wave 2（深度分析 `S05`–`S09`）**：遷移個股深度財報、慢富週期配置、籌碼動態星圖、資產成長 NAV（保留自繪 SVG/Canvas 座標數學，僅作表面與字級合規調色）及交易心理覆盤。
   - **Wave 3（現金流、帳本與單軌收縮 `S10`–`S14`）**：遷移股利日誌、現金與質押借貸、退休飛輪、交易帳本與匯入精靈；將設定中心在 V10 外殼下收斂為頂部橫向 Segmented Pill 以消除雙側欄碰撞；最後執行 **Contract（收縮）** 物理移除 V9 舊外殼與藍玻璃遺留樣式，鎖定全站模糊合成數 `= 0`、硬編碼暗藍底色 `= 0`。

---

## User Stories

1. As an 投資者, I want 全站 18 項原有頂部操作（市場切換、券商子帳戶、券商核帳／總報酬視角、更新市價、湖倉同步、USD/TWD 匯率、漲跌極性、新增交易、智慧掃描、匯入、JSON/CSV 匯出與設定直達）在 V10 外殼下 100% 保留並可達, so that 視覺升級不造成任何既有交易或帳務功能流失。
2. As a 鍵盤優先用戶, I want 在全站任意工作區按下 `Cmd/Ctrl + K` 即開啟零延遲指令面板，並用方向鍵與 Enter 模糊檢索切換 14 個工作區、4 個設定子域、全域高頻動作或持倉標的直達戰情室／個股財報, so that 跨模組切換可在 0.4 秒內完成而不必在長串頁籤中來回捲動。
3. As a 中文輸入法與交易錄入用戶, I want 指令面板僅綁定帶修飾鍵的 `Cmd/Ctrl + K` 而非裸單鍵（如 `N` 或數字鍵），且於存在不可關閉之安全鎖定彈窗（`closeLocked`）時不搶奪焦點, so that 在表單打字或 E2EE 解封輸入期間絕不會發生快捷鍵誤觸。
4. As a 在外或螢幕錄影中的投資者, I want 從 `Cmd/Ctrl + K` 與頂部 `⋯` 作業選單都能一鍵切換全域隱私遮罩（`isPrivacyMasked`），而不必先切回投資組合庫存頁才能開啟遮罩, so that 在任何工作區都能即時隱藏敏感財務金額。
5. As a 使用 1024px–1366px 筆電的交易者, I want 外層炭黑左軌於中窄桌面預設收合為 `60px` 圖示軌（支援手動展開並記住當前裝置偏好），且設定中心在 V10 外殼下自動將內層四域導覽切換為頂部橫向膠囊, so that 畫面永不出現雙重左側欄，且主力戰情室雙欄大視野面板永遠不會溢位破版。
6. As a 使用手機（375px）的用戶, I want 左側導覽軌自動收折為滑出式抽屜、頂部遙測條關鍵過濾與主要按鈕維持零水平溢位, so that 行動裝置檢視庫存與記帳同樣流暢。
7. As a 重視長時間盯盤舒適度的投資者, I want 全站表面移除耗能的模糊毛玻璃與刺眼藍光邊框，改為純中性炭黑三階梯，並讓靜音輔助文字達到 WCAG AA 對比度（`#82828b`）, so that 長時間復盤雙眼不疲勞且每行輔助元數據皆清晰可辨。
8. As a 台美雙市場交易者, I want 全站漲跌極性色票統一收斂為精準玫瑰紅（`#f43f5e`）與翡翠綠（`#10b981`），且極性切換與導覽標籤全面去除功能性 Emoji 改以純淨向量圖示與指示點呈現, so that 所有表格、卡片與工具列具備一致的金融終端質感。
9. As a 依賴歷史淨值曲線與資產樹狀圖進行決策的投資者, I want V10 圖表遷移僅套用炭黑表面、極細網格線與單色座標軸調色，完整保留既有計算精度、Squarified 面積比例與 Tooltip 邊界避讓邏輯, so that 資產統計數字與視覺比例零誤差延續。
10. As a 在 NAS 正式環境維運的使用者, I want Wave 0–2 過渡期間能透過 `?shell=v9` 或本機開關在零資料遺失下即時切換回穩定舊外殼進行對照驗證，並於 Wave 3 完成驗證後清除舊外殼冗餘碼, so that 漸進式改版具備即時回滾護欄且終局不遺留雙軌技術債。
11. As a 守護專案品質的維護者, I want CI 架構適應度測試納入 `Visual Token Ratchet` 棘輪守門與動作表面契約測試, so that 任何未來提交若導致功能遺失、重新引入 `backdrop-filter`、硬編碼暗藍底色、外部 CDN 或小於 12px 微字皆會被自動攔截。

---

## Implementation Decisions

- **決策 1（`Noir Keynote Carbon Ladder` 單一事實來源與 WCAG AA 校正）**：
  - 全站根令牌統一為三階純中性炭黑：`--bg-primary: #09090b`、`--bg-secondary / --bg-card: #111114`、`--bg-card-hover / --bg-elevated: #18181b`；唯一品牌信號色為 `--accent-primary: #ff7a1a`。
  - 校正 `--text-muted` 為 `#82828b`（相較原草案 `#71717a` 之 `4.00:1`，於 `#111114` 達 `4.88:1`、於 `#18181b` 達 `4.61:1`），使靜音文字全面符合 WCAG AA；同步修正設計憲法文檔中該數值。
  - 雙市場極性色票（`resolveDirectionalPalette` 與主題屬性）全面收斂為 `#f43f5e`（Rose 500）與 `#10b981`（Emerald 500）；將 `OBSIDIAN_CARD_CONTAINER` 轉為純炭黑無模糊表面 Token；對設定中心既有 `--cockpit-*` 變數於 Wave 0 建立指向根 Noir Token 的別名橋接，消除跨頁色彩撕裂。
  - 全站介面控制項、頁籤與狀態徽章分波移除功能性 Emoji，改用統一向量圖示與 CSS 指示點；不修改使用者輸入之交易備註或備忘錄資料。

- **決策 2（`CarbonAppShell` 與 18 項控制無損三層映射契約）**：
  - 建立獨立殼層元件組與雙軌開關契約：
    ```ts
    export type UiShellMode = 'v10' | 'v9';

    export type ActionSurfaceId =
      | 'market-filter' | 'account-filter' | 'accounting-view'
      | 'refresh-quotes' | 'quote-timestamp' | 'market-clock' | 'lakehouse-sync'
      | 'fx-rate' | 'color-theme' | 'privacy-mask' | 'command-palette'
      | 'new-trade' | 'scanner' | 'import' | 'export-json' | 'export-csv'
      | 'nav-brokers' | 'nav-friction';
    ```
    *（註：上述型別契約源自本規格對現行頂部介面與雙軌旁路的抽象收斂。）*
  - 左側導覽軌（桌機展開 `244px`、收合 `60px`；`1024px–1366px` 視口預設收合以保護戰情室雙欄寬度；$\le 900\text{px}$ 改採抽屜模式）將 14 個工作區歸納為 4 大作戰群組（指揮中心 4、深度分析 5、現金流與帳本 4、系統治理 1），保留動態數量與提醒標記（如待發放股利數、持倉數）。
  - 18 項原頂部控制按確定性三層分配：
    1. **48px 頂部遙測條**：麵包屑標題、市場切換（`ALL/TW/US`）、券商子帳戶下拉、會計視角切換（券商核帳／總報酬）、`Cmd/Ctrl + K` 觸發鈕、市價刷新與時戳、USD/TWD 匯率、極性切換鈕、`⋯` 作業抽屜（智慧掃描、匯入、JSON 匯出、CSV 匯出、隱私遮罩切換、券商與摩擦設定直達）以及唯一 `#ff7a1a` `+ 新增交易` 按鈕。
    2. **左軌底部狀態列**：湖倉同步狀態徽章與即時台北／開盤時鐘。
    3. **指令面板**：完整鏡像全部跳轉與高頻動作。
  - 外殼模式偏好鍵與左軌折疊偏好鍵明確界定為**裝置本機視口偏好**，不納入跨裝置帳本 `BackupStorageRegistry`。

- **決策 3（`S15` 提前至 Wave 0 與 `Zero-Dep Command Palette` 規格）**：
  - 升級 `ModalShell` 遮罩與容器樣式為純深黑半透明遮罩（無 `backdrop-filter`）配 `#111114` 銳邊表面，保留原有 `OverlayStack` 頂層 `Escape` 仲裁、`ScrollLockLedger` 與三層 `z-index` 契約。
  - 複用 `ModalShell`（`layer="nested"`）實作全站指令面板，零新增任何外部依賴套件：
    ```ts
    export type CommandCategory = 'workspace' | 'settings' | 'action' | 'holding';

    export interface CommandPaletteItem {
      id: string;
      category: CommandCategory;
      label: string;
      keywords: string[];
      badge?: string;
      execute: () => void;
    }
    ```
  - 支援四類即時檢索：14 個工作區、4 個設定中心子域、全域動作（含跨頁切換 `isPrivacyMasked`）、以及當前持倉標的代碼／名稱直接跳轉至主力戰情室或個股深度財報。
  - 全域僅註冊 `Cmd/Ctrl + K` 快捷鍵；當頂層已有 `closeLocked === true` 之關鍵彈窗時忽略開啟請求，禁止註冊無修飾鍵的單鍵快捷鍵。

- **決策 4（三波段 Expand–Contract 落地順序與 `S14` 雙側欄根治）**：
  - **Wave 0（旁路與契約基座）**：建立 `Action Surface Ledger` 行為測試、擴充棘輪守門、上線 Noir Token SSOT 與變數橋接、`CarbonAppShell`、`S15` 彈窗炭黑化與指令面板。
  - **Wave 1（指揮中心 `S01`–`S04` + 高頻核心彈窗）**：轉換投資組合與庫存、主力戰情室、宏觀戰情室、肌肉書僮動能及高頻交易／風控／明細／技術彈窗；保留線圖演算法不動，僅合規表面與字級。
  - **Wave 2（深度分析 `S05`–`S09`）**：轉換個股深度財報、慢富週期配置、籌碼動態星圖、資產成長 NAV 及交易心理覆盤。
  - **Wave 3（現金流、帳本 `S10`–`S14` 與 Contract 收縮）**：轉換股利日誌、現金與質押借貸、退休複利飛輪、歷史交易帳本與匯入精靈；設定中心在 V10 外殼下強制將內部四域導覽渲染為頂部橫向 Segmented Pill 以根除雙側欄；最終物理刪除 V9 舊外殼與遺留藍玻璃樣式，將全站 `backdrop-filter` 與暗藍底色棘輪鎖死為 `0`。

---

## Testing Decisions

堅持於**最高公開介面縫隙（Highest Test Seams）**編寫行為與架構契約測試，拒絕測試私有實作細節：

1. **測試縫隙 1 — 動作表面零流失契約縫隙 (`ActionSurfaceContractSeam`)**：
   - 掛載根應用外殼，斷言全部 18 項頂部動作控制、14 個工作區頁籤與 12 顆延遲載入彈窗在 V10 外殼下皆可觸發且正確驅動同態市場／帳戶／會計過濾與資料回呼；同步對齊更新因去 Emoji 與 `#f43f5e` 收斂所修訂的極性與令牌契約測試。
   - *Prior art*：現有頂部標籤格式測試與全域令牌測試。
2. **測試縫隙 2 — 指令面板與雙軌外殼交互縫隙 (`CommandPaletteAndShellSeam`)**：
   - 驗證 `Cmd/Ctrl + K` 開啟指令面板、鍵盤方向鍵／Enter 執行工作區跳轉與持倉直開、跨頁切換 `isPrivacyMasked`、`closeLocked` 鎖定保護下不搶焦點、`Escape` 交由 `OverlayStack` 單層關閉、外軌展開／收合記憶於本機儲存，以及 `?shell=v9` 旁路可完整渲染舊殼。
   - *Prior art*：現有 `ModalShell` 疊層與焦點陷阱測試。
3. **測試縫隙 3 — 視覺債務單調遞減棘輪與字級守門縫隙 (`ArchitecturalFitnessRatchetSeam`)**：
   - 擴充既有架構適應度靜態守門，新增「模糊合成計數棘輪」、「硬編碼暗藍底色計數棘輪」、「全站非測試 TSX 微字 (`<12px`) 守門」、「禁止外連 Tailwind/Material Symbols CDN」與「主力戰情室雙欄大視野保護」；每合併一個波段即將對應天花板調降至實際新水位，Wave 3 結束鎖死為 `0`。
   - *Prior art*：既有架構適應度靜態守門（23 條不變量）與戰情室人體工學字級守門員。
4. **測試縫隙 4 — 三波段工作區渲染與設定單軌整合縫隙 (`WaveSurfaceSmokeSeam`)**：
   - 於每個波段完成後，以真實元件渲染驗證對應工作區（含設定中心在 V10 外殼下僅呈現單一頂部四域膠囊而無雙側欄）於含真實多筆持倉／股利資料下 0 執行期拋錯與 `scrollWidth <= clientWidth` 無水平溢位結構契約。
   - *Prior art*：既有設定中心控制平面與個股分析工作區整合 UI 測試。

---

## Out of Scope

- 不引入任何外部 CSS 框架（如 Tailwind CSS）、外部指令面板套件（如 `cmdk`）、外部圖表庫（如 Recharts）或外部字型／圖示 CDN。
- 不修改任何會計引擎（移動加權平均、FIFO、XIRR、質押維持率、稅費計算、除權息回溯）、湖倉後端腳本、SQLite Schema 或 API 契約。
- 不重構投資組合／帳本資料之業務邏輯或改寫跨裝置 `BackupStorageRegistry` 之帳本匯出結構（裝置視口折疊狀態刻意排除於帳本備份外）。
- 不重寫既有自繪 SVG/Canvas 圖表之數學座標與 Squarified 演算法。

---

## Further Notes

- **四顆高內聚 PR 交付節奏（嚴守 CI 節流 $\le 5\text{ Push/hr}$ 與 Issue-First 規範）**：
  - **PR-0（Wave 0）**：Action Surface 契約、棘輪測試基座、Noir Token SSOT、`CarbonAppShell`、`S15` 彈窗炭黑化與 `Cmd/Ctrl + K` 指令面板。
  - **PR-1（Wave 1）**：指揮中心（`S01`–`S04`）與高頻核心彈窗遷移 + 棘輪收緊。
  - **PR-2（Wave 2）**：深度分析（`S05`–`S09`）遷移 + 棘輪收緊。
  - **PR-3（Wave 3）**：現金流／帳本／設定中心單軌收斂（`S10`–`S14`）+ 物理刪除 V9 舊外殼 + 全站模糊與暗藍計數棘輪鎖零 + 文檔交接歸檔。
- **已同步更新之領域與憲法文件**：`CONTEXT.md`（補錄 4 項 V10 核心領域術語與更新 `ColorThemeMode`）、`docs/design-v10/DESIGN.md`（修正 `--text-muted` 為 `#82828b`）與對應 `ADR 0253`。
