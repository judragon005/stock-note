# Spec 0251: 系統免疫強化 Wave 4 — 獨立加密金鑰庫 (Isolated Key Vault)、NAS 認證邊界與前端 Code-Splitting／原子儲存核心

## Problem Statement

五路正交法醫審計（Spec 0247）與私有雲架構診斷（[Debt 0046](../debts/0046-centralized-key-vault-and-nas-proxy-mesh.md)、[Debt 0069](../debts/0069-isolated-vault-auth-boundary-and-frontend-perf-storage.md)）揭露本系統在「憑證隔離與跨裝置共享、NAS 邊界認證與容器權限、前端儲存原子性、以及首屏打包膨脹」四個面向存在最後一批關鍵結構性債務：

1. **NAS 零認證暴露、跨站 GET CSRF 與容器 Root 權限風險**：
   - NAS 生產伺服器監聽 `0.0.0.0:3000` 卻無任何認證邊界與來源（`Origin`/`Referer`）校驗，通用代理路由更直接開放 `Access-Control-Allow-Origin: *` 與 `Access-Control-Allow-Headers: *`。
   - 市場中介層多個具寫入副作用的回補控制路由（全市場回補、取消、重置）未鎖定 HTTP Method，存在跨站 GET CSRF 觸發背景爬蟲或重置狀態的風險。
   - 雙組容器建置檔（Dockerfile）皆未設定非特權使用者，預設以 `root` 執行 Node.js 進程；前端 CSP `<meta>` 仍含 `'unsafe-eval'`，且伺服器 HTTP 回應未注入含 `frame-ancestors 'none'` 的 `Content-Security-Policy` 標頭。
2. **金鑰跨裝置孤島、假加密混淆與前端 Query Param 明文外洩**：
   - 金鑰僅存於瀏覽器單一 Origin，跨電腦與手機（或 LAN IP 與 Tailscale IP）訪問同一台 NAS 時無法共享；且 5 處前端外部金融管線與測活探針仍將 API Key 拼接於 URL Query Param 傳輸。
   - 前端金鑰儲存一邊以明文 JSON 寫入 `STOCK_TRACKER_API_KEYS_V1`，另一邊於金鑰池儲存模組使用固定鹽值 XOR 混淆卻宣稱 Web Crypto 256-bit；已實作的真 Web Crypto AES-256-GCM 引擎與 `SmartKeyRotator.executeWithRotation()` 在金鑰業務層之生產調用次數皆為 0。
   - 若直接將金鑰表建置於公開湖倉資料庫（`market_history.db`），每週 `VACUUM INTO` 滾動備份將產生嚴重憑證外洩側通道。
3. **冷啟動範例資料反殺真實帳本、併發清空競態與雙倍備份序列化**：
   - 應用程式掛載階段，交易紀錄與會計視角之持久化副作用缺少「冷啟動水合閘門（`isStorageInitialized`）」。當使用者清空瀏覽器 `localStorage` 但 IndexedDB 仍存有真實交易帳本時，初始掛載會載入範例資料並發起非同步清空覆寫，與非同步水合流程競態並可能摧毀真實帳本。
   - 6 個集合型儲存區全數採用兩段分離式非同步交易（`dbClear().then(dbBatchPut)`）且不等待完成，短時間連續寫入會觸發亂序交錯覆寫；同時全量同步寫入 5MB 受限的 `localStorage`，大帳本易觸發配額例外。
   - 全庫備份匯出（`exportFullDatabaseJSON`）同時於 `payload` 與 `data` 兩處重複序列化完全相同的 6 張資料表與快照，導致備份檔體積與記憶體開銷無意義膨脹 2 倍。
4. **全站零 Code-Splitting 與 308 KB 靜態字典鎖死首屏**：
   - 主應用入口零使用 `React.lazy()`，13 個工作區視圖與 12 顆彈窗全部同步靜態匯入並常駐於初始束中，導致首屏同步 JS 體積超過 2.1 MB。
   - 體積達 308.6 KB 的全市場股票字典透過名稱解析、即時報價與 ETF 穿透三條首屏引擎依賴鏈被強拉進首屏主束，且打包設定將全部引擎綁死於單一巨石 chunk。

---

## Solution

