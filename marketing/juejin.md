# 掘金技术实践文章草稿

## 标题
基于 Electron 45 与 WebContentsView 实现物理级多会话隔离浏览器：从分区隔离到会话绑定 DevTools

## 摘要
软件测试和前端多角色联调时，如何在同一个客户端内同时保持同一网站的多个账号在线？本文结合开源项目 **Multi Session Browser**（`PZRvm/multi-session-browser`），拆解 Electron 45 中 `session.fromPartition`、`WebContentsView`、会话绑定 F12 DevTools、1–4 窗格分栏及 Chrome Profile 导入的工程实现与避坑细节。

- 项目官网：https://pzrvm.github.io/multi-session-browser/zh-CN/
- GitHub 源码：https://github.com/PZRvm/multi-session-browser

---

## 一、为什么不靠扩展或 JS 劫持做多账号隔离？

很多多开工具通过向网页注入脚本改写 `document.cookie`，但现代 Web 应用的登录态远不止 JS 可读 Cookie：
1. **HttpOnly / SameSite Cookie**：JS 层根本无法读写，必须依赖浏览器网络栈；
2. **localStorage / sessionStorage / IndexedDB**：SPA 框架普遍把 JWT 或离线缓存存在这里；
3. **Service Worker / BroadcastChannel**：同源页面之间依然能通过 Worker 互相通信。

在 Electron 中，解决这一问题的正统原语是 **`session.fromPartition('persist:sess-<id>')` + `WebContentsView`**（`BrowserView` 已在新版 Electron 中废弃）。

## 二、核心架构：三进程边界与持久化分区

项目源码目录职责划分非常清晰：
- `src/main/browser/registry.ts`：会话注册表，负责校验会话 ID 并强制派生 `persist:sess-<id>` 分区，禁止非法或共享分区。
- `src/main/browser/manager.ts`：管理每个会话的 `TabManager`、导航、分栏窗格与页面销毁。
- `src/main/store.ts`：以原子写方式将工作区、会话列表、激活标签与分栏树落盘到 `<userData>/sessions.json`，包含 v1→v6 schema 迁移与降级保护。
- `src/preload/` + `src/renderer/`：React 19 + Ant Design 6 + Zustand 5 渲染浏览器壳层，不直接接触 Node/Electron API。

### 避坑 1：永久删除会话时的分区清理
调用 `clearStorageData` 后如果再次调用 `session.fromPartition(partition)`，Electron 会惰性重建空分区目录。因此在 `registry.ts` 中，必须先摘除注册表引用、关闭扩展 Session 并排空视图，最后再执行磁盘清理，避免已删会话死灰复燃。

## 三、F12 会话绑定 DevTools 与防误看设计

普通桌面端嵌套多个 `WebContentsView` 时，最容易出现「切到会话 B 了，屏幕上还挂着会话 A 的浮动 DevTools 窗口，结果改了半天看错账号的网络请求」。

我们在 `src/main/browser/devtools.ts` 与 `devtoolsWindowState.ts` 中做了两层约束：
1. **1:1 绑定页面 `webContents`**：即使把标签拖出成独立窗口，也直接转移原 `webContents` 与已绑定的 DevTools 实例，不重建页面。
2. **浮动窗跟随显隐与几何记忆（v1.3.2）**：按会话记忆浮动 DevTools 的位置与宽高；当切走当前会话或标签时自动隐藏对应的浮动 DevTools，切回时自动恢复。

## 四、1–4 窗格会话内分栏：窗格模型与布局树

在 v1.2.0 中，我们把「一窗一激活视图」演进为基于布局树的窗格模型（`src/main/browser/splitPicker.ts`）：
- 支持左右、上下与四宫格分栏，分界线比例钳制在 `25%–75%`；
- 拖拽标签到目标窗格的四向落区可直接拆出新窗格，或拖入中心移入；
- 焦点管理同时监听渲染壳点击与 `WebContentsView` 内部 `focus` 事件，确保点进网页内部也能正确切换焦点窗格与页内查找条归属（v1.3.1）。

## 五、单会话独立代理与 Chrome 登录态导入

- **独立代理（`src/main/browser/proxy.ts`）**：支持每会话独立 HTTP / SOCKS5 代理及账密认证，内置通过真实目标分区发起的出口 IP 检测；当用户同时安装了代理类扩展（如 SwitchyOmega）时，明确仲裁为「手动配置优先」。
- **Chrome 数据导入（`src/main/browser/chromeImport/`）**：自动探测本机 Chrome Profile，先做 dry-run 预览，再按站点导入历史记录、Cookie、localStorage 与 IndexedDB 快照（macOS 经钥匙串授权解密，Windows App-Bound Encrypted 记录如实跳过并计数提示）。

## 六、边界与诚实定位

Multi Session Browser 专注于**软件测试与开发调试**，因此刻意保持纯正的标准 Chromium 特征——**不提供硬件/Canvas/WebGL 指纹伪装**，也不包含任何账号系统或云端上传。全部数据均保存在本机，基于 MIT 协议开源。

如果你在日常测试中也受困于多账号互踢，欢迎体验或 Star 支持：
- 官网与技术专题：https://pzrvm.github.io/multi-session-browser/zh-CN/
- 安装包下载（macOS / Windows）：https://github.com/PZRvm/multi-session-browser/releases/latest
