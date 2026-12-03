---
description: 正式 macOS 包用 electron-sparkle 装配标准更新窗口，保留源、密钥和安装许可
status: completed
---

# electron-sparkle 正式接入

分级 L。迁移 macOS 的客户端更新窗口、原生桥和发布打包配置。

## Step 0 需求

用户验收原生窗口试用，并要求正式 macOS 版采用相同界面、沿用 GitHub 更新源和签名密钥。用户确认保存失败继续阻止安装。Windows 维持 NSIS 与 electron-updater，两端共用仓库和更新入口。

正式包维持 appId、arm64 与 x64、分架构 appcast、EdDSA 公私钥及版本化 ZIP。验证用隔离身份和临时密钥。版本号、签名密钥配置、正式仓库发布操作和 Windows 行为在本次实施范围之外。

## Phase 1 影响

- GitHub Latest 当前为 v1.1.13，提供两份 appcast 和 Windows latest.yml。
- npm 原版的安装前回调失败后仍会继续。标准 Sparkle 的缓存安装器在普通退出时也可能完成安装。须保留能等待取消完成的宿主桥。
- 当前原生桥已保存下载与安装回复，主进程已实现录制检查、严格保存、超时与取消。标准窗口可以经 Sparkle 公共 SPUStandardUserDriver 使用，并将用户动作传给这些入口。

## Phase 2 设计

- 打包钩子用 electron-sparkle 暂存框架及许可证。使用暂存框架的 headers 构建目标架构的项目桥。npm 自带的原生桥用于独立试用包，正式包只保留能撤销许可的桥。图标、本地化、UUID 都在 builder 完成 ad-hoc 签名前写入。
- 主进程继续在启动时静默检查。顶部、菜单和关于页通过受信 IPC 或主进程菜单打开标准窗口。原生窗口按钮的版本和周期须匹配，调用既有控制器下载或安装。确认安装由标准窗口按钮完成。
- 下载后普通退出仍通过原生 Skip 等待取消。保存失败、录制冲突或超时后先向原生桥取消。从旧版通过同一测试 feed 升级，验证签名、安装后版本自动重启和 profile 交接。
- 不读写正式密钥。appcast 生成、校验和 GitHub Release 继续沿用已有入口。兼容性试用使用本机签发的同一对测试密钥。

## Todo List

- [x] 完成需求、影响与设计。
- [x] 完成打包钩子和原生界面接入。
- [x] 完成定向测试与 macOS 新旧包验证。
- [x] 复核权限、安装许可、发布兼容和 Windows 路径。
- [x] 同步书册并生成索引。

## 已通过

- GitHub v1.1.13 的两份实际 appcast 均指向正确架构的版本化 ZIP。
- 正式配置打出 arm64 和 x64 包，核对 appId、架构、ad-hoc 签名、feed、公钥和更新策略。使用隔离密钥验证。
- Apple Silicon 原生窗口显示版本说明。两次下载后分别注入保存失败和普通退出，磁盘均保持 90.0.1。保存失败提示可见。
- 修正后的标准窗口从 90.0.1 自动升级为 90.0.2，原隔离 profile 和 Cookie 标记保留。
- 从原桥和 Sparkle 2.10.1 构建的旧包，经同一 feed、appId 与密钥升级到新桥。确认自动启动新版和原 profile。
- 38 组更新专项测试、R1、类型检查、构建和 lint 通过。lint 有一条既有扩展工具格式警告。
- 审查确认原生窗口按钮不能直接给安装器签发许可。Windows 仍由 NSIS 构建并通过原有更新引擎读取 latest.yml。

## 失败

- 暂无。

## 待测

- Intel Mac 全流程实机升级和 Windows 安装包真机验收仍保留在发布门禁。

[接入验证报告](../notes/summary/2026-12/2026-12-04-electron-sparkle正式接入验证.md)
