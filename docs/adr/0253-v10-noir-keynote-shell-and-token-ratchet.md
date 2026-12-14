# ADR 0253: 零功能流失 React V10 Noir Keynote 雙軌旁路與視覺債務棘輪架構

- **狀態 (Status)**: Accepted
- **日期 (Date)**: 2026-12-08
- **關聯規格**: [Spec 0253](../specs/0253-v10-noir-keynote-zero-loss-three-wave-rollout-spec.md)
- **關聯 Issue**: `#621`

---

## 背景與問題 (Context)

`docs/design-v10/` 已完成 V10 Noir Keynote 全站 15 屏繁體中文視覺設計定稿，但全庫實掃揭露四項高風險結構障礙，使「直接照靜態稿重寫三波頁面」必然失敗：

1. **行內樣式與暗藍玻璃深層盤據**：175 支介面元件含 5,741 處行內 `style={{}}`、600 處硬編碼暗藍底色（`#0f172a` / `#1e293b` 等）與 70 處 `backdrop-filter` / `backdropFilter`；僅改根 CSS 變數無法覆蓋多數界面。
2. **設計稿包含違規外部依賴與微字**：15 屏靜態設計稿含 Tailwind CDN、Material Symbols 外連字型與 243 處小於 12px 之微字，直接拷貝將破壞 CSP、零外部依賴規範與戰情室人體工學字級守門。
3. **18 項頂部控制濃縮與雙側欄碰撞**：現行 `Header.tsx` 承載市場／券商帳戶／會計視角等觸發同態幾何收縮的核心控制項，強行照搬 `S01` 單列頂欄將蒸發關鍵操作；此外 `SettingsWorkspace` 已含 `220px` 內層左軌，疊加 V10 `244px` 外層左軌會在筆電視口擠破主力戰情室 Layer 6 的 `minmax(440px, 1fr)` 雙欄門檻。
4. **色票與可讀性分裂**：設計稿 `--text-muted: #71717a` 在 `#111114` 底色對比度僅 `4.00:1`（未達 WCAG AA `4.5:1`），且雙極性色票與按鈕標籤存在 `#ef4444` vs `#f43f5e` 及功能性 Emoji 分歧。

---

## 架構決策 (Decision)

1. **採 Expand–Contract 雙軌旁路外殼 (`CarbonAppShell` + `data-ui-shell`)，於 Wave 3 收縮刪除舊殼**：
   - Wave 0 建立與 `App.tsx` 業務邏輯／狀態 100% 共享的 `CarbonAppShell`，透過 `data-ui-shell="v10" | "v9"`（支援 `?shell=v9` 即時回退）實現零業務改動之灰階切換；Wave 3 全站驗收後物理移除 V9 分支，不留雙軌維護債。
2. **將 `S15`（`ModalShell` 升級與 `Cmd/Ctrl + K` 指令面板）提前至 Wave 0，並複用既有視口核心零依賴實作**：
   - 不引入 Tailwind、`cmdk` 或外來圖示／字型 CDN；直接複用 `ModalShell`（`layer="nested"`、`OverlayStack`、`ScrollLockLedger`）交付 `Zero-Dep Command Palette` 與跨工作區隱私遮罩切換，並對所有 18 項原頂部控制建立「頂部遙測條 + 左軌底部 + `Cmd/Ctrl + K`／`⋯` 選單」三層無損映射，由 `Action Surface Ledger` 行為測試守衛。
   - 全域快捷鍵刻意僅綁定 `Cmd/Ctrl + K`（遇 `closeLocked` 彈窗時不搶焦點），放棄裸單鍵快捷鍵以避開中文輸入法組字與表單衝突。
3. **建立 `Visual Token Ratchet` 靜態棘輪與單一 Noir Token 橋接**：
   - 統一 `--text-muted` 為 `#82828b`（WCAG AA `>= 4.61:1`）、統一漲跌主紅為 `#f43f5e`、移除 `OBSIDIAN_CARD_CONTAINER` 藍漸層與模糊，並於 Wave 0 即將 `src/styles/settings.css` 的 `--cockpit-*` 變數別名指向根 Noir Token。
   - 於 `architecturalFitnessGuard.test.ts` 植入單調遞減棘輪計數器（模糊合成數 70→0、硬編碼暗藍底色 600→0、全站微字→0），每波鎖緊天花板防止舊碼回流。
4. **雙側欄與圖表幾何守衛**：
   - 設定中心在 V10 外殼下強制改採頂部橫向四域膠囊導覽，且 `1024px–1366px` 預設折疊外軌至 `60px`（偏好僅存於本機裝置 `localStorage`，不寫入跨機 `BackupStorageRegistry`）。
   - 自繪 SVG/Canvas 圖表僅作表面與軸線調色及字級合規，禁止改動既有的 Squarified Treemap、NAV 與指標計算數學。

---

## 影響與取捨 (Consequences)

- **正向效益**：消除一次性大改 175 支檔案的失控爆炸風險，Wave 0 上線即可見全域炭黑外殼與 0.4 秒級 `Cmd/Ctrl + K` 導航，同時以機器可驗證測試 100% 鎖死 18 項頂部操作、同態過濾與雙欄戰情室版面；GPU 模糊合成層於 Wave 3 歸零，且總外部依賴維持為 0。
- **權衡取捨**：Wave 0–2 過渡期需在 CI 維護雙軌外殼切換邏輯與動態遞減的棘輪數值，並需同步修訂少數斷言舊 `#ef4444` 或 Emoji 字串的既有單元測試（如 `designTokens.test.ts`、`Header.test.ts`），換取三波段期間隨時零風險回退與終局零雙軌技術債。
- **Wave 3b (`#633`) 終局收縮結果（2026-12-09）**：
  - **設定中心單軌收斂 (`S14`)**：`src/styles/settings.css` 與 `SettingsWorkspace.tsx` 已永久轉為單欄 + 頂部橫向四域膠囊導覽，物理移除 `220px` 雙側欄碰撞風險與冗餘 `--cockpit-*` 別名變數。
  - **V9 外殼物理移除 (`Contract`)**：`Header.tsx`、`WorkspaceTabs.tsx`、`?shell=v9` 旁路、`UiShellMode` 及 `App.tsx` V9 渲染分支已全數移除；`WorkspaceTabKey` 與極性／時間格式化純函式收斂至 `src/components/shell/actionSurfaceLedger.ts`，由 `architecturalFitnessGuard.test.ts` 不變量 29 永久守衛。
  - **棘輪終局鎖零與 Debt 0070 收斂**：`architecturalFitnessGuard.test.ts` 不變量 24（模糊合成數）、25（硬編碼暗藍底色數）、28（非測試 TSX 微字數）全部鎖死為 `0`；同步抽取 `src/components/shell/noirSurfaceAuditTestHelper.ts` 收斂跨波段掃描器並關閉 [Debt 0070](../debts/0070-noir-wave-contract-scanner-dry-and-surface-class-consolidation.md)（`RESOLVED`）。