執行系統免疫強化最終收官波 **Wave 4（Spec 0251）**，嚴守 KISS（零新增外部執行期依賴）與向下相容原則，同步清償 [Debt 0046](../debts/0046-centralized-key-vault-and-nas-proxy-mesh.md) 與 [Debt 0069](../debts/0069-isolated-vault-auth-boundary-and-frontend-perf-storage.md)，達成全站 **69/69 技術債 100% `RESOLVED`**：

1. **物理隔離加密金鑰庫 (`Isolated Key Vault`) 與後端代注憑證代理網格 (`Server-Side Credential Injection Mesh`)**：
   - 建立獨立於公開湖倉之外的 `vault.db`（獨立隔離目錄、`0600` 檔案權限、AES-256-GCM 隨機 IV 加密），主金鑰採環境變數優先、未設時於隔離目錄自動生成 `0600` 隨機金鑰檔兜底，支援 24/7 無人值守背景排程。
   - 提供憑證零回傳管理 API（僅回傳遮罩末 4 碼與啟用狀態）與統一後端代注代理端點，由伺服器端解密注入 API Key、合規 SEC `User-Agent` 與執行 429 智慧輪替，使 NAS 在線模式下瀏覽器端明文金鑰暴露面歸零並實現跨裝置無縫共享。
   - 純靜態離線環境平滑降級至瀏覽器儲存，徹底拔除假 XOR 混淆，全面接線真 Web Crypto AES-256-GCM 加密並將 5 處前端業務管線正式接入 `SmartKeyRotator.executeWithRotation()`。
2. **NAS 雙層邊界守衛 (`NAS Perimeter Guard`)、HTTP CSP 加固與非 Root 容器**：
   - 徹底移除 `Access-Control-Allow-Origin: *`，改依 Same-Origin 與可配置白名單驗證；所有寫入與代理端點強制驗證 `Origin`/`Referer`，且突變路由強制鎖定僅接受 `POST`（非 `POST` 回應 `405`）。
   - 提供選配 `NAS_ACCESS_TOKEN` 認證閘門（常數時間比對 Bearer 或 `HttpOnly; SameSite=Strict` Session Cookie），前端複用既有 `PassphraseModal` 提供一次性安全解鎖。
   - 移除前端 CSP `'unsafe-eval'`，由 NAS 伺服器於所有 HTTP 回應注入 `Content-Security-Policy`（含 `frame-ancestors 'none'`）；雙組 Dockerfile 改採最小權限非 root 進程（`USER node`）並正確配置隔離目錄權限。
3. **冷啟動水合閘門 (`Boot Hydration Gate`)、單一寫入原子儲存置換與單份備份瘦身**：
   - 補齊主應用所有持久化副作用之水合閘門並消除匯入路徑重複雙寫，徹底阻斷冷啟動範例資料覆寫真實 IndexedDB 帳本。
   - 以單一 `readwrite` Transaction 內原子替換原語與 per-store 序列化佇列取代全部 6 處分離式 `dbClear().then(dbBatchPut)`；大型集合寫入 `localStorage` 遇配額上限優雅降級並以 IndexedDB 為單一真相。
   - 全庫備份匯出收斂為單份標準 `payload` 結構（體積直降約 50%），匯入驗證層維持 `payload || data` 100% 向下相容歷史備份檔。
4. **多級分層 Code-Splitting、308 KB 字典延遲水合與 CI 20 條免疫棘輪**：
   - 僅保留預設持倉工作區同步渲染，其餘 11 個工作區與 12 顆彈窗全面改為 `React.lazy()` 與條件掛載搭配統一骨架屏；透過輕量同步快取與背景動態載入水合，將 308 KB 全市場字典徹底移出首屏同步關鍵路徑，並優化打包切塊策略使首屏同步 JS 壓降 $\ge 60\%$。
   - 架構適應度靜態守門升級至 **20 條不可逆不變量**（不變量 15–20），鎖死 0 假 XOR、0 萬用字元 CORS、非 root 容器、0 `'unsafe-eval'` + HTTP CSP、最低 `React.lazy` 門檻與 0 分離式清空競態。

---

## User Stories

