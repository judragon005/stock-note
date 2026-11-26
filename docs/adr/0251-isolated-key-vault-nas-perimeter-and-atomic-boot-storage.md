# ADR 0251: 系統免疫強化 Wave 4 — 獨立加密金鑰庫 (Isolated Key Vault)、NAS 認證邊界與前端 Code-Splitting／原子儲存核心

- **狀態 (Status)**: Accepted
- **日期 (Date)**: 2026-11-26
- **關聯規格**: [Spec 0251](../specs/0251-isolated-key-vault-nas-perimeter-and-atomic-boot-storage-spec.md)
- **關聯 Issue**: `#617`
- **清償技術債**: [Debt 0046](../debts/0046-centralized-key-vault-and-nas-proxy-mesh.md)、[Debt 0069](../debts/0069-isolated-vault-auth-boundary-and-frontend-perf-storage.md)

---

## 背景與問題 (Context)

1. **NAS 暴露面與金鑰安全債**：`nas-server.cjs` 綁定 `0.0.0.0:3000` 且 `/api/proxy` 設定 `Access-Control-Allow-Origin: *`，缺乏認證與 `Origin`/`Referer` 校驗；`backfill-all`/`cancel`/`reset` 未鎖定 HTTP Method 導致跨站 GET CSRF 風險；雙 `Dockerfile` 預設以 `root` 執行；`index.html` 殘留 `'unsafe-eval'` 且 HTTP 回應缺少 `Content-Security-Policy`（含 `frame-ancestors 'none'`）。
2. **跨裝置金鑰隔離與假加密死碼**：前端明文儲存 `STOCK_TRACKER_API_KEYS_V1`、`apiKeyStorage.ts` 採固定鹽值 XOR 混淆卻未接線 `cryptoEngine.ts` Web Crypto AES-256-GCM、`SmartKeyRotator.executeWithRotation()` 生產調用 0 次，且 5 處前端業務管線將 API Key 放入 URL Query Param。若將金鑰表與公開 `market_history.db` 共庫，每週 `VACUUM INTO` 滾動備份將導致金鑰外洩。
3. **儲存寫入競態與雙倍備份膨脹**：`App.tsx` 部分寫入副作用缺少 `isStorageInitialized` 閘門，清空 `localStorage` 冷啟動時範例交易會與 `initializeStorageAsync()` 競態覆毀真實 IndexedDB 帳本；6 個集合型 store 採分離式 `dbClear().then(dbBatchPut)` 觸發併發亂序覆寫；`exportFullDatabaseJSON` 同時於 `payload` 與 `data` 雙份序列化全庫。
4. **首屏零 Code-Splitting 與靜態字典耦合**：全站 `React.lazy()` 為 0，首屏同步 JS 超過 2.1 MB（13 工作區、12 顆彈窗與 308.6 KB `stockDictionary.ts` 全部靜態打入首屏入口）。

---

## 架構決策 (Decision)

1. **物理隔離金鑰庫 (`vault.db`) 與後端代注網格 (`Server-Side Credential Injection Mesh`)**：
   - 金鑰庫強制落盤於獨立目錄（`VAULT_DIR`，預設 `/app/.scratch/vault/vault.db`、`0600` 權限），與 `market_history.db` 完全分離，免疫湖倉備份側通道外洩。
   - Master Key 採 `VAULT_MASTER_KEY` 環境變數優先；未設時首次啟動於 `VAULT_DIR/.vault-master.key`（`0600`、`.gitignore` 排除）自動生成 32-byte 隨機密鑰，兼顧零設定門檻與 24/7 無人值守排程運作（拒絕強制人工重啟解鎖之 PBKDF2 方案）。
   - NAS 在線模式下金鑰永不回傳明文給前端（僅回傳遮罩末 4 碼），所有外部業務請求經 `/api/proxy/financial/:provider` 與重構後 `probe-key` 由後端代注憑證、合規 `User-Agent` 並執行 429 輪替；純靜態離線模式拔除假 XOR 改接真實 Web Crypto AES-256-GCM 並接線 `SmartKeyRotator.executeWithRotation()`。
2. **NAS 雙層邊界守衛 (`NAS Perimeter Guard`)、HTTP CSP 與非 Root 容器**：
   - 移除 `Access-Control-Allow-Origin: *`，改依 Same-Origin / `ALLOWED_ORIGINS` 白名單校驗；所有寫入與代理路由強制驗證 `Origin`/`Referer` 並鎖定突變端點僅接受 `POST`（非 `POST` 回 `405`）。
   - 支援選配 `NAS_ACCESS_TOKEN`（以 `crypto.timingSafeEqual` 驗證 Bearer 或 `HttpOnly; SameSite=Strict` Cookie），未設時維持區網單人開箱並顯示安全狀態徽章。
   - 移除 `index.html` `'unsafe-eval'`，由 `nas-server.cjs` 統一注入 HTTP `Content-Security-Policy`（含 `frame-ancestors 'none'`）；雙 `Dockerfile` 建立隔離目錄、`chown -R node:node` 並切換 `USER node`。
3. **冷啟動水合閘門 (`Boot Hydration Gate`) 與單一寫入原子儲存置換 (`Atomic Store Replacement`)**：
   - `App.tsx` 所有持久化 `useEffect` 一律強制受 `isStorageInitialized` 守衛，消除匯入後雙重寫入。
   - `db.ts` 提供單一 `readwrite` Transaction 內原子替換原語（`dbReplaceStoreAtomic`）與 per-store Promise 序列化佇列；`localStorage` 遇配額上限安全降級以 IndexedDB 為單一真相；`exportFullDatabaseJSON` 僅輸出單份 `payload`（匯入端維持 `payload || data` 100% 向下相容歷史 V1 備份）。
4. **多級分層 Code-Splitting、308 KB 字典延遲水合與 CI 20 條免疫棘輪**：
   - 首屏保留 `'portfolio'` 同步渲染，其餘 11 個工作區與 12 顆彈窗全面改為 `React.lazy` + 條件掛載；`stockDictionary.ts` 透過輕量同步快取（已持倉＋動態註冊）與延遲 `import()` 非同步水合移出首屏同步關鍵路徑，並解除 `vite.config.ts` 巨石 `app-engines` 綁定。
   - `architecturalFitnessGuard.test.ts` 由 14 條擴充至 **20 條靜態不變量**（不變量 15–20），永久鎖死 0 假 XOR、0 `CORS: *`、雙 `Dockerfile` 非 root、0 `'unsafe-eval'` + HTTP CSP、`App.tsx` `React.lazy` 門檻與 0 分離式 `dbClear().then(dbBatchPut)`。

---

## 影響與取捨 (Consequences)

- **正向效益**：完成系統免疫強化四波收官（全站 **69/69 技術債 100% `RESOLVED`**）；NAS 在線模式達成前端零明文金鑰落地與跨裝置無縫共享；首屏同步 JS 體積壓降 $\ge 60\%$；備份檔體積減半且根除冷啟動與併發寫入資料遺失風險。
- **權衡取捨**：308 KB 字典延遲水合在極少數冷啟動首幀可能短暫以代碼顯示未快取之冷門標的名稱，於背景動態載入完成後自動觸發一次靜默名稱水合，以極小代價換取首屏體積大幅削減；多使用者 RBAC 與 OAuth 仍列為 Out of Scope，維持單人私有雲極簡定位。
