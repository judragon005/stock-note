# Debt 0070: Noir 波段契約測試掃描器 DRY 收斂與行內炭黑卡片樣式語意化

- **優先級 (Priority)**: `P3`
- **狀態 (Status)**: `RESOLVED`
- **發現來源**: Spec 0253 Wave 3a (`/code-review` 雙軸審查，Commit `e7816f8`，Issues `#631` / `#632`)
- **解決版本**: Spec 0253 Wave 3b (`#633`)
- **標籤**: `Refactor` · `CleanCode` · `DRY` · `TestSmell` · `DesignSystem`
- **預計觸發時機**: 已於 Spec 0253 Wave 3b (`#633`) 全站視覺棘輪鎖零階段完成跨波段掃描器 DRY 收斂

---

## 背景與現況

Spec 0253 Wave 3a 雙軸審查之硬性色票、正則盲區、極性變數與功能性 Emoji 議題已於當期 PR 全數修繕完畢，跨波段兩項改善項目之處置結果如下：

1. **跨波段 Noir 靜態掃描器與測試夾具 DRY 收斂（已完成）**：
   - 已於 Spec 0253 Wave 3b (`#633`) 抽取單一共用測試輔助模組 [noirSurfaceAuditTestHelper.ts](file:///d:/APP/股票紀錄/src/components/shell/noirSurfaceAuditTestHelper.ts)，集中管理 `NOIR_AUDIT_REGEXES`、`collectRelFiles`、`scanNoirSurfaceFiles` 與統一持倉夾具 `SAMPLE_HOLDING`。
   - `wave1NoirSurfaceContract.test.tsx`、`wave2NoirSurfaceContract.test.tsx` 與 `wave3NoirSurfaceContract.test.tsx` 已全面收斂引用同一輔助模組，消除三檔重複實作與規則分歧。
2. **高密度行內炭黑表面樣式向 CSS Token／語意類別漸進收斂（維持漸進原則）**：
   - Wave 1–3 為確保 0 版面破版與最小差異遷移，採原位替換行內 `background: '#111114' | '#18181b'`；`settings.css` 已於 `#633` 移除冗餘 `--cockpit-*` 別名直指 Noir 根令牌；大型工作區（如 `CashLedgerWorkspace.tsx`）仍保留行內樣式，後續隨大型元件拆解時採童子軍原則漸進收斂至共用語意類別。