1. 作為在電腦與手機間透過不同 IP（LAN / Tailscale）操作私有雲 NAS 的投資者，我希望所有金融 API 金鑰集中加密存放於 NAS 獨立金鑰庫中，在任一裝置登入後自動共用設定，不再受限於單一瀏覽器 Origin 隔離。
2. 作為重視資料隔離與定期湖倉備份的 NAS 管理員，我希望金鑰庫物理存放於與公開市場湖倉（`market_history.db`）分離的獨立目錄與獨立加密檔案（`vault.db`，`0600` 權限），確保每週 `VACUUM INTO` 滾動備份湖倉時絕不夾帶任何 API 金鑰。
3. 作為希望開箱即用又能自訂密鑰的私有雲部署者，我希望在未設定 `VAULT_MASTER_KEY` 環境變數時，系統首次啟動自動於隔離目錄生成 `0600` 權限的 32-byte 隨機主金鑰檔以支援 24/7 背景排程；當我指定 `VAULT_MASTER_KEY` 時則優先採用我的環境變數密鑰。
4. 作為注重隱私的投資者，我希望在 NAS 在線模式下，瀏覽器設定頁與網路請求中永遠不會出現明文 API 金鑰（僅顯示末 4 碼遮罩預覽），所有外部金融查詢（FinMind、FMP、FRED、Finnhub、Tiingo、SEC EDGAR 等）皆由後端代注憑證與合規 `User-Agent`。
5. 作為配置多組免費 API 金鑰以突破速率限制的重度使用者，我希望無論在 NAS 後端代注網格或純靜態離線模式下，當單一金鑰遭遇 HTTP 429 限流時，系統皆能自動透過 `SmartKeyRotator` 退避並無縫輪替至下一組可用金鑰。
6. 作為在無後端環境（純靜態網頁或本機離線）開啟應用的使用者，我希望系統自動平滑降級至瀏覽器儲存，並以真實 Web Crypto AES-256-GCM 保護我的 API 金鑰，徹底汰換既有的固定鹽值 XOR 假加密與明文 `STOCK_TRACKER_API_KEYS_V1`。
7. 作為將 NAS 部署於區網或反向代理後方的使用者，我希望系統預設關閉 `Access-Control-Allow-Origin: *` 並強制驗證 `Origin`/`Referer` 與 `POST` 方法，防止我瀏覽其他外部惡意網頁時，被跨站腳本或 `<img>` 標籤觸發回補爬蟲或濫用我的外部代理。
8. 作為需要額外存取防護的 NAS 擁有者，我希望透過設定單一環境變數 `NAS_ACCESS_TOKEN` 即可啟用全站敏感 API 認證閘門，並在瀏覽器透過遮罩密碼彈窗一次輸入解鎖後以 `HttpOnly; SameSite=Strict` Cookie 維持工作階段；未設定時則維持區網單人開箱體驗並顯示清晰安全狀態提示。
9. 作為重視容器安全基線的維運者，我希望 Docker 映像檔以非特權使用者（`USER node`）執行服務進程，且所有 HTTP 回應皆攜帶不含 `'unsafe-eval'` 並包含 `frame-ancestors 'none'` 的嚴格 `Content-Security-Policy` 標頭，防止點擊劫持與容器提權風險。
10. 作為長期累積數百筆交易紀錄的投資者，當我清除瀏覽器快取或 `localStorage` 後重新開啟應用時，我希望系統優先等待 IndexedDB 完整水合真實帳本，絕不允許冷啟動預設範例交易覆蓋並摧毀我的真實歷史帳本。
11. 作為快速連續新增、編輯或批次匯入交易與現金流的使用者，我希望每一次寫入 IndexedDB 都在單一原子事務與序列化佇列中依序執行，徹底杜絕快速操作下發生清空競態導致資料靜默遺失或舊資料倒灌覆蓋新資料。
12. 作為持有多年大量歷史股價與交易資料的投資者，當 `localStorage` 接近 5MB 瀏覽器配額上限時，我希望系統自動以 IndexedDB 作為主儲存事實來源並安全降級 `localStorage` 寫入，絕不因 `QuotaExceededError` 中斷記帳或遺失變更。
13. 作為定期匯出全庫 JSON 備份的使用者，我希望匯出的備份檔案只包含單份標準 `payload` 資料結構（檔案體積直接減半），同時系統仍能 100% 向下相容匯入我過去留存的舊版僅含 `data` 欄位之備份檔。
14. 作為從手機或低頻寬網路首次打開應用的使用者，我希望首屏僅同步載入「持倉總覽」核心所需之最小程式碼（體積較現況削減至少 60%），在切換至戰情室、財報分析、慢富週期、退休試算或開啟彈窗時才按需載入對應模組並顯示平順骨架屏。
15. 作為首次進入持倉總覽的使用者，我希望 308 KB 的全市場 2,900 檔股票字典不再阻塞首屏同步下載；已持倉標的與常用標的名稱能即時呈現，完整字典則於背景動態載入並自動完成靜默水合，搜尋交易彈窗與 ETF 穿透功能維持 100% 完整可用。
16. 作為在設定頁測試外部 API Key 有效性的使用者，我希望測活功能在 NAS 模式下直接委派後端代測或受控探針，不在瀏覽器 URL Query Param 中暴露金鑰，同時維持準確的 HTTP 狀態碼與延遲回報。
17. 作為守護系統長期品質的架構師，我希望 CI 靜態架構適應度守門擴充至 20 條硬不變量，一旦未來任何提交重新引入假 XOR、萬用字元 CORS、root 容器、`'unsafe-eval'`、靜態巨石載入或分離式 `dbClear().then(dbBatchPut)`，自動化測試立即阻斷合併。
18. 作為全站既有功能使用者，我希望完成 Wave 4 收官迭代後，全專案 69 筆技術債 100% 清償結案，且既有台美股記帳、湖倉排程、戰情室、股利日誌與 E2EE 備份維持 100% 綠燈零回歸。

