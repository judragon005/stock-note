# 🛠️ Matt Pocock Agent Skills (繁體中文版)

本目錄已完整導入並建置 **Matt Pocock Agent Skills** 官方最新版之 26 個穩定版技能，所有說明與指令均已翻譯為高質量**繁體中文**，並統一對重要與關鍵技術名詞採用 `中文 (Original English)` 雙語標註格式。

> **設計哲學**：這些技能旨在幫助開發團隊與 AI Agent 建立高強度的邊界對齊與溝通機制，徹底杜絕缺乏規範的盲目編碼 (Vibe Coding)，將數十年工程經驗轉化為可重複執行的 Agent 護欄。

---

## 📂 安裝技能檔案清單 (26 穩定版技能)

### 🛠️ 工程開發 (`.agents/skills/engineering/` - 17 個技能)

- [ask-matt](./engineering/ask-matt/SKILL.md) — 諮詢 Matt Pocock 思維 (Ask Matt)
- [code-review](./engineering/code-review/SKILL.md) — 程式碼審查 (Code Review)
- [codebase-design](./engineering/codebase-design/SKILL.md) — 程式碼庫架構設計 (Codebase Design)
- [diagnosing-bugs](./engineering/diagnosing-bugs/SKILL.md) — 錯誤診斷與排錯 (Diagnosing Bugs)
- [domain-modeling](./engineering/domain-modeling/SKILL.md) — 領域模型建構 (Domain Modeling)
- [grill-with-docs](./engineering/grill-with-docs/SKILL.md) — 結合文件進行深度審視 (Grill with Docs)
- [implement](./engineering/implement/SKILL.md) — 任務實作 (Implement)
- [improve-codebase-architecture](./engineering/improve-codebase-architecture/SKILL.md) — 改善程式碼庫架構 (Improve Codebase Architecture)
- [prototype](./engineering/prototype/SKILL.md) — 快速原型開發 (Prototype)
- [research](./engineering/research/SKILL.md) — 技術調研 (Research)
- [resolving-merge-conflicts](./engineering/resolving-merge-conflicts/SKILL.md) — 解決合併衝突 (Resolving Merge Conflicts)
- [setup-matt-pocock-skills](./engineering/setup-matt-pocock-skills/SKILL.md) — 初始化技能庫設定 (Setup Skills)
- [tdd](./engineering/tdd/SKILL.md) — 測試驅動開發 (Test-Driven Development)
- [to-spec](./engineering/to-spec/SKILL.md) — 轉化為需求規格 (To Spec)
- [to-tickets](./engineering/to-tickets/SKILL.md) — 轉化為任務票券 (To Tickets)
- [triage](./engineering/triage/SKILL.md) — 任務分類與分流 (Triage)
- [wayfinder](./engineering/wayfinder/SKILL.md) — 程式碼庫導覽 (Wayfinder)

### ⚡ 生產力與對齊 (`.agents/skills/productivity/` - 5 個技能)

- [grill-me](./productivity/grill-me/SKILL.md) — 方案高強度拷問 (Grill Me)
- [grilling](./productivity/grilling/SKILL.md) — 拷問面試工作流 (Grilling)
- [handoff](./productivity/handoff/SKILL.md) — 上下文交接 (Handoff)
- [teach](./productivity/teach/SKILL.md) — 概念教學 (Teach)
- [writing-great-skills](./productivity/writing-great-skills/SKILL.md) — 編寫優質技能 (Writing Great Skills)

### 📦 工具與輔助 (`.agents/skills/misc/` - 4 個技能)

- [git-guardrails-claude-code](./misc/git-guardrails-claude-code/SKILL.md) — Git 安全護欄 (Git Guardrails)
- [migrate-to-shoehorn](./misc/migrate-to-shoehorn/SKILL.md) — 遷移至 Shoehorn (Migrate to Shoehorn)
- [scaffold-exercises](./misc/scaffold-exercises/SKILL.md) — 腳手架練習生成 (Scaffold Exercises)
- [setup-pre-commit](./misc/setup-pre-commit/SKILL.md) — 設定 Pre-commit 檢查 (Setup Pre-commit)

