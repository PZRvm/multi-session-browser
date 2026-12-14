---
description: 升级 electron-release-kit 时依赖、工作流引用与版本号一起动，并记录从 1.1.1 升到 1.6.1 时遇到的几件事
tags: [release, electron-release-kit, erk, github-actions, prepare-release]
---
# 升级 electron-release-kit：依赖、工作流引用、版本号一起动

- **场景**：把 `electron-release-kit` 从 1.1.1 升到 1.6.1，随 1.1.19 发布（分支 `chore/adopt-release-kit-1.6`）。
- **原因**：动手前仓库已经处在“下一次发布会在构建任务停下”的状态，本地不走一遍发现不了。
  1. **移动标签先走，依赖没跟**：`.github/workflows/release.yml` 引用的是 `@v1`，kit 每发一版这个标签就前移，项目里装的 CLI 却停在 1.1.1。kit 1.4.0 起构建任务在打包前先做能力检查，以 CLI 打印的 `erk-workflow-capabilities: ok` 为准；1.1.1 只打印“工作流 v1 与 electron-release-kit 1.1.1 匹配”，没有这一行。
  2. **升依赖就得发版**：`package.json` 与 `package-lock.json` 都在 `releaseInputs.paths` 里，版本不变时版本门禁报“v1.1.18 已被使用且应用或打包文件发生变化，请先更新版本号”。
  3. **本地 Mac 打包不再需要私钥**：1.6.1 的 `erk build` 只读 `SPARKLE_PUBLIC_ED_KEY`，私钥到 `erk mac-artifacts` 才用。之前文档和 [ADR-014](../../../docs/decisions/ADR-014-发布链接入electron-release-kit.md) 写的“两者齐备”是 1.1.x 的行为。
  4. **`erk mac-artifacts` 少传一把钥匙时报错很晚**：它先把归档核对、原生桥冒烟和 DMG 校验全部跑完，才在签发 appcast 时报“缺少有效的 SPARKLE_PUBLIC_ED_KEY”。这是 kit 的问题，在 kit 仓库处理。
  5. **向导写出的 description 带引号**：`npx erk prepare-release` 生成 `description: "…"`，`tools/gen-book-index.mjs` 不解析 YAML 引号，`book/README.md` 里连引号一起显示。本次手工改成了和其它说明一致的写法。
  6. **只打 macOS 或 Windows 也提示 Linux 配置**：1.6.1 的 `erk build` 每次都打印“Linux 只发布 AppImage，已忽略 electron-builder 配置里的其它目标：snap、deb”和 appImage 命名被覆盖两条，和本次构建的平台无关，不影响产物。这也是 kit 的问题。
  7. **自己 CI 里的版本门禁需要只读令牌**：版本标签已存在、打包输入没变时，1.6.1 的版本门禁会去 GitHub 读这个 Release 的状态。`.github/workflows/ci.yml` 的“校验发布版本”没有给 `GH_TOKEN`，1.1.19 发出后的第一个纯文档 `dev → main` PR（#38）在这一步失败，报“无法确认 v1.1.19 的 Release 是否已公开”。已给这一步加上 `GH_TOKEN: ${{ github.token }}`。
- **下次怎么做**：
  1. 升级 kit 时三处一起改：`npm install -D electron-release-kit@<版本>`（当前做法为精确锁定，如 1.7.0）；`.github/workflows/release.yml` 的 `uses:` 改成同版本的不可变标签（如 `@v1.6.1`）；`npx erk prepare-release` 准备新版本和说明。
  2. 推送后在 Actions 手动跑一次 Release。演练模式会把版本门禁、三平台打包和汇总校验走一遍，只不做建标签与发布那一步。
  3. 新增说明或笔记后跑 `npm run book:index` 并一起提交，CI 会检查索引与文件一致。
  4. 在自己的工作流里调用 `erk version` 时带上只读的 `GH_TOKEN`（`github.token` 即可）。演练用的是 `--dry-run`，走不到这一步。
