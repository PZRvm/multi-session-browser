<a id="readme-top"></a>

<div align="center">

<img src="resources/logo-readme.png" width="180" alt="多会话测试浏览器 logo" />

# Multi Session Browser｜多会话测试浏览器

**每个账号一个独立世界 · Chrome 级浏览体验 · <kbd>F12</kbd> 直达会话专属 DevTools**

面向软件测试人员与前端开发者的开源免费多会话浏览器（`multi-session-browser` / 多会话浏览器）。同一网站同时登录 Admin、Reviewer 与普通用户互不踢号，每个会话的 Cookie、localStorage 与代理相互物理隔离。

[项目官网](https://pzrvm.github.io/multi-session-browser/zh-CN/) · [技术专题库](https://pzrvm.github.io/multi-session-browser/zh-CN/guides/) · [下载 v1.3.7](https://github.com/PZRvm/multi-session-browser/releases/latest) · [更新日志](https://pzrvm.github.io/multi-session-browser/zh-CN/changelog/)

![platform](.github/assets/badges/platform.svg)
![Electron](.github/assets/badges/electron.svg)
![React](.github/assets/badges/react.svg)
![TypeScript](.github/assets/badges/typescript.svg)
![Ant Design](.github/assets/badges/ant-design.svg)
![Zustand](.github/assets/badges/zustand.svg)
[![License: MIT](.github/assets/badges/license.svg)](./LICENSE)

**简体中文** ｜ [繁體中文](README.zh-TW.md) ｜ [English](README.md)

</div>

---

## 操作演示

在同一个测试站点登录 Admin 和 Reviewer，点击左侧会话即可切换，两边的登录状态各自保留。

![在两个隔离会话之间切换，分别保留 Admin 和 Reviewer 的登录状态](.github/assets/session-switching.gif)

## 官方安装包下载（v1.3.7）

| 平台 | 架构与格式 | 直接下载 | 说明 |
| :--- | :--- | :--- | :--- |
| **macOS (Apple Silicon)** | arm64 `.dmg` | [multi-session-browser-1.3.7-mac-arm64.dmg](https://github.com/PZRvm/multi-session-browser/releases/download/v1.3.7/multi-session-browser-1.3.7-mac-arm64.dmg) | ad-hoc 签名；应用内走 Sparkle EdDSA 更新 |
| **macOS (Intel)** | x64 `.dmg` | [multi-session-browser-1.3.7-mac-x64.dmg](https://github.com/PZRvm/multi-session-browser/releases/download/v1.3.7/multi-session-browser-1.3.7-mac-x64.dmg) | ad-hoc 签名；应用内走 Sparkle EdDSA 更新 |
| **Windows** | x64 NSIS `.exe` | [multi-session-browser-1.3.7-win-x64-setup.exe](https://github.com/PZRvm/multi-session-browser/releases/download/v1.3.7/multi-session-browser-1.3.7-win-x64-setup.exe) | 未签名安装包；走 `electron-updater` 更新 |
| **校验文件** | SHA-256 | [SHA256SUMS.txt](https://github.com/PZRvm/multi-session-browser/releases/download/v1.3.7/SHA256SUMS.txt) | 下载后核对完整哈希校验值 |

> **Linux 说明**：v1.3.7 暂未提供 Linux 预编译安装包，可在 Node.js >= 22.12 下拉取源码运行 `npm run build:linux`。
> **macOS 首次启动提示**：安装包采用 ad-hoc 签名且未经 Apple 公证，首次打开若遇 Gatekeeper 拦截，右键选择打开或在系统设置放行即可。

## 为什么需要它

多角色测试的日常：登录 A 账号，B 账号被踢下线；Cookie、localStorage 全窗口共享，数据互相污染；无痕窗口关闭即清，多套 Chrome Profile 又让桌面上堆满独立窗口。

**多会话测试浏览器给每个会话一个完全隔离的持久化 Chromium 分区**（`persist:sess-<id>`）——多账号同时在线互不干扰，<kbd>F12</kbd> 随时查看当前会话的请求与存储，关闭重启后会话、工作区与分栏布局完整恢复。

| 方案 | 多账号同时在线 | 隔离机制 | 调试体验 | 指纹伪装 | 授权与价格 |
| :--- | :---: | :--- | :--- | :--- | :--- |
| 普通浏览器多窗口 | 互踢 | 共享 Cookie 罐 | 仅窗口级 | 无 | 免费（内置） |
| 无痕窗口 | 不持久 | 关闭即清空 | 仅窗口级 | 无 | 免费（内置） |
| Chrome 多用户 Profile | 多独立窗口 | 每 Profile 一窗口 | 需各窗口手动开 | 无 | 免费（内置） |
| Firefox 多账号容器 | 支持（Firefox） | 标签页级容器隔离 | Firefox 标准工具 | 无 | 免费开源 |
| SessionBox (One) | 支持 | 扩展 / 桌面容器隔离 | 宿主浏览器调试工具 | 基础 / 有限 | 商业订阅（约 $12–$60+/月） |
| GoLogin / Multilogin | 支持 | 定制防关联内核 | 常规 / 自动化接口 | 强（Canvas/WebGL/硬件） | 商业订阅（约 $9–$200+/月） |
| **多会话测试浏览器** | **本地无限制** | **Chromium `persist:sess-<id>` + 分栏** | **<kbd>F12</kbd> 与会话 1:1 绑定** | **无（标准 Chromium）** | **完全免费 · MIT 开源** |

> **边界声明**：本项目专注于**软件测试、多角色并发验证与前端调试**，**不是**反检测或指纹伪装浏览器，不修改 Canvas、WebGL 或硬件指纹。

<p align="right"><a href="#readme-top">返回顶部</a></p>

## 核心特性

| 功能 | 说明 |
| :--- | :--- |
| **会话 100% 物理隔离** | 每会话独立 Cookie、localStorage、sessionStorage、IndexedDB、缓存与登录态，多账号同时在线互不干扰 |
| **会话专属 DevTools** | <kbd>F12</kbd> 唤起、<kbd>Esc</kbd> 关闭，Elements / Console / Network / Application 严格对应当前会话；切走会话自动隐藏浮动调试窗并记忆位置大小 |
| **1–4 窗格分栏与多窗** | 会话内支持左右 / 上下 / 四宫格分栏，拖拽标签到落区直接拆栏；也可拖出独立浏览器窗口或一键合并回主窗 |
| **Chrome 原生体验** | 前进 / 后退 / 刷新 / 停止 / 地址栏历史补全（支持 9 家引擎 Tab 搜索）/ Chrome 式悬浮页内查找条 |
| **会话与工作区** | 新建 / 删除 / 双击行内重命名 / 克隆 / 拖拽排序；工作区分组过滤视野，切换零数据丢失 |
| **会话独立代理** | 每会话 HTTP / SOCKS5 代理、账号密码认证、出口 IP 一键检测（注意：代理凭据在本地以明文 JSON 落盘） |
| **Chrome 数据导入** | 探测本机 Chrome Profile，dry-run 预览后把历史、Cookie、localStorage 与 IndexedDB 快照导入指定会话 |
| **截图与录屏** | 快速截图（内置 Konva 标注编辑器）与快速录屏，成果直存本地 |
| **Chrome 插件** | 支持商店商品页 / 商店 ID / 本地 CRX 安装并按会话隔离运行；内置手动代理优先于插件代理 |
| **应用内更新** | 下载进度、按应用语言展示原生版本日志与重启确认；Mac Sparkle (EdDSA) / Windows electron-updater |
| **外观与三语界面** | 跟随系统 / 白天 / 黑夜（macOS 整窗通透空间风格）；简体中文 / 繁體中文 / English |
| **纯本地全量持久化** | 零账号绑定、零云端上传、零统计埋点；重启后完整恢复工作区、会话、标签与分栏 |

<p align="right"><a href="#readme-top">返回顶部</a></p>

## 典型场景

- **多角色权限测试（RBAC）**：Admin、Reviewer 与普通用户同时登录同一测试环境——在用户会话发起审批，在审核员会话实时通过，在管理员会话查看审计日志。
- **前端与多租户联调**：在 `localhost` 或预发环境同时挂起多个租户，通过 <kbd>F12</kbd> 分别抓取独立账号的 Network 与 Application 存储状态。
- **同屏对比与缺陷取证**：把第二个会话标签拖出为独立窗口，或使用 2–4 窗格分栏同步观察变更，配合内置截图编辑器与录屏留证。

## 技术专题入口（官网）

- [什么是多会话浏览器？原理与架构解析](https://pzrvm.github.io/multi-session-browser/zh-CN/multi-session-browser/)
- [如何在同一网站同时登录多个账号？](https://pzrvm.github.io/multi-session-browser/zh-CN/multi-account-browser/)
- [浏览器会话隔离工作原理（Electron 分区与 WebContentsView）](https://pzrvm.github.io/multi-session-browser/zh-CN/session-isolation/)
- [如何彻底隔离 Cookie、localStorage 与 IndexedDB？](https://pzrvm.github.io/multi-session-browser/zh-CN/cookie-isolation/)
- [软件测试人员（QA）多账号测试实践](https://pzrvm.github.io/multi-session-browser/zh-CN/qa-testing-browser/)
- [如何同时测试管理员、审核员与普通用户角色？](https://pzrvm.github.io/multi-session-browser/zh-CN/multi-role-testing/)
- [SessionBox 的免费开源替代方案对比](https://pzrvm.github.io/multi-session-browser/zh-CN/sessionbox-alternative/)
- [Firefox Containers 的 Chromium 替代方案](https://pzrvm.github.io/multi-session-browser/zh-CN/firefox-containers-alternative/)
- [本地数据存储与隐私安全边界说明](https://pzrvm.github.io/multi-session-browser/zh-CN/privacy-and-data-isolation/)
[电商多账号浏览器 — 会话隔离，不做指纹伪装](https://pzrvm.github.io/multi-session-browser/zh-CN/ecommerce-multi-account-browser/)

## 快捷键

| 按键 | 动作 |
| :--- | :--- |
| <kbd>F12</kbd> | 唤起当前会话的 DevTools |
| <kbd>Esc</kbd> | 关闭 DevTools |
| <kbd>⌘</kbd> + <kbd>,</kbd> | 打开设置（macOS，另有侧栏底部齿轮入口） |

## 快速开始

从 [GitHub Releases](https://github.com/PZRvm/multi-session-browser/releases/latest) 下载 macOS（Apple Silicon / Intel）或 Windows x64 安装包，也可从源码运行：

```bash
git clone https://github.com/PZRvm/multi-session-browser.git
cd multi-session-browser
npm install   # Node.js >=22.12，仅支持 npm
npm run dev
```

<details>
<summary><b>从源码构建与打包</b></summary>

```bash
npm run build         # TypeScript 检查，electron-vite 编译到 out/
npm run build:win     # Windows x64 NSIS 安装包
npm run build:mac     # macOS DMG 和 ZIP
npm run build:linux   # Linux
npm run build:unpack  # 解压版，快速验证打包
```

`electron-release-kit` 调用 `electron-builder` 将编译产物打包到 `dist/`。在 macOS 上打包需要本机 `clang` 和公钥 `SPARKLE_PUBLIC_ED_KEY`；详见[发布流程](./.github/RELEASING.md)。

</details>

<details>
<summary><b>架构</b></summary>

```text
src/
├── main/        # 主进程：窗口、IPC、会话与隔离分区管理、DevTools、导入编排
├── preload/     # contextBridge：渲染层唯一通道 window.api
├── renderer/    # 界面层：React 19 + antd 6 + zustand
└── shared/      # i18n 字典、主题 token、跨进程契约
```

会话隔离在 `src/main/browser/registry.ts` 中基于 Electron 原生 `session.fromPartition('persist:sess-<id>')` 实现：每个会话拥有 `<userData>/Partitions/sess-<id>` 持久化目录，Cookie、缓存与登录态物理隔离；网页承载于 `WebContentsView`，DevTools 与会话 `webContents` 强绑定。

</details>

## 常见问题

<details>
<summary><b>它是反检测或指纹浏览器吗？</b></summary>
不是。本项目聚焦软件测试与研发调试，仅隔离 Cookie、站点存储、缓存与可选代理，不会篡改 Canvas、WebGL 或硬件指纹。
</details>

<details>
<summary><b>能不能用来管理电商或卖家多账号？</b></summary>
可以——每个账号完全隔离 Cookie 并可绑定独立代理，同一窗口并排常驻。它是会话隔离，不是反检测：不伪装指纹；市场是否允许多账号由各平台政策决定。
</details>

<details>
<summary><b>重启应用后登录状态还在吗？</b></summary>
在的。所有持久化分区、工作区、标签页和分栏布局均在重启后完整恢复。
</details>

<details>
<summary><b>数据存在哪里？会上传到云端吗？</b></summary>
所有数据均纯本地保存在 Electron <code>userData</code> 目录（<code>Partitions/sess-&lt;id&gt;</code> 与 <code>sessions.json</code>），无注册账号、无云端同步、无遥测统计。
</details>

## 技术栈

| 层 | 技术 |
| :--- | :--- |
| 应用壳 | Electron 45（Chromium `WebContentsView`） |
| 构建与打包 | electron-vite 5 · electron-builder · electron-release-kit |
| 界面 | React 19 · Ant Design 6 · Zustand 5 |
| 语言 | TypeScript 5.9 |

## 更多文档

- [项目官网](https://pzrvm.github.io/multi-session-browser/zh-CN/) · [llms.txt](https://pzrvm.github.io/multi-session-browser/llms.txt)
- [book/README.md](./book/README.md) —— BoCode 工作流、计划与知识库
- [PRODUCT.md](./PRODUCT.md) —— 产品事实与设计原则
- [AGENTS.md](./AGENTS.md) —— 代码约定与贡献须知
- [third_party/README.md](./third_party/README.md) —— 第三方来源、版权和许可证

## 参与贡献

提交前请确保 `npm run typecheck` 与 `npm run lint` 通过；提交信息遵循 [AGENTS.md](./AGENTS.md) 中的 Clean Commit 规范。日常改动先合入 `dev` 验证，确认后通过 `dev → main` PR 发布。

<br />

<div align="center">

**多会话测试浏览器帮你省下了反复登录的时间？Star 是最好的鼓励**

[返回顶部](#readme-top)

</div>
