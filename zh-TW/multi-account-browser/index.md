# 如何在一個瀏覽器中同時登入同一網站的多個帳號？

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-TW/multi-account-browser/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

想在一個瀏覽器裡同時登入同一網站的多個帳號，必須讓每個帳號擁有獨立的 Chromium 儲存分區，而不是共用普通分頁。使用多會話測試瀏覽器，只需在左側欄新建對應數量的會話即可同時保持多帳號長期在線。

無論是測試同一後台的不同租戶、多角色審批流，還是管理多個業務測試號，每個會話都擁有互不干擾的登入憑證與狀態恢復能力。

## 為什麼開新分頁還是會把舊帳號擠下線？

同一網站下的所有普通分頁共用一份 Cookie 罐、localStorage 與 IndexedDB。當你在第二個分頁送出登入請求，後端傳回的憑證會直接覆蓋第一個分頁的身份。

透過將每個帳號隔離在獨立的 persist:sess-<id> 分區中，即使開啟完全相同的網址，兩個會話在伺服器看來也是兩個完全無關的瀏覽器用戶端。

## 快速遷移：直接匯入本機 Chrome 已登入狀態

若你已在 Chrome 中登入了某個常用測試帳號，可利用內建「Chrome 資料匯入」功能，先透過 dry-run 預覽即將匯入的站點資料，再依需求將 Cookie、localStorage、歷史記錄或 IndexedDB 快照匯入指定會話。

## Step-by-Step Workflow

1. 開啟多會話測試瀏覽器，依帳號數量新建對應會話（如「管理員」「審核員」「一般使用者」）。
2. 若有現成 Chrome 登入環境，右鍵或經設定入口執行 Chrome 資料匯入。
3. 於每個會話中造訪同一目標網址並分別完成登入。
4. 需要同時對比兩個帳號畫面時，可將其中一個分頁拖出為獨立視窗並排擺放。

## Real Capabilities Used

- 本機會話數量無限制，點擊左側欄瞬間無重新整理切換
- 支援會話克隆與獨立 HTTP/SOCKS5 代理設定
- Chrome Profile 探測、dry-run 預覽與四類型資料匯入
- 拖出獨立視窗與 1–4 窗格分欄聯動

## Scope & Limitations

- 若目標網站伺服器端針對同一帳號 ID 強制單裝置踢出，用戶端隔離無法阻止伺服器主動使舊 Token 失效；若網站依 IP 限流，可為會話設定獨立代理。
- 不提供瀏覽器指紋修改能力，不用於繞過風控或反爬蟲偵測。

## FAQ

### 能把兩個不同帳號的頁面左右並排放在螢幕上同時看嗎？

可以。將第二個會話的分頁拖出成為獨立視窗，即可與主視窗並排放置；兩個視窗各自保持原始會話分區綁定與完整隔離。

### Chrome 資料匯入遇到站點衝突怎麼辦？

匯入前會彈出原生衝突裁決提示，由你一次性選擇「以 Chrome 為準」或「以目前會話為準」，絕不靜默覆蓋。

## Source References

- `src/main/sessions.ts` — src/main/sessions.ts（會話建立、重新命名與克隆） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/sessions.ts)
- `src/main/browser/chromeImport` — src/main/browser/chromeImport/（Chrome 登入態匯入） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/chromeImport)