---

## Implementation Decisions

- **決策 1（Isolated Key Vault 與後端代注憑證代理網格契約）**：
  - **物理隔離落盤**：新增獨立金鑰庫核心模組管理 `vault.db`，預設路徑位於與公開湖倉（`market_history.db`）分離的專屬目錄（優先讀取 `VAULT_DB_PATH`，其次 `VAULT_DIR/vault.db`，容器預設 `/app/.scratch/vault/vault.db`），檔案與密鑰檔均於 POSIX 環境強制設為 `0600` 權限，徹底排除於湖倉每週 `VACUUM INTO` 備份範圍外。
  - **加密原語與主金鑰生命週期**：採用 Node.js 原生 `node:crypto` `aes-256-gcm`（每筆記錄獨立隨機 12-byte IV + 16-byte AuthTag，密文含版本前綴以利未來輪換）。Master Key 優先讀取 `VAULT_MASTER_KEY` 環境變數（支援 64-hex 或 SHA-256 衍生為 32-byte）；未設定時首次啟動於隔離目錄自動生成 `.vault-master.key`（`0600`）並納入 `.gitignore`。
  - **後端 API 契約（金鑰零回傳）**：
    ```ts
    // GET /api/vault/keys — 僅回傳遮罩預覽，嚴禁回傳明文
    export interface VaultKeySummary {
      id: string;
      provider: string;          // 'finmind' | 'fmp' | 'fred' | 'finnhub' | 'tiingo' | 'alphavantage' | 'polygon' | 'coingecko'
      label: string;
      maskedPreview: string;     // 例：'••••a1b2'
      enabled: boolean;
      status: 'ACTIVE' | 'COOLDOWN' | 'INVALID';
      updatedAt: string;
    }

    // POST /api/vault/keys — 新增或更新金鑰（寫入前即加密）
    // DELETE /api/vault/keys/:id — 刪除指定金鑰
    // POST /api/vault/probe — 依 keyId 或 provider 由後端解密代測有效度
    // POST /api/proxy/financial/:provider — 統一後端代注代理，由後端組裝目標白名單 URL、注入憑證與合規 User-Agent 並執行 429 輪替
    ```
  - **背景排程聯通**：後端湖倉採集管線（宏觀情緒、美股報價、台股集保等）優先自 `vault.db` 讀取對應 Provider 有效金鑰，再回退 `process.env.*`，實現前後端與 24/7 排程單一金鑰事實來源。
  - **純靜態離線模式與 `SmartKeyRotator` 接線**：當健康探測確認無本地/NAS 後端時，前端平滑降級至瀏覽器儲存，徹底刪除固定鹽值 XOR 混淆邏輯，改接既有 Web Crypto AES-256-GCM 引擎並提供由舊明文 `STOCK_TRACKER_API_KEYS_V1` 一次性自動遷移並清除明文鍵；全部 5 處前端外部金融業務管線在在線模式改走後端代注網格、離線模式強制經由 `SmartKeyRotator.executeWithRotation()` 執行。

