# Spec 0252: 設定中心全域重組、資料備份完整性加固與 Obsidian Dark Cockpit 控制平面視覺重構

## Problem Statement

對設定中心及其周邊儲存、憑證、排程與備份鏈路進行全量法醫稽核後，發現本系統在「資料安全與備份保真度、Spec 0251 憑證隔離雙腦分裂、盤後排程與後端遙測過時失真、以及前端資訊架構與視覺噪音」四個維度存在嚴重結構性缺陷，且已繞過既有靜態守門與測試：

1. **靜默資料遺失、殭屍資料復活與備份缺漏（P0 資料安全危機）**：
   - 完整 JSON／E2EE 備份還原之消毒驗證層強制要求 `shares > 0`，導致合法的純現金股利（`DIVIDEND`）、拆股（`STOCK_SPLIT`）、減資（`CAPITAL_REDUCTION`）與公開收購（`TENDER_OFFER`）交易紀錄在還原時**全數靜默丟棄**；同時將缺省美股帳戶錯誤歸類為台股預設帳戶。
   - 快照還原與全庫匯入僅寫入 IndexedDB 卻未清空或同步 `localStorage`。當還原的備份原本包含 0 筆貸款、現金流或交易時，冷啟動水合流程會將空集合視為缺漏並從 `localStorage` **復活已刪除的舊資料**並反寫回 IndexedDB；全庫匯出亦存在相同回退誤導。
   - 快照還原流程將 `priceMetadata` 錯誤寫入 `settings` 儲存區，並仍使用 6 組非原子式 `await clear + batchPut` 繞過既有 CI 守門；手動建立快照時硬編碼空白歷史行情快取與 `'BROKER'` 會計視角，導致還原快照即摧毀全站快取與使用者偏好。
   - 超過 20 個高價值使用者 `localStorage` 鍵值（投資備忘錄、目標資產配置、策略釘選、催化劑、多頁觀察名單、FIRE 定投計畫、會計方法、色彩主題、自訂字典）與 6 個 IndexedDB 儲存區完全未納入備份／還原／快照；且 Spec 0251 移除舊明文金鑰鍵後，E2EE 備份已不再包含離線加密金鑰。
   - 券商帳戶表單以 `parseFloat(...) || fallback` 處理數值，將合法的 `0`（如美股 `$0` 免手續費、0% 稅率）靜默篡改為 `0.001` / `1.0` / `0.003`；美股複委託表單缺失最低手續費輸入欄，且台股折讓率標籤誤植為 `0.28折`（實為 `2.8 折`）。

2. **Isolated Key Vault 雙腦污染、幽靈供應商與假測活（P0/P1 憑證失真）**：
   - NAS Vault 模式下，主要金鑰輸入框的 `onBlur` 與「設為主要」操作未隔離 Vault 模式，會將後端遮罩字串（`••••1234`）寫回本地 WebCrypto 池與 React 狀態，繞過 `vault.db` 並污染本地池；且前端重複對遮罩字串二次遮罩成 `•***4`，Tab 數量徽章與冷卻計時器均忽略 Vault 真實狀態，寫入 Vault 失敗時更靜默落盤本地並顯示成功。
   - 介面展示 4 個前後端零消費者的幽靈供應商（Finnhub、CoinGecko、Alpha Vantage、Polygon）與全站行情引擎皆未消費的孤兒全域代理設定（設定後反而破壞 NAS 代測並被 CSP 攔截），且遺留近 500 行零引用之舊金鑰池死碼元件。
   - 連線測活探針存在嚴重假綠燈：CoinGecko 呼叫免金鑰 `/ping` 永遠回報健康；HTTP 404/500/502/503 與 FinMind HTTP 200 錯誤 JSON 皆被誤判為 `HEALTHY`；FMP 仍呼叫已棄用之 `/api/v3/` 端點；測活後未刷新 Vault 摘要。

