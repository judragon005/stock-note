# 09 - [Spec 0253] T09 Wave 2：S08–S09 資產成長 NAV 與交易心理覆盤炭黑化 (Wave 2)

**GitHub Issue:** #630 (Parent #621)

**What to build:** 遷移資產成長 NAV 折線圖與交易心理覆盤工作區至 Noir 表面，保留淨值序列與 XIRR 計算與圖表數學，僅清除該檔既有的模糊合成與行內暗藍底色。

**Blocked by:** T04 (#625)

**Status:** done (PR #640 / Commit c5670eb)

- [x] 兩個工作區不再含模糊合成與硬編碼暗藍底色，棘輪下調
- [x] 淨值曲線、出入金標記與 XIRR 數值與遷移前一致
- [x] 動作表面契約與既有測試全綠
