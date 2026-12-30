# 如何徹底隔離不同帳號的 Cookie、localStorage 與 IndexedDB？

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-TW/cookie-isolation/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.13 (2026-12-30) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

現代 Web 應用同時依賴 HttpOnly Cookie、localStorage 中的 Token 與 IndexedDB 本機快取，單一清理或僅靠 JS 隔離必定漏網。最可靠的方法是在獨立 Chromium 分區中執行每個帳號，使三類儲存從實體目錄層面徹底隔離。

許多人以為隔離了 Cookie 就萬事大吉，結果切換帳號後頁面依然顯示舊使用者名稱——因為 JWT 或使用者設定存在 localStorage 或 IndexedDB 裡。

## 現代前端驗證狀態都藏在哪裡？

除傳統伺服器端下發的 HttpOnly / Secure Cookie 外，React/Vue 單頁應用普遍將存取權杖（Access Token）、租戶 ID 與 UI 狀態保存於 localStorage、sessionStorage 以及 IndexedDB 中。

多會話測試瀏覽器把這些底層檔案全部拆分進各自的 Partitions/sess-<id> 目錄，確保帳號之間沒有任何可見交集。

## 用 F12 Application 面板即時對照不同帳號儲存

在會話 A 按 F12 開啟 DevTools 的 Application 面板查看 Cookie 與 Local Storage，再切換至會話 B 按 F12，你會看到完全獨立的鍵值對，修改其中一方不會影響另一方。

## Step-by-Step Workflow

1. 為每個測試身份建立獨立會話。
2. 於會話 1 登入帳號 A 後，按 F12 檢查 Application → Cookies 與 Local Storage。
3. 切換至會話 2 開啟同一頁面，確認登入態乾淨且不攜帶任何會話 1 的鍵。
4. 若需複用本機 Chrome 登入狀態，可使用 Chrome 匯入功能依站點精確匯入 Cookie 與 localStorage。

## Real Capabilities Used

- HttpOnly Cookie、JS Cookie、localStorage、sessionStorage、IndexedDB 全面隔離
- F12 一鍵開啟目前會話專屬 Application 儲存檢視面板
- 支援從本機 Chrome 匯入 Cookie、localStorage 與 IndexedDB 站點快照
- 刪除會話時同步清理對應磁碟分區資料

## Scope & Limitations

- 從 Chrome 匯入 IndexedDB 時會執行 schema 版本相容門禁，版本過新時如實拒絕匯入而不靜默破壞資料；衝突裁決採用整份替換語義。
- Windows 平台 Chrome 啟用 App-Bound Encryption 的部分 Cookie 記錄暫不支援解密匯入。

## FAQ

### 在一個會話裡清空站點快取或登出，會影響其他會話嗎？

完全不會。清除儲存、登出或 DevTools 修改僅作用於目前所在會話分區。

### HttpOnly 與 SameSite=Lax/Strict 的 Cookie 也能正常隔離嗎？

可以，因為隔離發生於 Chromium 網路堆疊與底層儲存引擎，所有標準 Cookie 屬性行為與原版 Chrome 一致。

## Source References

- `src/main/browser/chromeImport` — src/main/browser/chromeImport/ (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/chromeImport)
- `src/main/browser/devtools.ts` — src/main/browser/devtools.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/devtools.ts)