3. **盤後排程框架過時、後端遙測斷鏈與假數據（P1/P2 維運盲區）**：
   - 排程管理區塊仍以「Windows 本機 Task Scheduler + `.bat` 批次檔」為主軸，與 24/7 Docker/NAS 自主排程架構矛盾；內嵌之 PowerShell 刪除指令包含語法錯誤（`&` 運算子），排程時間文案在前端、SSOT 門檻與批次檔三處互打。
   - 市場同步遙測端點呼叫軌道重試快照時漏傳資料庫路徑，導致永遠讀取空的記憶體狀態而無視 SQLite `scheduler_lane_state`；後端 `/healthz` 與同步狀態已回傳之 7 維缺口（`missingPlanes`）、全局鎖（`coordinator.lock`）、資料庫體積（`dbSizeBytes`）與每週 `VACUUM INTO` 備份狀態完全未曝光於介面。
   - 美股回補筆數以合成乘法捏造假數字，重複執行未歸零子計數器造成累計膨脹，重設鎖定按鈕未釋放協調器真實全局鎖卻宣稱成功；前端存在每 3 秒無條件輪詢洩漏（閒置與視窗隱藏仍持續發請求）、缺少 `AbortController` 與 NAS `401` 錯誤處理。

4. **假綠燈、字典冷啟動歸零、重複 Modal 分裂與高噪音瀑布 UI（P1/P2 體驗退化）**：
   - 儲存空間檢測永遠顯示靜態綠燈「IndexedDB 引擎正常」與「TWSE OpenAPI 免 Key 直連」，且因讀取已清空之舊金鑰鍵導致 FinMind/FMP 永遠顯示「未設定」；企業行動快取清除漏清 `localStorage` 導致秒復活；3 個既有 IndexedDB 快取表（OHLCV、技術指標、財報）無法檢視亦無法清理。
   - 股票名稱字典未等待 Spec 0251 非同步延遲水合即同步讀取，冷啟動常駐顯示 `0 檔`；一鍵同步官方字典直接覆寫使用者自訂股名，重設快取亦一併誤刪自訂項目。
   - 設定中心膨脹為逾 2,200 行單檔縱向瀑布（高度逾 4,500px），同時 Header 另行維護 3 顆重複彈窗（券商管理、摩擦中心、資料庫匯出）造成功能與 Bug 分歧；頁面充斥 5 色發光霓虹邊框、15+ 系統 Emoji 標題、13 處違反 Spec 0250 的裸 `alert()`/`confirm()`、無 `:focus-visible` 鍵盤焦點指示、375px 行動版水平溢位與失效的 CSS 旋轉動畫。

---

## Solution

執行 **Spec 0252：設定中心控制平面全域重組與 Obsidian Dark Cockpit 視覺重構**，嚴守 KISS（零新增外部執行期依賴、代碼總量淨縮減 $\ge 45\%$）與向下相容原則，分兩階段高內聚交付：

1. **全站備份白名單註冊表（Backup Storage Registry）與 P0 資料安全閉環**：
   - 建立單一事實來源之備份註冊表，統一覆蓋核心帳本、所有高價值使用者 `localStorage` 設定與離線加密金鑰，實作原子化替換（`dbReplaceStoreAtomic`）與 `localStorage` 同步清空／寫回，徹底消除 `shares === 0` 紀錄靜默丟失、空集合還原殭屍復活與 `priceMetadata` 錯置。
   - 手動建立快照改為保留既有行情快取與真實會計視角，並補齊 `corporateActions` 與真實資產摘要；E2EE 解密動態尊重封包內 `iterations` 並採嚴格 JSON 結構辨識，拆分「解密失敗」與「匯入失敗」錯誤歸因。
   - 修復企業行動快取雙層清除、補齊全 13 個 IndexedDB 儲存區之誠實檢視與清除控制；股票字典改為非同步等待完整字典水合，物理分離「官方同步快取」與「使用者自訂股名（`USER_CUSTOM`）」。

2. **Isolated Key Vault 單腦收斂與真實測活引擎**：
   - 刪除零引用舊金鑰池死碼元件；從介面剔除 4 個零消費幽靈供應商與孤兒全域代理卡片（型別層維持向後相容），聚焦 5 個真實活躍供應商（FinMind、Tiingo、FRED、FMP、SEC EDGAR）。
   - 移除會污染 NAS Vault 的重複主要金鑰 `onBlur` 輸入框，統一由單一金鑰池管理；NAS 模式下所有新增、啟用／停用、刪除、測活皆嚴格走後端 `/api/vault/*`，修復雙重遮罩、Tab 計數、冷卻狀態與失敗錯誤提示，並依實測環境動態呈現隱私聲明。
   - 修復連線測活探針：拒絕將 4xx/5xx 與 HTTP 200 錯誤 JSON 判為健康、升級 FMP 至 `/stable/` 端點、限制本地探針回應體積並於測活後刷新摘要。