---

## 🚀 快速呼叫指引 (Quick Start Guide)

您可以在開發過程中使用以下指令呼叫對應的技能：

- **專案初次設定**：`/setup-matt-pocock-skills`
- **需求審視與壓力測試**：`/grill-me` 或 `/grill-with-docs`
- **測試驅動開發**：`/tdd`
- **程式碼審查**：`/code-review`

---

## 💡 相關適配使用建議 (Adaptation & Usage Recommendations)

1. **防範 Vibe Coding**：不要直接要求 Agent 生成大量未經對齊的程式碼。在大型變更前，一律先執行 `/grill-me` 或 `/grill-with-docs` 逼出隱性假設與邊界案例。
2. **遵守縫隙 (Seam) 測試**：使用 `/tdd` 時，務必先與 Agent 對齊「測試縫隙 (Test Seams)」，只在公開介面切片測試，絕不針對私有內部細節編寫脆性測試。
3. **長會話防禦**：當 Token 或會話過長時，適時執行 `/handoff` 產出交接點脈絡，再開啟新對話，避免 Agent 記憶衰退與幻覺。
4. **Issue 追蹤對齊**：善用 `.scratch/` 本地 Issue 追蹤機制，搭配 `/to-spec` 與 `/to-tickets` 將巨型需求拆解為微小可驗收的獨立單元。

---

## 🔄 閉環工作流程建議 (Closed-Loop Workflow Blueprint)

```mermaid
flowchart TD
    A[1. 初始化配置 /setup-matt-pocock-skills] --> B[2. 需求壓力測試 /grill-with-docs]
    B --> C[3. 產出需求規格 /to-spec]
    C --> D[4. 票券任務拆解 /to-tickets] /to-tickets & /triage
    D --> E[5. 任務分流與領取 /triage]
    E --> F[6. 紅綠測試驅動開發 /tdd & /implement]
    F --> G[7. 雙軸程式碼審查 /code-review]
    G -->|審查未通過| F
    G -->|審查通過| H[8. 上下文紀錄交接 /handoff]
```

### 工作流階段解析

1. **對齊階段 (Alignment)**：執行 `/setup-matt-pocock-skills` 定義追蹤器與領域文檔規約。
2. **拷問階段 (Grilling)**：透過 `/grill-with-docs` 精準對齊架構決策 (ADR) 與術語 (Glossary)。
3. **規格化階段 (Specification)**：執行 `/to-spec` 產出具備驗收條件 (Acceptance Criteria) 的 PRD，隨後執行 `/to-tickets` 拆解為單一權責 Ticket。
4. **實作階段 (Implementation)**：經由 `/triage` 領取任務，並全程嚴格遵循 `/tdd`（先紅後綠、單一切片）實作程式碼。
5. **門禁與交付階段 (Gate & Handoff)**：提交前執行 `/code-review` 進行「標準 (Standards)」與「規格 (Spec)」雙軸平行自動化驗收，最終透過 `/handoff` 自動檢核並補全 ADR 架構決策、同步領域文檔與歸檔完整交接紀錄。

---

## 🧭 模型戰力矩陣與閉環算力路由規範 (Model Routing Matrix)

依據 Google Antigravity（**Google AI Pro** 方案）官方架構與本專案實機選單，已剔除配額受限之 Claude 家族（`Opus 5.5` / `Sonnet 5.5`）與 `GPT-OSS 120B`，全面收斂為現行可用的 **4 款 Gemini 4 實戰入口**（`Carbon`、`Orchestrator (Neon High)`、`Neon`、`Hydrogen`）。在共享**滾動 5 小時視窗 + 週配額池**約束下，**模型倍率（`Carbon` 約 3× vs `Neon`/`Hydrogen` 約 1×）與思考深度（Effort）直接決定配額消耗速率**，各閉環階段強制遵守以下分工規範：

### 1. 核心模型定位清單（對齊 Google AI Pro 實機選單）

