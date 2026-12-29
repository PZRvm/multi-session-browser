# 多會話瀏覽器的資料儲存位置、隱私保護與安全邊界說明

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-TW/privacy-and-data-isolation/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

多會話測試瀏覽器堅持 100% 本機優先架構：所有會話 Cookie、快取、歷史記錄與設定檔都只儲存在你電腦本機的 Electron userData 目錄中，無註冊帳號、無雲端同步、無埋點遙測；刪除會話會徹底清除對應分區目錄。

面向測試與開發團隊，內部系統的測試憑證比普通網頁更敏感。用真實的目錄結構、程式碼機制與客觀風險提示代替空洞的隱私口號。

## 本機檔案結構與原子持久化

主處理程序透過 src/main/store.ts 將工作區、會話中繼資料、分頁清單與分欄結構以原子寫方式保存至 <userData>/sessions.json，並提供 schema 升級遷移與降級損毀保護。

每個會話的瀏覽器底層資料位於 <userData>/Partitions/sess-<id>，會話歷史獨立保存於 <userData>/history/。

## 透明邊界聲明（請團隊評估時留意）

1) 單會話設定的 HTTP/SOCKS5 代理使用者名稱與密碼目前於本機以明文 JSON 保存在 sessions.json 中（已於 PRODUCT.md 如實聲明），建議搭配作業系統磁碟加密（如 macOS 檔案保險箱 / Windows BitLocker）使用。

2) 擴充功能 preload 由主處理程序獨佔受限註冊（ADR-006），IPC 通訊校驗 sender 身份；macOS 安裝檔使用 ad-hoc 簽章，應用程式內更新使用 Sparkle EdDSA 驗簽。

## Step-by-Step Workflow

1. 於設定視窗 → 關於頁可直接檢視並開啟本機資料目錄位置。
2. 刪除任意測試會話後，主處理程序會自動排空並清理對應 Partitions/sess-<id> 目錄。
3. 需要完整清零重置時，點擊設定側欄左下角「恢復出廠設定…」依原生確認框一鍵清空所有資料。

## Real Capabilities Used

- 零帳號體系、零雲端同步、零使用統計遙測
- sessions.json 原子寫與資料降級保護
- 刪除會話實體清理分區；支援一鍵恢復出廠設定
- 主處理程序受限擴充功能 preload 註冊與 EdDSA 更新簽章校驗

## Scope & Limitations

- 本機代理憑證以明文落盤於 sessions.json 中，高敏感憑證請留意本機存取權限控制。
- 本產品不提供瀏覽器指紋混淆或反偵測匿名化能力。

## FAQ

### 使用過程中軟體會向第三方伺服器上傳 Cookie 或造訪歷史嗎？

絕對不會。軟體除向 GitHub Releases 檢查更新（可於建置期關閉）以及使用者主動在測試會話中造訪的目標網站外，沒有任何資料上報行為。

### 為什麼刪除會話與解除安裝外掛彈窗勾選「下次不再提示」後於設定裡找不到開關？

依 v1.3.2 極簡設定設計，恢復這些確認提示統一收口於「恢復出廠設定」操作中，減少多餘設定行。

## Source References

- `src/main/factoryReset.ts` — src/main/factoryReset.ts（恢復出廠與資料清理） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/factoryReset.ts)
- `book/docs/decisions/ADR-006-host-owned-extension-preloads.md` — book/docs/decisions/ADR-006-host-owned-extension-preloads.md (https://github.com/PZRvm/multi-session-browser/blob/main/book/docs/decisions/ADR-006-host-owned-extension-preloads.md)
- `PRODUCT.md` — PRODUCT.md (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
