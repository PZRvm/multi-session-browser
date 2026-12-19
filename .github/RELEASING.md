# 开发与自动发布

## 分支约定

日常改动从 `dev` 开功能分支，完成后先合入 `dev` 验证。确认可以发布后，再创建本仓库 `dev → main` 的 GitHub Pull Request，由用户确认后合并。

| 操作                             | 检查与生产构建     | 安装包与 Release |
| -------------------------------- | ------------------ | ---------------- |
| push 到 `dev` 或 `main`          | 执行               | 不执行           |
| 向 `dev` 或 `main` 提交、更新 PR | 执行               | 不执行           |
| 关闭 PR，未合并                  | 不新增运行         | 不执行           |
| 成功合并本仓库 `dev → main` PR   | 对合并提交重新检查 | 新版本时执行     |
| 推送版本标签                     | 不执行             | 不执行           |

CI 会将来源不是本仓库 `dev` 的 `main` PR 标为失败。若需要 GitHub 强制禁止绕过检查合并，需要在仓库分支规则中将 `CI / 检查与构建` 设为必需检查；工作流本身不修改仓库分支保护设置。

## 发布新版本

1. 将待发布改动合入 `dev`，在本地完成必要的手动验收，并确认远程 CI 通过。
2. 若需要发布新的安装包，在 `dev` 更新版本并准备本版说明，推荐用 `electron-release-kit` 的发版向导：

   ```bash
   npx erk prepare-release
   ```

   向导列出 patch / minor / major 候选（不兼容变更或新功能选 `major` / `minor`），按 `release-kit.config.json` 的模板建议说明文件路径并逐行录入改动，确认后同步更新 `package.json` 与 `package-lock.json`、写出说明文件，不创建标签。向导只生成默认语言（英文）日志；简体和繁体译文需按同样路径规则单独准备（`book/changelogs/YYYY-MM/zh-CN/` 与 `zh-TW/`），三份一起提交。新增说明文件后运行 `npm run book:index`，与版本文件一起提交。

   也可以沿用 `npm version patch --no-git-tag-version`（或 `minor` / `major`），再手工准备同版说明文件。

   仅修改 CI、发布脚本或文档时不必更新应用版本。升级 `electron-release-kit` 会改动 `package.json` 与锁文件，属于打包输入变化，同样需要新版本。已有版本标签且应用与打包输入未变，合入 main 后只检查并跳过安装包与 Release；应用或打包输入变化但未更新版本时，CI 会报错要求更新版本。

3. 创建 `dev → main` PR。CI 检查合并来源、版本一致性和版本是否已使用，再执行 lint 与 `npm run build`（包含 typecheck）。
4. 用户确认并合并 PR 后，Release 工作流（调用 `electron-release-kit` 的可复用工作流）固定检出该次 PR 的 `merge_commit_sha`，确认需要发布新版本后分别构建：
   - macOS Apple Silicon：`macos-15`，arm64 DMG + 更新 ZIP。
   - macOS Intel：`macos-15-intel`，x64 DMG + 更新 ZIP。
   - Windows x64：`windows-2025`，NSIS EXE。
5. 三个构建均成功后，发布任务生成 `SHA256SUMS.txt`，创建指向该合并提交的 `v<版本号>` 标签与 Release 草稿。上传并逐个核对完整附件集的文件名、大小和远程 SHA-256，全部一致后才公开发布。
6. 发布成功后，Release 标题由 `release-kit.config.json` 的 `release.displayName`（Multi Session Browser）加版本号直接生成，无需单独的标题任务。演练和跳过发布时不涉及标题。若发布任务失败，先核对已发布版本，再重跑失败的任务，无需重新上传附件。
7. 发布后同步官网与下载说明，在 `dev` 完成后经 PR 合入 `main`：

   - `site/data/releases.mjs`：`LATEST_VERSION` 改为新版本号，`LATEST_DATE` 取 GitHub Release 发布时间的 UTC 日期，`CHANGELOG_VERSIONS` 加上本版三语日志文件，`SITE_UPDATED_DATE` 改为当天（UTC）；安装包体积有变化时同步 `RELEASE_ASSETS`。
   - `README.md`、`README.zh-CN.md`、`README.zh-TW.md` 的下载表与链接，以及 `marketing/` 里未发布文案和海报的版本号。
   - 本地运行 `node site/build.mjs && node site/verify-seo.mjs`。`main` 上官网版本落后于 `package.json` 时校验失败，同步并合入后恢复；`dev` 在准备版本到正式发布之间只告警。

在 Actions 页面手动运行 Release 工作流会走演练模式：真实打包并校验，但不创建标签和 Release，可用来在合并前验证整条发布链。

仅修改 `README*`、`book/`、`third_party/` 等未进入打包输入的文档，并保持当前版本号时，`dev → main` 合并仍运行 CI；Release 的版本校验任务通过后跳过安装包与公开 Release，客户端不会因此收到新版本。仅用于仓库来源记录的第三方许可文档属于此类。若更改根 `LICENSE`、打包白名单或把许可文件加入应用资源，则属于打包输入变更，需要准备新版本，不能按纯文档处理。第三方来源与完整原文见 [third_party](../third_party/README.md)。

