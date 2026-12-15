# 知乎回答与产品介绍草稿

## 适用问题
- 「有哪些好用的多账号/多会话浏览器？免费开源的优先」
- 「软件测试时如何在同一个网站同时登录多个不同权限的账号？」
- 「有什么免费的 SessionBox 替代品？」

## 回答正文草稿

做软件测试或者前后端联调时，“登录账号 B 把账号 A 踢下线”是最高频的效率杀手。

常见替代办法各有短板：
- **无痕模式**：只能多撑出一份临时环境，关掉窗口 Cookie 就全丢了。
- **Chrome 多用户 Profile**：每个账号都得单开一个完整浏览器窗口，开五六个角色以后任务栏全满，来回切换极容易点错。
- **Firefox 多账号容器（Multi-Account Containers）**：免费开源且隔离很好，但它运行在 Firefox 上；很多企业后台、前端项目或插件测试必须在 Chrome / Chromium 内核下验证。
- **商业指纹浏览器 / SessionBox**：功能强但往往有免费账号数限制或按月收费；而且如果你只是做正常测试，其实并不需要复杂的指纹伪装和云端同步。

如果你想要一个**完全免费开源（MIT）、纯本地运行、基于 Chromium 内核、专门为测试和开发调试设计**的工具，可以试试我开源的桌面端项目：**Multi Session Browser（多会话测试浏览器）**。

- 官网介绍：https://pzrvm.github.io/multi-session-browser/zh-CN/
- GitHub 仓库：https://github.com/PZRvm/multi-session-browser
- Releases 下载（macOS / Windows）：https://github.com/PZRvm/multi-session-browser/releases/latest

### 它的几个核心特点

1. **真正的底层分区隔离，重启不丢状态**
   每个会话底层对应独立的 Chromium 持久化分区（`persist:sess-<id>`），Cookie、localStorage、IndexedDB 和缓存物理隔离。哪怕打开同一个测试网址，左边点「Admin」、点「Reviewer」就能秒切，互不覆盖。退出软件重开后，原来的会话、分组和标签页都会恢复。

2. **F12 一键直达当前会话的 DevTools**
   测试看报错或抓包时，按 `F12` 打开的就是当前正在看的这个会话的原生 Chromium DevTools（Network / Application / Console 完全隔离），按 `Esc` 关闭。

3. **支持同屏对比与 1–4 窗格分栏**
   可以把某个会话标签拖出来变成独立窗口并排查看不同账号，也可以在单个会话内按左右/上下/四宫格分栏同时盯多个页面。

4. **测试实用工具齐备**
   - 支持按工作区（Workspace）分类不同测试项目；
   - 支持给单个会话设置 HTTP / SOCKS5 代理并检测出口 IP；
   - 支持从本机 Chrome 直接导入 Cookie、localStorage 和历史（先预览再确认冲突，不会乱覆盖）；
   - 自带快速截图编辑器和录屏功能，提缺陷单很方便。

### 需要注意的边界（实话实说）
- **不是防关联指纹浏览器**：它不伪造 Canvas、WebGL 或硬件指纹，如果目标是做跨境电商多店铺防关联，建议用专业的商业指纹浏览器。
- **纯本地无云同步**：所有 Cookie 和配置只存在自己电脑本地（无登录账号、无遥测上报）。
- **系统支持**：提供 macOS（Apple Silicon / Intel）与 Windows x64 安装包；Linux 目前需要自行拉取源码运行 `npm run build:linux`。

有同类多账号测试需求的朋友欢迎试用，也欢迎去技术专题库看看原理拆解：https://pzrvm.github.io/multi-session-browser/zh-CN/guides/
