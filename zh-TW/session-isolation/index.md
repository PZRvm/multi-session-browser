# 瀏覽器會話隔離的工作原理：Electron 分區與視圖模型

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-TW/session-isolation/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

瀏覽器會話隔離的底層關鍵在於由主處理程序為每個會話分配獨立的 Electron 持久化分區（persist:sess-<id>），並由 WebContentsView 承載網頁渲染，在 Chromium 儲存與網路層實現原生隔離，而非脆弱的 JS 注入劫持。

前端 Hook document.cookie 無法攔截 HttpOnly Cookie，也擋不住 IndexedDB 與 Service Worker 串號。原生分區隔離則從核心邊界徹底切斷交叉污染。

## 為什麼核心級分區遠勝過擴充功能 JS 攔截？

僅靠網頁腳本改寫 document.cookie 的擴充功能很容易在 HttpOnly Cookie、SameSite 策略、BroadcastChannel 或 SharedWorker 面前失效，且存在競爭條件。

多會話測試瀏覽器在 src/main/browser/registry.ts 中透過 session.fromPartition("persist:sess-" + id) 實例化獨立 Session，讓 Chromium 原生管理各自磁碟目錄下的 Cookies、Cache 與站點儲存。

## 三處理程序邊界與銷毀閉環

渲染層（React 19 + Ant Design 6 + Zustand 5）僅負責外殼介面，禁止存取 Node 或 Electron API；所有網頁直接掛載於主處理程序管理的 WebContentsView 中。

永久刪除會話時，主處理程序會先封閉並排空對應的擴充功能 Session、釋放註冊表參考，再清理磁碟分區目錄，防止惰性重建空目錄導致資料殘留。

## Step-by-Step Workflow

1. 主處理程序校驗會話 ID 格式並派生合法分區字串 persist:sess-<id>。
2. TabManager 按需建立綁定該分區的 WebContentsView 頁面與分欄窗格。
3. SessionProxyEngine 獨立設定該分區的代理規則，確保手動代理優先於擴充功能代理。
4. store.mutateSnapshot 序列原子落盤 sessions.json，並於降級或異常時保護既有資料。

## Real Capabilities Used

- HttpOnly Cookie、Cache、IndexedDB 與 Worker 的全量分區隔離
- 主處理程序/Preload/Renderer 嚴格權限隔離
- 會話刪除時的擴充排空與磁碟分區清理機制
- v1 至 v6 資料結構相容遷移與降級保護

## Scope & Limitations

- 隔離邊界涵蓋儲存與代理設定，不包含作業系統硬體指紋與圖形渲染特徵偽裝。
- 擴充功能套件安裝為全域管理，執行期狀態依會話分區隔離。

## FAQ

### 為什麼不用 iframe 或已廢棄的 BrowserView？

iframe 會被目標站點的 X-Frame-Options/CSP 攔截且共用會話儲存；BrowserView 於新版 Electron 中已廢棄。WebContentsView 是 Electron 45 官方現代視圖原語。

### 不同會話之間會共用 Service Worker 嗎？

不會。Service Worker 歸屬各自的 Electron Session 分區，會話 A 的背景腳本不會攔截會話 B 的網路請求。

## Source References

- `src/main/browser/registry.ts` — src/main/browser/registry.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/registry.ts)
- `src/main/browser/manager.ts` — src/main/browser/manager.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/manager.ts)
- `book/guidelines/architecture.md` — book/guidelines/architecture.md (https://github.com/PZRvm/multi-session-browser/blob/main/book/guidelines/architecture.md)