普通 push（包括本地 git merge 后直接 push 到 `main`）不会发布；发布入口是 GitHub 上成功合并 `dev → main` PR。版本号不由 CI 自动递增，已有版本不会被覆盖。已创建标签指向本次提交时允许重试；指向其他提交且应用与打包输入相同时跳过发布，否则要求更新版本。

打包输入检查范围为 `src/`、`resources/`、`native/`、`build/`、`scripts/`、`electron-builder.yml`、`electron.vite.config.ts`、`package.json`、`package-lock.json` 和 `LICENSE`，与已有版本标签比较；范围配置在 `release-kit.config.json` 的 `releaseInputs.paths`。

## 失败与重试

- 版本检查或任一构建失败：不会创建公开 Release；在 Actions 中查看失败日志，修正后先回到 `dev`，再按相同流程发布。
- 网络或上传失败：单次上传自动重试三次，仍失败则工作流失败，保留草稿。在该次运行中选择 **Re-run failed jobs**，继续向同一草稿上传；已经公开的版本不会被覆盖。
- Actions 安装包产物保留 14 天。过期后需 **Re-run all jobs** 重新构建。若该版本标签已指向其他提交，或仓库已有更高版本标签，版本校验会阻止重试。
- 工作流仅使用 GitHub 提供的 `GITHUB_TOKEN`，不需要个人访问令牌。检查和构建任务只有仓库读取权限，发布任务单独获得 `contents: write`。

## 验证与签名边界

CI 执行 lint、typecheck、生产构建、安装包生成；macOS 另外校验整个 app 的 ad-hoc 签名、DMG、Sparkle 归档内的版本/架构/公钥、归档 EdDSA 签名与 appcast。完整安装、摄像头权限、会话隔离等业务功能仍须平台验收。

Mac 走免费 Sparkle / EdDSA 路线，不要求 Apple Developer ID 或公证材料。仓库 Settings → Secrets and variables → Actions 中配置：Variable `SPARKLE_PUBLIC_ED_KEY`（32 字节公钥 Base64），Secret `SPARKLE_PRIVATE_KEY`（32 字节 Ed25519 seed Base64）。缺失或不匹配拒绝发布；每次发布以 Actions 的配置和签名校验结果为准。私钥长期备份，不提交、不打印、不进产物，不能每次构建换一组。Windows 继续未签名。

正式密钥由维护者自行保管。需要新配一对密钥时，在仓库目录运行 `npx electron-release-kit keys generate --stdout`，把公钥填入 Variable、私钥填入 Secret 并安全备份；也可用 `--out <仓库外的文件>` 直接把私钥写成文件。密钥格式是官方 2.10.1 的 32 字节 seed。已安装的版本只认打包时写入的公钥，换钥需另作迁移。构建只经 stdin 调用官方 sign_update，不读取维护者 Keychain。

EdDSA 用于确认更新包来源，不能消除未公证应用首次安装时的 Gatekeeper 限制。首个 Sparkle 版本要手动安装，原 Squirrel 客户端的安装验签限制不会被新 feed 修复。发布前运行 `node tools/update-test/r1.mjs` 复验恢复集冷缓存与更新保存屏障；该回归不替代各平台的完整升级验收。

国内开发环境继续使用仓库 `.npmrc` 的镜像配置；GitHub runner 沿用 `.npmrc` 镜像下载二进制，不改写 `.npmrc`。

## 配置位置与依据

- `.github/workflows/ci.yml`：分支与 PR 的检查、main PR 来源限制、发布版本校验。
- `.github/workflows/release.yml`：只负责调用 `electron-release-kit` 的可复用工作流；版本门禁、三个构建任务、产物汇总与发布权限都在该工作流里。引用钉在不可变版本标签（当前 `@v1.7.0`），升级 devDependencies 里的 `electron-release-kit` 时同步修改 `uses:`；两边版本相差过大时，构建任务的能力检查会在打包前报错。
- `release-kit.config.json`：发布说明路径、打包输入范围、Release 页脚、项目自己的原生桥源码与本地化显示名。
- `electron-builder.yml`：平台打包与安装包命名，复用本地打包配置。

