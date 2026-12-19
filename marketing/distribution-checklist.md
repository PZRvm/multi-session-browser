---
description: SEO/GEO 站外分发与站长工具动作清单——平台、入口、规则要点与优先级，文案由用户自行撰写。
---

# 站外分发与收录通道清单（SEO/GEO）

> 2026-12-19 拷问结论的执行清单。战略：长尾优先，不追求「multi session browser」头部词短期排名；
> 本清单只列平台与动作，**发布文案由用户逐渠道自己写**（marketing/ 内已有可参考的草稿素材）。

## 0. 站长工具（收录通道，先做）

GSC 与 Bing WMT 的验证标记已在线上（google-site-verification + msvalidate.01）。
若属性尚未验证通过，按下面步骤走一遍：

1. **Google Search Console**（https://search.google.com/search-console）
   - 网址前缀方式添加 `https://pzrvm.github.io/multi-session-browser/`（若无属性）
   - 提交 sitemap：`https://pzrvm.github.io/multi-session-browser/sitemap.xml`
   - 网址检查 → 逐个「请求编录」：首页、/download/、/guides/、/changelog/、12 个专题页（en 首批；zh 三个核心页可一并提交）
   - 效果报告里看真实查询词，后续据此补内容
2. **Bing 站长工具**（https://www.bing.com/webmasters）
   - 「从 GSC 导入」最快；没有就手动添加同一 URL
   - 提交 sitemap.xml；IndexNow 已自动化（CI 部署后自动 ping）
   - 有每日 URL 提交配额，把 12 个专题页逐个提交
3. **每次发版后**：更新会自动触发部署 + IndexNow ping（pages.yml），无需手动

## 1. GitHub 侧（站内，当天可完成）

- [ ] **仓库 Social preview 上传**：Settings → General → Social preview，上传 `site/public/og/social-preview-en.png`（重截后的新版式，1280×640）
- [ ] **Discussions 已开启**（本次已执行）：可在 Discussions 建一个 Q&A 分类欢迎帖
- [ ] Release notes 三语已齐（发版流程已覆盖）

## 2. Awesome 清单 PR（SEO/GEO 价值最高：永久外链 + AI 语料）

参照 `marketing/awesome-pr-templates.md`（文案素材已备，提交前读目标仓库 CONTRIBUTING.md）：

- [ ] `sindresorhus/awesome-electron` — Applications 段落（最高优先级）
- [ ] `TheJambo/awesome-testing` / `atinfo/awesome-test-automation` — 测试工具段
- [ ] QA 相关合集（如 `alltesters/awesome` 类）——按模板第 3/4 节的候选池酌情提交

## 3. 国际社区（每个渠道单独写、单独发，勿同文多投）

- [ ] **Reddit**：r/QualityAssurance / r/softwaretesting / r/webdev / r/opensource
  （读每个 sub 的规则；分享优先于推销；素材：marketing/reddit.md 四个变体）
- [ ] **Hacker News Show HN**：标题一句话说清隔离机制；工作日美区上午发
  （素材：marketing/hacker-news.md；注意 HN 反自我推广氛围，首评自述背景）
- [ ] **dev.to**：技术文章（素材：marketing/devto.md，tags electron/webdev/testing/opensource）
- [ ] **X/Twitter + LinkedIn**：英文 thread（素材：marketing/social-copy.md）

## 4. 目录站收录（一次提交，长期引用源）

- [ ] **alternativeTo**：创建软件页，标为 SessionBox 的 alternative；勾选 Free/Open Source
- [ ] **SaaSHub**：https://www.saashub.com 提交工具条目
- [ ] **Product Hunt**（可选，准备好再做）：maker 账号、三语截图、tagline

## 5. 中文渠道（按用户要求排除 V2EX / 知乎）

- [ ] **掘金**：技术实践文章（素材：marketing/juejin.md）
- [ ] 社交媒体短文案（素材：marketing/social-copy.md 中文段）

## 6. 监控节奏

- GSC/Bing WMT 每周看一次：收录页数、查询词、点击
- llms.txt 与专题页直答已在官网；AI 引用需要外部语料（第 2-5 节）先铺开，2-8 周后开始用各家 AI 问「SessionBox 开源替代」「电商多账号浏览器 开源」等题库验证引用情况
- 头部词「multi session browser」不设短期 KPI；看长尾词（alternative/电商/QA 多角色）的 GSC 展示量曲线
