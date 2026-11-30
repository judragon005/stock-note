# ADR 0252: 設定中心全域重組、全站備份完整性加固與 Obsidian Dark Cockpit 控制平面視覺重構

- **狀態 (Status)**: Accepted
- **日期 (Date)**: 2026-11-30
- **關聯規格**: [Spec 0252](../specs/0252-settings-control-plane-reorg-data-integrity-and-obsidian-redesign-spec.md)
- **關聯 Issue**: `#619`

---

## 背景與問題 (Context)

對設定中心及其周邊儲存、憑證、排程與備份鏈路進行全量稽核後，確認系統在四個關鍵維度存在結構性缺陷：

1. **P0 資料安全與備份保真度缺陷**：交易消毒層強制 `shares > 0`，導致合法的純現金股利（`DIVIDEND`）、拆股（`STOCK_SPLIT`）、減資（`CAPITAL_REDUCTION`）與公開收購（`TENDER_OFFER`）於備份還原時靜默丟棄；快照還原將 `priceMetadata` 錯寫至 `settings` 儲存區且仍採用非原子 `await dbClear + dbBatchPut`；還原空集合未同步清理 `localStorage` 造成冷啟動殭屍資料復活；20+ 個高價值使用者偏好鍵與離線加密金鑰未納入全庫備份；券商表單 `parseFloat || fallback` 靜默篡改合法 `0` 費率。
2. **Isolated Key Vault 雙腦污染與假測活**：NAS 模式下重複「主要金鑰 `onBlur`」輸入框會將遮罩字串 `••••1234` 誤寫回本地 WebCrypto 池並二次遮罩成 `•***4`；後端缺啟用切換路由與 `cooldownUntil` 摘要；前後端測活對 4xx/5xx 與 HTTP 200 業務錯誤 JSON 給予假綠燈且 FMP 仍用已棄用 `/api/v3/`；介面殘留 4 個零消費幽靈供應商、孤兒全域代理卡片與 492 行 `ApiKeyPoolManager` 死碼。
3. **後端湖倉遙測斷鏈與無條件輪詢洩漏**：`/api/market/sync-status` 呼叫 `getLaneRetrySnapshot()` 漏傳 `dbPath` 導致無視 SQLite `scheduler_lane_state`；美股回補以合成乘法回報假筆數且重跑不歸零子計數器；前端存在閒置與隱藏分頁仍每 3 秒發送請求之輪詢洩漏、無 `AbortController` 與 `401` 處理。
4. **資訊架構膨脹與視覺噪音**：`SettingsWorkspace.tsx` 膨脹至逾 2,200 行縱向瀑布，Header 另維持 3 顆重複彈窗（`BrokerAccountsModal`、`FrictionCenterModal`、`ExportDatabaseModal`），全頁殘留 13 處裸原生 `alert()`/`confirm()`、無效旋轉類名與功能性 Emoji。

---

## 架構決策 (Decision)

1. **全站備份白名單註冊表 (`BackupStorageRegistry`) 與原子零殭屍還原（PR-1）**：
   - 建立 `src/utils/backupStorageRegistry.ts` 統一宣告 13 個 IndexedDB 儲存區與 24 個高價值使用者 `localStorage` 鍵（含脫敏分級與離線加密金鑰），升級匯出至向下相容之 `schemaVersion: '2.1.0'`（100% 相容 V1/V2）。
   - `sanitizeTradeRecord` 允許 `DIVIDEND`/`STOCK_SPLIT`/`CAPITAL_REDUCTION`/`TENDER_OFFER` 之 `shares >= 0` 並依市場推導美股缺省帳戶；`restoreSystemSnapshot` 與 `importFullDatabaseJSON` 全面改採 `dbReplaceStoreAtomic`、修正 `priceMetadata` 儲存區並同步清空／覆寫 `localStorage` 鏡像；E2EE 動態傳遞 `crypto.iterations` 並拆分解密與匯入錯誤歸因。
   - `getLocalStorageInspectionStats` 誠實反映 IndexedDB 健康狀態與全部 13 儲存區，企業行動雙層清除，股票字典掛載等待 `loadFullStockDictionary()` 且物理分離 `USER_CUSTOM` 與官方同步快取（獨立計數興櫃 `esbCount`）。
