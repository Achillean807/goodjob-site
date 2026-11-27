---
日期: 2026-11-27
repo: goodjob-site
分支: master
HEAD: 6d22387（之後只加本交接檔的 docs commit）
機器: DESKTOP-Shiva（家用機）
---
# 交接 2026-11-27

## 今天完成（全部已上正式站並驗證）

| commit | 改了什麼 | 為什麼 |
|---|---|---|
| `643fb73` | 背板頁 FAQ「詢問背板要先準備哪些資料？」答案改寫（可見＋JSON-LD） | 村長逐字提供新答案 |
| `05102e6` | 背板頁 FAQ「平面背板和多層次背板怎麼選？」答案改寫 | 同上 |
| `dcdc236` | 「多層次背板」方案卡說明段改寫 | 同上 |
| `be3b0e9` | 「怎麼選」區塊引言 `bd-intro` 改寫 | 同上 |
| `b51c8b5` | 多層次背板起價註明含仿真花（JSON-LD、價格註記、報價表、報價 FAQ、`llms.txt`） | 村長裁示：仿真花含在起價，只適用多層次背板；「外縣市與花藝另計」不變 |
| `18099a6` | FAQ「怎麼選」可見答案拆 3 段；頁內 style 加 `.bd-split .faq-item p + p { margin-top: 10px; }` | 村長要照分段排；`services.css` 的 `.faq-item p` 是 `margin: 0` |
| `0e2231a`／`89a0d1d`／`6d22387` | CLAUDE.md changelog 11-27(B)(C) | 紀錄 |

另：開工時清掉已合併的 worktree `goodjob-wt-idaeo`、本機分支 `aeo/idaeo-gaps-20261028`、過期遠端 ref（村長核准）。

## 部署狀態

- 只改靜態檔，沒有 restart。流程：先驗 prod md5＝上一版 → staging `git fetch`＋`merge --ff-only` → 備份 → `cp` staging→prod。
- 最終 repo／staging／prod md5：`services/event-backdrop/index.html` `6e49dd5f…`、`llms.txt` `f16e237f…`。
- 備份：`/srv/raid1/backups/goodjob-backdrop-faq-20261127/`（`index.html.pre`～`.pre5`、`llms.txt.pre5`）。
- fresh-context Haiku 驗收兩輪全 PASS（正式網址、`?v=` 網址、`llms.txt`）。
- 全站 234 個可投放檔比對：16 檔只差 CRLF（07-25 Windows 投放，去 `\r` 後相同）；`quote/260517`、`260613`、`apple` 在 repo 有、正式站沒有，推斷為後台刪除的舊提案，**未放回**（未驗證是否為誤刪）。

## 未竟事項

1. CLAUDE.md 第 6 行 11-25 條目仍寫「待部署」，但正式站已有 11-25 的 CSP Report-Only 標頭與 `site.css?v=20261125b`。是誰部署、有沒有做 CF purge 與 DevTools `[Report Only]` 檢查：未驗證。
2. 11-27 上午背板頁上線（`891ee06`、`64927de`，別的 session 推的）沒有 changelog。
3. 家用機沒有可用的 Cloudflare purge 權杖：`CLOUDFLARE_PURGE_TOKEN_GOODJOB` 無效、`CLOUDFLARE_API_TOKEN` 無 purge 權限（見 `~/.claude/refs/external-credentials.md`）。工作機的 `CLOUDFLARE_PURGE_TOKEN_MULTI` 可能還能用，未驗證。要在家用機 purge 需另建權杖。
4. `~/.claude` 的 git repo 最後 commit 是 10-14，累積多個 session 未提交的改動；本 session 只改了 `refs/external-credentials.md`、`refs/model-dispatch.md`，沒有 commit。
5. 11-20 交接留下的：prod `resend.conf` 去留、兩個服務 `NeedDaemonReload=yes`、`/api/inquiry` 外部呼叫未查全、手機 Safari 實機未驗證、美福作品第 1～9 張圖被村花婚禮專欄引用。

## 踩坑

- 投放後正式網址會回 `cf-cache-status: HIT` 舊版約 5 分鐘（HTML `max-age=300`）。先用 `?v=隨機值` 驗源站，再等 `Age` 到 300。
- Codex 沙箱（`workspace-write`＋`network_access=true`）的 curl 連 HTTPS 會失敗（`SEC_E_NO_CREDENTIALS`），對外驗收改派 Claude。已寫進 `~/.claude/refs/model-dispatch.md`。
- 同一檔案有兩個邏輯變更時，用 `git update-index --cacheinfo` 先放第一版到暫存區，分成兩個 commit，工作區不用動。
