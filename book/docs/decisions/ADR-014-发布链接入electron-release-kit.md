---
description: 发布链与 Sparkle 嵌入交给 electron-release-kit，项目保留自己的原生桥与安装许可
---

# 发布链接入 electron-release-kit

2026-12-04 采用。框架与安装许可的决策见 [ADR-005](ADR-005-macos-sparkle-update.md) 与 [ADR-013](ADR-013-sparkle标准界面与安装许可.md)，两者的安装许可语义不变。

## 背景

项目在 `scripts/` 下自研了一整套发布链：下载并校验 Sparkle SDK 与 Electron headers、编译原生桥、嵌入框架、写 Info.plist、生成本地化名与 UUID、渲染并签名 appcast、合并校验附件、版本门禁、草稿上传与原子发布。这套机制与任何基于 electron-builder 的 Electron 项目相同，留在业务仓库里只能服务一个产品。

同一套机制已沉淀为独立工具包 [electron-release-kit](https://github.com/PZRvm/electron-release-kit)：一个 npm 包加一个 GitHub Actions 可复用工作流，由本项目的维护者维护。

工具包自带的原生桥是最小设计，直接使用官方 `SPUStandardUserDriver`，只上报几个关键事件。它拿不到“扣住安装回复、等主进程保存成功再放行”和“普通退出时取消已暂存的更新”这两项能力，而这两项是 ADR-005 与 ADR-013 的决定本体。因此不能把项目换成工具包的桥。

## 决定

发布链整体交给 electron-release-kit：版本门禁、三目标打包、SDK 下载校验、编译桥、嵌入框架、写 plist、ad-hoc 签名、appcast、附件校验与原子发布，都由它的可复用工作流和 `erk build` 完成。

原生桥的源码留在本仓库 `native/sparkle/bridge.m`，通过 `release-kit.config.json` 的 `sparkle.bridge` 交给工具包编译。主进程的安装许可、保存闸门、录制检查与退出闸门原样保留。

开发依赖 `electron-sparkle` 与 `scripts/` 下的自研发布脚本一并移除。

## 后果

变好的部分：发布链只有一份实现，安全相关的校验（SDK 与 headers 的 SHA-256、官方签名工具、附件对账）不再需要在本仓库维护；工具包自己的 CI 持续验证这条链。

接受的变化：

- 应用内的 Sparkle 框架从 electron-sparkle 带入的 2.9.6 变为工具包嵌入的 2.10.1，与归档签名工具的版本一致。
- `CFBundleLocalizations` 的写法从 `zh-CN` 变为 `zh_CN`，与 `.lproj` 目录名保持一致。
- GitHub Release 标题从“多会话测试浏览器 vX.Y.Z”变为“多会话浏览器 vX.Y.Z”。
- 发布构建不再显式钉死更新入口的三个环境变量，沿用 `electron.vite.config.ts` 的默认值。
- 本地 Mac 打包需要同时提供公钥与私钥，工具包在 macOS 上要求两者齐备。
- `tools/update-test/run.mjs` 中针对自研发布脚本的测试段随脚本删除，等价覆盖在工具包的测试里；隔离试用工具改用 `erk build` 与试用配置。

保持不变的部分：更新源地址、appId、EdDSA 密钥对、安装包与 appcast 的文件命名。已安装的 1.1.14 沿原更新源升级，不需要迁移。

## 2026-12-09 补记：工具包升级到 1.6.1

上面“本地 Mac 打包需要同时提供公钥与私钥”一条不再成立：工具包 1.4.0 起 `erk build` 只读取公钥，私钥只在 `erk mac-artifacts` 签发 appcast 时经标准输入交给官方签名工具。

发布工作流的引用从移动标签 `@v1` 改为不可变版本标签 `@v1.6.1`，与 devDependencies 里的工具包同步升级。移动标签会随工具包发版自动前移，项目里装的 CLI 却停在旧版：本仓库升级前工作流已是 1.6.1、CLI 仍是 1.1.1，下一次发布会在构建任务的能力检查处停下。
