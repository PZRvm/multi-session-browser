---
description: 正式 macOS 构建迁移到 Sparkle 标准窗口，两架构签名通过，验证旧版迁移与取消保护
---

# macOS 标准更新窗口接入验证

用户确认正式 macOS 包采用试用过的标准更新窗口。electron-sparkle 负责框架和许可证，项目原生桥继续在主进程确认保存后放行安装。两份 appcast 地址、GitHub 版本化 ZIP、密钥及 Windows NSIS 更新保持同一约定。

正式配置生成的 arm64 和 x64 包均通过严格 ad-hoc 验签和 feed 元数据校验。Apple Silicon 实测下载完成后普通退出，旧版仍是 90.0.1。注入会话保存失败时，应用显示失败提示并取消暂存安装。

使用同一个测试 feed、appId 和密钥，分别从旧桥和带标准窗口的新桥发起升级。两次均由安装器自动启动 90.0.2，连接实际重启的窗口确认版本。两个隔离 profile 中的 Cookie 标记均保留。

构建、类型检查、38 组更新专项与 R1 回归通过。Intel 实机升级和 Windows 真机安装留待发版验收。当前线上版本仍为 v1.1.13。

[迁移计划](../../../plans/2026-12-04-electron-sparkle正式接入.md) · [架构决策](../../../docs/decisions/ADR-013-sparkle标准界面与安装许可.md)