- **決策 2（NAS 雙層認證邊界、HTTP CSP 與非 Root 容器加固）**：
  - **CORS 與跨站 CSRF 守門**：
    - 全面移除 `Access-Control-Allow-Origin: *` 與 `Access-Control-Allow-Headers: *`；僅對同源請求或符合 `ALLOWED_ORIGINS` 環境變數白名單之來源回傳精確 `Access-Control-Allow-Origin` 與 `Vary: Origin`。
    - 所有突變寫入路由（`/api/vault/*`、`/api/market/backfill-*`、`/api/market/probe-key`、`/api/market/financials`）與代理路由（`/api/proxy*`）強制檢查 `Origin` / `Referer` 同源性；非同源或偽造來源一律回應 `403 Forbidden`。
    - `backfill-all`、`backfill-cancel`、`backfill-reset` 嚴格鎖定僅接受 `POST`（非 `POST` 回應 `405 Method Not Allowed`），徹底消除跨站 GET CSRF。
  - **選配 `NAS_ACCESS_TOKEN` 認證閘門**：
    - 當環境變數 `NAS_ACCESS_TOKEN` 非空時，啟用全站 `/api/*`（`/healthz` 僅保留最小健康探測欄位與 `authRequired: boolean` 狀態，不洩漏敏感資訊）認證驗證。
    - 支援 `Authorization: Bearer <token>` 或透過 `POST /api/auth/session` 核發之 `HttpOnly; SameSite=Strict; Path=/` Session Cookie（比對一律採用 `crypto.timingSafeEqual` 防時序側通道攻擊）；前端設定頁與 401 攔截器複用 Wave 3 `PassphraseModal` 完成安全輸入與解鎖。
  - **嚴格 CSP 與非 Root 容器**：
    - 移除前端入口 HTML `<meta>` 之 `'unsafe-eval'`；NAS 伺服器統一於 HTTP 回應標頭注入 `Content-Security-Policy`（含 `frame-ancestors 'none'`、`object-src 'none'`、`base-uri 'self'`），複用並對齊既有 CSP 策略單一事實來源。
    - 根目錄與部署文件目錄之雙份 Dockerfile 皆建立 `/app/.scratch/market-cache` 與 `/app/.scratch/vault`，執行 `chown -R node:node /app/.scratch` 並宣告 `USER node`，同步更新 `docker-compose.yml` 範例補齊 `VAULT_DIR` Volume 與選配 `NAS_ACCESS_TOKEN` / `VAULT_MASTER_KEY` 說明。

- **決策 3（冷啟動水合閘門、單一寫入原子儲存置換與單份備份瘦身）**：
  - **Boot Hydration Gate**：主應用元件中所有持久化 `useEffect`（包含交易紀錄與會計視角）一律強制檢查 `if (!isStorageInitialized) return;`，確保 IndexedDB 水合完成前不發出任何覆寫；同步移除強化匯入回呼中與狀態 effect 重複之手動 `save*ToStorage` 雙寫。
  - **Single-Writer Atomic Replace**：於 IndexedDB 工具層實作 `dbReplaceStoreAtomic(storeName, items)`，在**單一 `readwrite` Transaction** 內依序執行 `store.clear()` 與 `items.forEach(item => store.put(item))`，搭配 per-store Promise 序列化佇列確保同 store 連續寫入嚴格 FIFO 執行；任何中途失敗觸發 Transaction 自動 Abort 回滾，絕不殘留半空狀態。
  - **`localStorage` 配額保護與降級**：保留輕量即時啟動設定與容錯回退，但將大集合寫入包裹配額保護（遇 `QuotaExceededError` 記錄單次警告並優雅跳過 `localStorage` 鏡像，完全由原子化 IndexedDB 承擔唯一真相）。
  - **單份標準 `payload` 備份契約**：`exportFullDatabaseJSON` 僅輸出單份 `payload` 結構（移除冗餘之 `data` 重複陣列），保留 `schemaVersion: '2.0.0'` 與完整脫敏邏輯；`validateFullDatabaseBackup`、`importFullDatabaseJSON` 與 `parseUnifiedArchiveV2` 維持 `obj.payload || obj.data` 向下相容，確保歷史 V1/V2 備份 100% 可無損還原。

