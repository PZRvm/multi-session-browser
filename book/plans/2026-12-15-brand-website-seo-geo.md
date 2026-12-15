---
description: L 级品牌建设、三语项目官网（oil-ui）、SEO/GEO 优化与 GitHub Pages 部署计划及实时 Todo 清单
status: in_progress
---

# 品牌建设、三语官网、SEO 与 GEO 优化执行计划

**任务分级**：`L`（跨功能域：品牌资产、三语静态官网、11 篇技术专题、SEO/GEO 体系、GitHub Pages CI 与仓库元数据）
**分支**：`feature/brand-website-seo-geo`（由 `dev` 切出，完成后提 PR 至 `dev`，绝不直接提交或合入 `main`，绝不改动 `releaseInputs.paths` 触发非预期应用发版）
**最后更新**：2026-12-15 · **当前阶段**：站点已验证，等待 Google 站点地图处理和合并决定。[PR #49](https://github.com/PZRvm/multi-session-browser/pull/49) 指向 `dev`。

---

## Step 0：结构化需求简报

### 背景
`multi-session-browser`（Multi Session Browser / 多会话浏览器）是一款面向软件测试人员与前端开发者的开源桌面多会话隔离浏览器（Electron 45 + Chromium `WebContentsView` + React 19 + TypeScript），当前最新版本为 `v1.3.2`，仓库仅 1 Star 且尚未部署项目官网，Google 与 AI 搜索几乎不可见，GitHub 上也受同名老项目 `pavloniym/multi-session-browser` 竞争压制。

### 本次范围（In-Scope）
1. **搜索基线与竞品分析**：建立 32 条固定测试用例的优化前基线（GitHub API + Google/Web + AI 搜索），基于真实证据分析 SessionBox、Multilogin、GoLogin、Firefox Multi-Account Containers 及开源同类项目。
2. **三语 Social Preview 与 OG/Twitter 卡片**：1280×640 PNG（< 1 MB）、可编辑 HTML 源码、英/简中/繁中三版，并尝试通过浏览器上传仓库 Social Preview。
3. **三语静态项目官网（`site/`）**：严格遵循 `$oil-ui` 与 `$oil-motion-effect` 设计、实现、真实多视口截图验收与独立视觉评审；零运行时依赖，纯静态 HTML + 渐进增强 JS，支持 `/`、`/zh-CN/`、`/zh-TW/`、`/download/`、`/changelog/`、`/guides/` 及 11 篇独立意图技术专题（含 `.md` 原文镜像）。
4. **技术 SEO & GEO**：Title/Description/Canonical/Hreflang/x-default/OG/Twitter/JSON-LD（SoftwareApplication、SoftwareSourceCode、TechArticle、BreadcrumbList、FAQPage）、`sitemap.xml`、`sitemap.txt`、`robots.txt`、`404.html`、`llms.txt`、`llms-full.txt`、IndexNow 密钥文件与自动化回归检查 `site/verify-seo.mjs`。
5. **GitHub 搜索优化与推广资料**：更新仓库 Description、Homepage、Topics；升级三语 README；产出 V2EX、掘金、知乎、Reddit、HN、Dev.to、Awesome PR 模板、社媒文案与分享海报草稿（`marketing/`，不擅自对外发送）。
6. **GitHub Pages 部署与收录验证**：部署至 `gh-pages`，配置 `.github/workflows/pages.yml` 与 `ci.yml` SEO 门禁，验证公网访问、8 类模拟爬虫 User-Agent、IndexNow 提交，以及（在授权允许时）GSC / Bing Webmaster Tools / Social Preview 上传。

### 明确排除（Exclusions / Does NOT Affect）
- **不修改任何 Electron 客户端源码与发布输入路径**：`src/`、`resources/`、`native/`、`build/`、`scripts/`、`electron-builder.yml`、`electron.vite.config.ts`、`package.json`、`package-lock.json`、`LICENSE` 全部保持零改动，避免触发 `electron-release-kit` 版本门禁或产生客户端安装包发布。
- **不虚构任何能力或指标**：明确声明本产品**不提供**浏览器指纹伪装/反检测（Canvas/WebGL/硬件参数篡改）、云同步或遥测；v1.3.2 无 Linux 预编译包（需源码构建）；macOS 为 ad-hoc 签名、Windows 安装包未签名；代理凭据本地明文存储。
- **不直接提交或合入 `main`**，不替用户对外发帖或向第三方仓库提 PR。

### 硬边界
- 设计严格使用 `$oil-ui` 与 `$oil-motion-effect`，禁止使用 `frontend-design`；过程文件入 `.oil-ui/msb-website/`，正式输出不引用 `.oil-ui/`。
- 关闭 JS 后，全部核心文本、导航、语言切换、FAQ、下载链接与技术专题仍可直接访问。

---

## Live Todo List

- [x] **P0.1** 创建工作分支 `feature/brand-website-seo-geo`，更新 `.gitignore` / `.prettierignore` / `eslint.config.mjs`（2026-12-15）
- [x] **P0.2** 完成 32 条搜索基线测量与真实竞品分析，落盘 `book/notes/summary/2026-12/20261215-seo-geo-baseline-and-acceptance.md`
- [x] **P0.3** 提取并压缩真实产品 GIF/WebP/静态截图与 favicon 至 `site/public/assets/`
- [x] **P0.4** 制作三语 1280×640 Social Preview PNG（193–202 KB，<1 MB）及可编辑源码（`.github/assets/social-preview/`）
- [x] **P1.1** 完成 oil-ui 6 行设计定义、视觉 token 映射与动效分镜
- [x] **P1.2** 实现 `site/build.mjs`、三语主页/下载/更新日志/专题索引/11 篇技术专题（含 33 份 `.md`）与 GEO 文件（`llms.txt`、`llms-full.txt`）
- [x] **P1.3** 实现并跑通 `site/verify-seo.mjs` 自动化 SEO/GEO 回归检查（45 HTML、22 `llms.txt` `.md` 链接、0 重复、0 断链）
- [x] **P1.4** 完成 6 宽度（320/390/768/1024/1440/1920）+ 亮暗 + 禁 JS 真实截图验收、`motion_check.mjs`（`✗=0` 且 `!` 警告清零）与独立视觉评审及 5 项整改复验
- [x] **P1.5** 更新 GitHub 仓库 Description / Homepage / 20 个 Topics 与三语 README
- [x] **P1.6** 生成 `marketing/` 全渠道推广草稿与两张 1080×1440 分享海报 PNG
- [x] **P2.1** 部署 GitHub Pages（`gh-pages`）并配置 `.github/workflows/pages.yml` 与 `ci.yml` SEO 检查，公网 HTTP 200 验证通过
- [x] **P2.2** 验证 8 类模拟爬虫 User-Agent 访问（HTTP 200）与 IndexNow 批量提交（HTTP 202）
- [x] **P2.3a** 用户已上传英文 Social Preview。刷新设置后，仓库公开 `og:image` 与本地 PNG 的 SHA-256 一致。
- [x] **P2.3b** GSC 已用首页标签验证 `https://pzrvm.github.io/multi-session-browser/`，已提交站点地图。检查 7 页均未收录，6 页获优先抓取回执。
- [x] **P2.3c** Bing 已用独立标签验证同一前缀，提交站点地图并检查 IndexNow。两次部署仅更新项目首页。
- [x] **P2.4** 跑通全仓 typecheck / lint / 全部 CI 单测，复测 GitHub 搜索排名，更新 `book:index`，提交并开 PR 至 `dev`
- [x] **P2.5** 复测 10 条联网问句与 4 份 Google / Bing AI 回答，均未命中。Bing 用作者加品牌词能找到仓库 README。详见[验收报告](../notes/summary/2026-12/20261215-seo-geo-baseline-and-acceptance.md)。
- [ ] **P2.6** 复查[失败与待测项](../notes/issue/2026-12/2026-12-15-site-search-followup.md)，等待用户分别决定是否合入 `dev`、是否发起 `dev → main` PR。

## 2026-12-15 收尾验收

| 阶段 | 已核实 | 失败或待测 |
| --- | --- | --- |
| 提交成功 | 两家平台已接收站点地图，IndexNow API 返回 202 | Bing 后台未显示 45 条明细。简中多账号专题因 Google 配额未受理。 |
| 抓取成功 | Google 实时测试抓取 XML 成功。Bing 站点地图显示 Success，发现 45 个网址。 | GSC 站点地图仍显示“无法抓取”，发现 0 页。 |
| 编入索引 | Google 逐页检查 7 页均未收录 | 两家平台均无可核实的官网全站收录数。 |
| 搜索结果出现 | Bing 返回 GitHub 的 `README.md`，公开链接可用 | 两家均未搜到官网。Bing 另有一个旧 README 结果返回 404。 |
