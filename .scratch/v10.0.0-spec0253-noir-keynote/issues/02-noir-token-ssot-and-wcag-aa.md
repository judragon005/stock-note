# 02 - [Spec 0253] T02 Noir Keynote Carbon Ladder 令牌單一事實來源與 WCAG AA 校正 (Wave 0)

**GitHub Issue:** #623 (Parent #621)

**What to build:** 收斂全站視覺令牌：純中性炭黑三階梯、單一信號橙；靜音文字色校正為符合 WCAG AA 的 #82828b；雙市場極性色統一為 #f43f5e／#10b981；曜石卡片容器令牌去藍漸層與模糊；設定中心既有 cockpit 變數於此票即別名橋接至根令牌；極性切換標籤去功能性 Emoji，並同步修訂斷言舊色票與舊 Emoji 字串的既有測試。

**Blocked by:** None - can start immediately

**Status:** ready-for-agent

- [ ] 靜音文字色在卡片與浮起層底色上對比度分別 >= 4.88:1 與 >= 4.61:1
- [ ] 台股／國際兩種極性的上漲與下跌色票全站單一來源，且相關令牌測試與標籤測試已同步修訂並全綠
- [ ] 曜石卡片容器令牌不含藍漸層與模糊
- [ ] 設定中心於本票合併後呈現炭黑底色，無藍底孤島
- [ ] 零新增外部執行期依賴，`npm test` 與 `npm run build` 全綠