- **決策 4（多級分層 Code-Splitting 與 308 KB 全市場字典延遲水合）**：
  - **工作區與彈窗分級點火**：預設首屏 `'portfolio'` 視圖維持同步匯入零閃爍；其餘 11 個獨立工作區視圖與 12 顆彈窗全面改為 `React.lazy()` 動態載入，彈窗僅於 `isOpen === true` 時才掛載觸發 chunk 下載，並包裹統一的暗色玻璃 `Suspense` 載入骨架屏與錯誤邊界。
  - **308 KB 字典解耦與靜默水合**：
    - 切斷首屏名稱解析、即時報價路由與 ETF 穿透引擎對全量 2,900 檔靜態字典的同步強依賴；改採「輕量內嵌熱表（常見核心標的＋動態自訂註冊快取）＋非同步 `loadFullStockDictionary()` 動態 `import()` 單例水合」。
    - 應用首屏繪製完成後或觸發搜尋／穿透／報價查詢時非同步載入獨立 `data-stock-dictionary` chunk，載入完成後發送單次訂閱回呼觸發靜默名稱與市場屬性水合，確保零閃爍且將 308.6 KB 徹底移出首屏同步關鍵路徑。
  - **Rollup 切塊重組**：移除打包設定中將所有業務引擎強綁於單一 `app-engines` chunk 的粗暴規則，讓 Rollup 依動態 `import()` 邊界自然將各工作區專屬引擎歸入對應延遲 chunk，並將全市場字典獨立切為 `data-stock-dictionary`。

- **決策 5（CI 架構適應度靜態免疫棘輪升級 — 14 ➔ 20 條不變量）**：
  - 於既有靜態守門測試套件新增 6 條不可逆紅線（不變量 15–20）：
    - **不變量 15（0 假 XOR 加密）**：全前端非測試原始碼禁止出現 `OBFUSCATION_SALT` 或字元 XOR 假加密邏輯，且禁止新增未加密之 `STOCK_TRACKER_API_KEYS_V1` 直接明文寫入。
    - **不變量 16（0 萬用字元 CORS）**：後端伺服器與中介層原始碼嚴禁出現 `Access-Control-Allow-Origin` 設為 `*`。
    - **不變量 17（容器最小權限）**：根目錄與部署目錄雙份 `Dockerfile` 皆必須明確宣告非特權 `USER node`。
    - **不變量 18（嚴格 CSP 雙端對齊）**：前端入口 HTML 嚴禁出現 `'unsafe-eval'`，且 NAS 伺服器回應標頭必須注入含 `frame-ancestors 'none'` 之 `Content-Security-Policy`。
    - **不變量 19（Code-Splitting 下限門檻）**：主應用入口必須使用 `React.lazy(` 達規定門檻（涵蓋非首屏工作區與彈窗），防止靜態全量匯入回流。
    - **不變量 20（0 分離式清空競態）**：前端儲存模組嚴禁出現分離式 `dbClear(...).then(` 串接 `dbBatchPut` 之非原子寫入模式。

---

## Testing Decisions

所有測試嚴格鎖定公開介面與外部可觀測行為（Test Seams），絕不測試私有內部狀態，確保重構韌性與零脆性：

- **Seam 1（後端安全與隔離金鑰庫契約 — 新增後端整合測試套件）**：
  - 透過真實本地暫存目錄啟動隔離 `vault.db` 與 `nas-server` HTTP 實例，端到端驗證：(a) 寫入金鑰後磁碟 `vault.db` 與 `.vault-master.key` 權限與密文不可讀性，且完全獨立於 `market_history.db`；(b) `GET /api/vault/keys` 永遠只回傳遮罩預覽不含明文；(c) `/api/proxy/financial/:provider` 正確注入金鑰與合規 `User-Agent` 並於模擬 429 時自動輪替下一組金鑰；(d) 跨站 `Origin` 請求 `/api/proxy`、`/api/vault/*` 或以 `GET` 呼叫 `/api/market/backfill-all` 精準回傳 `403` / `405`；(e) 啟用 `NAS_ACCESS_TOKEN` 時無憑證回 `401`、正確 Bearer 與 Cookie 放行；(f) 回應標頭無 `CORS: *` 且含 `Content-Security-Policy` 與 `frame-ancestors 'none'`。
