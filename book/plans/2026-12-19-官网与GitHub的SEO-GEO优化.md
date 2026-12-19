---
description: 长尾优先的 SEO/GEO 补强计划——新增电商划界专题、FAQ 划界条目、IndexNow 自动 ping、og 图重截、demo 忽略、Discussions、分发清单与站长工具动作清单。
status: completed
---

# 官网与 GitHub 的 SEO/GEO 优化 — plan

## Requirements brief（Step 0）

**背景**：搜索「multi session browser」第一页无本项目——被 2017 年同名仓库 pavloniym/multi-session-browser（github.com 域名权重 + 7 年年龄）压制；官网 2026-12-15 上线（4 天新站），页面侧 SEO/GEO 基建（45 页 × 3 语言、llms.txt、JSON-LD、直答、对比表）已齐，真正的缺口是站外引用与长尾语料。用户裁决：长尾优先、不做改名、电商多账号场景进语料但划清 non-anti-detect 界限、分发文案用户自己写。

**目标**：
1. 长尾语料扩充：新增「电商多账号」专题页（三语）+ 首页 FAQ/README FAQ 增加划界条目，覆盖「电商/卖家多账号管理」查询意图并明示不做指纹伪装。
2. 收录通道自动化：官网部署后自动 ping IndexNow（Bing/Yandex/Naver，间接喂 ChatGPT 搜索）。
3. 分享与仓库侧：重截三语 og 分享预览图（遗留 issue）、忽略 demo/、开启 GitHub Discussions。
4. 站外分发：产出平台清单（不含 V2EX/知乎），用户逐渠道人工发布。
5. 站长工具：验证标记已在线上（google-site-verification + msvalidate.01），剩余仪表盘动作整理成用户侧清单。

**排除**：不代发任何渠道（用户人工发布）、不改产品名（已裁决）、不做百度专项、不采购付费 GEO 监测工具、不改对比表行。

## Impact range

- `site/data/guides-{en,zh-cn,zh-tw}.mjs`：+1 专题条目 ×3
- `site/data/i18n.mjs`：guidesPage.metaDescription 的「11」→「12」（三语）
- `site/data/home-copy.mjs`（若 FAQ 在此）与 `site/data/i18n.mjs` faqSection.items：+1 划界条目 ×3
- `README.md` / `README.zh-CN.md` / `README.zh-TW.md`：FAQ 增加电商划界条目 + 专题入口清单 +1 行
- `.github/workflows/pages.yml`：部署后 +IndexNow ping 步骤
- `site/ping-indexnow.mjs`：新建 ping 脚本（支持 --dry-run）
 -- `site/public/og/*.png`：三语 1280×640 重截
- `.gitignore` + `eslint.config.mjs`：忽略 demo/
- `marketing/distribution-checklist.md`：新建分发平台清单
- book：计划、learn、issue（og 遗留关闭）、README.md 索引重建

## Design

**新专题 slug `ecommerce-multi-account-browser`**（字段结构照抄现有条目）：
- en directAnswer：直答「可以」并立即划界：会话隔离 + 每账号独立代理支持电商多账号并行，但不是 anti-detect 浏览器，不伪装指纹，适合店铺管理/订单核对/客服登录等运营工作流。
- zh-CN 直答同义、zh-TW 同义；`limitations` 里保留 non-anti-detect 声明；`relatedSlugs` 指向 multi-account-browser / sessionbox-alternative / privacy-and-data-isolation。
- 官网 FAQ + README FAQ 增加一条「能不能用来管理电商多账号」问答，答案内嵌划界声明。
- verify-seo 自动覆盖：slug 三语齐全性、directAnswer 出现在 HTML、页面数 3×16=48 页断言自动更新（脚本从数据推导，无需手改）。

**IndexNow ping**：`site/ping-indexnow.mjs` 读 sitemap.txt 的 URL 列表，POST 到 `https://api.indexnow.org/`（JSON：host/key/keyLocation/urlList），支持 `--dry-run` 本地自测；`pages.yml` 在 gh-pages 推送成功后调用（非 dry-run）。仅当 gh-pages 有实际变更推送时 ping（无变化跳过）「仅当 gh-pages 有实际变更推送时 ping」由脚本读 git 判断，或在 workflow 里用输出判断）。

## Build order

1. 三份 guides 数据 + i18n FAQ/guidesPage + 三份 README → `node site/build.mjs && node site/verify-seo.mjs`
2. `site/ping-indexnow.mjs` + pages.yml 步骤（本地 --dry-run 验证）
3. og 图重截（临时目录 playwright-core + 项目 Electron，1280×640，三语）
4. .gitignore/eslint 忽略 demo/；`npm run lint` 干净
5. gh api 开 Discussions
 Discussions gh api 开
6. marketing/distribution-checklist.md
7. book 同步（plan 状态/learn/issue og 遗留关闭）+ `npm run book:index` + Clean Commit 分步提交推送 dev

## Test plan

- `node site/build.mjs && node site/verify-seo.mjs` 全绿（48 页断言自动适配）
- `node site/ping-indexnow.mjs --dry-run` 输出预期 URL 清单
- og 图三语存在、尺寸 1280×640、< 1MB
- `npm run lint` 通过（demo/ 忽略后）
- 部署后 curl 三语新专题页 200 + 直答文本在线上 HTML 中
- CI（lint + typecheck + 生产构建 + pages 部署）绿

## Done criteria

- 线上三语「电商多账号」专题页可访问且直答可见
- deploy 日志出现 IndexNow ping 成功行
- lint/typecheck/CI 全绿
- 分发清单与用户侧动作清单交付（含 GSC/Bing WMT 步骤、仓库 social preview 上传步骤）
- book 同步完成（plan completed、learn、issue og 遗留关闭）、`npm run book:index` 重建
