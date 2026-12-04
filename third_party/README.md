# 第三方来源与许可证

本项目自身的许可见根目录 [LICENSE](../LICENSE)。以下原文保留各上游的版权与许可条件；不替代各依赖自身的许可证，也不是全部传递依赖的清单。

| 项目 | 本项目用途与版本依据 | 许可证原文 |
| --- | --- | --- |
| [BoCode](https://github.com/Focus695/BoCode) | 工作流、规范、文档模板与项目技能；接入提交由 [.bocode-version](../.bocode-version) 记录，当前为 `79426a98a0fbf58d04f3c19a23a6a680343b24f7` | [MIT](BoCode/LICENSE.txt)，Copyright (c) 2026 Focus |
| [electron-builder](https://github.com/electron-userland/electron-builder) | 开发期安装包构建工具；当前锁定版本 `26.15.3`，以 [package-lock.json](../package-lock.json) 为准 | [MIT](electron-builder/LICENSE.txt)，Copyright (c) 2015 Loopline Systems |
| [Sparkle](https://github.com/sparkle-project/Sparkle) | macOS 运行框架与归档签名工具，由 [electron-release-kit](https://github.com/PZRvm/electron-release-kit) 在打包时固定在 `2.10.1` 并嵌入应用；钉死值与 SHA-256 见该包的 `sdk/sparkle.json` | [签名 SDK 完整 LICENSE](Sparkle/LICENSE.txt)，运行框架许可随包附带 |
| [electron-release-kit](https://github.com/PZRvm/electron-release-kit) | 开发期发布工具包：下载并校验 Sparkle SDK 与 Electron headers、编译项目原生桥、嵌入框架、签名 appcast、校验附件并发布 Release；版本以 [package-lock.json](../package-lock.json) 为准 | [MIT](https://github.com/PZRvm/electron-release-kit/blob/main/LICENSE) |

BoCode 的接入原文仍保留在 [book/BOCODE-LICENSE.txt](../book/BOCODE-LICENSE.txt)，与本目录副本一致。MIT 要求保留版权与许可声明，并未指定必须使用 `third_party/` 这个目录名。

electron-builder 的许可副本取自锁定版本 npm 包。Sparkle 的许可副本取自 `2.10.1/LICENSE`，其中保留所含组件的声明。Mac 包中的运行框架附带 `Contents/Resources/sparkle/LICENSE`。

更新接入版本时，核对相应上游许可证、保留完整声明，并同步本页版本与原文。本目录是仓库中的来源记录，当前未加入应用打包文件白名单。