3. **NAS／本機自適應湖倉遙測與排程修繕**：
   - 修復後端同步遙測漏傳資料庫路徑之缺陷，使介面直讀 SQLite `scheduler_lane_state`；於介面直接呈現既有的 `/healthz` 與同步遙測（7 維缺口矩陣、全局鎖狀態、軌道重試額度、SQLite 檔案大小與最近一次 `VACUUM INTO` 備份）。
   - 消除美股合成假筆數與回補計數器累積膨脹，讓重設鎖定真實同步協調器狀態，並統一殘留硬編碼門檻至既有同步門檻 SSOT；開放增量空間壓縮（Incremental Vacuum）安全維護按鈕。
   - 終止 3 秒無條件輪詢（僅執行中且頁籤可見時輪詢，具 `AbortController` 與錯誤退避），補齊 NAS `401` 與 `!res.ok` 處理，回補完成自動廣播同步事件；Windows 排程說明改為僅本機模式摺疊顯示並修正 PowerShell 語法。

4. **Obsidian Dark Cockpit 四域左軌控制平面重構與重複 Modal 收斂**：
   - 將 Header 3 顆重複彈窗（券商管理、摩擦中心、資料庫匯出）收斂為直接切換至設定中心對應子分頁，整合摩擦中心既有之 AMT／二代健保稅務合規警示，徹底消除重複碼與雙軌分歧。
   - 以 **220px Left Sticky Rail + 右側焦點畫布（$\le 900\text{px}$ 自動切換頂部橫向 Segmented Pill）** 重組為 4 大職責分頁：（1）券商與摩擦帳本、（2）API 金鑰與憑證網格、（3）湖倉排程與維運遙測、（4）備份、時光機與快取字典，頂部配 48px 暗艙狀態摘要條。
   - 嚴格落實 **90-8-2 暗艙配色紀律**（統一採用 `OBSIDIAN_CARD_CONTAINER`、移除彩虹發光邊框與所有功能性 Emoji、全數值套用 `.mono` `tabular-nums`、全互動元件補齊 `:focus-visible`、`aria-label` 與 `prefers-reduced-motion`），抽離獨立語意化樣式表並將 13 處裸 `alert()`/`confirm()` 全數收斂至 `ModalShell` 或內聯確認護欄。
   - 強化架構適應度靜態守門（Architectural Fitness Guard），新增針對非原子 `await dbClear`、設定區裸原生彈窗與無效動畫 class 的不可逆 CI 守門。

---

## User Stories

