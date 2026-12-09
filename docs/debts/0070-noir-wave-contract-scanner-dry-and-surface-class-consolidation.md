# Debt 0070: Noir 波段契約測試掃描器 DRY 收斂與行內炭黑卡片樣式語意化

- **優先級 (Priority)**: `P3`
- **狀態 (Status)**: `OPEN`
- **發現來源**: Spec 0253 Wave 3a (`/code-review` 雙軸審查，Commit `e7816f8`，Issues `#631` / `#632`)
- **標籤**: `Refactor` · `CleanCode` · `DRY` · `TestSmell` · `DesignSystem`
- **預計觸發時機**: Spec 0253 Wave 3b (`#633`) 全站視覺棘輪終局鎖零與契約收縮，或後續大型元件（如 `CashLedgerWorkspace`）樣式模組化時一併重構

---

## 背景與現況

Spec 0253 Wave 3a 雙軸審查之硬性色票、正則盲區、極性變數與功能性 Emoji 議題已於當期 PR 全數修繕完畢，惟跨波段架構層面仍存在兩項非阻斷改善空間（為遵守單波段物理邊界約束、避免於 PR-3a 跨界改動 Wave 1／Wave 2 檔案而暫緩）：

1. **跨波段 Noir 靜態掃描器與測試夾具 DRY 收斂**：
   - `src/components/shell/wave1NoirSurfaceContract.test.tsx`、`src/components/shell/wave2NoirSurfaceContract.test.tsx` 與 `src/components/shell/wave3NoirSurfaceContract.test.tsx` 分別定義各自版本的 `collectRelFiles`、`scan*Files` 與 `SAMPLE_HOLDING` 夾具，且各波段正則嚴格度隨演進遞增（Wave 3a 最嚴格）。
   - 建議於 Wave 3b (`#633`) 全站棘輪鎖零階段抽取單一共用測試輔助模組（如 `src/components/shell/noirSurfaceAuditTestHelper.ts`），統一正則集合與共用持倉夾具，消除三檔重複與規則分歧（Divergent Change / Duplicated Code）。
2. **高密度行內炭黑表面樣式向 CSS Token／語意類別漸進收斂**：
   - Wave 1–3 為確保 0 版面破版與最小差異遷移，採原位替換行內 `background: '#111114' | '#18181b'`；後續於拆解大型工作區（如 `CashLedgerWorkspace.tsx`）時，可漸進收斂至 `OBSIDIAN_CARD_CONTAINER` 或 `src/styles/noir-shell.css` 共用語意類別，降低行內樣式重複（Shotgun Surgery / Primitive Obsession）。
