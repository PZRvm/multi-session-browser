# 多会话浏览器的数据存储位置、隐私保护与安全边界说明

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-CN/privacy-and-data-isolation/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

多会话测试浏览器坚持 100% 本地优先架构：所有会话 Cookie、缓存、历史记录与配置文件都只存储在你电脑本地的 Electron userData 目录中，无注册账号、无云同步、无埋点遥测；删除会话会彻底清除对应分区目录。

面向测试与开发团队，内部系统的测试凭证比普通网页更敏感。用真实的目录结构、代码机制和客观风险提示代替空洞的隐私口号。

## 本地文件结构与原子持久化

主进程通过 src/main/store.ts 将工作区、会话元数据、标签列表与分栏结构以原子写方式保存至 <userData>/sessions.json，并提供 schema 升级迁移与降级损坏保护。

每个会话的浏览器底层数据位于 <userData>/Partitions/sess-<id>，会话历史独立保存在 <userData>/history/。

## 透明边界声明（请团队评估时留意）

1) 单会话配置的 HTTP/SOCKS5 代理用户名与密码目前在本地以明文 JSON 保存在 sessions.json 中（已在 PRODUCT.md 如实声明），建议配合操作系统磁盘加密（如 macOS 文件保险箱 / Windows BitLocker）使用。

2) 扩展 preload 由主进程独占受限注册（ADR-006），IPC 通信校验 sender 身份；macOS 安装包使用 ad-hoc 签名，应用内更新使用 Sparkle EdDSA 验签。

## Step-by-Step Workflow

1. 在设置窗 → 关于页可直接查看并打开本机数据目录位置。
2. 删除任意测试会话后，主进程会自动排空并清理对应 Partitions/sess-<id> 目录。
3. 需要完整清零重置时，点击设置侧栏左下角「恢复出厂设置…」按原生确认框一键清空所有数据。

## Real Capabilities Used

- 零账号体系、零云同步、零使用统计遥测
- sessions.json 原子写与数据降级保护
- 删除会话物理清理分区；支持一键恢复出厂设置
- 主进程受限扩展 preload 注册与 EdDSA 更新签名校验

## Scope & Limitations

- 本地代理凭据以明文落盘在 sessions.json 中，高敏感凭据请留意本机访问权限控制。
- 本产品不提供浏览器指纹混淆或反检测匿名化能力。

## FAQ

### 使用过程中软件会向第三方服务器上传 Cookie 或访问历史吗？

绝对不会。软件除向 GitHub Releases 检查更新（可在构建期关闭）以及用户主动在测试会话中访问的目标网站外，没有任何数据上报行为。

### 为什么删除会话与卸载插件弹窗勾选「下次不再提示」后在设置里找不到开关？

按 v1.3.2 极简设置设计，恢复这些确认提示统一收口在「恢复出厂设置」操作中，减少多余配置行。

## Source References

- `src/main/factoryReset.ts` — src/main/factoryReset.ts（恢复出厂与数据清理） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/factoryReset.ts)
- `book/docs/decisions/ADR-006-host-owned-extension-preloads.md` — book/docs/decisions/ADR-006-host-owned-extension-preloads.md (https://github.com/PZRvm/multi-session-browser/blob/main/book/docs/decisions/ADR-006-host-owned-extension-preloads.md)
- `PRODUCT.md` — PRODUCT.md (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
