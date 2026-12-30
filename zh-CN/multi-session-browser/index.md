# 什么是多会话浏览器？原理、架构与测试价值解析

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-CN/multi-session-browser/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.13 (2026-12-30) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

多会话浏览器（Multi Session Browser）是一种在单个桌面应用内为每个会话分配独立 Cookie、localStorage、IndexedDB、缓存与网络代理的专用浏览器，使同一网站上的多个账号能够长期同时保持登录状态而不互相挤下线。

相比频繁清空缓存、堆叠无痕窗口或安装多个浏览器，多会话测试浏览器通过 Electron 原生持久化分区（persist:sess-<id>）与 F12 会话绑定 DevTools，让多账号并行变得像切换列表行一样简单。

## 传统浏览器为什么无法胜任多账号并发？

普通浏览器的所有标签页共享同一套用户数据目录。只要你在新标签登录账号 B，服务端下发的 Set-Cookie 就会覆盖账号 A 的凭证，导致账号 A 立刻失效或数据串号。

无痕模式关闭即清空，无法沉淀日常测试环境；Chrome 多 Profile 虽然隔离了环境，但每个账号都要占用一个完整的独立窗口，在 5–10 个角色之间切换极易迷失。

## 多会话测试浏览器的架构优势

本项目（PZRvm/multi-session-browser）基于 Electron 45 与 Chromium WebContentsView 构建。主进程在 registry.ts 中为每个会话强制分配 persist:sess-<id> 分区，在内核存储层实现物理级分离。

配合工作区过滤、1–4 窗格会话内分栏、单会话 HTTP/SOCKS5 代理及 F12 专属 DevTools，测试与开发人员可在同一套桌面工作台中高效完成多账号验证。

## Step-by-Step Workflow

1. 下载并打开多会话测试浏览器（macOS 或 Windows）。
2. 在默认会话中打开测试站点并登录第一个账号（例如 Admin）。
3. 点击侧栏左下角「+ 新建会话」，双击重命名为 Reviewer。
4. 在新会话打开同一网址并登录第二个账号，点击侧栏即可无损切换两个已登录环境。
5. 随时按 F12 唤起当前激活会话的原生 DevTools 检查请求与存储。

## Real Capabilities Used

- 每会话独立 Chromium 持久化分区（persist:sess-<id>）
- 支持工作区分组过滤、会话克隆与拖拽排序
- 关闭重启后自动恢复工作区、会话、标签页与分栏布局
- 纯本地持久化存储，MIT 开源免费，零账号绑定与遥测

## Scope & Limitations

- 非反检测指纹浏览器：不篡改 Canvas、WebGL、字体或硬件设备指纹。
- 官方安装包目前提供 macOS（Apple Silicon / Intel）与 Windows x64；Linux 需通过源码构建。

## FAQ

### 多会话浏览器会为每个账号启动一套完整的浏览器安装包吗？

不会。所有会话共享同一 Electron Chromium 运行时，仅在磁盘 Partitions/sess-<id> 目录下各自持有独立的存储分区，资源开销远低于多开独立浏览器。

### 最适合哪些人使用？

软件测试工程师（QA）、全栈与前端开发工程师，以及需要长期在同一网站管理多个不同角色账号的技术用户。

## Source References

- `src/main/browser/registry.ts` — src/main/browser/registry.ts（会话分区分配单源） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/registry.ts)
- `src/main/store.ts` — src/main/store.ts（sessions.json 原子持久化） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/store.ts)
- `PRODUCT.md` — PRODUCT.md（产品事实与核心边界） (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
