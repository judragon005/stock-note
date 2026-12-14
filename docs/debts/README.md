# 技術債與架構改善索引看板 (Technical Debt Tracker)

本目錄 (`docs/debts/`) 為專案之**架構技術債與非阻擋性改善建議**的集中存放區。

---

## 📋 技術債清單看板 (Debt Registry)

| 編號 | 標題 | 優先級 | 狀態 | 發現來源 | 標籤 | 預計觸發時機 |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| [**0001**](0001-holdings-sort-dry-refactor.md) | 持倉雙階自然排序 DRY 集中化重構 | `P3` | `RESOLVED` | PR #83 審查 | `Refactor` · `Clean Code` | **已於 v8.52.0 (ADR #0139) 完整解決** |
| [**0002**](0002-trade-plan-and-discipline-review.md) | 交易計畫與紀律檢討模組 | `P2` | `RESOLVED` | 需求規格對齊 | `Feature` · `Journal` | **已於 v5.7 (ADR #0041) 完整解決** |
| [**0003**](0003-cash-ledger-and-nav-tracking.md) | 現金帳本與資產淨值追蹤系統 | `P2` | `RESOLVED` | 需求規格對齊 | `Feature` · `Accounting` | **已於 v3.9 (ADR #0022) 完整解決** |
| [**0004**](0004-dedicated-dividend-log-view.md) | 專屬股息日誌與年度配息視圖 | `P3` | `RESOLVED` | 需求規格對齊 | `Feature` · `Dividend` | **已於 v6.1.0 (PRD #0049) 完整解決** |
| [**0005**](0005-enhanced-csv-column-mapping-importer.md) | 增強型 CSV 欄位對齊映射與逐行預覽匯入器 | `P3` | `RESOLVED` | 需求規格對齊 | `Feature` · `Import` | **已於 v6.9.6 (ADR #0063) 完整解決** |
| [**0006**](0006-statutory-holiday-calendar-and-settlement-precision.md) | 法定國定假日休市日曆與精確交割結算引擎 | `P2` | `RESOLVED` | /ask-matt 審查 | `Accounting` · `Precision` | **已於 v5.6.0 (ADR #0040) 完整解決** |
| [**0007**](0007-indexeddb-storage-and-transaction-safety.md) | 底層儲存遷移至 IndexedDB 與 ACID 事務及快照防呆機制 | `P1` | `RESOLVED` | 金融架構審查 | `Architecture` · `Storage` · `Performance` | **已於 v5.0 (ADR #0032) 完整解決** |
| [**0008**](0008-lot-based-accounting-and-tax-loss-harvesting.md) | 多批次沖銷會計 (FIFO/LIFO/HIFO/Specific Lot) 與稅務最佳化沖銷 | `P1` | `RESOLVED` | 金融架構審查 | `Accounting` · `Tax` · `Engine` | **已於 v5.3 (ADR #0035) 完整解決** |
| [**0009**](0009-margin-pledge-stress-testing-and-margin-call-simulator.md) | 質押維持率極端壓力測試與斷頭追繳預警模擬器 | `P2` | `RESOLVED` | 金融架構審查 | `Risk` · `Margin` · `Quantitative` | **已於 v5.4 (ADR #0037) 完整解決** |
| [**0010**](0010-benchmark-comparison-and-quant-metrics.md) | 大盤基準疊圖 (0050/SPY) 與量化績效指標 (Alpha, Beta, Sharpe, MDD) | `P2` | `RESOLVED` | 金融架構審查 | `Quant` · `Performance` · `Visualization` | **已於 v5.7 (ADR #0041) 完整解決** |
| [**0011**](0011-fx-gain-loss-breakdown-and-tax-bracket-alert.md) | 外匯損益獨立拆解與二代健保/海外所得稅階衝擊預警 | `P2` | `RESOLVED` | 金融架構審查 | `Tax` · `Multi-Currency` · `Accounting` | **已於 v6.1.0 (PRD #0049) 完整解決** |
| [**0012**](0012-target-allocation-drift-and-rebalancing-optimizer.md) | 資產配置目標偏離 (Drift) 試算與再平衡補單推薦器 | `P3` | `RESOLVED` | 金融架構審查 | `Portfolio` · `Rebalancing` · `Workflow` | **已於 v7.0.0 (PRD #0065) 完整解決** |
| [**0013**](0013-capital-reduction-excess-cash-accounting-and-precision.md) | 現金減資超額退款轉列已實現利得與美股碎股精度收斂 | `P1` | `RESOLVED` | 交易員/工程師審查 | `Accounting` · `Precision` · `Engine` | **已於 v5.2 (ADR #0034) 完整解決** |
| [**0014**](0014-ex-dividend-receivable-smoothing-and-drop-compensation.md) | 除息日至發放日應收股息平滑機制與假性虧損補償 | `P2` | `RESOLVED` | 交易員/工程師審查 | `Dividend` · `Accounting` · `Precision` | **已於 v6.1.0 (PRD #0049) 完整解決** |
| [**0015**](0015-trader-today-pnl-and-breakeven-price-metrics.md) | 交易員盤中當日損益 (Today's PnL) 與精確損益平衡保本價 (Breakeven Price) | `P1` | `RESOLVED` | 交易員/工程師審查 | `Trader` · `Metrics` · `Holdings` · `UI` | **已於 v5.2 (ADR #0034) 完整解決** |
| [**0016**](0016-stop-loss-take-profit-alerts-and-risk-badges.md) | 移動停損停利風控線設定與觸價警示標籤 | `P2` | `RESOLVED` | 交易員/工程師審查 | `Risk` · `Trader` · `Discipline` · `UI` | **已於 v5.7 (ADR #0041) 完整解決** |
| [**0017**](0017-portfolio-leverage-ratio-and-holding-period-quant.md) | 整戶總曝險與淨槓桿率 (Leverage Ratio) 及部位持有天數統計 | `P2` | `RESOLVED` | 交易員/工程師審查 | `Quant` · `Leverage` · `Risk` · `Summary` | **已於 v5.4 (ADR #0037) 完整解決** |
| [**0018**](0018-xirr-engine-and-cashflow-weighted-performance.md) | XIRR 不定期現金流年化報酬率引擎與多維度績效分析 | `P2` | `RESOLVED` | 投資績效量化研究 | `Quant` · `Performance` · `XIRR` · `MWRR` | **已於 v5.1 (ADR #0033) 完整解決** |
| [**0019**](0019-local-historical-indicators-and-external-backfill-engine.md) | 本地全量歷史技術指標庫與免費外部資源自動回補引擎 (含肌肉書僮量化體系) | `P2` | `RESOLVED` | /grill-with-docs 需求調研 | `Quant` · `Indicators` · `MuscleBooker` · `Storage` | **已於 v8.10.0 (ADR #0091) 完整解決** |
| [**0020**](0020-market-war-room-macro-liquidity-and-ai-advisor.md) | 宏觀戰情室、全球流動性監控與 AI 智慧每日操作決策儀表板 | `P2` | `RESOLVED` | /grill-with-docs 需求調研 | `Architecture` · `Macro` · `WarRoom` · `AI-Advisor` · `Dashboard` | **已於 v8.13.0 (ADR #0094) 完整解決** |
| [**0021**](0021-smart-dca-simulator-and-cashflow-scheduler.md) | 定期定額 (DCA) 智慧回測、執行偏離度與扣款交割防透支引擎 | `P2` | `RESOLVED` | /grill-with-docs 需求調研 | `Architecture` · `DCA` · `Cashflow` · `Simulation` · `Discipline` | **已於 v8.31.0 (ADR #0112) 完整解決** |
| [**0022**](0022-monte-carlo-fire-and-safe-withdrawal-simulator.md) | 蒙地卡羅退休提領 (FIRE) 與安全提領率 (SWR) 模擬器 | `P2` | `RESOLVED` | /grill-with-docs 需求調研 | `Architecture` · `Quant` · `FIRE` · `Simulation` · `Retirement` | **已於 v8.31.0 (ADR #0112) 完整解決** |
| [**0023**](0023-pwa-offline-first-and-e2ee-cloud-sync.md) | 離線優先 PWA 與 E2EE 零知識端對端加密雲端同步 | `P3` | `RESOLVED` | /grill-with-docs 需求調研 | `Architecture` · `PWA` · `E2EE` · `Storage` · `Security` · `Sync` | **已於 v8.70.0 (ADR #0157) 完整解決** |
| [**0024**](0024-etf-look-through-and-sector-factor-concentration.md) | ETF 穿透式成分股透視 (Look-Through) 與產業因子集中度分析 | `P2` | `RESOLVED` | /grill-with-docs 需求調研 | `Architecture` · `Quant` · `ETF` · `Holdings` · `LookThrough` | **已於 v8.34.0 (ADR #0115) 完整解決** |
| [**0025**](0025-ex-dividend-and-black-swan-margin-stress-matrix.md) | 除權息與黑天鵝多維動態壓力測試矩陣與斷頭逃生模擬器 | `P1` | `RESOLVED` | /grill-with-docs 需求調研 | `Architecture` · `Risk` · `Margin` · `Pledge` · `StressTest` | **已於 v8.12.0 (ADR #0093) 完整解決** |
| [**0026**](0026-trading-behavioral-bias-and-psychology-audit.md) | 交易行為心理學與情緒偏誤量化覆盤審查系統 | `P2` | `RESOLVED` | /grill-with-docs 需求調研 | `BehavioralFinance` · `Trader` · `Discipline` · `Quant` | **已於 v8.34.0 (ADR #0115) 完整解決** |
| [**0027**](0027-dual-momentum-and-relative-strength-rotation.md) | 雙重動能與跨資產趨勢輪動評分引擎 | `P2` | `RESOLVED` | /grill-with-docs 需求調研 | `Quant` · `DualMomentum` · `AssetAllocation` · `Strategy` | **已於 v8.11.0 (ADR #0092) 完整解決** |
| [**0028**](0028-multi-broker-reconciliation-and-smart-import-conflict-resolver.md) | 跨券商持倉對賬審計與匯入衝突智能消解器 | `P2` | `RESOLVED` | /grill-with-docs 需求調研 | `Architecture` · `Reconciliation` · `Import` · `Integrity` | **已於 v8.34.0 (ADR #0115) 完整解決** |
| [**0029**](0029-drip-compounding-engine-and-cash-flow-growth-forecaster.md) | DRIP 股利再投資與被動現金流複利滾雪球預測器 | `P2` | `RESOLVED` | /grill-with-docs 需求調研 | `Dividend` · `DRIP` · `Compounding` · `FIRE` · `Forecasting` | **已於 v8.31.0 (ADR #0112) 完整解決** |
| [**0030**](0030-web-crypto-api-key-encryption-and-secure-storage.md) | Web Crypto API 敏感金鑰加密與端到端保密持久化 | `P1` | `RESOLVED` | 資安架構深度審查 | `Security` · `Cryptography` · `Storage` · `Privacy` · `WebCrypto` | **已於 v8.35.0 (ADR #0116) 完整解決** |
| [**0031**](0031-cors-proxy-credential-leak-prevention-and-safe-routing.md) | 公共 CORS 代理憑證防洩漏與安全邊界路由機制 | `P1` | `RESOLVED` | 資安架構深度審查 | `Security` · `Network` · `CORS` · `Privacy` · `MITM` | **已於 v8.35.0 (ADR #0116) 完整解決** |
| [**0032**](0032-csv-formula-injection-and-json-data-sanitization.md) | CSV 公式注入防禦 (DDE Protection) 與備份匯出脫敏機制 | `P2` | `RESOLVED` | 資安架構深度審查 | `Security` · `CSV` · `Injection` · `Export` · `Sanitization` | **已於 v8.35.0 (ADR #0116) 完整解決** |
| [**0033**](0033-csp-headers-and-browser-defense-hardening.md) | 內容安全策略 (CSP) 與瀏覽器端防禦加固 | `P1` | `RESOLVED` | 資安架構深度審查 | `Security` · `CSP` · `Headers` · `BrowserHardening` · `AntiClickjacking` | **已於 v8.70.0 (ADR #0157) 完整解決** |
| [**0034**](0034-import-parser-prototype-pollution-and-schema-validation.md) | 匯入解析防護、原型污染防禦與數值邊界熔斷 | `P2` | `RESOLVED` | 資安架構深度審查 | `Security` · `PrototypePollution` · `Validation` · `Sanitization` · `Schema` | **已於 v8.70.0 (ADR #0157) 完整解決** |
| [**0035**](0035-client-side-rate-limiting-and-api-quota-guard.md) | 客戶端 API 速率限制 (Rate Limiting) 與防封禁配額保護 | `P2` | `RESOLVED` | 資安架構深度審查 | `Security` · `RateLimiting` · `Quota` · `Resilience` · `CircuitBreaker` | **已於 v8.9.0 (ADR #0090) 完整解決** |
| [**0036**](0036-full-payoff-unified-engine-refactor.md) | 質押借貸 FULL_PAYOFF 全額結清分支統一委託 applyDebtRepayment 引擎重構 | `P2` | `RESOLVED` | PR #24 審查 (Issue #25) | `Refactor` · `Accounting` · `Debt` · `DRY` | **已於 v8.52.0 (ADR #0139) 完整解決** |
| [**0037**](0037-equity-deep-dive-seven-step-framework.md) | 全市場個股 7 步深度投研與決策閉環引擎 | `P2` | `RESOLVED` | /grill-with-docs 需求調研 | `Feature` · `Research` · `AI-Advisor` · `EquityAnalysis` · `Discipline` | **已於 v8.67.0 (ADR #0156) 完整解決** |
| [**0038**](0038-derive-shares-outstanding-helper-refactor.md) | 提取流通股數推導共用輔助函式 (deriveSharesOutstanding) 消除 DRY 異味 | `P3` | `RESOLVED` | PR #62 雙軸代碼審查 (Spec 0131) | `Refactor` · `DRY` · `KeyMetricsEngine` · `Valuation` | **已於 v8.52.0 (ADR #0139) 完整解決** |
| [**0039**](0039-dashboard-canvas-snapshot-exporter.md) | AI 決策儀表板純前端 Canvas 快照下載演進 | `P3` | `RESOLVED` | Code Review (Spec 0140 / Issue #93) | `Feature` · `Export` · `Canvas` · `UX` · `AiForceDashboard` | **已於 v8.67.0 (ADR #0156) 完整解決** |
| [**0040**](0040-ai-force-frontend-status-tag-and-disposition-badge-wiring.md) | AI 主力戰情室前端狀態標籤與處置警示徽章端到端串接 | `P3` | `RESOLVED` | Code Review (Spec 0155 / Issue #138) | `Feature` · `UI` · `AiForceDashboard` · `Lakehouse` · `Dispositions` | **已於 v8.67.0 (ADR #0156) 完整解決** |
| [**0041**](0041-sync-checkpoints-composite-index-optimization.md) | 同步檢查點表 (sync_checkpoints) 複合狀態索引優化 | `P3` | `RESOLVED` | Code Review (Spec 0164 / Issue #163) | `Performance` · `Database` · `Lakehouse` · `Indexing` | **已於 v8.83.0 (Spec 0171 / Issue #193) 完整解決** |
| [**0042**](0042-ai-force-tdcc-and-monthly-revenue-card-visualizations.md) | AI 主力戰情室集保大戶散戶比與月營收趨勢卡片視覺化串接 | `P2` | `RESOLVED` | Code Review (Spec 0164 / Issue #163) | `Feature` · `UI` · `AiForceDashboard` · `TDCC` · `Revenue` | **已於 v8.82.0 (Spec 0169 / Issue #188) 完整解決** |
| [**0043**](0043-tw-tpex-otc-and-bond-etf-daily-candles-normalization.md) | 台股上櫃股票與櫃買債券 ETF 代碼清洗標準化、盤後日 K 入庫物件修復與交易所元數據校準 | `P1` | `RESOLVED` | /grill-with-docs 深度調研 | `DataIntegrity` · `Lakehouse` · `DailyCandles` · `Normalization` · `TPEx` | **已於 v8.81.0 (Spec 0168 / Issue #182) 完整解決** |
| [**0044**](0044-ai-force-war-room-feature-gaps-and-quant-enhancements.md) | 波段與中長線存股導向之主力戰情室功能演進與美股專屬微觀結構架構 | `P2` | `RESOLVED` | /grill-with-docs 深度調研 (對齊波段存股客群與美股獨立戰情室) | `AiForceWarRoom` · `SwingTrading` · `DividendInvesting` · `US-Market` | **已於 v8.82.0 (Spec 0169 / Issue #188) 完整解決** |
| [**0045**](0045-unified-api-key-manager-subcomponent-decomposition.md) | UnifiedApiKeyManager 視圖子元件模組化解耦重構 | `P3` | `RESOLVED` | Code Review (Spec 0168 / Issue #182) | `Refactor` · `UI` · `CleanCode` · `SettingsWorkspace` | **已於 v8.83.0 (Spec 0171 / Issue #193) 完整解決** |
| [**0046**](0046-centralized-key-vault-and-nas-proxy-mesh.md) | 中央金鑰庫與私有雲全端代理架構 (跨裝置同步與安全邊界防禦) | `P2` | `RESOLVED` | /grill-with-docs 深度架構診斷 (NAS 部署與外部 API) | `Security` · `NAS` · `Architecture` · `Proxy` · `Vault` | **已於 v9.33.0 (Spec 0251 / ADR #0251 / Issue #617) Wave 4 完整解決** |
| [**0047**](0047-pre-push-guard-docs-integrity-linter-integration.md) | Pre-push Guard 整合文檔完整性與死鏈自動化守門 (verify-docs) | `P3` | `RESOLVED` | Code Review (Spec 0178 / Issue #220) | `CI-CD` · `Documentation` · `GitHooks` · `AntiAbuse` | **已於 v9.02.0 (Spec 0205 / Issue #336) 完整解決** |
| [**0048**](0048-strategic-prompt-workspace-financial-records-injection.md) | 個股分析工作區已載入之量化財務報表與本益比深度注入智策提示詞事實清單 | `P3` | `RESOLVED` | Code Review (Spec 0153 / Issue #135) | `Feature` · `AI-Advisor` · `PromptEngine` · `FinancialRecords` · `Workspace` | **已於 v9.17.0 (Spec 0224 / ADR #0224 / Issue #500) 完整解決** |
| [**0049**](0049-dynamic-signals-card-subcomponent-decomposition.md) | AI 動態信號判斷卡片 (Card 12) 專業層與決策層子元件模組化解耦重構 | `P3` | `RESOLVED` | Code Review (Spec 0179 / Issue #224) | `Refactor` · `CleanCode` · `AiForceDashboard` · `DynamicSignals` · `Architecture` | **已於 v9.25.0 (Spec 0241 / Issue #596) Wave 2 完整解決** |
| [**0050**](0050-analysis-metric-view-subcomponent-decomposition.md) | AnalysisMetricView 深度財報單體元件子模組解耦重構 | `P3` | `RESOLVED` | Code Review (Spec 0180 / Issue #230) | `Refactor` · `UI` · `CleanCode` · `StockAnalysis` · `ForensicAccounting` | **已於 v9.25.0 (Spec 0241 / Issue #596) Wave 2 完整解決** |
| [**0051**](0051-projected-cashflow-dynamic-calendar-profile-learning.md) | 未來現金流投影慣性配息庫動態學習與跨市場擴展 | `P3` | `RESOLVED` | Code Review (Spec 0183 / Issue #254) | `Feature` · `Refactor` · `ProjectedCashflow` · `Dividend` · `Lakehouse` | **已於 Spec 0249 (ADR #0249 / Issue #613) Wave 2 完整解決** |
| [**0052**](0052-default-fetch-json-compound-abort-signal.md) | defaultFetchJson 雙重信號複合支援 (Compound AbortSignal) | `P3` | `RESOLVED` | Code Review (Spec 0187 / Issue #268) | `Refactor` · `Architecture` · `Resilience` · `Network` | **已於 v9.02.0 (Spec 0205 / Issue #336) 完整解決** |
| [**0053**](0053-eight-quarter-statement-table-style-constants-extraction.md) | EightQuarterStatementTable 樣式常數與子儲存格抽取 | `P3` | `RESOLVED` | Code Review (Spec 0202 / Issue #322) | `Refactor` · `UI` · `CleanCode` · `StockAnalysis` · `EightQuarterStatementTable` | **已於 v9.02.0 (Spec 0205 / Issue #336) 完整解決** |
| [**0054**](0054-war-room-quick-calibration-modal-decomposition.md) | WarRoomWorkspace 快速校準表單聚合與子元件解耦 (MacroQuickCalibrationModal) | `P3` | `RESOLVED` | Code Review (Spec 0204 / Issue #332) | `Refactor` · `UI` · `CleanCode` · `WarRoom` · `ComponentDecomposition` | **已於 v9.02.0 (Spec 0205 / Issue #336) 完整解決** |
| [**0055**](0055-warroom-divergent-change-metrics-hook.md) | WarRoomWorkspace 龐大單體元件與發散式變化 (Divergent Change) 狀態抽取 (useWarRoomPortfolioMetrics) | `P3` | `RESOLVED` | Code Review (Spec 0209 / Issue #359) | `Refactor` · `CleanCode` · `WarRoom` · `CustomHooks` · `DivergentChange` | **已於 v9.15.0 (Spec 0220 / ADR #0220) 完整解決** |
| [**0056**](0056-valuation-river-candle-lookup-binary-search.md) | 估值河流圖歷史收盤價匹配二元搜尋優化 | `P3` | `RESOLVED` | Code Review (Spec 0219 / Issue #462) | `Performance` · `Algorithm` · `StockAnalysis` · `ValuationRiver` · `BinarySearch` | **已於 v9.15.0 (Spec 0220 / ADR #0220) 完整解決** |
| [**0057**](0057-zavy-workspace-test-decomposition-and-engine-helper-refactor.md) | Zavy 慢富工作區測試職責解耦、預估年股息輔助函式下沉與信用雷達枚舉中文化 | `P3` | `RESOLVED` | Code Review (Spec 0223 / Issue #494) | `Refactor` · `CleanCode` · `TestSmell` · `ZavyWorkspace` | **已於 v9.17.0 (Spec 0224 / ADR #0224 / Issue #500) 完整解決** |
| [**0058**](0058-dividend-log-view-subcomponent-decomposition.md) | DividendLogView 龐大單體神級組件模組化解耦重構 | `P2` | `RESOLVED` | /grill-with-docs 深度架構大閱兵審查 (Spec 0225 / Issue #501) | `Refactor` · `UI` · `CleanCode` · `Dividend` · `SRP` · `ComponentDecomposition` | **已於 v9.18.0 (Spec 0225 / ADR #0225 / Issue #502) 完整解決** |
| [**0059**](0059-holding-position-extended-fields-type-convergence.md) | HoldingPosition 擴展欄位型別收斂與雙重轉型氣味清理 | `P3` | `RESOLVED` | /code-review 雙軸審查回饋 (Spec 0235 / Issue #584) | `Refactor` · `TypeScript` · `CleanCode` · `TypeSafety` · `WarRoom` | **已於 Spec 0236 (Issue #586) 完整解決** |
| [**0060**](0060-equity-deep-dive-sbl-wiring-and-card-theme-token-convergence.md) | 深度投研彈窗借券餘額消費與卡片曜石主題 Token 集中化 | `P3` | `RESOLVED` | /code-review 雙軸審查回饋 (Spec 0237 / Issue #588) | `Refactor` · `AiForceDashboard` · `Theme` · `DesignSystem` · `Lakehouse` | **已於 Spec 0240 (Issue #594) Wave 1 完整解決** |
| [**0061**](0061-sync-threshold-magic-numbers-and-abort-controller.md) | 同步門檻常數跨檔收斂、按需補齊中斷控制與長照爬蟲擴展 | `P3` | `RESOLVED` | /code-review 雙軸審查回饋 (Spec 0238 / Issue #590) | `Refactor` · `CleanCode` · `MarketSync` · `Lakehouse` · `Resilience` · `TestSmell` | **已於 Spec 0240 (Issue #594) 與 Spec 0241 (Issue #596) 完整解決** |
| [**0062**](0062-war-room-dual-market-code-smells-consolidation.md) | 主力戰情室雙市場重構衍生之 Fowler Code Smells 收斂清單（共用別名/DDL、漲跌色票 helper 與巨石模組拆解） | `P3` | `RESOLVED` | /code-review 雙軸審查回饋 (Spec 0239 / Issue #592) | `Refactor` · `CleanCode` · `DRY` · `AiForceDashboard` · `MarketSync` | **已於 Spec 0240 (Issue #594) Wave 1 完整解決** |
| [**0063**](0063-legacy-modals-portal-shell-migration.md) | 全站其餘 23 顆有效既有彈窗漸進遷移至 ModalShell 頂層 Portal 原語 | `P3` | `RESOLVED` | Spec 0245 / 0247 彈窗法醫審計 (Issue #605/#609) | `Refactor` · `UI` · `Accessibility` · `ModalShell` · `Portal` | **已於 Spec 0250 (ADR #0250 / Issue #615) Wave 3 完整解決** |
| [**0064**](0064-war-room-resonance-and-tdcc-smells-consolidation.md) | 主 K 四維共鳴引擎拆解與 TDCC / 擺盪引擎 DRY 收斂 | `P3` | `RESOLVED` | Spec 0245 `/code-review` 複審 (Issue #605) | `Refactor` · `CleanCode` · `DRY` · `AiForceDashboard` · `TDCC` | **已於 Spec 0249 (ADR #0249 / Issue #613) Wave 2 完整解決** |
| [**0065**](0065-nas-scheduler-retry-ledger-and-decomposition.md) | NAS 排程重試帳本單一化與長函式軌道拆解 | `P3` | `RESOLVED` | Spec 0246 `/code-review` 終審 (Issue #607) | `Refactor` · `CleanCode` · `DRY` · `MarketSync` · `NAS-Scheduler` | **已於 v9.30.0 (Spec 0248 / ADR #0248 / Issue #611) 完整解決** |
| [**0066**](0066-sqlite-date-indexes-and-scheduler-watermark-poisoning.md) | SQLite 四大高頻表日期索引補齊、NAS 排程三軌假性成功防禦與審計腳本日曆收斂 | `P1` | `RESOLVED` | Spec 0247 五路法醫審計 (Issue #609) | `Performance` · `Reliability` · `SQLite` · `NAS-Scheduler` · `Wave1` | **已於 v9.30.0 (Spec 0248 / ADR #0248 / Issue #611) 完整解決** |
| [**0067**](0067-quant-indicator-ssot-and-resonance-edge-defects.md) | Card 01 與 Card 01B 日 K 指標口徑分裂收斂、重複技術指標歸一化與共鳴引擎邊界修復 | `P1` | `RESOLVED` | Spec 0247 五路法醫審計 (Issue #609) | `Quant` · `DataIntegrity` · `AiForceDashboard` · `DRY` · `Wave2` | **已於 Spec 0249 (ADR #0249 / Issue #613) Wave 2 完整解決** |
| [**0068**](0068-ghost-tailwind-modalshell-hardening-and-e2ee-prompt.md) | 75 處未安裝幽靈 Tailwind CSS 根除、ModalShell 原語強化與明文 E2EE prompt 汰換 | `P2` | `RESOLVED` | Spec 0247 五路法醫審計 (Issue #609) | `UI` · `Accessibility` · `Security` · `ModalShell` · `Wave3` | **已於 Spec 0250 (ADR #0250 / Issue #615) Wave 3 完整解決** |
| [**0069**](0069-isolated-vault-auth-boundary-and-frontend-perf-storage.md) | 獨立 Vault 加密隔離、NAS 認證邊界與前端 Code-Splitting／儲存競態瘦身 | `P2` | `RESOLVED` | Spec 0247 五路法醫審計 (Issue #609) | `Security` · `Architecture` · `Performance` · `Storage` · `Wave4` | **已於 v9.33.0 (Spec 0251 / ADR #0251 / Issue #617) Wave 4 完整解決** |
| [**0070**](0070-noir-wave-contract-scanner-dry-and-surface-class-consolidation.md) | Noir 波段契約測試掃描器 DRY 收斂與行內炭黑卡片樣式語意化 | `P3` | `RESOLVED` | Spec 0253 Wave 3a `/code-review` (Issues #631/#632) | `Refactor` · `CleanCode` · `DRY` · `TestSmell` · `DesignSystem` | **已於 Spec 0253 Wave 3b (`#633`) 抽取 `noirSurfaceAuditTestHelper.ts` 完成掃描器與夾具 DRY 收斂（行內樣式維持隨大型元件拆解漸進收斂）** |
| [**0071**](0071-war-room-legacy-subcards-noir-tokens-and-header-bar-cleanup.md) | 主力戰情室舊子卡片歷史色票清零與 HeaderMarketBar 職責瘦身 | `P3` | `RESOLVED` | Spec 0254 `/code-review` (Issue #643 / PR #644) | `Refactor` · `DesignSystem` · `AiForceDashboard` · `CleanCode` | **已於 Spec 0255 (Issues #645–#650) 完整解決** |

---

## 🏛️ 收錄原則與生命週期管理 (Governance & Lifecycle)

### 1. 收錄門檻
- **僅收錄「未在當期 PR 即時修改」之架構改善建議**。
- 若審查提出的問題已在當期 PR 直接修復完成，則**不予建檔**，保持看板純淨。

### 2. 狀態定義 (Status)
- `OPEN`：待處理之架構改善或重構建議。
- `RESOLVED`：已在後續 PR 中完成重構並關閉。
- `WONTFIX`：經架構評估後確認不予實施。

### 3. 優先級劃分 (Priority)
- `P1 (High)`：對未來功能擴充具直接阻礙、影響資料底層安全或核心損益精確度，需於近期排程修復。
- `P2 (Medium)`：具顯著金融會計、量化風控與交易員實戰價值，待下次相關模組重大變更或專題時一併實作。
- `P3 (Low)`：進階決策輔助與代碼整潔度備忘，待特定觸發條件成立時再行抽取。