触发条件依据 [GitHub 的 PR 合并事件说明](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#running-your-pull_request-workflow-when-a-pull-request-merges)，系统架构依据 [GitHub-hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)，上传与发布使用 [GitHub CLI](https://cli.github.com/manual/gh_release_create)。

## 插件 CRX 独立发布（与应用发版解耦）

- 触发：Actions 页「Extensions Release」手动运行（workflow_dispatch），或 `gh workflow run extensions-release.yml --ref <分支>`。**与应用 v* Release 互不干扰**——不是每次应用发版都带 CRX。
- 只发布截图插件时传 `-f screenshot_only=true`。截图 Release 提供宿主导入的 `screenshot.crx` 和普通 Chrome 开发者模式使用的 `screenshot-chrome.zip`，两个包共用正式公钥派生的 ID。
- 流程：CI 现场打包（`tools/extension-preflight/pack-release.mjs`，CRX2 签名复用 crx.mjs 单源；pem 经 repo Secrets `RECORDER_PEM_B64` / `SCREENSHOT_PEM_B64` 注入临时文件，步末清理）→ 非草稿直发 `crx-<UTC 时间戳>` tag 的独立 Release（附 SHA256SUMS.txt）→ 逐文件 SHA256 对账。
- ID 稳定：同 pem 同 ID（与 Chrome `--pack-extension` 的 CRX3 同 ID），覆盖安装即升级。
- 版本语义：CRX 版本读各插件 manifest（如 recorder 0.1.1 / screenshot 0.1.0），与应用 package.json 版本无关；打包脚本在 tools/ 下，不进应用版本的打包输入哈希。
- 排障：校验失败保留现场（附件已上传但发布步失败时，重跑生成新时间戳 tag 的全新 Release，不会覆盖旧包）。


## 应用自动更新

正式构建通过 `erk build` 调用 electron-builder，更新入口开关沿用 `electron.vite.config.ts` 的默认值：`MAIN_VITE_UPDATE_TEST=false`，顶栏与设置入口取自 `build/update-policy.json`。本地 Mac 打包时 `erk build` 只需要公钥（`SPARKLE_PUBLIC_ED_KEY`）；私钥（`SPARKLE_PRIVATE_KEY`）只在收尾命令 `erk mac-artifacts` 签发 appcast 时使用，这一步公钥与私钥都要提供。

`electron-release-kit` 的打包钩子下载并校验官方 Sparkle 2.10.1，编译 `release-kit.config.json` 里 `sparkle.bridge` 指向的项目原生桥（`native/sparkle/bridge.m`），把框架、桥和许可证写入成品。项目原生桥控制安装许可，保存失败时取消暂存安装。框架、桥、本地化和 UUID 写入完成后，electron-builder 统一进行 ad-hoc 签名。更新沿用已有 GitHub feed、appId 与 EdDSA 密钥。

macOS 产出两个架构的 DMG / ZIP、`appcast-arm64.xml` / `appcast-x64.xml` 和共同的 `release-notes-vX.Y.Z.md`；Windows 产出 NSIS EXE、`latest.yml` 及可选 EXE blockmap。Mac 不发布 latest-mac.yml 或 blockmap。kit 在 Mac runner 验证归档内实际元数据后用官方工具签名，应用固定从 Latest Release 读取本架构 feed，feed 内 ZIP / 日志 URL 指向明确的 `vX.Y.Z`。

artifact 按平台/架构分目录，kit 在汇总时重新验证 EdDSA、大小、版本、精确 URL、日志正文和 Windows SHA-512，缺架构、错签名、额外附件均失败。全部附件纳入 SHA256SUMS，草稿远程对账完成才公开。插件 CRX Release 固定 `--latest=false`；首次启用需确认 Latest 指向应用版本，本轮未改远端。

### 三语更新日志

正式依赖是 electron-release-kit 1.7.0，三语配置在 `release-kit.config.json`（`releaseNotes.translations` 与 `release.displayName`）。每次升版先写英文，再补齐同月简繁译文。`npx erk prepare-release` 只生成默认文件，译文需单独准备。若已有草稿，在执行向导前先准备好全部译文。版本以最终 package.json 为准，暂拟 1.3.0 的草稿随最终版本调整。三份文件同步提交并运行 `npm run book:index`。

- `book/changelogs/YYYY-MM/release-notes-v<version>.md` 为默认英文。
- `book/changelogs/YYYY-MM/zh-CN/release-notes-v<version>.md` 为简体中文。
- `book/changelogs/YYYY-MM/zh-TW/release-notes-v<version>.md` 为繁體中文。

每种语言每版唯一，带 description，正文 1—12000 字符，标题与条目对应。用语言自名作 label。汇总前提交全部译文，确保发布提交包含对应文件。发布前核对 GitHub 正文上方的语言链接、英文正文和页脚。每个链接都应打开该版标签下的 Markdown 阅读页，不能指向浮动分支或附件下载地址。核对 Windows latest.yml 的 releaseNotes 和 localizedReleaseNotes、三个 Markdown 附件、两架构各三份 appcast。每份清单引用本标签内对应语言的附件，同架构的 ZIP 和签名一致。缺译、重复、空白、超长或校验不一致均不得发布。旧客户端首次升级只读默认日志。

首个启用 Sparkle 的版本须手动安装。已安装的 Sparkle 版本沿原 feed 升级。启动或手动检查时查找稳定版，用户点击才下载、确认并保存成功才安装。Mac 普通退出等待取消完成，重开需重新下载。版本日志与运行机制见 [项目骨架中的更新规范](../book/docs/architecture/项目骨架.md)。
