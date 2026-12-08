---
日期: 2026-12-08
repo: goodjob-site
分支: master
HEAD: 365adac（之後只加本交接檔的 docs commit）
機器: 家用機（Windows）
---
# 交接 2026-12-08

## 今天完成（全部已上正式站並驗證）

| 項目 | commit／位置 | 改了什麼 | 為什麼 |
|---|---|---|---|
| 新作品 | DB＋R2（無 commit） | `mmt-annual-ceremony-four-elements`（business，12 張）：MMT 年會大典四元素天賦背板，作品數 73→74 | 村長交辦，素材在桌面資料夾＋95 結案資料夾 |
| repo 同步 | `9ef551e` | `llms.txt`、`services/business-event/index.html`（26→27 件）、README、AGENTS、CLAUDE.md | 作品數同步 |
| 網址自動連結 | `32d980b` | `server.py` 新增 `_link_urls`：作品文案內 `https://` 轉成連結；測試 `tests/test_link_urls.py` | 文案要附 MMT 官網連結 |
| 背板頁案例 03 | `9eafcdb` | `services/event-backdrop/index.html` 換成 MMT 實拍並連到作品頁；meta、JSON-LD、`llms.txt` 同步 | 村長指示 |
| 相關作品縮圖 | `b374d4d` | 作品頁「更多…作品」`img` 加 `height: auto`，從直式 219×300 改回 4:3 橫式 | `height="300"` 屬性蓋過 `aspect-ratio` |
| 主題活動頁代表案例 | `c09609a` | 插入 MMT 卡片，9→10 張，ItemList、`featuredIds` 同步 | 村長指示「插入這場」 |
| changelog | `b19b961`、`e8f66b2`、`878dd07`、`bc25b26`、`365adac` | CLAUDE.md 12-08、(B)(C)(D) | 紀錄 |
| GSC | 無 commit | 對作品頁與背板頁各按「要求建立索引」，兩次都成功 | 村長指示 |

作品內容：標題「MMT 年會大典 四元素天賦背板・大直典華」；8 段小標（認識 MMT、設計概念、風與土、火與水、從示意到現場、賓客合影、MMT｜天賦主理人、洽詢）；【認識 MMT】取自 https://one-mercury.com/ ；曾上架又刪除【現實動態】（主理人限時動態截圖，第 13 張已從 DB 與 R2 刪除）。

## 部署狀態

- `server.py` 改兩次（`32d980b`、`b374d4d`）：先 staging 重啟，回歸閘門 89 網址（只差新增 CSS），prod 備份後 `cp`＋restart，md5 等於 repo。
- 靜態檔（`llms.txt`、兩個服務頁）：先驗 prod 無漂移，備份 `pre`／`pre2`／`pre3`，`cp` staging→prod。
- 備份：主機 `/srv/raid1/backups/goodjob-add-mmt-20261208/`（`before.sql`、各次 SQL 與單列備份、`server.py.pre-*`、`pre*/`）。
- CF purge 多次，全部 success；IndexNow 200。作品 R2 圖共 24 檔（12 主圖＋12 thumb）。
- 獨立驗收：只有新作品上線那一輪（Opus，8 項全 PASS）。之後的修改（刪現實動態、介紹段、背板頁、縮圖、代表案例）只有自驗＋截圖，**未做 fresh-context 複驗**。

## 未竟事項

1. 活動背板頁舊示意圖 `static/event-backdrop/mmt-scene*.webp` 仍在 R2，頁面已不引用，未刪。
2. 主題活動頁代表案例現為 10 張（1280 為 4＋4＋2）；要回到 9 張，依規則換下 `gd-home-sweet-home`（8 張圖，最舊）。村長未裁示。
3. 主題活動頁沒另外送 GSC 要求建立索引。
4. 「背板的風土火水對應 MMT 四大能量」是依官網與背板推論，MMT 方未確認。
5. 桌機相關作品 6 張卡排 4＋2，第二排右側留空（既有排列）。
6. 11-27 交接留下、仍未驗證：CLAUDE.md 11-25 條目仍寫「待部署」，正式站已有 CSP Report-Only 標頭；11-20 的 prod `resend.conf` 去留、兩個服務 `NeedDaemonReload=yes`、手機 Safari 實機。
7. 美福作品第 1～9 張圖被村花婚禮專欄引用，改圖前要先通知。
8. `~/.claude` repo 有未提交改動：本 session 改了 `refs/ga-analytics-access.md`（備份 `.bak-20261208`）。
9. 本 repo 根目錄有 10 個未追蹤的 `CLAUDE.md.bak-*`（備份檔，不進 git）。

## 踩坑

- **驗證用 `?v=` 網址有獨立快取鍵**：purge 清不到。改版後要換新的 `?v=` 值再量（縮圖尺寸誤判「沒修好」）。
- **`<img height="300">` 會蓋過 CSS `aspect-ratio`**：有 `width: 100%` 時要加 `height: auto`。
- **GSC 網址檢查深連結回 Google 404**：要從 `search-console?resource_id=…` 頂端搜尋框輸入網址。已寫回 `~/.claude/refs/ga-analytics-access.md`。
- **Windows `sed` 處理中文**：Git Bash 命令列的中文會變 cp950 亂碼，改 sed 替換會寫壞腳本；中文替換一律用 Python 檔案。
- **這台機器 `.cf-env` 的 `CLOUDFLARE_PURGE_TOKEN_MULTI` 可用**（本日多次 purge 成功），11-27 交接「家用機沒有可用權杖」不適用於這台。
- **作品文案是純文字**：網址要連結需 `_link_urls`；既有 73 篇文案都沒有網址，所以改動零回歸。