1. 作為長期記帳的投資者，當我匯出並還原完整 JSON 或 E2EE 加密備份時，我希望所有 `shares === 0` 的純現金股利、減資、拆股與公開收購交易紀錄 100% 完整保留，且美股交易不會被錯誤歸類至台股預設帳戶。
2. 作為需要切換情境或清空舊帳本再還原的使用者，當我還原一份原本包含 0 筆貸款或 0 筆現金流的快照或備份檔時，我希望系統同步清理並對齊 `localStorage`，絕不讓已刪除的舊資料在重新載入後像殭屍般復活。
3. 作為跨裝置換機的投資者，我希望一次完整備份／E2EE 加密備份就能無損涵蓋我的投資備忘錄、目標資產配置、策略釘選、催化劑、各工作區觀察名單、FIRE 定投計畫、會計方法、色彩主題、自訂股票字典以及離線加密金鑰，換機還原後無需重新設定。
4. 作為經常在重大操作前手動建立時光機快照的使用者，我希望手動建立與還原快照時以單一原子事務執行，保留既有行情快取與我的會計視角設定，並於快照列表中清楚看到交易、帳戶、現金流與借貸四維筆數。
5. 作為使用 E2EE 加密備份的使用者，我希望解密引擎動態讀取封包內記錄的 PBKDF2 迭代次數以確保未來升級相容，且當檔案解析成功但匯入驗證失敗時，系統明確區分「密碼錯誤」與「資料格式錯誤」而不誤導重輸密碼。
6. 作為同時操作台股折讓券商與美股免手續費／複委託券商的投資者，我希望設定 `0` 費率、`0` 折讓率或 `0` 稅率時不會被系統靜默覆寫回預設值，美股複委託可完整設定最低手續費（`minFee`），台股折讓率明確標示為「2.8 折（輸入 0.28）」，並支援設定帳戶代表色與預設帳戶標記。
7. 作為檢視交易摩擦成本與稅務合規的投資者，我希望在「券商與摩擦帳本」分頁中一次看到依當前市場幣別正確顯示（TWD/USD）的摩擦指標、摩擦衝擊率、一鍵稅費拆分，以及原本分散在舊彈窗中的 AMT 與二代健保稅務合規警示，且點擊 Header 快捷入口即可直達該分頁。
8. 作為在 NAS 在線模式下管理外部 API 金鑰的使用者，我希望所有金鑰的新增、刪除、啟用／停用切換與測活皆以 `vault.db` 為唯一真相，介面不再出現會將遮罩字串 `••••1234` 誤寫回本地的重複輸入框，亦不發生二次遮罩亂碼（`•***4`）。
9. 作為管理多組 API 金鑰的使用者，我希望設定中心只呈現系統真正有引擎消費的 5 個活躍供應商（FinMind、Tiingo、FRED、FMP、SEC EDGAR），剔除無效的幽靈供應商與未接線的孤兒代理欄位，且 Tab 徽章與冷卻倒數即時反映真實 Vault 或離線池狀態。
10. 作為驗證外部 API 金鑰有效性的使用者，我希望測活功能真實檢查 HTTP 狀態碼（4xx/5xx 必判異常）與供應商 HTTP 200 錯誤 JSON，FMP 採用新版 `/stable/` 端點，測活後即時同步更新狀態而非給予假綠燈。
11. 作為重視隱私邊界透明度的使用者，我希望在 NAS 模式下清楚看到「獨立隔離金鑰庫 `vault.db` 保護中」的真實狀態，在純靜態離線模式下才顯示本機瀏覽器儲存說明，不再出現前後矛盾的隱私文案。
12. 作為運行 24/7 Docker/NAS 私有雲的維運者，我希望在「湖倉排程與維運遙測」分頁一眼看見真實來自 SQLite `scheduler_lane_state` 與 `/healthz` 的三市場進度、7 維缺口矩陣、全局鎖定持有者、SQLite 體積與最近一次 `VACUUM INTO` 備份時間，而非過時的 Windows `.bat` 教學。
13. 作為觸發全市場歷史回補的使用者，我希望看到真實入庫筆數（非合成乘法假數）、每次重跑正確歸零進度與計數器、明確顯示錯誤與取消狀態、並在回補結束後自動同步刷新 Header 狀態徽章；當閒置或切換瀏覽器分頁時不產生無謂的 3 秒輪詢請求。
14. 作為需要維護 NAS 湖倉磁碟空間的管理者，我希望能在湖倉遙測分頁透過安全按鈕觸發既有的增量空間壓縮（Incremental Vacuum），並在 NAS 啟用認證時於遇到 `401` 獲得明確解鎖引導而非按鈕永久卡死。
15. 作為僅在本機開發環境運行的進階使用者，我希望原本的 Windows 排程腳本說明以摺疊區塊提供且 PowerShell 指令語法正確無誤，不干擾 NAS 正式環境介面。
16. 作為檢查本地儲存空間與快取的投資者，我希望看到真實反映 IndexedDB 健康度的指示器（異常時明確告警而非永遠綠燈）、全部 13 個 IndexedDB 儲存區的筆數與一鍵清理（包含 OHLCV、技術指標、財報與雙層企業行動快取），以及即時準確的 FinMind/FMP 連線憑證配置狀態。
17. 作為使用股票名稱字典的使用者，我希望進入設定頁時不再看到冷啟動假 `0 檔` 數字；一鍵同步官方台股字典時絕不覆蓋我手動建立的自訂股名，且重設官方同步快取時完整保留我的自訂項目。
18. 作為頻繁造訪設定中心的使用者，我希望透過左側固定導航軌道（行動端自動轉為頂部橫向膠囊）在首屏 `0px` 捲動內一次點擊直達四大領域，並透過頂部暗艙狀態條在 1.5 秒內掌握全域系統健康與異常告警。
19. 作為追求專業金融終端質感與無障礙體驗的使用者，我希望設定中心採用 90-8-2 Obsidian Dark Cockpit 暗艙設計（無彩虹霓虹邊框、無功能性 Emoji、全數值對齊等寬字體 `.mono`、所有危險操作集中於 Danger Zone 並透過 `ModalShell` 確認、完整鍵盤 `:focus-visible` 與 `375px–1440px` 零溢位）。
20. 作為守護系統長期品質的架構師，我希望將設定中心所有關鍵契約納入自動化行為測試與 CI 架構適應度靜態守門，防止未來提交再次引入假綠燈、非原子清空、裸 `alert()`/`confirm()` 或靜默資料遺失。

