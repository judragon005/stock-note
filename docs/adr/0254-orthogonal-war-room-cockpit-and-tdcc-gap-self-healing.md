# ADR 0254: 主力戰情室正交作戰座艙收斂與 TDCC 斷層自癒契約

- **狀態 (Status)**: Accepted
- **日期 (Date)**: 2026-12-14
- **關聯規格**: [Spec 0254](../specs/0254-orthogonal-war-room-cockpit-and-tdcc-gap-self-healing-spec.md)
- **關聯 Issue**: `#643`

---

## 背景與問題 (Context)

1. **TDCC 斷層雙重競態**：實機查核 `market_history.db` 發現 `2026-12-04` 全市場因漏跑單週 OpenData 快照而僅餘 `27` 檔；但 `market-freshness-service` 僅查 `MAX(date)` 導致 `12-11` 入庫後即永久判定新鮮，且前端 `enrichmentPending` 輪詢僅 `4.5s`（遠低於後端 `15s` 背景補齊上限），使已自癒寫庫之標的仍於畫面停滯顯示虛線斷層。
2. **戰情室資訊熵稀釋**：主力戰情室歷經增量貼片演化為 `22` 塊卡片與 `5` 個頁籤，其中 `8` 張卡片重複表述多空分數／結論、`2` 個獨立頁籤（KD+MA / MACD）與主圖副圖完全重疊，且殘留藍偏底色（`#0B101B`）未統一收斂至 `Noir Keynote V10` (`DESIGN.md`)。

---

## 架構決策 (Decision)

1. **建立「TDCC 斷層自癒契約 (TDCC Gap Self-Healing Contract)」**：
   - 拒絕線性內插造假（守住 Zero-Mock），亦拒絕全市場 2,300 檔暴力爬蟲（守住反限流合規）。
   - 採「前端 15s 退避熱重繪 + Card 缺週日期提示與手動觸發補齊 + 持倉／自選股漏週批次自癒（連續 3 次 403/429 熔斷）」三層閉環，並統一 FinMind 環境變數讀取（`FINMIND_TOKEN || FINMIND_API_KEY`）。
2. **採「正交作戰座艙 (Orthogonal War Room Cockpit)」拓撲收斂，保留計算引擎契約零破壞**：
   - 視圖層將 `22` 塊卡片收斂為 `10` 塊正交模組（`M1`–`M10`）+ `1` 進階折疊抽屜（`06 預測路徑` 與 `WarRoomPromptCard`），將 `5` 頁籤收斂為 `3` 頁籤（`綜合戰情座艙` / `風控與壓力測試` / `原始數據與稽核`），將雙層頂欄合體為單列指揮列。
   - 不變動 `AiForceDashboardReport` 核心計算引擎輸出結構，確保匯出管線與提示詞中樞零回歸。
3. **視覺 100% 鎖定 `Noir Keynote V10` (`DESIGN.md`)**：
   - 全戰情室全面收斂至純中性炭黑三階梯（`#09090b` / `#111114` / `#18181b`）、WCAG AA 靜音灰（`#82828b`）、單一信號橙（`#ff7a1a`）與雙市場極性色票（`#f43f5e` / `#10b981`），由既有 `Visual Token Ratchet` 守門確保 0 退化。

---

## 影響與取捨 (Consequences)

- **正向效益**：消除 TDCC 補齊完成卻卡在舊斷層畫面的信任落差；主力戰情室垂直滾動高度縮減約 `45%~50%`，決策信噪比大幅提升且 100% 保留所有量化指標與原始數據稽核路徑。
- **權衡取捨**：收斂為 `M1`–`M10` 與 `3` 頁籤需同步更新既有關聯元件測試（如 `AiForceDashboardView.test.tsx`、`TaskViewsSwitcher` 測試）；此外非持倉冷門標的之漏週仍採按需補齊而非預先全市場補爬，換取零官方限流風險。
