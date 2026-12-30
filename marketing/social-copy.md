# 中英文社交媒体发布文案（X / 即刻 / 朋友圈 / LinkedIn）

## 1. X (Twitter) — English Thread (3 posts)

**Tweet 1/3 (Attach `.github/assets/session-switching.en-US.gif` or `social-preview-en.png`):**
Testing Admin, Reviewer & Customer roles on the same web app shouldn't require 4 incognito windows or paid subscriptions.

I open-sourced **Multi Session Browser** (MIT):
• Per-session Chromium partitions (`persist:sess-<id>`)
• `F12` bound 1:1 to the active session
• 1–4 pane split view + per-session proxies

Site: https://pzrvm.github.io/multi-session-browser/
GitHub: https://github.com/PZRvm/multi-session-browser

**Tweet 2/3:**
Unlike JS cookie-wrapping extensions, Electron's `WebContentsView` + `session.fromPartition` isolates HttpOnly cookies, `localStorage`, `IndexedDB`, Cache, and Service Workers cleanly on disk.

You can also dry-run import existing Chrome profiles, install CRX/Web Store extensions, and capture screenshots/recordings.

**Tweet 3/3:**
Honest scope: it is NOT an anti-detect fingerprint browser (no Canvas/WebGL spoofing), has zero telemetry, and stores everything 100% locally.

Prebuilt v1.3.13 binaries for macOS (Apple Silicon & Intel) & Windows x64:
https://github.com/PZRvm/multi-session-browser/releases/latest

---

## 2. X / 即刻 / 微信朋友圈 — 简体中文

### 即刻 / X 短帖（配 `.github/assets/session-switching.gif`）
做测试或前端联调时最烦的一件事：同一个后台刚登录审核员，管理员账号就被踢掉线。

开源了一个自己写的桌面端工具 **Multi Session Browser（多会话测试浏览器）**：
- 每个会话独立 Chromium 持久化分区，Cookie / localStorage / 代理完全隔离
- 按 F12 打开的就是当前会话专属 DevTools，切走自动隐藏不看错
- 支持 1–4 窗格分栏、独立窗口、Chrome 登录态导入和内置截图录屏
- MIT 开源免费，纯本地运行无账号体系（不是反检测指纹浏览器）

官网：https://pzrvm.github.io/multi-session-browser/zh-CN/
GitHub：https://github.com/PZRvm/multi-session-browser

### 微信朋友圈短文案
开源了一款专门给测试和前端开发用的桌面浏览器「多会话测试浏览器」：同一网站同时登录管理员、审核员、普通用户互不踢号，按 F12 直达当前会话的 DevTools，支持分栏、独立代理和从本机 Chrome 导入数据。MIT 开源免费，macOS / Windows 安装包都放在 GitHub 了，欢迎测试和开发朋友试用：https://pzrvm.github.io/multi-session-browser/zh-CN/

---

## 3. 繁體中文社群文案（Threads / X / Facebook 社團）

做軟體測試或前後端串接時，最常遇到同一個網站登入帳號 B 就把帳號 A 踢下線。

分享我開源的桌面端工具 **Multi Session Browser（多會話測試瀏覽器）**：
- 每個會話使用獨立 Chromium 持久化分區，Cookie、localStorage 與代理完全實體隔離
- 按 F12 直接開啟目前會話專屬 DevTools，切換會話自動跟隨顯隱
- 支援 1–4 窗格分欄、獨立視窗、Chrome 資料匯入與內建截圖錄影
- MIT 開源免費，純本機儲存零遙測（非指紋反偵測瀏覽器）

專案官網：https://pzrvm.github.io/multi-session-browser/zh-TW/
GitHub 原始碼：https://github.com/PZRvm/multi-session-browser

---

## 4. LinkedIn (English)
If you work in QA engineering or multi-tenant web development, you've probably lost hours juggling incognito tabs and separate Chrome profile windows just to verify role permissions.

I've built and open-sourced **Multi Session Browser** (MIT License) — a local-first Electron 45 + Chromium desktop browser where every session runs in an isolated persistent partition (`persist:sess-<id>`), paired with 1:1 session-bound `F12` DevTools, 1–4 pane split view, and per-session HTTP/SOCKS5 proxy rules.

No subscriptions, no cloud sync, and no fingerprint-spoofing bloat — just a clean desktop workbench for software testing and developer debugging.

Explore the architecture & download v1.3.13 (macOS & Windows): https://pzrvm.github.io/multi-session-browser/
GitHub: https://github.com/PZRvm/multi-session-browser