---

## Implementation Decisions

- **決策 1（全站備份白名單註冊表 `BackupStorageRegistry` 與 P0 資料安全閉環）**：
  - 建立單一宣告式註冊表，集中列舉所有需要隨完整 JSON／E2EE 備份與跨機還原的 IndexedDB 儲存區與使用者 `localStorage` 鍵值（涵蓋投資備忘錄、目標配置、策略釘選、催化劑、觀察名單、FIRE 定投計畫、會計方法、主題、自訂字典、匯率／自訂價設定與離線加密金鑰），並將備份 Schema 版本升級為向下相容的 `2.1.0`（保留 V1/V2 舊檔 `payload || data` 100% 相容匯入）。
  - 交易消毒規則改為依交易類別判定股數邊界：`DIVIDEND`、`STOCK_SPLIT`、`CAPITAL_REDUCTION`、`TENDER_OFFER` 允許 `shares >= 0`；美股缺省帳戶依市場推導為美股預設帳戶而非硬寫台股帳戶。
  - 快照還原與全庫匯入一律採用單一事務原子置換原語（`dbReplaceStoreAtomic`），修復 `priceMetadata` 寫回正確儲存區，並在成功寫入 IndexedDB 後同步清空／覆寫對應 `localStorage` 鏡像鍵，徹底阻斷空集合還原時的殭屍資料復活。
  - 手動快照讀取當前真實 `historicalPrices`、`historicalFx`、`priceMetadata`、`corporateActions` 與當前會計視角，不再硬編碼清空。
  - E2EE 備份解封時將封包內 `crypto.iterations` 傳入解密原語（預設回退 `100_000`），匯入偵測改採 `JSON.parse` 檢查頂層格式標記而非脆弱字串 `includes`，並拆分解密與匯入 `try/catch` 錯誤提示。

- **決策 2（Isolated Key Vault 單腦收斂與測活契約強化）**：
  - 物理刪除零引用之舊金鑰池元件；UI 活躍供應商收斂為 `['finmind', 'tiingo', 'fred', 'fmp', 'sec']`（型別定義保留既有聯集以相容舊備份反序列化）；移除零消費的全域代理設定卡片。
  - 移除重複的「主要金鑰 `onBlur`」輸入區，統一改為「新增至金鑰池 + 列表內設為主要／啟用停用／測活／刪除（具確認護欄）」。NAS 模式下所有寫入嚴格走後端 `/api/vault/keys`（補齊啟用／停用切換路由與回傳 `cooldownUntil`），失敗時明確回報錯誤並中止，絕不靜默落盤本地。
  - 修復遮罩顯示：偵測已遮罩字串（含 `•` 前綴）時直接呈現不再二次遮罩；Tab 計數與冷卻倒數統一讀取有效資料源（NAS 模式讀 Vault 摘要，離線模式讀 WebCrypto 池）。
  - 測活引擎（前後端一致）強制檢查：HTTP 非 2xx 一律回報 `INVALID` 或 `RATE_LIMITED` 或 `NETWORK_ERROR`（禁止回退 `HEALTHY`）；對 FinMind／FMP 等供應商解析 JSON 業務錯誤碼；FMP 探針升級至 `/stable/`；本地探針回應截斷上限對齊 4,096 字元；測活完成後立即刷新 Vault 摘要。

