# 如何彻底隔离不同账号的 Cookie、localStorage 与 IndexedDB？

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-CN/cookie-isolation/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.13 (2026-12-30) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

现代 Web 应用同时依赖 HttpOnly Cookie、localStorage 中的 Token 与 IndexedDB 本地缓存，单一清理或仅靠 JS 隔离必定漏网。最可靠的方法是在独立 Chromium 分区中运行每个账号，使三类存储从物理目录层面彻底隔离。

很多人以为隔离了 Cookie 就万事大吉，结果切账号后页面依然显示旧用户名——因为 JWT 或用户配置存在 localStorage 或 IndexedDB 里。

## 现代前端鉴权状态都藏在哪里？

除传统服务端下发的 HttpOnly / Secure Cookie 外，React/Vue 单页应用普遍将访问令牌（Access Token）、租户 ID 与 UI 状态保存在 localStorage、sessionStorage 以及 IndexedDB 中。

多会话测试浏览器把这些底层文件全部拆分进各自的 Partitions/sess-<id> 目录，确保账号之间没有任何可见交集。

## 用 F12 Application 面板实时对照不同账号存储

在会话 A 按 F12 打开 DevTools 的 Application 面板查看 Cookie 与 Local Storage，再切换到会话 B 按 F12，你会看到完全独立的键值对，修改其中一方不会影响另一方。

## Step-by-Step Workflow

1. 为每个测试身份创建独立会话。
2. 在会话 1 登录账号 A 后，按 F12 检查 Application → Cookies 与 Local Storage。
3. 切换至会话 2 打开同一页面，确认登录态干净且不携带任何会话 1 的键。
4. 如需复用本机 Chrome 登录状态，可使用 Chrome 导入功能按站点精确导入 Cookie 与 localStorage。

## Real Capabilities Used

- HttpOnly Cookie、JS Cookie、localStorage、sessionStorage、IndexedDB 全面隔离
- F12 一键打开当前会话专属 Application 存储检视面板
- 支持从本机 Chrome 导入 Cookie、localStorage 与 IndexedDB 站点快照
- 删除会话时同步清理对应磁盘分区数据

## Scope & Limitations

- 从 Chrome 导入 IndexedDB 时会执行 schema 版本兼容门禁，版本过新时如实拒绝导入而不静默破坏数据；冲突裁决采用整份替换语义。
- Windows 平台 Chrome 启用 App-Bound Encryption 的部分 Cookie 记录暂不支持解密导入。

## FAQ

### 在一个会话里清空站点缓存或退出登录，会影响其他会话吗？

完全不会。清除存储、退出登录或 DevTools 修改仅作用于当前所在会话分区。

### HttpOnly 与 SameSite=Lax/Strict 的 Cookie 也能正常隔离吗？

可以，因为隔离发生在 Chromium 网络栈和底层存储引擎，所有标准 Cookie 属性行为与原版 Chrome 一致。

## Source References

- `src/main/browser/chromeImport` — src/main/browser/chromeImport/ (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/chromeImport)
- `src/main/browser/devtools.ts` — src/main/browser/devtools.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/devtools.ts)
