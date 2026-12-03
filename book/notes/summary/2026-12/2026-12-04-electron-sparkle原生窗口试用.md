---
description: 验证多会话浏览器在隔离包中使用 electron-sparkle 原生窗口从 90.0.1 自动安装并启动到 90.0.2
---

# electron-sparkle 原生窗口试用通过

用户想试 Sparkle 自带的 macOS 更新窗口。试用版接入 `electron-sparkle@0.2.0`，在 macOS 27.2.1 的 Apple Silicon 上，以两份 ad-hoc 包和独立密钥跑完整升级。

运行生成的「打开 Sparkle 试用.command」，在应用菜单点「检查更新」。Sparkle 显示 90.0.2 的版本说明，点击「安装更新」和「安装并重启应用」后，安装器自动重新打开应用。CDP 核对了新进程的版本和同一个隔离 profile，预置的持久 Cookie 标记仍在。

试用入口使用独立 appId、一次启动一个隔离目录、环回更新源。要重建试用包，在仓库根执行 `node tools/update-test/electron-sparkle-preview.mjs build`。构建会打印本机启动器路径。

正式构建、37 组更新专项回归和 R1 均通过。试用的重启回调在保存失败时仍按第三方库的默认行为继续，正式路径保留原有安装许可。Intel 实机与正式发布迁移留待后续验证。

[实施与验收记录](../../../plans/2026-12-04-electron-sparkle原生窗口试用.md) · [退出交接记录](../../learn/2026-12/2026-12-04-原生Sparkle更新退出交接.md)
