<a id="readme-top"></a>

<div align="center">

<img src="resources/logo-readme.png" width="200" alt="多会话测试浏览器 logo" />

# Multi Session Browser｜多会话测试浏览器

**每个账号一个独立世界 · Chrome 级浏览体验 · <kbd>F12</kbd> 直达会话专属 DevTools**

面向软件测试人员的桌面多会话浏览器。多账号隔离让你能在同一网站同时登录不同账号，每个会话的 Cookie 和本地存储互不影响。

![platform](.github/assets/badges/platform.svg)
![Electron](.github/assets/badges/electron.svg)
![React](.github/assets/badges/react.svg)
![TypeScript](.github/assets/badges/typescript.svg)
![Ant Design](.github/assets/badges/ant-design.svg)
![Zustand](.github/assets/badges/zustand.svg)
[![License: MIT](.github/assets/badges/license.svg)](./LICENSE)

**简体中文** ｜ [繁體中文](README.zh-TW.md) ｜ [English](README.en-US.md)

</div>

---

## 操作演示

在同一个测试站点登录 Admin 和 Reviewer，点击左侧会话即可切换，两边的登录状态各自保留。

![在两个隔离会话之间切换，分别保留 Admin 和 Reviewer 的登录状态](.github/assets/session-switching.gif)

## 为什么需要它

多角色测试的日常：登录 A 账号，B 账号被踢下线；Cookie、LocalStorage 全窗口共享，数据互相污染；只能靠清缓存、开无痕窗口、装好几个浏览器硬扛。

**多会话测试浏览器给每个会话一个完全隔离的持久化分区**——多账号同时在线互不干扰，<kbd>F12</kbd> 随时查看当前会话的请求与存储，重启之后一切如初。

| 方案                  | 多账号同时在线 | 环境隔离 | 调试体验                      |
| :-------------------- | :------------: | :------- | :---------------------------- |
| 普通浏览器多窗口      | 互踢           | 共享     | 无会话概念                    |
| 无痕窗口              | 不持久         | 仅会话内 | 无会话概念                    |
| 多浏览器 / 多 Profile | 支持           | 独立环境 | 每套环境手动开 DevTools       |
| **多会话测试浏览器**  | 支持           | 分区级   | <kbd>F12</kbd> 与会话一一对应 |

<p align="right"><a href="#readme-top">返回顶部</a></p>

## 核心特性

| 功能                      | 说明                                                                                                |
| :------------------------ | :-------------------------------------------------------------------------------------------------- |
| **会话 100% 隔离**        | 每会话独立 Cookie、LocalStorage、缓存与登录态，多账号同时在线互不干扰                               |
| **Chrome 原生体验**       | 前进 / 后退 / 刷新 / 地址栏 / 单会话多 Tab，交互习惯零迁移                                          |
| **会话专属 DevTools**     | <kbd>F12</kbd> 唤起、<kbd>Esc</kbd> 关闭，Elements / Console / Network / Application 与会话一一对应 |
| **会话与工作区**          | 新建 / 删除 / 重命名 / 克隆 / 拖拽排序；工作区分组过滤视野，切换零数据丢失                          |
| **会话独立代理**          | 每会话 HTTP / SOCKS5 代理、账号密码认证、出口 IP 一键检测                                           |
| **Chrome 数据导入**       | 探测本机 Chrome Profile，dry-run 预览后把历史记录与站点数据导入指定会话                             |
| **截图与录屏**            | 快速截图（内置编辑器）与快速录屏，成果直存本地                                                      |
| **Chrome 插件**           | 商店 ID / CRX 安装、会话隔离运行；内置代理优先于插件代理                                            |
| **应用内更新**            | 下载进度、原生版本日志与重启确认；Mac Sparkle / Windows electron-updater                            |
| **三态外观**              | 跟随系统 / 白天 / 黑夜；macOS 上为整窗通透的原生风格                                                |
| **三语界面**              | 简体中文 / 繁體中文 / English                                                                       |
| **全量持久化**            | 会话、工作区、页面、设置，重启完整恢复                                                              |

<p align="right"><a href="#readme-top">返回顶部</a></p>

## 快捷键

| 按键                        | 动作                                |
| :-------------------------- | :---------------------------------- |
| <kbd>F12</kbd>              | 唤起当前会话的 DevTools             |
| <kbd>Esc</kbd>              | 关闭 DevTools                       |
| <kbd>⌘</kbd> + <kbd>,</kbd> | 打开设置（macOS，另有界面齿轮入口） |

## 快速开始

从 [GitHub Releases](https://github.com/PZRvm/multi-session-browser/releases/latest) 下载 Windows x64、macOS Apple Silicon 或 Intel 安装包。也可从源码运行：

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

electron-release-kit 调用 electron-builder 将编译产物打包到 `dist/`。在 macOS 上打包需要本机 `clang` 和公钥 `SPARKLE_PUBLIC_ED_KEY`，打包时编译并嵌入 Sparkle 原生桥接模块；私钥 `SPARKLE_PRIVATE_KEY` 只在收尾命令 `erk mac-artifacts` 签发 appcast 时使用。

正式发布由 GitHub Actions 执行。macOS 使用 Sparkle 的 EdDSA 签名工具为更新 ZIP 签名，并为 Apple Silicon 和 Intel 分别生成 appcast。Windows 通过 NSIS 安装包和 `electron-updater` 更新。详见[发布流程](./.github/RELEASING.md)。

</details>

<details>
<summary><b>架构</b></summary>

```
src/
├── main/        # 主进程：窗口、IPC、会话与隔离分区管理、DevTools、导入编排
├── preload/     # contextBridge：渲染层唯一通道 window.api
├── renderer/    # 界面层：React 19 + antd 6 + zustand
└── shared/      # i18n 字典、主题 token、跨进程契约
```

会话隔离基于 Electron 原生 `session.fromPartition('persist:sess-<id>')`：每个会话一个持久化分区，Cookie、缓存、登录态物理隔离；DevTools 挂在会话自身的 webContents 上，与会话强绑定。

</details>

## 技术栈

| 层     | 技术                                             |
| :----- | :----------------------------------------------- |
| 应用壳 | Electron 45 |
| 构建与打包 | electron-vite 5 · electron-builder · electron-release-kit |
| 界面   | React 19 · Ant Design 6 · Zustand 5              |
| 语言   | TypeScript 5.9                                   |

## 更多文档

- [book/README.md](./book/README.md) —— BoCode 工作流、计划与知识库；源码保留根目录，文档改动后运行 `npm run book:index`
- [项目剩余事项](./book/notes/task/2026-11-17-项目剩余事项.md) —— 当前待办与验收缺口，Windows 单独列出
- [PRODUCT.md](./PRODUCT.md) —— 产品事实与设计原则
- [AGENTS.md](./AGENTS.md) —— 代码约定与贡献须知
- [third_party/README.md](./third_party/README.md) —— BoCode、electron-builder、Sparkle 与 electron-release-kit 的来源、版权和许可证

## 参与贡献

提交前请确保 `npm run typecheck` 与 `npm run lint` 通过；提交信息遵循 [AGENTS.md](./AGENTS.md) 中的 Clean Commit 规范。

日常改动先合入 `dev` 验证，确认后通过 `dev → main` PR 发布。CI 自动检查代码；成功合并该 PR 且版本更新后才打包并发布 Releases，仅修改 CI 或文档时保留版本并跳过发布。版本更新与重试步骤见 [发布流程](./.github/RELEASING.md)。

<br />

<div align="center">

**多会话测试浏览器帮你省下了反复登录的时间？Star 是最好的鼓励**

[返回顶部](#readme-top)

</div>
