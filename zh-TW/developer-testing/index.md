# 前端開發與多使用者除錯實踐：F12 專屬 DevTools 與分欄串接

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-TW/developer-testing/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.11 (2026-12-28) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

前端開發於串接多租戶權限、OAuth 回跳、CSRF 校驗或 WebSocket 雙端推播時，可利用多會話測試瀏覽器在同一工作台開啟多個本機開發身份，透過 F12 一鍵喚起綁定目前會話的原生 DevTools 並自動記憶浮動視窗幾何狀態。

再也不用一邊於普通 Chrome 調使用者 A、一邊去無痕視窗翻使用者 B 的主控台。每個會話擁有自己的 Network、Console 與 Application 面板。

## 會跟隨會話自動切換的 F12 原生 DevTools

在多會話測試瀏覽器中，DevTools 嚴格綁定到具體網頁的 webContents，而非泛泛綁定整個視窗。v1.3.2 進一步完善了浮動 DevTools 的自動跟隨機制：切走會話時浮動除錯視窗自動隱藏，切回原會話時原樣恢復，徹底避免誤看舊帳號的 Network 面板。

## 網址列多引擎搜尋、浮動尋找與開發擴充功能

網址列支援基於目前會話歷史的行內自動補全與 Tab 切換 9 家搜尋引擎；頁內尋找採用 Chrome 式右上角浮動卡（v1.3.1 起不遮擋網頁四周點擊）；同時支援安裝 React Developer Tools 等常見前端開發外掛。

## Step-by-Step Workflow

1. 於會話 1 與會話 2 同時開啟 http://localhost:5173（或本機開發連接埠）。
2. 分別以兩個角色帳號登入，驗證不同 JWT / Cookie 下的前端路由守衛表現。
3. 於會話 1 按 F12 檢查 Network 請求標頭與 WebSocket 訊框，並支援切換裝置模擬。
4. 使用 1–4 窗格分欄或拖出獨立視窗，同步觀察雙端即時訊息推播與狀態更新。

## Real Capabilities Used

- F12 喚起 / Esc 關閉的會話級原生 DevTools（含裝置模擬與浮動位置記憶）
- 切走會話自動隱藏 stale 浮動除錯視窗，切回自動恢復（v1.3.2）
- 1–4 窗格分欄與 Chrome 式頁內浮動尋找列
- 支援載入 CRX / Chrome Web Store 開發者擴充功能

## Scope & Limitations

- 由於原版 Chromium DevTools 裝置模擬已支援 User-Agent 與弱網模擬，本專案已主動裁撤獨立的自訂 UA 與弱網模擬入口，避免功能冗餘。

## FAQ

### 把分頁拖出成獨立視窗後，原來開啟的 DevTools 會斷開嗎？

不會。跨視窗轉移保留原 webContents 實例與已綁定的 DevTools 實例，除錯上下文無縫延續。

### 為什麼推薦用本工具而不是直接開多個無痕視窗做前端串接？

多會話測試瀏覽器不僅支援持久化保存 localhost 測試態、依會話記錄獨立歷史補全，還內建會話綁定 F12、單會話代理與分欄。

## Source References

- `src/main/browser/devtools.ts` — src/main/browser/devtools.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/devtools.ts)
- `src/main/browser/devtoolsWindowState.ts` — src/main/browser/devtoolsWindowState.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/devtoolsWindowState.ts)
- `src/main/browser/findBarWindow.ts` — src/main/browser/findBarWindow.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/findBarWindow.ts)
