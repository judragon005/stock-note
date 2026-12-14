# ADR 0255: 主力戰情室 Noir 色票鎖零、頂部指揮列拆解與純代碼追蹤清單 (Tracked Symbols Registry)

- **狀態 (Status)**: Accepted
- **日期 (Date)**: 2026-12-14
- **關聯規格**: [Spec 0255](../specs/0255-war-room-noir-token-zeroing-header-decomposition-and-tdcc-tracked-symbols-spec.md)
- **關聯技術債**: [Debt 0071](../debts/0071-war-room-legacy-subcards-noir-tokens-and-header-bar-cleanup.md)（`RESOLVED`）
- **關聯 Issue**: `#645`（子切片 `#646`–`#650`）

---

## 背景與問題 (Context)

1. **戰情室視覺債與退場死碼殘留**：Spec 0254 完成正交作戰座艙收斂後，16 支在線戰情室子卡片仍殘留約 210 處 `#94a3b8`、85 處 `#ef4444`、9 處深藍底色與 17 處功能性 Emoji；另有 11 支已 0 生產引用之退場卡片（含 `HeaderExportBar` 與 `KdMaView`/`MacdView`）僅靠過時測試維繫。
2. **頂部指揮列千行巨石**：`HeaderMarketBar.tsx` 超過 1,000 行且維持 3 層水平列，同時承載搜尋補全、快選膠囊、即時報價、持倉 HUD 與匯出選單，違反單一職責並壓縮 `1280px` 筆電首屏高度。
3. **TDCC 漏週批次自癒缺乏伺服器端動態標的來源**：個人持倉僅存於瀏覽器 IndexedDB/LocalStorage，伺服器端排程（`weekly-lakehouse-sync.cjs` / `triggerCatchupTask`）無法得知實際持倉與關注標的，始終回退至硬編碼 21 檔預設清單；且官方抓取函式以陣列動態掛載 `.rateLimited` 屬性傳遞限流狀態。

---

## 架構決策 (Decision)

1. **採 Expand–Contract 物理清除退場死碼並鎖死戰情室色票棘輪**：
   - 先抽離共用純模組（`dashboardExportActions.ts`、`alphaResonanceEngine.ts` 與 `calculateOverallHealthScore`），隨後物理刪除 11 支退場元件與 `KdMaView`/`MacdView`，淨減 4,700+ 行死碼。
   - 於 `architecturalFitnessGuard.test.ts` 新增 **不變量 30**，複用 `noirSurfaceAuditTestHelper.ts` 永久鎖定戰情室非測試檔歷史色票（`#94a3b8`/`#ef4444`/深藍底）與功能性 Emoji `=== 0`。
2. **頂部指揮列拆解為 3 獨立子元件並收斂為緊湊 2 層**：
   - 拆出 `HeaderCommandRow`、`HeaderExportMenu`、`HeaderQuoteHudRow` 與 `headerMarketBarUtils`，將 `HeaderMarketBar.tsx` 主協調檔瘦身至 `259` 行，並於 `architecturalFitnessGuard.test.ts` 不變量 5 鎖定 `<= 350` 行上限。
   - 正交模組 `M1`/`M3`/`M10` 以單行標籤帶／純 SVG 迷你走勢圖／進度條常駐呈現次要量化欄位，嚴守 Zero-Mock（缺值呈現 `--`）。
3. **建立「純代碼追蹤清單 (`tracked_symbols`)」零隱私同步契約**：
   - 於本機市場湖倉 SQLite 新增 `tracked_symbols` 表，欄位嚴格限縮於 `symbol`、`market`、`source`（`portfolio` | `watchlist`）與 `updated_at`，**嚴禁儲存任何股數、成本、損益或個人財務資料**。
   - 新增受 NAS 邊界守衛保護之 `POST /api/market/tracked-symbols` 端點：強制校驗 `Array.isArray(body.symbols)`（畸形輸入回傳 HTTP `400` 拒收且不清空原表），採白名單正規化與單一事務原子置換；前端以 `hasSyncedTrackedRef` 支援出清歸零與防首次空值誤覆寫。
   - 官方 TDCC 抓取函式 `fetchSymbolTdccHistoryFromOfficial` 改回傳明確物件 `{ rows, rateLimited }`；週同步與追趕任務優先消費 `tracked_symbols`，空表時自動回退至預設清單。

---

## 影響與取捨 (Consequences)

- **正向效益**：徹底關閉 Debt 0071，主力戰情室 100% 符合 Noir Keynote V10 並由靜態守門防復發；TDCC 漏週自癒改以用戶真實追蹤標的驅動且零財務隱私落地湖倉。
- **權衡取捨**：因伺服器端嚴格不落盤個人帳本，追蹤清單僅涵蓋公開代碼且仰賴前端使用戰情室時靜默同步；冷啟動尚未同步前仍安全回退至預設 21 檔清單。
