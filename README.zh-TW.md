<a id="readme-top"></a>

<div align="center">

<img src="resources/logo-readme.png" width="180" alt="多會話測試瀏覽器 logo" />

# Multi Session Browser｜多會話測試瀏覽器

**每個帳號一個獨立世界 · Chrome 級瀏覽體驗 · <kbd>F12</kbd> 直達會話專屬 DevTools**

專為軟體測試人員與前端開發者打造的開源免費多會話瀏覽器（`multi-session-browser` / 多會話瀏覽器）。同一網站同時登入 Admin、Reviewer 與一般使用者互不踢號，每個會話的 Cookie、localStorage 與代理相互實體隔離。

[專案官網](https://pzrvm.github.io/multi-session-browser/zh-TW/) · [技術專題庫](https://pzrvm.github.io/multi-session-browser/zh-TW/guides/) · [下載 v1.3.12](https://github.com/PZRvm/multi-session-browser/releases/latest) · [更新日誌](https://pzrvm.github.io/multi-session-browser/zh-TW/changelog/)

![platform](.github/assets/badges/platform.svg)
![Electron](.github/assets/badges/electron.svg)
![React](.github/assets/badges/react.svg)
![TypeScript](.github/assets/badges/typescript.svg)
![Ant Design](.github/assets/badges/ant-design.svg)
![Zustand](.github/assets/badges/zustand.svg)
[![License: MIT](.github/assets/badges/license.svg)](./LICENSE)

[简体中文](README.zh-CN.md) ｜ **繁體中文** ｜ [English](README.md)

</div>

---

## 操作示範

在同一個測試網站登入 Admin 和 Reviewer，點選左側會話即可切換，兩邊各自保留登入狀態。

![在兩個隔離會話之間切換，分別保留 Admin 和 Reviewer 的登入狀態](.github/assets/session-switching.zh-TW.gif)

## 官方安裝檔下載（v1.3.12）

| 平台 | 架構與格式 | 直接下載 | 說明 |
| :--- | :--- | :--- | :--- |
| **macOS (Apple Silicon)** | arm64 `.dmg` | [multi-session-browser-1.3.12-mac-arm64.dmg](https://github.com/PZRvm/multi-session-browser/releases/download/v1.3.12/multi-session-browser-1.3.12-mac-arm64.dmg) | ad-hoc 簽章；應用程式內走 Sparkle EdDSA 更新 |
| **macOS (Intel)** | x64 `.dmg` | [multi-session-browser-1.3.12-mac-x64.dmg](https://github.com/PZRvm/multi-session-browser/releases/download/v1.3.12/multi-session-browser-1.3.12-mac-x64.dmg) | ad-hoc 簽章；應用程式內走 Sparkle EdDSA 更新 |
| **Windows** | x64 NSIS `.exe` | [multi-session-browser-1.3.12-win-x64-setup.exe](https://github.com/PZRvm/multi-session-browser/releases/download/v1.3.12/multi-session-browser-1.3.12-win-x64-setup.exe) | 未簽章安裝檔；走 `electron-updater` 更新 |
| **校驗檔案** | SHA-256 | [SHA256SUMS.txt](https://github.com/PZRvm/multi-session-browser/releases/download/v1.3.12/SHA256SUMS.txt) | 下載後核對完整雜湊校驗值 |

> **Linux 說明**：v1.3.12 暫未提供 Linux 預編譯安裝檔，可在 Node.js >= 22.12 下拉取原始碼執行 `npm run build:linux`。
> **macOS 首次啟動提示**：安裝檔採用 ad-hoc 簽章且未經 Apple 公證，首次開啟若遇 Gatekeeper 攔截，右鍵選擇開啟或在系統設定允許即可。

## 為什麼需要它

多角色測試的日常：登入 A 帳號，B 帳號被踢下線；Cookie、localStorage 全視窗共享，資料互相污染；無痕視窗關閉即清除，多套 Chrome Profile 又讓桌面上堆滿獨立視窗。

**多會話測試瀏覽器給每個會話一個完全隔離的持久化 Chromium 分區**（`persist:sess-<id>`）——多帳號同時在線互不干擾，<kbd>F12</kbd> 隨時查看目前會話的請求與儲存，關閉重啟後會話、工作區與分欄佈局完整恢復。

| 方案 | 多帳號同時在線 | 隔離機制 | 除錯體驗 | 指紋偽裝 | 授權與價格 |
| :--- | :---: | :--- | :--- | :--- | :--- |
| 普通瀏覽器多視窗 | 互踢 | 共用 Cookie 罐 | 僅視窗級 | 無 | 免費（內建） |
| 無痕視窗 | 不持久 | 關閉即清除 | 僅視窗級 | 無 | 免費（內建） |
| Chrome 多使用者 Profile | 多獨立視窗 | 每 Profile 一視窗 | 需各視窗手動開 | 無 | 免費（內建） |
| Firefox 多帳號容器 | 支援（Firefox） | 分頁級容器隔離 | Firefox 標準工具 | 無 | 免費開源 |
| SessionBox (One) | 支援 | 擴充功能 / 桌面容器隔離 | 宿主瀏覽器除錯工具 | 基礎 / 有限 | 商業訂閱（約 $12–$60+/月） |
| GoLogin / Multilogin | 支援 | 客製防關聯核心 | 常規 / 自動化介面 | 強（Canvas/WebGL/硬體） | 商業訂閱（約 $9–$200+/月） |
| **多會話測試瀏覽器** | **本機無限制** | **Chromium `persist:sess-<id>` + 分欄** | **<kbd>F12</kbd> 與會話 1:1 綁定** | **無（標準 Chromium）** | **完全免費 · MIT 開源** |

> **邊界聲明**：本專案專注於**軟體測試、多角色併發驗證與前端除錯**，**不是**反偵測或指紋偽裝瀏覽器，不修改 Canvas、WebGL 或硬體指紋。

<p align="right"><a href="#readme-top">返回頂部</a></p>

## 核心特性

| 功能 | 說明 |
| :--- | :--- |
| **會話 100% 實體隔離** | 每會話獨立 Cookie、localStorage、sessionStorage、IndexedDB、快取與登入態，多帳號同時在線互不干擾 |
| **會話專屬 DevTools** | <kbd>F12</kbd> 喚起、<kbd>Esc</kbd> 關閉，Elements / Console / Network / Application 嚴格對應目前會話；切走會話自動隱藏浮動除錯視窗並記憶位置大小 |
| **1–4 窗格分欄與多窗** | 會話內支援左右 / 上下 / 四宮格分欄，拖曳分頁至落區直接拆欄；亦可拖出獨立瀏覽器視窗或一鍵合併回主視窗 |
| **Chrome 原生體驗** | 前進 / 後退 / 重新整理 / 停止 / 網址列歷史補全（支援 9 家引擎 Tab 搜尋）/ Chrome 式浮動頁內尋找列 |
| **會話與工作區** | 新增 / 刪除 / 雙擊行內重新命名 / 克隆 / 拖曳排序；工作區分組過濾視野，切換零資料遺失 |
| **會話獨立代理** | 每會話 HTTP / SOCKS5 代理、帳號密碼驗證、出口 IP 一鍵偵測（注意：代理憑證於本機以明文 JSON 落盤） |
| **Chrome 資料匯入** | 探測本機 Chrome Profile，dry-run 預覽後把歷史、Cookie、localStorage 與 IndexedDB 快照匯入指定會話 |
| **截圖與錄屏** | 快速截圖（內建 Konva 標註編輯器）與快速錄屏，成果直存本機 |
| **Chrome 擴充功能** | 支援商店商品頁 / 商店 ID / 本機 CRX 安裝並依會話隔離執行；內建手動代理優先於擴充功能代理 |
| **應用程式內更新** | 下載進度、依應用程式語言顯示原生版本日誌與重新啟動確認；Mac Sparkle (EdDSA) / Windows electron-updater |
| **外觀與三語介面** | 跟隨系統 / 白天 / 黑夜（macOS 整窗通透空間風格）；简体中文 / 繁體中文 / English |
| **純本機全量持久化** | 零帳號綁定、零雲端上傳、零統計埋點；重啟後完整恢復工作區、會話、分頁與分欄 |

<p align="right"><a href="#readme-top">返回頂部</a></p>

## 典型場景

- **多角色權限測試（RBAC）**：Admin、Reviewer 與一般使用者同時登入同一測試環境——於使用者會話發起審批，於審核員會話即時核准，於管理員會話檢視稽核日誌。
- **前端與多租戶串接**：於 `localhost` 或預發環境同時掛起多個租戶，透過 <kbd>F12</kbd> 分別擷取獨立帳號的 Network 與 Application 儲存狀態。
- **同屏對比與缺陷取證**：把第二個會話分頁拖出為獨立視窗，或使用 2–4 窗格分欄同步觀察變更，搭配內建截圖編輯器與錄屏留證。

## 技術專題入口（官網）

- [什麼是多會話瀏覽器？原理與架構解析](https://pzrvm.github.io/multi-session-browser/zh-TW/multi-session-browser/)
- [如何在同一網站同時登入多個帳號？](https://pzrvm.github.io/multi-session-browser/zh-TW/multi-account-browser/)
- [瀏覽器會話隔離工作原理（Electron 分區與 WebContentsView）](https://pzrvm.github.io/multi-session-browser/zh-TW/session-isolation/)
- [如何徹底隔離 Cookie、localStorage 與 IndexedDB？](https://pzrvm.github.io/multi-session-browser/zh-TW/cookie-isolation/)
- [軟體測試人員（QA）多帳號測試實踐](https://pzrvm.github.io/multi-session-browser/zh-TW/qa-testing-browser/)
- [如何同時測試管理員、審核員與一般使用者角色？](https://pzrvm.github.io/multi-session-browser/zh-TW/multi-role-testing/)
- [SessionBox 的免費開源替代方案對比](https://pzrvm.github.io/multi-session-browser/zh-TW/sessionbox-alternative/)
- [Firefox Containers 的 Chromium 替代方案](https://pzrvm.github.io/multi-session-browser/zh-TW/firefox-containers-alternative/)
- [本機資料儲存與隱私安全邊界說明](https://pzrvm.github.io/multi-session-browser/zh-TW/privacy-and-data-isolation/)
[電商多帳號瀏覽器 — 會話隔離，不做指紋偽裝](https://pzrvm.github.io/multi-session-browser/zh-TW/ecommerce-multi-account-browser/)

## 快捷鍵

| 按鍵 | 動作 |
| :--- | :--- |
| <kbd>F12</kbd> | 喚起目前會話的 DevTools |
| <kbd>Esc</kbd> | 關閉 DevTools |
| <kbd>⌘</kbd> + <kbd>,</kbd> | 開啟設定（macOS，另有側欄底部齒輪入口） |

## 快速開始

從 [GitHub Releases](https://github.com/PZRvm/multi-session-browser/releases/latest) 下載 macOS（Apple Silicon / Intel）或 Windows x64 安裝檔，亦可從原始碼執行：

```bash
git clone https://github.com/PZRvm/multi-session-browser.git
cd multi-session-browser
npm install   # Node.js >=22.12，僅支援 npm
npm run dev
```

<details>
<summary><b>從原始碼建置與打包</b></summary>

```bash
npm run build         # TypeScript 檢查，electron-vite 編譯至 out/
npm run build:win     # Windows x64 NSIS 安裝檔
npm run build:mac     # macOS DMG 和 ZIP
npm run build:linux   # Linux
npm run build:unpack  # 解壓版，快速驗證打包
```

`electron-release-kit` 呼叫 `electron-builder` 將編譯產物打包到 `dist/`。在 macOS 上打包需要本機的 `clang` 與公鑰 `SPARKLE_PUBLIC_ED_KEY`；詳見[發布流程](./.github/RELEASING.md)。

</details>

<details>
<summary><b>架構</b></summary>

```text
src/
├── main/        # 主處理程序：視窗、IPC、會話與隔離分區管理、DevTools、匯入編排
├── preload/     # contextBridge：渲染層唯一通道 window.api
├── renderer/    # 介面層：React 19 + antd 6 + zustand
└── shared/      # i18n 字典、主題 token、跨處理程序契約
```

會話隔離於 `src/main/browser/registry.ts` 中基於 Electron 原生 `session.fromPartition('persist:sess-<id>')` 實現：每個會話擁有 `<userData>/Partitions/sess-<id>` 持久化目錄，Cookie、快取與登入態實體隔離；網頁承載於 `WebContentsView`，DevTools 與會話 `webContents` 強綁定。

</details>

## 常見問題

<details>
<summary><b>它是反偵測或指紋瀏覽器嗎？</b></summary>
不是。本專案聚焦軟體測試與研發除錯，僅隔離 Cookie、站點儲存、快取與可選代理，不會竄改 Canvas、WebGL 或硬體指紋。
</details>

<details>
<summary><b>能不能用來管理電商或賣家多帳號？</b></summary>
可以——每個帳號獲得完全隔離的 Cookie 與可選的獨立代理，同一視窗並排常駐。邊界：它是會話隔離，不是反偵測；不偽裝指紋，市場是否允許多帳號由平台政策決定。
</details>

<details>
<summary><b>重新啟動應用程式後登入狀態還在嗎？</b></summary>
在的。所有持久化分區、工作區、分頁與分欄佈局均於重啟後完整恢復。
</details>

<details>
<summary><b>資料存在哪裡？會上傳到雲端嗎？</b></summary>
所有資料均純本機保存於 Electron <code>userData</code> 目錄（<code>Partitions/sess-&lt;id&gt;</code> 與 <code>sessions.json</code>），無註冊帳號、無雲端同步、無遙測統計。
</details>

## 技術堆疊

| 層 | 技術 |
| :--- | :--- |
| 應用殼 | Electron 45（Chromium `WebContentsView`） |
| 建置與打包 | electron-vite 5 · electron-builder · electron-release-kit |
| 介面 | React 19 · Ant Design 6 · Zustand 5 |
| 語言 | TypeScript 5.9 |

## 更多文件

- [專案官網](https://pzrvm.github.io/multi-session-browser/zh-TW/) · [llms.txt](https://pzrvm.github.io/multi-session-browser/llms.txt)
- [book/README.md](./book/README.md) —— BoCode 工作流程、計畫與知識庫
- [PRODUCT.md](./PRODUCT.md) —— 產品事實與設計原則
- [AGENTS.md](./AGENTS.md) —— 程式碼約定與貢獻須知
- [third_party/README.md](./third_party/README.md) —— 第三方來源、版權和授權條款

## 參與貢獻

提交前請確保 `npm run typecheck` 與 `npm run lint` 通過；提交訊息遵循 [AGENTS.md](./AGENTS.md) 中的 Clean Commit 規範。日常改動先合入 `dev` 驗證，確認後透過 `dev → main` PR 發布。

<br />

<div align="center">

**多會話測試瀏覽器幫你省下了反覆登入的時間？Star 是最好的鼓勵**

[返回頂部](#readme-top)

</div>
