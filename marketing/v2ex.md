# V2EX「分享创造」发帖草稿

> **推荐节点**：`/go/create`（分享创造）或 `/go/programmer`
> **配图建议**：上传 `.github/assets/session-switching.gif` 与 `.github/assets/social-preview/social-preview-zh-CN.png`

## 标题候选
1. 做了一个开源的多会话测试浏览器：同一网站同时挂多个账号互不踢号，F12 直达当前会话 DevTools
2. 告别开无痕和反复清缓存：Multi Session Browser — 面向 QA 和前端开发的多会话隔离浏览器（MIT 开源）

## 正文草稿

平时测后台权限或者前端联调的时候，经常遇到同一个痛点：

普通浏览器开多个标签页，Cookie 和 localStorage 是互通的，登录了审核员账号，管理员就被踢下线；开无痕模式关闭就丢状态，还得开多个无痕或装好几个浏览器；Chrome 多 Profile 虽然能隔离，但每个账号占一个独立窗口，开七八个以后桌面全是窗口，来回找得很累。

所以我用 Electron 45 + React 19 + TypeScript 写了一个免费开源的桌面工具：**Multi Session Browser（多会话测试浏览器）**。

项目官网：https://pzrvm.github.io/multi-session-browser/zh-CN/
GitHub 仓库：https://github.com/PZRvm/multi-session-browser
安装包下载（macOS Apple Silicon / Intel & Windows x64）：https://github.com/PZRvm/multi-session-browser/releases/latest

### 它核心解决了什么

1. **会话级物理隔离（不是 JS 改写 Cookie）**
   主进程在 `registry.ts` 里直接用 `session.fromPartition('persist:sess-<id>')` 给每个会话分配独立持久化分区，网页通过 `WebContentsView` 承载。HttpOnly Cookie、localStorage、IndexedDB、Cache 和 Service Worker 全部各自落盘，重启软件后所有登录态、工作区、标签和分栏完整恢复。

2. **F12 一键绑定当前会话 DevTools**
   在哪个会话按 `F12` 唤起的就是哪个页面的 DevTools，按 `Esc` 收起。浮动 DevTools 窗口会自动记住位置和大小，切走会话时自动隐藏，切回来再恢复，不会把旧账号的 Network 面板误看成当前账号。

3. **多角色同屏对比：1–4 窗格分栏 + 独立窗口**
   支持在同一会话里左右、上下或四宫格分栏（最多 4 个窗格），也支持把第二个账号的标签拖出成独立窗口并排对照，需要时一键「合并回主窗」。

4. **QA 高频配套能力**
   - 工作区分组与快速过滤（多个测试项目互不干扰）
   - 单会话独立 HTTP / SOCKS5 代理（带账密认证与一键出口 IP 检测）
   - 本机 Chrome Profile 数据导入（支持 dry-run 预览后导入历史、Cookie、localStorage 与 IndexedDB 站点快照）
   - 内置快速截图编辑器和屏幕录制
   - 支持安装 Chrome 商店扩展和本地 CRX 插件，按会话隔离运行

### 诚实说明（它不是什么）

- **它不是指纹浏览器 / 反检测浏览器**：不篡改 Canvas、WebGL、字体或硬件指纹，纯正标准 Chromium 行为，专注软件测试、多角色权限验证与前端开发联调。
- **数据完全在本地**：无账号注册、无云同步、无统计埋点，MIT 协议开源。
- **平台与签名情况**：macOS 版目前是 ad-hoc 签名（首次打开需右键打开或系统设置放行，更新走 Sparkle EdDSA 验签）；Windows 安装包暂未签名；Linux 暂时需要从源码 `npm run build:linux` 构建。

代码全部在 GitHub 上，欢迎测试同学和前端开发同行试用，有任何建议或 Bug 欢迎提 Issue 或点个 Star 支持！
