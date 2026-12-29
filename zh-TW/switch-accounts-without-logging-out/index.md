# 多角色權限測試不登出切帳號的方案比較

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-TW/switch-accounts-without-logging-out/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

要在同一網站上測試多個角色而不互相登出，可選方案歸為四類路：瀏覽器原生多設定檔/容器（Chrome Profile、Firefox 容器）、會話切換類擴充功能、獨立多會話瀏覽器、自動化與後端模擬。前三類都能讓多帳號同時在線：瀏覽器多設定檔免費但每個帳號一個獨立視窗、角色一多視窗管理混亂，Firefox 容器綁死 Firefox 核心，會話擴充功能大多只替換 Cookie、對存放在 localStorage/IndexedDB 的登入狀態經常失效；獨立多會話瀏覽器（如開源免費的 Multi Session Browser）為每個會話分配 Chromium 持久化分區，磁碟級隔離並以 F12 提供會話綁定 DevTools；自動化與後端模擬適合回歸與長流程驗證，但分別依賴腳本能力與開發排期配合。

四種路線各有邊界：免費的未必順手（視窗亂、核心綁定），順手的未必隔離得深（擴充功能只換 Cookie）。一張比較表講清同時在線、隔離層級、持久化、DevTools 與成本，再分別說清什麼時候該選哪一個。

## 四類路線比較總表

按「同時在線、隔離層級、持久化、DevTools、成本」五個維度對齊如下，其中獨立多會話瀏覽器一欄以本專案的實際能力為準（MIT 開源，免費）。

| 路線 | 同時在線 | 隔離層級 | 持久化 | DevTools | 成本 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 瀏覽器原生：Chrome/Edge 多 Profile、Firefox 容器、無痕視窗 | Profile 間可並存；無痕視窗為臨時會話 | Profile 或容器級隔離 Cookie（Firefox 容器綁死 Firefox 核心） | Profile 持久保留；無痕視窗關閉即清空 | 每個視窗手動開啟，無會話綁定 | 免費（系統內建） |
| 會話切換類擴充功能：SessionBox、Multisession、Cookie 快照類 | 部分同窗並存，部分為「替換目前分頁」 | 擴充功能 JS 層為主，常覆蓋不到 localStorage/IndexedDB | 依擴充功能實現，部分依賴雲端同步 | 沿用宿主瀏覽器，無法按帳號對照 | 免費額度 + 訂閱（SessionBox One 約 $12–60+/月） |
| 獨立多會話瀏覽器：Multi Session Browser | 會話數量不限，側欄點擊即切 | Chromium persist:sess-<id> 分區：Cookie/localStorage/sessionStorage/IndexedDB/快取磁碟級分離 | 重新啟動後登入狀態與佈局完整保留 | F12 與目前會話 1:1 綁定 | 免費 · MIT 開源 |
| 自動化與後端模擬：Playwright/Cypress 多 context、後端 Impersonate | 腳本可併發多 context | 瀏覽器 context 級或伺服器端會話級 | 預設記憶體狀態，落盤需額外設定 | 無常規 F12，改用 Playwright Inspector/trace | 免費開源；後端方案需開發排期 |

## 路線一：瀏覽器原生多設定檔與容器，能做到與做不到

能做到：Chrome/Edge 多 Profile 給每個角色一套獨立使用者資料目錄，Cookie 與 localStorage 天然分開、登入狀態持久保留，完全免費；Firefox Multi-Account Containers 用彩色標籤容器在同一視窗隔離多組 Cookie，並排對照體驗不錯。

做不到：每個 Chrome Profile 都是一個完整的獨立系統視窗，角色一多工作列就堆滿視窗、切換全靠系統級視窗切換；Firefox 容器綁死 Firefox 核心，當產品必須以 Chromium/Chrome 行為為準時幫不上忙；無痕視窗只適合臨時角色，關閉即清空。

## 路線二：會話切換類擴充功能，能做到與做不到

能做到：SessionBox、Multisession、Account Switcher 等擴充功能在同一個視窗保存多組會話並一鍵切換，CookieVault 等快照類工具可保存/恢復 Cookie，上手最快、不必離開常用瀏覽器。

做不到：多數擴充功能工作在 JS 層、主要替換 Cookie，而現代單頁應用普遍把存取權杖存在 localStorage、sessionStorage 或 IndexedDB，只換 Cookie 切換後頁面仍會顯示舊身份或資料串號；Manifest V3 的限制也讓舊擴充功能能力下降。商業擴充功能（如 SessionBox One）免費層有限制並按月訂閱；DevTools 仍是宿主瀏覽器的那一個，無法按帳號分別檢視儲存與網路。

## 路線三：獨立多會話瀏覽器，能做到與做不到

能做到：Ghost Browser、uTools 影子瀏覽器、Multi Session Browser 等獨立客戶端把「多會話」做成產品本體。其中開源的 Multi Session Browser（MIT、免費、純本地）面向軟體測試場景：每個會話一個 Chromium 持久化分區（persist:sess-<id>），Cookie、localStorage、sessionStorage、IndexedDB 與快取在磁碟上實體分離、重啟保留；F12 開啟的 DevTools 與目前會話 1:1 綁定；支援 1–4 窗格分欄、會話克隆、工作區分組、按會話 HTTP/SOCKS5 代理（代理帳密以明文 JSON 存本地）、Chrome 資料匯入與按會話隔離的擴充功能。

