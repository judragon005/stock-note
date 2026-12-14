# Debt 0071: 主力戰情室舊子卡片歷史色票清零、次要欄位與 HeaderMarketBar 職責瘦身

- **狀態 (Status)**: `RESOLVED`（已於 Spec 0255 / Issues `#645`–`#650` 全量收斂）
- **優先級 (Priority)**: `P3`
- **發現來源**: Spec 0254 `/code-review` 雙軸審查 (Issue `#643` / PR `#644`)
- **標籤**: `Refactor` · `DesignSystem` · `AiForceDashboard` · `CleanCode`

---

## 背景與問題 (Context)

1. **未觸碰舊子卡片之歷史色票與 Emoji 殘留**：主力戰情室底層舊子卡片（如 `ValuationMetricsCard.tsx`、`InstitutionalFlowCard.tsx`、`TaskPanels.tsx`、`TdccDistributionCard.tsx`、`WarRoomPromptCard.tsx` 等）仍殘留歷史 `#94a3b8`、`#ef4444`、`rgba(10,15,28,0.92)` 及功能性 Emoji，未於 Spec 0254 最小 Patch 中全面掃蕩以避免擴大單一 PR 爆炸半徑。
2. **正交模組次要展示欄位與進階整合**：
   - `M1`：`decisionCore.chipHealthScore` / `chipHealthLabel`、`dynamicSignals` 四維標籤（`trendSignal`/`chipSignal`/`momentumSignal`/`riskSignal`）。
   - `M3`：`summaryData.sparklineHistory`（10 日走勢迷你圖）與 `sblBalance`。
   - `M10`：`calculateAlphaResonance` 共振標籤、三類情緒分項比（`retail`/`institutional`/`mainForce`）與 `asOfDateText`。
3. **HeaderMarketBar 單體行數過大與已退場元件清理 (Divergent Change)**：
   - `HeaderMarketBar.tsx` 超過 1,000 行且維持 3 層水平列，同時承載標的搜尋、即時報價列、快選/持倉 HUD 與匯出下拉選單，後續可視需要拆分為獨立呈現子元件並收斂列高。
   - 已自生產路由退場之 `HeaderExportBar.tsx` 與 `TaskPanels.tsx` 內 `KdMaView` / `MacdView`（目前僅餘測試引用）待後續統一退場與測試收斂。
4. **TDCC 官方抓取函式回傳結構與動態持倉清單**：
   - `fetchSymbolTdccHistoryFromOfficial` 採陣列附加 `.rateLimited` 屬性（Primitive Obsession）以維持既有相容，後續重構 TDCC 同步層時可改為 `{ rows, rateLimited }` 明確物件。
   - `weekly-lakehouse-sync.cjs` / `triggerCatchupTask` 觸發 TDCC 漏週批次自癒時目前預設使用 `DEFAULT_PORTFOLIO_SYMBOLS`，後續可對接伺服器端實際持倉與自選股清單。

---

## 預計觸發時機 (Trigger)

於下一波 `AiForceDashboard` 視覺微調或 `HeaderMarketBar` / `TaskPanels` 拆解迭代時一併收斂。
