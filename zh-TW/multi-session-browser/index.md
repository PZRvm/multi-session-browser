# 什麼是多會話瀏覽器？原理、架構與測試價值解析

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-TW/multi-session-browser/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

多會話瀏覽器（Multi Session Browser）是一種在單一桌面應用程式內為每個會話配置獨立 Cookie、localStorage、IndexedDB、快取與網路代理的專用瀏覽器，讓同一網站上的多個帳號能夠長期同時保持登入狀態而不互相擠下線。

相較於頻繁清除快取、堆疊無痕視窗或安裝多套瀏覽器，多會話測試瀏覽器透過 Electron 原生持久化分區（persist:sess-<id>）與 F12 會話綁定 DevTools，讓多帳號平行操作像切換清單項目般簡單。

## 傳統瀏覽器為什麼無法勝任多帳號併發？

普通瀏覽器的所有分頁共用同一份使用者資料目錄。只要你在新分頁登入帳號 B，伺服器下發的 Set-Cookie 就會覆蓋帳號 A 的憑證，導致帳號 A 立即失效或資料串號。

無痕模式關閉即清除，無法沉澱日常測試環境；Chrome 多設定檔雖然隔離了環境，但每個帳號都要佔用一個完整的獨立視窗，在 5–10 個角色之間切換極易迷失。

## 多會話測試瀏覽器的架構優勢

本專案（PZRvm/multi-session-browser）基於 Electron 45 與 Chromium WebContentsView 建置。主處理程序於 registry.ts 中為每個會話強制分配 persist:sess-<id> 分區，在核心儲存層達成實體級分離。

搭配工作區過濾、1–4 窗格會話內分欄、單會話 HTTP/SOCKS5 代理及 F12 專屬 DevTools，測試與開發人員可在同一套桌面工作台中高效完成多帳號驗證。

## Step-by-Step Workflow

1. 下載並開啟多會話測試瀏覽器（macOS 或 Windows）。
2. 在預設會話中開啟測試網站並登入第一個帳號（例如 Admin）。
3. 點擊側欄左下角「+ 新增會話」，雙擊重新命名為 Reviewer。
4. 於新會話開啟同一網址並登入第二個帳號，點擊側欄即可無損切換兩個已登入環境。
5. 隨時按 F12 喚起目前啟用會話的原生 DevTools 檢查請求與儲存空間。

## Real Capabilities Used

- 每會話獨立 Chromium 持久化分區（persist:sess-<id>）
- 支援工作區分組過濾、會話克隆與拖曳排序
- 關閉重新啟動後自動恢復工作區、會話、分頁與分欄佈局
- 純本機持久化儲存，MIT 開源免費，零帳號綁定與遙測

## Scope & Limitations

- 非反偵測指紋瀏覽器：不竄改 Canvas、WebGL、字型或硬體裝置指紋。
- 官方安裝檔目前提供 macOS（Apple Silicon / Intel）與 Windows x64；Linux 需從原始碼建置。

## FAQ

### 多會話瀏覽器會為每個帳號啟動一套完整的瀏覽器安裝包嗎？

不會。所有會話共用同一 Electron Chromium 執行環境，僅於磁碟 Partitions/sess-<id> 目錄下各自持有獨立的儲存分區，資源開銷遠低於多開獨立瀏覽器。

### 最適合哪些人使用？

軟體測試工程師（QA）、全端與前端開發工程師，以及需要長期在同一網站管理多個不同角色帳號的技術使用者。

## Source References

- `src/main/browser/registry.ts` — src/main/browser/registry.ts（會話分區分配單源） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/registry.ts)
- `src/main/store.ts` — src/main/store.ts（sessions.json 原子持久化） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/store.ts)
- `PRODUCT.md` — PRODUCT.md（產品事實與核心邊界） (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
