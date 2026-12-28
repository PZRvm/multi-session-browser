# 浏览器会话隔离的工作原理：Electron 分区与视图模型

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-CN/session-isolation/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.11 (2026-12-28) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

浏览器会话隔离的底层关键在于由主进程为每个会话分配独立的 Electron 持久化分区（persist:sess-<id>），并由 WebContentsView 承载网页渲染，在 Chromium 存储与网络层实现原生隔离，而非脆弱的 JS 注入劫持。

前端 Hook document.cookie 无法拦截 HttpOnly Cookie，也挡不住 IndexedDB 和 Service Worker 串号。原生分区隔离则从内核边界彻底切断交叉污染。

## 为什么内核级分区远胜过扩展 JS 拦截？

仅靠网页脚本改写 document.cookie 的扩展很容易在 HttpOnly Cookie、SameSite 策略、BroadcastChannel 或 SharedWorker 面前失效，且存在竞争条件。

多会话测试浏览器在 src/main/browser/registry.ts 中通过 session.fromPartition("persist:sess-" + id) 实例化独立 Session，让 Chromium 原生管理各自磁盘目录下的 Cookies、Cache 与站点存储。

## 三进程边界与销毁闭环

渲染层（React 19 + Ant Design 6 + Zustand 5）仅负责外壳界面，禁止访问 Node 或 Electron API；所有网页直接挂载在主进程管理的 WebContentsView 中。

永久删除会话时，主进程会先封闭并排空对应的扩展 Session、释放注册表引用，再清理磁盘分区目录，防止惰性重建空目录导致数据残留。

## Step-by-Step Workflow

1. 主进程校验会话 ID 格式并派生合法分区字符串 persist:sess-<id>。
2. TabManager 按需创建绑定该分区的 WebContentsView 页面与分栏窗格。
3. SessionProxyEngine 独立设置该分区的代理规则，确保手动代理优先于扩展代理。
4. store.mutateSnapshot 串行原子落盘 sessions.json，并在降级或异常时保护已有数据。

## Real Capabilities Used

- HttpOnly Cookie、Cache、IndexedDB 与 Worker 的全量分区隔离
- 主进程/Preload/Renderer 严格权限隔离
- 会话删除时的扩展排空与磁盘分区清理机制
- v1 至 v6 数据结构兼容迁移与降级保护

## Scope & Limitations

- 隔离边界覆盖存储与代理配置，不包含操作系统硬件指纹与图形渲染特征伪装。
- 扩展包安装为全局管理，运行时状态按会话分区隔离。

## FAQ

### 为什么不用 iframe 或已废弃的 BrowserView？

iframe 会被目标站点的 X-Frame-Options/CSP 拦截且共享会话存储；BrowserView 在新版 Electron 中已废弃。WebContentsView 是 Electron 45 官方现代视图原语。

### 不同会话之间会共享 Service Worker 吗？

不会。Service Worker 归属各自的 Electron Session 分区，会话 A 的后台脚本不会拦截会话 B 的网络请求。

## Source References

- `src/main/browser/registry.ts` — src/main/browser/registry.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/registry.ts)
- `src/main/browser/manager.ts` — src/main/browser/manager.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/manager.ts)
- `book/guidelines/architecture.md` — book/guidelines/architecture.md (https://github.com/PZRvm/multi-session-browser/blob/main/book/guidelines/architecture.md)
