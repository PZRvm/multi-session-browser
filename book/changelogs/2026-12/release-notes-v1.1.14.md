---
description: 1.1.14 在 macOS 接入 Sparkle 标准更新窗口并保留安装前会话保存保护
---

## 改进

- macOS 版接入 Sparkle 标准更新窗口，沿用原有 GitHub 更新源与 EdDSA 签名验证。
- 安装更新前保留会话保存失败取消安装、以及普通退出等待取消完成的保护逻辑。
- 清理旧版 macOS 更新入口与冗余打包配置；Windows 版继续沿用现有安装更新流程。