- **Seam 2（前端離線 Web Crypto 與 `SmartKeyRotator` 契約）**：
  - 驗證無後端降級時，金鑰經真實 Web Crypto AES-256-GCM 加密儲存、舊明文 `STOCK_TRACKER_API_KEYS_V1` 自動遷移並清除；驗證 5 處外部金融管線在在線模式走後端代注、離線模式透過 `SmartKeyRotator.executeWithRotation()` 於 429 回應時自動切換備援金鑰。
- **Seam 3（冷啟動水合與併發原子儲存契約）**：
  - 模擬清空 `localStorage` 而 IndexedDB 存有真實交易的冷啟動情境，驗證水合後真實帳本 100% 完整保留不被範例資料覆寫；對同一個 store 連續觸發 50 次交錯寫入，驗證最終狀態恆等於最後一次寫入且零資料遺失；驗證 `exportFullDatabaseJSON` 僅含 `payload`（體積顯著縮減且脫敏生效）且 `importFullDatabaseJSON` / `validateFullDatabaseBackup` 同時相容新版 `payload`-only 與歷史舊版 `data`-only 備份。
- **Seam 4（Code-Splitting、字典延遲水合與打包預算契約）**：
  - 驗證非首屏工作區與彈窗透過 `React.lazy` 正常動態切換與開啟零崩潰；驗證首屏持倉名稱在完整字典載入前不崩潰且水合完成後精確解析；執行 `npm run build` 檢視產出 chunk 確認 `data-stock-dictionary` 與各工作區獨立切出且首屏同步入口體積壓降 $\ge 60\%$。
- **Seam 5（CI 靜態架構適應度守門 — 既有守門縫隙升級至 20 條）**：
  - 擴充既有的 `architecturalFitnessGuard.test.ts`（不變量 15–20），並納入既有的四道 CI/Pre-push 門禁（`npm test`、`npm run test:backend`、`npm run build`、`npm run lint:docs`）。
- **既有測試參考（Prior Art）**：
  - 後端比照 `scripts/market-sync/spec0247-security-immunity.test.cjs` 與 `spec0248-lakehouse-scheduler-wave1.test.cjs`；前端比照 `src/utils/db.test.ts`、`src/engine/smartKeyRotator.test.ts`、`src/engine/cryptoEngine.test.ts` 與 `src/engine/architecturalFitnessGuard.test.ts`。

---

## Out of Scope

- **多使用者帳號系統、RBAC 權限角色與 OAuth / OIDC 外部登入**：本專案定位為個人自託管私有雲，本期僅提供單人雙層邊界（Same-Origin + 選配 `NAS_ACCESS_TOKEN`），不引入複雜多租戶身份系統。
- **外部 KMS / HashiCorp Vault / 雲端密鑰託管整合**：維持零外部服務依賴之極簡本地加密檔案模型。
- **將交易帳本從瀏覽器 IndexedDB 全面遷移至 NAS SQLite 作為遠端資料庫**：本期僅集中化「外部金融 API 金鑰庫」，個人交易帳本仍維持瀏覽器端隱私隔離與既有 E2EE 跨裝置加密備份機制。
- **引入第三方狀態管理框架、SSR 或更換建置工具**：維持既有 React + Vite + 原生 IndexedDB 極簡零依賴技術棧。

---

## Further Notes

- **關聯 GitHub Issue**：`#617`（`enhancement`, `ready-for-agent`）；對應架構決策：[ADR 0251](../adr/0251-isolated-key-vault-nas-perimeter-and-atomic-boot-storage.md)。
- **領域術語同步**：已同步更新 [CONTEXT.md](../../CONTEXT.md)（`Isolated Key Vault`、`Server-Side Credential Injection Mesh`、`NAS Perimeter Guard`、`Boot Hydration Gate & Atomic Store Replacement`）。
- **清償債務項目（收官清零）**：[Debt 0046](../debts/0046-centralized-key-vault-and-nas-proxy-mesh.md) 與 [Debt 0069](../debts/0069-isolated-vault-auth-boundary-and-frontend-perf-storage.md)（完成合併後全站技術債看板達成 **69/69 (100% `RESOLVED`)**）。