- **決策 3（後端遙測接通、湖倉排程自適應與輪詢生命週期）**：
  - 修復同步狀態端點呼叫軌道重試快照時傳入實際 `dbPath`，使介面真實讀取 SQLite `scheduler_lane_state`；前端排程分頁統一整合 `/api/market/sync-status` 與 `/healthz`（單一資料流，消除與 Header 徽章的重複快取漂移），公開呈現 7 維缺口矩陣、全局鎖持有者、軌道重試額度、SQLite 檔案體積與最近 `VACUUM INTO` 備份。
  - 新增受 NAS 邊界守衛保護（`POST` + Same-Origin + Auth）的增量空間維護端點，委派既有 `runIncrementalVacuum`。
  - 修復回補狀態機：每次啟動與重設時歸零 `tw`／`us` 子計數器與進度，美股改回報真實寫入筆數與分階段進度，重設鎖定同步通知協調器釋放過期鎖並回報真實鎖定狀態，回補轉為完成時自動刷新遙測並發送湖倉同步事件。
  - 殘留於腳本與中介層的硬編碼筆數門檻全面收斂至既有同步門檻 SSOT。
  - 前端輪詢改為「僅 `isRunning === true` 且 `document.visibilityState === 'visible'` 時啟動」，所有請求攜帶 `AbortController`、處理 `401` 與 `!res.ok`，並於卸載時完整中止。

- **決策 4（Obsidian Dark Cockpit 四域控制平面與重複 Modal 收斂）**：
  - 控制平面狀態與佈局契約：
    ```ts
    export type SettingsDomainTab = 'brokers' | 'credentials' | 'lakehouse' | 'vault';

    export interface ControlPlaneHealthSummary {
      runtimeMode: 'nas' | 'local';
      activeVaultKeysCount: number;
      lakehouseGapCount: number;
      indexedDbHealthy: boolean;
      unsplitTaxTradeCount: number;
    }
    ```
  - 廢除 3 顆重複 Header Modal（券商管理、摩擦中心、資料庫匯出），改由 Header 動作直接切換至設定中心對應子分頁（`brokers` / `vault`），並將原摩擦中心獨有之 AMT／二代健保合規警示無損合流至 `brokers` 分頁。
  - 視覺設計系統（零新增套件）：建立單一語意化樣式表（`settings.css`），沿用全站 Obsidian 色票與 `.mono`（`tabular-nums`），實施 90-8-2 暗艙色彩紀律、220px Left Sticky Rail（$\le 900\text{px}$ 轉頂部橫向 Segmented Pill）、統一 `lucide-react` 向量圖示（0 功能 Emoji）、Danger Zone 隔離艙、100% `:focus-visible` 鍵盤環與 `prefers-reduced-motion` 支援；全站 13 處原生 `alert()`/`confirm()` 全數替換為 `ModalShell` 或非阻塞內聯確認條。
  - 股票字典分頁與儲存檢視於掛載時 `await loadFullStockDictionary()` 消除冷啟動 `0 檔`；資料層將官方同步名稱與使用者自訂名稱分開儲存鍵或保留 `USER_CUSTOM` 最高優先權不可被官方同步覆寫／重設誤刪。
  - 企業行動快取清除同步清除 IndexedDB 與 `localStorage` 對應鍵；儲存檢視補齊全部 13 個 IndexedDB 儲存區並暴露 OHLCV／技術指標／財報快取清理；API Key 設定狀態直接消費即時憑證狀態而非已清空之舊鍵。

---

## Testing Decisions

本規格堅持**最高層公開介面縫隙（Highest Test Seams）**原則，僅驗證可觀測之外部輸入／輸出與狀態躍遷，拒絕測試內部實作細節或套套邏輯假斷言：

