# 12 - [Spec 0253] T12 Wave 3：S14 設定中心單軌收斂、V9 外殼 Contract 收縮與棘輪鎖零 (Wave 3)

**GitHub Issue:** #633 (Parent #621)

**What to build:** 設定中心在 v10 外殼下改為頂部橫向四域膠囊導覽並消除雙側欄；物理刪除 v9 舊外殼分支與藍玻璃遺留樣式與冗餘 cockpit 變數；將模糊合成數與硬編碼暗藍底色棘輪鎖定為 0；完成 ADR／CONTEXT／交接手冊同步與 /handoff 歸檔。因需 375／1024／1280／1440px 真實瀏覽器走查與 NAS 實機驗證，標記為需人工驗收。

**Blocked by:** T05 (#626), T06 (#627), T07 (#628), T08 (#629), T09 (#630), T10 (#631), T11 (#632)

**Status:** ready-for-human

- [ ] 設定中心於 v10 下僅呈現單一頂部四域膠囊，無雙層左軌
- [ ] v9 外殼與相關樣式已物理刪除，網址參數回退路徑一併移除
- [ ] 全站模糊合成數 = 0、硬編碼暗藍底色 = 0、微字 = 0 且棘輪守門鎖定
- [ ] 人工於 375／1024／1280／1440px 與 NAS 實機驗證通過並留存紀錄
- [ ] ADR 0253、CONTEXT、交接手冊同步，`npm test`、`npm run test:backend`、`npm run build`、`npm run lint:docs` 全綠
