---
description: 用 electron-sparkle 打包标准窗口，将安装许可和普通退出取消保留在主进程
---

# Sparkle 标准界面与安装许可

2026-12-04 采用。此前的框架决策见 [ADR-005](ADR-005-macos-sparkle-update.md)。

用户验收标准窗口后决定用于正式 macOS 包，并保留保存失败时阻止安装的行为。electron-sparkle 0.2.0 自带的桥在重启回调失败时仍会继续。已准备的 Sparkle 更新也可能在普通退出时安装。

使用 electron-sparkle 打包框架及许可证。应用用现有原生桥接入 `SPUStandardUserDriver`。界面按钮只转交当前版本的下载和安装意图，安装回复继续归主进程持有。保存失败或普通退出时，先发送取消并等回执。正式 appId、GitHub feed、签名密钥和 Windows NSIS 更新沿用。

框架版本随 npm 包锁定。官方签名工具仍用固定的 2.10.1 SDK。包升级时复验两架构以及失败、普通退出和旧版到新版的真实升级。

2026-12-04 补充：打包框架的来源改为由 [ADR-014](ADR-014-发布链接入electron-release-kit.md) 记录，electron-sparkle 不再使用；本文关于安装许可与普通退出取消的决定不变。
