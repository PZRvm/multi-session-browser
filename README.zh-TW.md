<a id="readme-top"></a>

<div align="center">

<img src="resources/logo-readme.png" width="200" alt="多會話測試瀏覽器 logo" />

# Multi Session Browser｜多會話測試瀏覽器

**每個帳號一個獨立世界 · Chrome 級瀏覽體驗 · <kbd>F12</kbd> 直達會話專屬 DevTools**

專為軟體測試人員設計的桌面多會話瀏覽器。你可以在同一網站同時登入多個帳號，各會話的 Cookie 和本機儲存空間互不影響。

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

## 為什麼需要它

多角色測試的日常：登入 A 帳號，B 帳號被踢下線；Cookie、LocalStorage 全視窗共享，資料互相污染；只能靠清快取、開無痕視窗、裝好幾個瀏覽器硬扛。

**多會話測試瀏覽器給每個會話一個完全隔離的持久化分區**——多帳號同時在線互不干擾，<kbd>F12</kbd> 隨時查看目前會話的請求與儲存，重啟之後一切如初。

| 方案                 | 多帳號同時在線 | 環境隔離 | 除錯體驗                      |
| :------------------- | :------------: | :------- | :---------------------------- |
| 普通瀏覽器多視窗     | 互踢           | 共享     | 無會話概念                    |
| 無痕視窗             | 不持久         | 僅會話內 | 無會話概念                    |
| 多瀏覽器 / 多設定檔  | 支援           | 獨立環境 | 每套環境手動開 DevTools       |
| **多會話測試瀏覽器** | 支援           | 分區級   | <kbd>F12</kbd> 與會話一一對應 |

<p align="right"><a href="#readme-top">返回頂部</a></p>

## 核心特性

| 功能                      | 說明                                                                                                |
| :------------------------ | :-------------------------------------------------------------------------------------------------- |
| **會話 100% 隔離**        | 每會話獨立 Cookie、LocalStorage、快取與登入態，多帳號同時在線互不干擾                               |
| **Chrome 原生體驗**       | 前進 / 後退 / 重新整理 / 網址列 / 單會話多分頁，操作習慣零遷移                                      |
| **會話專屬 DevTools**     | <kbd>F12</kbd> 喚起、<kbd>Esc</kbd> 關閉，Elements / Console / Network / Application 與會話一一對應 |
| **會話與工作區**          | 新增 / 刪除 / 重新命名 / 克隆 / 拖曳排序；工作區分組過濾視野，切換零資料遺失                        |
| **會話獨立代理**          | 每會話 HTTP / SOCKS5 代理、帳號密碼認證、出口 IP 一鍵偵測                                           |
| **Chrome 資料匯入**       | 探測本機 Chrome 設定檔，dry-run 預覽後把歷史記錄與網站資料匯入指定會話                              |
| **截圖與錄屏**            | 快速截圖（內建編輯器）與快速錄屏，成果直存本機                                                      |
| **Chrome 擴充功能**       | 商店 ID / CRX 安裝、會話隔離執行；內建代理優先於擴充功能代理                                        |
| **應用程式內更新**        | 下載進度、原生版本日誌與重新啟動確認；Mac Sparkle / Windows electron-updater                        |
| **三態外觀**              | 跟隨系統 / 白天 / 黑夜；macOS 上為整窗通透的原生風格                                                |
| **三語介面**              | 簡體中文 / 繁體中文 / English                                                                       |
| **全量持久化**            | 會話、工作區、頁面、設定，重啟完整恢復                                                              |

<p align="right"><a href="#readme-top">返回頂部</a></p>

## 快捷鍵

| 按鍵                        | 動作                                |
| :-------------------------- | :---------------------------------- |
| <kbd>F12</kbd>              | 喚起目前會話的 DevTools             |
| <kbd>Esc</kbd>              | 關閉 DevTools                       |
| <kbd>⌘</kbd> + <kbd>,</kbd> | 開啟設定（macOS，另有介面齒輪入口） |

## 快速開始

從 [GitHub Releases](https://github.com/PZRvm/multi-session-browser/releases/latest) 下載 Windows x64、macOS Apple Silicon 或 Intel 安裝檔。亦可從原始碼執行：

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

electron-release-kit 呼叫 electron-builder 將編譯產物打包到 `dist/`。在 macOS 上打包需要本機的 `clang` 與公鑰 `SPARKLE_PUBLIC_ED_KEY`，打包時編譯並嵌入 Sparkle 原生橋接模組；私鑰 `SPARKLE_PRIVATE_KEY` 只在收尾命令 `erk mac-artifacts` 簽發 appcast 時使用。

正式發布由 GitHub Actions 執行。macOS 使用 Sparkle 的 EdDSA 簽章工具為更新 ZIP 簽章，並為 Apple Silicon 和 Intel 分別產生 appcast。Windows 透過 NSIS 安裝檔和 `electron-updater` 更新。詳見[發布流程](./.github/RELEASING.md)。

</details>

<details>
<summary><b>架構</b></summary>

```
src/
├── main/        # 主處理程序：視窗、IPC、會話與隔離分區管理、DevTools、匯入編排
├── preload/     # contextBridge：渲染層唯一通道 window.api
├── renderer/    # 介面層：React 19 + antd 6 + zustand
└── shared/      # i18n 字典、主題 token、跨處理程序契約
```

會話隔離基於 Electron 原生 `session.fromPartition('persist:sess-<id>')`：每個會話一個持久化分區，Cookie、快取、登入態物理隔離；DevTools 掛在會話自身的 webContents 上，與會話強綁定。

</details>

## 技術堆疊

| 層     | 技術                                             |
| :----- | :----------------------------------------------- |
| 應用殼 | Electron 45 |
| 建置與打包 | electron-vite 5 · electron-builder · electron-release-kit |
| 介面   | React 19 · Ant Design 6 · Zustand 5              |
| 語言   | TypeScript 5.9                                   |

## 更多文件

- [book/README.md](./book/README.md) —— BoCode 工作流程、計畫與知識庫；原始碼保留根目錄，文件變更後執行 `npm run book:index`
- [專案剩餘事項](./book/notes/task/2026-11-17-项目剩余事项.md) —— 目前待辦與驗收缺口，Windows 單獨列出（簡體中文）
- [PRODUCT.md](./PRODUCT.md) —— 產品事實與設計原則
- [AGENTS.md](./AGENTS.md) —— 程式碼約定與貢獻須知
- [third_party/README.md](./third_party/README.md) —— BoCode、electron-builder、Sparkle 與 electron-release-kit 的來源、版權和授權條款

## 參與貢獻

提交前請確保 `npm run typecheck` 與 `npm run lint` 通過；提交訊息遵循 [AGENTS.md](./AGENTS.md) 中的 Clean Commit 規範。

日常改動先合入 `dev` 驗證，確認後透過 `dev → main` PR 發布。CI 自動檢查程式碼；成功合併該 PR 且版本更新後才打包並發布 Releases，僅修改 CI 或文件時保留版本並跳過發布。版本更新與重試步驟見 [發布流程](./.github/RELEASING.md)。

<br />

<div align="center">

**多會話測試瀏覽器幫你省下了反覆登入的時間？Star 是最好的鼓勵**

[返回頂部](#readme-top)

</div>