2. **Isolated Key Vault 單腦收斂與誠實測活引擎（PR-1）**：
   - 後端 `vault-db-core.cjs` / `vault-proxy-mesh.cjs` 補齊 `cooldownUntil` 與 `PATCH /api/vault/keys/:id`；前後端測活嚴格拒絕 HTTP 4xx/5xx 與 FinMind/FMP HTTP 200 業務錯誤 JSON、升級 FMP 至 `/stable/`、本地探針回應截斷對齊 4,096 字元。
   - 前端移除重複 `onBlur` 與 4 幽靈供應商／孤兒代理卡片，僅保留 5 活躍供應商（FinMind、Tiingo、FRED、FMP、SEC EDGAR），修復二次遮罩與 NAS 模式失敗不落盤本地池。
3. **後端湖倉遙測路徑修復、回補真實計數與增量 Vacuum（PR-1）**：
   - `/api/market/sync-status` 傳入實際 `dbPath` 直讀 `scheduler_lane_state`；回補啟動與重設歸零子計數器並回報美股真實寫入筆數，重設鎖定連動協調器 `releaseStaleGlobalSyncLock`；新增受 `POST` + Same-Origin + `NAS_ACCESS_TOKEN` 守門之 `POST /api/market/maintenance/vacuum`；收斂殘留硬編碼門檻至 `sync-thresholds.cjs` SSOT。
4. **Obsidian Dark Cockpit 四域控制平面、重複 Modal 收斂與 CI 靜態守門（PR-2）**：
   - 建立零外部依賴語意化樣式表 `src/styles/settings.css`（90-8-2 暗艙色票、48px 狀態摘要條、220px 左軌導覽、$\le 900\text{px}$ 橫向膠囊、`:focus-visible`、`prefers-reduced-motion` 與 `.spin-animation`）。
   - 將 `SettingsWorkspace.tsx` 瘦身為 ~210 行四域控制平面外殼，抽離 `BrokersFrictionTab`（修復 0 費率／複委託 `minFee`／2.8 折並合流 AMT／二代健保警示）與 `DataVaultTab`（雙模備份、四維時光機、13 儲存區監控、股票字典與 Danger Zone），重構 `MarketScheduleHubSection`（`/healthz` + 7 維缺口 + 增量 Vacuum + 閒置 0 輪詢 + `AbortController` + `401` 處理）。
   - 物理刪除 `ApiKeyPoolManager.tsx`、`BrokerAccountsModal.tsx`、`FrictionCenterModal.tsx`、`ExportDatabaseModal.tsx`；設定中心 0 處原生 `alert()`/`confirm()` 全轉 `ConfirmActionModal` (`ModalShell`)。
   - 擴充 `architecturalFitnessGuard.test.ts` 至 **23 條靜態不變量**（新增不變量 21–23：禁非原子 `await dbClear`、禁設定區裸 `alert`/`confirm`、禁無效旋轉類名且強制死碼已刪除）。

---

## 影響與取捨 (Consequences)

- **正向效益**：根除 P0 備份靜默丟資料、空集合還原殭屍復活與 NAS Vault 雙腦污染；`SettingsWorkspace.tsx` 主檔由 2,385 行精簡至 ~240 行（單檔縮減 ~90%），並物理移除 4 份重複彈窗與死碼元件（共逾 1,600 行），維持零新增外部依賴且前後端全量測試與 CI 靜態守門 100% 綠燈。
- **權衡取捨**：Header 快捷按鈕改為切入設定中心對應子分頁（`brokers` / `vault`）而非彈出獨立覆蓋窗，換取單一真相來源與零雙軌維護分歧；本規格不更動設定中心以外之其他 12 個工作區樣式，`settings.css` 暗艙原語留供後續迭代複用。