| 模型與檔位 | 核心能力特質 | 配額與消耗特性 | 開發定位與適用場景 |
| :--- | :--- | :--- | :--- |
| **`Gemini 4 Carbon (Low / Medium / High)`** | **旗艦級超深推理與長程架構之王**：擅長高複雜度系統設計、跨檔案假說驗證、資安邊界與最棘手 Bug 根因追查；預設 `Medium`，可上調 `High`。 | 共享 Pro 5 小時 + 週配額池，**消耗倍率最高（約 3× 等效權重，稀缺戰略重武器）**，嚴禁用於跑腿讀檔或一般樣板。 | **總架構師 / 疑難攻堅 / 高風險終審**<br>`/grill-with-docs` 跨系統大架構、核心金融與資安引擎 `/tdd`、高風險變更 `/code-review`。 |
| **`Orchestrator (Gemini 4 Neon High)`** | **官方動態多模型編排模式（腦×手協同）**：由 `Neon High` 任規劃與審查者、自動動態派發 `Hydrogen` 執行細部編輯與跑測；遇錯自動交回 `Neon` 重規劃。 | **官方實測較純重型推理省 ~24% 配額且快 ~19%**，由系統自動管控思考預算。 | **多切片連續交付 / 跨檔重構首選**<br>單一 Wave 多張 Ticket 連續 `/tdd` + `/implement`（如跨元件 UI 遷移、批量測試收斂）。 |
| **`Gemini 4 Neon (Low ~ XHigh)`** | **中階前沿主力與精準寫碼甜蜜點**：源自 Carbon 技術線並兼顧效率，支援 `Low` / `Medium` / `High` / `XHigh` 四階思考深度，適合精準最小 Diff 與規格收斂。 | 共享 Pro 配額池（約 1× 權重）；**調降 Effort 至 `Medium` 可大幅延長 5 小時視窗續航**。 | **規格起草 / 精準實作 / 主力審查官**<br>`/to-spec`、單一核心切片 `/tdd`、以及 Hydrogen 寫碼後的 `/code-review`。 |
| **`Gemini 4 Hydrogen (Low ~ XHigh)`** | **高速輕量代理執行引擎**：多步驟工具呼叫速度達前代 2.5 倍、幻覺率低、回應極快；支援 `Low` ~ `XHigh` 四階思考深度。 | 共享 Pro 配額池（約 1× 權重）；**同等任務延遲最低、日常 `Low`/`Med` 續航最佳**。 | **日常高速主力 / 拆票 / 收尾歸檔**<br>日常 80% 單檔 UI/CRUD、`/to-tickets`、`/triage`、`/handoff` 與異模型互審對照。 |
| **`invoke_subagent` 輕量卸載 (`flash` / `flash_lite`)** | **背景唯讀探勘與平行審查執行單元**：隔離主對話上下文膨脹，專責海量檢索與雙軸平行審查。 | 由子代理參數 (`Model`) 調度，不消耗主視窗長上下文推演。 | **讀碼卸載與雙軸隔離**<br>調研探勘（`flash`）、局部查閱（`flash_lite`）、`/code-review` 平行雙子代理（`inherit`）。 |

---

### 2. 開發閉環 8 階段最適模型配對表

```mermaid
flowchart LR
    G[1. Grill / 對齊<br>Carbon Med-High / Neon High] --> S[2. Spec / 規格<br>Neon Med-High]
    S --> T[3. Tickets / 拆票<br>Hydrogen Med]
    T --> I[4. TDD / 實作<br>多檔 Orchestrator Neon High<br>核心 Carbon Med / 日常 Hydrogen Med]
    I -->|異模型 + 雙子代理互審| CR[5. Code Review / 門禁<br>Carbon-Neon 審 Hydrogen<br>Hydrogen-Carbon 審 Neon]
    CR --> H[6. Handoff / 交付<br>Hydrogen Low-Med]
```