做不到與定位差異：指紋類商業瀏覽器（AdsPower、Multilogin）隔離強且可配代理，但按反檢測定位收費訂閱，普通權限測試用不上指紋偽裝、成本偏重——本專案同樣明確不做指紋偽裝。Multi Session Browser 自身的邊界也要講清：macOS 安裝套件 ad-hoc 簽名未公證、Windows 安裝套件未簽名、暫無 Linux 官方套件（需源碼建置）；無自動化 API，不能錄製回放腳本。

## 路線四：自動化與後端模擬，能做到與做不到

能做到：Playwright/Cypress 為每個角色建一個獨立 context（瀏覽器級隔離），是自動化回歸的標準做法；後端提供「模擬為某用戶」（Impersonate）能力則是企業內部最高效的路線，測試直接以目標角色身份操作系統，不依賴瀏覽器環境隔離。

做不到：Playwright 是自動化框架，不是日常手工瀏覽工具，沒有常規 F12，也不適合手工探索性測試；後端 Impersonate 需要開發排期配合，測試第三方網站或外包驗收時根本無從使用。

## 什麼時候選 Multi Session Browser

你要做的是人工多角色併發測試或前端聯調：角色矩陣要長期在線、需要按會話分別抓包與檢視儲存、需要並排對照不同角色的介面、希望工具免費開源且全程本地可審計。它不替代自動化框架，而是把手工測試裡「登出再登入」的時間省下來。

- [多角色並排測試實戰（分欄與獨立視窗）](https://pzrvm.github.io/multi-session-browser/zh-TW/multi-role-testing/)
- [會話隔離原理：persist:sess-<id> 分區](https://pzrvm.github.io/multi-session-browser/zh-TW/session-isolation/)
- [隔離 Cookie、localStorage 與 IndexedDB](https://pzrvm.github.io/multi-session-browser/zh-TW/cookie-isolation/)
- [同一網站多帳號同時登入](https://pzrvm.github.io/multi-session-browser/zh-TW/multi-account-browser/)

## 什麼時候選別的方案

自動化回歸優先 → Playwright 多 context；後端程式碼可改 → 推動開發做 Impersonate，一勞永逸；只在 Firefox 核心驗證 → Multi-Account Containers；臨時看一眼另一個角色 → 無痕視窗足夠；需要偽裝瀏覽器指紋規避平台風控 → 那是反檢測瀏覽器的品類，本專案明確不做，也請遵守目標平台的規則。

## Step-by-Step Workflow

1. 按角色數量新建會話，雙擊側欄條目命名為管理員、審核員、普通用戶等。
2. 在每個會話中開啟同一測試網址，分別完成登入；如已有現成 Chrome 登入狀態，可先執行 Chrome 資料匯入。
3. 需要並排對照時，用 1–4 窗格分欄觀察同一帳號的多個頁面，或把其他會話的分頁拖出為獨立視窗。
4. 按 F12 喚起目前會話的 DevTools，在 Network 與 Application 面板核對介面權限與儲存隔離。
5. 收工直接關閉：重啟後各角色登入狀態、分頁與分欄佈局自動恢復，無需重新登入。

## Real Capabilities Used

- 每角色一個獨立會話：Chromium persist:sess-<id> 分區在磁碟級隔離 Cookie、localStorage、sessionStorage、IndexedDB 與快取
- F12 DevTools 與目前會話 1:1 綁定，按帳號分別檢視 Network 與 Application 儲存
- 1–4 窗格分欄與拖出獨立視窗，同螢幕並排對照不同角色介面
- 工作區分組、會話克隆、按會話 HTTP/SOCKS5 代理（帳密明文 JSON 存本地）與 Chrome 資料匯入

## Scope & Limitations

- 定位手工探索性測試與前端聯調：無自動化 API 與腳本回放，CI 自動化回歸請配合 Playwright 等框架。
- 不做指紋偽裝/反檢測；macOS 安裝套件 ad-hoc 簽名未公證、Windows 安裝套件未簽名，暫無 Linux 官方套件（需源碼建置）。

## FAQ

### 只換 Cookie 的擴充功能切完帳號，頁面為什麼還顯示舊身份？

單頁應用普遍把存取權杖保存在 localStorage、sessionStorage 或 IndexedDB 裡。擴充功能若只替換 Cookie，這些鍵值仍是舊帳號的，前端初始化時依舊按舊身份渲染。要徹底切換，需要讓整類儲存一起隔離——獨立分區或多 context 方案才能做到。

### 已經在用 Playwright 多 context，還需要多會話瀏覽器嗎？

兩者定位互補。Playwright 多 context 適合可腳本化的回歸測試；手工探索性測試、跨角色互動聯調與按會話抓包取證用桌面多會話瀏覽器更直接，二者可以並存使用。

## Source References

- `src/main/browser/registry.ts` — src/main/browser/registry.ts（會話分區分配單源） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/registry.ts)
- `src/main/browser/devtools.ts` — src/main/browser/devtools.ts（會話綁定 DevTools） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/devtools.ts)
- `PRODUCT.md` — PRODUCT.md（產品事實與邊界聲明） (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