1. **測試縫隙 1 — 備份與快照破壞性往返縫隙（Round-Trip Fidelity Seam）**：
   - 透過全庫匯出／匯入與快照建立／還原公開介面，執行包含 `shares === 0` 交易、空集合覆蓋（驗證 `localStorage` 零殭屍復活）、20+ 註冊表使用者鍵值、`priceMetadata` 目標儲存區驗證、以及非預設 `iterations` 之 E2EE 加解密往返測試。
   - *Prior art*：既有的原子儲存與 E2EE 加密測試套件。
2. **測試縫隙 2 — 憑證管理雙模與測活邊界縫隙（Vault & Probe Seam）**：
   - 透過 `UnifiedApiKeyManager` 真實元件互動與 `probeApiKey` 公開介面，模擬 NAS Vault 模式（驗證 0 本地覆寫、0 二次遮罩、啟用切換、失敗不落盤）與離線模式，並注入 HTTP 200 業務錯誤 JSON 與 404/500/503 驗證測活絕不假綠燈。
   - *Prior art*：既有 `UnifiedApiKeyManager` 與 `vault` 後端測試套件。
3. **測試縫隙 3 — 湖倉遙測與回補狀態機縫隙（Lakehouse Telemetry Seam）**：
   - 後端測試驗證 `/api/market/sync-status` 讀取真實 SQLite `scheduler_lane_state`、回補重跑計數歸零與美股真實筆數、以及 `POST` 增量 Vacuum 端點守門。
   - 前端元件測試驗證 `MarketScheduleHubSection` 真實渲染 `/healthz` 與 7 維缺口、閒置 0 輪詢、`AbortController` 卸載清理與 `401` 錯誤顯示（取代現有未掛載元件之假測試）。
4. **測試縫隙 4 — 設定中心四域控制平面與 A11y 整合縫隙（Control Plane UI Seam）**：
   - 以真實渲染與事件觸發測試 `SettingsWorkspace` 四分頁切換、券商 `0` 費率與複委託 `minFee` 儲存、字典非同步水合與自訂股名保護、以及 `ModalShell` 確認護欄（取代現有未匯入 `SettingsWorkspace` 之舊測試）。
5. **測試縫隙 5 — CI 架構適應度靜態守門（Architectural Fitness Guard Seam）**：
   - 擴充既有靜態不變量守門測試，新增不可逆斷言：禁止 `await dbClear(...)` 非原子置換、禁止設定中心殘留原生 `alert(`/`confirm(`、禁止殘留無效 CSS 旋轉類名。

---

## Out of Scope

- 不引入任何外部 CSS 框架（如 Tailwind CSS）、UI 元件庫（如 shadcn/MUI）或外部狀態管理套件（如 Redux/Zustand/React Query）。
- 不重構設定中心以外之其他 12 個工作區（如主力戰情室、個股分析、股利日誌）之視覺排版（但本規格產出之 Obsidian Dark Cockpit CSS 原語可供後續迭代複用）。
- 不實作多使用者帳號權限（RBAC）或雲端第三方同步服務（維持單人私有雲 NAS + 本地離線雙模架構）。
- 不新增外部字體 CDN 依賴（維持離線／內網 0ms 載入之系統 `Inter` + `JetBrains Mono` 堆疊）。

---

## Further Notes

- **建議雙 PR 高內聚交付節奏（遵循專案 Issue-First 與 CI 節流規範）**：
  - **PR-1（P0 資料安全、Vault 單腦與後端遙測修繕）**：根治 `shares === 0` 遺失、殭屍資料復活、`priceMetadata` 錯置、原子快照、備份白名單註冊表、字典自訂保護、NAS Vault 雙腦與測活修復、後端 `getLaneRetrySnapshot(dbPath)` 與增量 Vacuum 端點。
  - **PR-2（Obsidian Dark Cockpit 4 域重組、重複 Modal 收斂與死碼清除）**：抽離 `settings.css` 與 4 大子分頁、廢除 3 顆重複 Header Modal 與 492 行 `ApiKeyPoolManager` 死碼、清除 4 個幽靈供應商與孤兒代理卡、替換 13 處原生彈窗為 `ModalShell`、補齊真實元件測試與 CI 靜態守門。
- **文件同步閉環**：交付完成時同步更新 `CONTEXT.md`（補錄 `Backup Storage Registry`、`Obsidian Dark Cockpit Control Plane` 等核心領域術語）並產出對應 `ADR 0252`。
