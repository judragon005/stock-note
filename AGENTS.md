# 專案 Agent 協作與規範指引 (AGENTS.md)

本文件定義 AI Agent 在本專案中的行為準則、工作流協作方式與環境配置。

## 核心原則 (Core Principles)

- **繁體中文與 KISS 原則**：所有對話、Commit 訊息、PR 描述與技術文檔一律使用繁體中文。保持設計精簡，避免過度工程化。
- **測試驅動開發 (TDD)**：所有功能實作必須遵循紅-綠-重構 (Red-Green-Refactor) 循環，只在公開介面縫隙 (Test Seams) 編寫測試。
- **防禦性開發**：在修改任何既有架構前，必須進行影響評估，杜絕修復 A 破壞 B。

---

## Agent skills

### Issue tracker

本專案使用 GitHub Issues 進行任務與規格追蹤，使用 `gh` CLI 操作。詳細規範請見 [docs/agents/issue-tracker.md](file:///d:/APP/股票紀錄/docs/agents/issue-tracker.md)。

### Triage labels

採用標準五大分流標籤 (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`)。詳細對照請見 [docs/agents/triage-labels.md](file:///d:/APP/股票紀錄/docs/agents/triage-labels.md)。

### Domain docs

採用單一領域架構 (Single-context)，以根目錄 `CONTEXT.md` 與 [docs/adr/](file:///d:/APP/股票紀錄/docs/adr/) 進行領域術語與決策紀錄。詳細消費規則請見 [docs/agents/domain.md](file:///d:/APP/股票紀錄/docs/agents/domain.md)。

### 分支管理與 PR 工作流 (Branch & PR Workflow)

所有功能開發與問題修復必須嚴格遵循以下流程：
1. **嚴禁直接 Push 至 `main` 分支**：主幹分支受保護，所有變更一律走 PR 流程。
2. **Issue 優先原則 (Issue-First)**：
   - 凡有新需求或修復，**必須先確認或建立對應的 GitHub Issue**（使用 `gh issue create`）。
   - **強制攜帶標準標籤**：建立 Issue 時必須指定類別與狀態標籤（如 `--label "enhancement,ready-for-agent"` 或 `--label "bug,ready-for-agent"`）；在執行 `/triage` 分流時必須確認遠端 Issue 已正確標註。
   - 嚴禁無 Issue 直接開發。分支名稱一律命名為 `feature/<issue-id>-<name>`、`fix/<issue-id>-<name>` 或 `docs/<name>`。
3. **測試驅動開發 (TDD)**：遵循紅-綠-重構循環完成開發，本地確保 `npm test` (100% 通過) 與 `npm run build` (TypeScript 0 錯誤)。
4. **領域文檔同步 (Doc Sync)**：若涉及新術語、架構決策或新元件，必須於同一 PR 中同步更新 `CONTEXT.md`、`docs/adr/` 與交接手冊，杜絕文檔脫鉤。
5. **發起 PR、自動關聯與主動追蹤 CI 綠燈 (Issue Link & Active CI Watch)**：
   - 推送分支後使用 `gh pr create` 發起 Pull Request；於 PowerShell 傳入含反引號或多行內容之描述時，一律使用 `--body-file` 或單引號，避免字元跳脫截斷 `Closes #<issue-id>`。
   - **強制攜帶類別標籤**：PR 必須對齊關聯 Issue 帶上類別標籤（如 `--label "enhancement"`、`--label "bug"` 或 `--label "documentation"`），嚴禁建立無標籤之裸 PR。
   - **PR 描述內必須包含 `Closes #<issue-id>`**，確保 Squash and Merge 時 GitHub 自動關閉對應 Issue。
   - **主動追蹤並一併回報 CI 狀態**：建立 PR 後 **必須主動以受控單次指令（如 `gh pr checks <pr-id> --watch --interval 15`）追蹤 GitHub Actions CI 至結果確定**，並於交付報告中**一併明確回報 CI 綠燈狀態、耗時與 Run URL**（嚴禁僅發起 PR 就結案而讓使用者追問；且須維持 `--interval >= 15` 避免違反第 9 條無間隔輪詢禁令）。若 CI 失敗，須直接檢視失敗日誌並回報或修復。
6. **合併與分支清理**：經 GitHub Actions CI 綠燈驗證後，執行 Squash and Merge 合併回 `main`，並同步清理遠端與本地已合併分支。
7. **交接自動補全與全面清理 (Handoff, Auto-Sync & Full Cleanup)**：每次執行 `/handoff` 收尾時，Agent **必須主動依序執行以下閉環操作，無需等待人類提醒**：
   - **主幹合併閉環 (Mainline Squash & Merge)**：確認 PR 綠燈通過後，以 `gh pr merge <id> --squash --delete-branch` 完成主幹合併，確保遠端關聯 Issue 自動關閉。
   - **本地分支清理 (Local Branch Pruning)**：切換回 `main` 分支並執行 `git pull origin main` 同步最新狀態；執行 `git fetch -p` 清除遠端已刪除的追蹤分支；自動刪除本地所有已合併之 feature/fix 分支（如 `git branch -D`），確保本地僅保留單一且乾淨的 `main` 分支。
   - **工作區乾淨驗證 (Workspace Sanitization)**：確認 `git status` 顯示 100% 乾淨（`working tree clean`），無任何未提交（uncommitted）之程式碼或遺留暫存變更。
   - **專案內臨時檔案清理 (Temp File Cleanup)**：主動檢查並清理開發過程中產生的臨時檔案（如 `*.tmp`, `*.temp`, `*.log`, `*.bak`, 臨時備份檔 `.bundle`、暫存測試產物等），杜絕垃圾檔案污染工作區或膨脹容量。
   - **ADR 與領域文件自動補全**：主動檢查 `docs/specs/`、`docs/adr/` 與 `.scratch/`。若本次迭代有新 PRD 但尚未建立 ADR 或 `.scratch/` 鏡像，Agent 必須主動自動生成對應 ADR、導出 `.scratch/v1.X/issues/` 本地票券鏡像，並同步更新 `README.md`、`CONTEXT.md` 與交接手冊。
   - **階段切換與交接模型路由建議 (Proactive Model Routing Recommendation)**：每次執行 `/handoff` 或開發閉環階段切換（如規劃 → 實作 → `/code-review` 異模型互審 → `/handoff` → 下一波段啟動）時，Agent **必須主動對照 [.agents/skills/README.md](.agents/skills/README.md) 模型戰力矩陣，無需人類詢問即提出下一階段建議使用之 AI 模型、思考深度與配額依據**，並將下一對話啟動建議模型寫入交接檔。
8. **技術債與改善建議管理 (Technical Debt Tracking)**：
   - 在程式碼審查 (`/code-review`) 或交接時，若存在識別出但「未在當期 PR 即時修改」之架構改善建議，Agent 必須主動建檔至 `docs/debts/` 並更新 `docs/debts/README.md` 索引。
   - 僅收錄未即時修改之建議；當期已修復完成者不建檔；已解決之技術債標記為 `RESOLVED`。
9. **GitHub 服務條款與防濫用合規守則 (GitHub ToS & Anti-Abuse Compliance)**：
   - **嚴禁濫用 Actions CI 與算力**：嚴禁短時間內高頻連續 Push 觸發過量 GitHub Actions Runner 分鐘數；嚴禁將 Actions 用於非 CI/CD 計算（如爬蟲、自動化交易）；本地必須先完成 `npm test` 與 `npm run build` 綠燈後才可發起推送。
   - **Git Push 節流與批量原則 (Anti-Abuse Throttling)**：嚴禁零星檔案修改微小推送（Micro-Pushing），推播前應於本地集中整合 Commit；**嚴格限制每小時推送遠端不超過 5 次**，避免觸發 GitHub 機器人行為檢測。
   - **CLI 與 API 呼叫安全限額**：使用 `gh issue create` 或 `gh pr create` 時必須嚴格受控，嚴禁 while 迴圈無間隔輪詢，單日批量操作受控，避免觸發 GitHub Abuse-Detection 風控。
   - **金鑰與隱私零外洩 (Zero Secrets)**：嚴禁將個人財務資料、API Token（如 FinMind、FMP、GitHub PAT 等）推播至 GitHub 遠端，所有敏感數據必須隔離於本地 LocalStorage 與 `.gitignore`。
   - **儲存庫容量與大檔案管制**：嚴禁提交超過 50MB 的二進位大檔或備份包（如 `.bundle`、`.tar.gz` 等），嚴禁將 GitHub 當作免費雲端硬碟。
10. **詳細操作指引與合規手冊**：
    - 分支與 PR 工作流：[docs/guides/branch_protection_and_pr_workflow.md](docs/guides/branch_protection_and_pr_workflow.md)
    - GitHub ToS、防封號與新帳號隔離指南：[docs/guides/github_tos_and_anti_ban_guidelines.md](docs/guides/github_tos_and_anti_ban_guidelines.md)
    - 雙軸程式碼審查實務指南：[docs/guides/two_axis_code_review_guide.md](docs/guides/two_axis_code_review_guide.md)