| 閉環階段 | 觸發指令 | 推薦主視窗模型 | 子代理 (`Model`) 配置 | 核心選用理由與配額策略 |
| :--- | :--- | :--- | :--- | :--- |
| **1. 初始化配置** | `/setup-matt-pocock-skills` | **`Gemini 4 Hydrogen (Low / Med)`** | — | 純結構檢查與樣板寫入，最低延遲與最小配額消耗。 |
| **2. 需求壓力測試** | `/grill-with-docs`<br>`/grill-me` | **`Gemini 4 Carbon (Med / High)`** 或 **`Gemini 4 Neon (High)`** | 平行調研強制配 **`flash`** | 跨檔案 ADR/Spec 衝突偵測與決策樹攻防；重大架構用 `Carbon (Med)`，一般功能用 `Neon (High)` 省配額。 |
| **3. 產出需求規格** | `/to-spec` | **`Gemini 4 Neon (Med / High)`** | — | 將決策收斂為嚴謹 PRD 與 Highest Test Seams，兼具歸納精度與 1× 配額效率。 |
| **4. 票券任務拆解** | `/to-tickets`<br>`/triage` | **`Gemini 4 Hydrogen (Med)`** | — | 垂直切片拆解與 DAG 依賴追蹤，速度最快且指令遵從度穩定。 |
| **5a. 核心實作**<br>*(計算/算法/安全/狀態機)* | `/tdd` + `/implement` | **`Gemini 4 Carbon (Med)`** 或 **`Gemini 4 Neon (High / XHigh)`** | 局部查閱用 **`flash_lite`** | 金融精度、資料庫事務與資安邊界零容錯；避免低檔反覆試錯反而更耗配額。 |
| **5b. 多檔連續切片**<br>*(整波 Wave / 跨元件重構)* | `/tdd` + `/implement` | **`Orchestrator (Gemini 4 Neon High)`** | 系統自動編排 `Neon × Hydrogen` | 官方多模型協同（省 ~24% 配額、快 ~19%），適合如 Wave 1–3 多檔連續遷移與測試收斂。 |
| **5c. 單檔 UI 與一般實作**<br>*(元件微調/樣式/CRUD)* | `/tdd` + `/implement` | **`Gemini 4 Hydrogen (Med)`** 或 **`Gemini 4 Neon (Med)`** | — | 涵蓋日常輕量切片任務，工具呼叫極快且最大化拉長 Pro 5 小時視窗續航。 |
| **6. 雙軸程式碼審查** | `/code-review` | **【異模型 + 雙隔離子代理互審】**<br>• **Hydrogen / Orchestrator 實作** ➔ 切 **`Neon (High)`** 或 **`Carbon (Med)`** 審<br>• **Neon / Carbon 實作** ➔ 切 **`Hydrogen (High)`** 或 **`Carbon (Med)`** 審 | 雙軸平行審查 (`Standards` + `Spec`，`inherit`) | **打破單一視窗與同模型盲區**：對調主模型並以無前文污染的雙子代理平行檢驗 Standards 與 Spec。 |
| **7. 上下文交接與歸檔** | `/handoff` | **`Gemini 4 Hydrogen (Low / Med)`** | 工作區清理與暫存檢查 | PR Squash & Merge、分支 pruning 與交接歸檔，低耗能快速收尾。 |

---

### 3. Google AI Pro 日常開發 3 條黃金調度守則

1. **三級階梯控管配額（`Hydrogen` ➔ `Orchestrator / Neon` ➔ `Carbon`）**：單檔日常、拆票與 `/handoff` 常駐 **`Hydrogen (Med)`**；多檔連續實作優先開 **`Orchestrator (Gemini 4 Neon High)`**；**`Carbon`** 僅保留給跨系統 `/grill-with-docs`、核心金融/資安難題與高風險終審（避免 3× 倍率提前燒乾 5 小時視窗）。
2. **先調 Effort（思考深度），再升級模型**：面對中等複雜度任務，維持 **`Neon (Medium)`** 通常比盲目切 `Carbon` 更省配額，且比低檔反覆重試更準確；切 `High` / `XHigh` 解決硬骨頭後立即調回 `Medium`。
3. **強制脈絡隔離與模型對調審查**：執行 `/code-review` 前，務必切換至不同於實作者的模型（如 `Hydrogen`/`Orchestrator` 寫 ➔ `Neon (High)`/`Carbon (Med)` 審），搭配雙平行子代理獨立把關 Standards 與 Spec。
