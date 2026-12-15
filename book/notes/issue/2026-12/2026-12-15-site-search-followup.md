---
description: 官网已验证，Google 站点地图、索引配额、Bing IndexNow 与旧 README 链接仍需复查
status: open
---

# 站点地图和索引回执尚未齐全

2026-12-15，两家平台均已验证项目网址前缀。后续只检查 `https://pzrvm.github.io/multi-session-browser/`，保留首页两枚验证标签。

- **Google** 的实时检查工具能抓取 XML。站点地图报告仍显示“无法抓取”，发现 0 页。下次先读取该报告的上次读取时间、状态和发现数，持续失败时再查具体错误。
- **索引申请** 有 6 页已排队。12 月 16 日起单独复查 `zh-CN/multi-account-browser/`，仍未收录时再申请。首次申请超出当日配额。
- **Bing** 站点地图已成功发现 45 个网址。IndexNow 暂时只有引导页，待明细可用时将提交时间、来源和去重网址与 45 条清单比对。
- **旧链接** 在 Bing 搜 `site:github.com/PZRvm/multi-session-browser` 仍会看到 `blob/main/README.en-US.md`，该地址返回 404。后续检查结果是否更新为现行文件名。

完整查询和逐页回执见[验收记录](../../summary/2026-12/20261215-seo-geo-baseline-and-acceptance.md)。

## 处置（2026-12-15 收尾轮）

服务端可做项已执行或核验：

- **IndexNow 主动提交**：2026-12-15 向 api.indexnow.org 提交 5 个关键网址（三语首页、download、zh-CN/multi-account-browser/），回执 HTTP 202（key 文件线上核验 200 且内容一致，`4f9c2a8e1b7d40369e5c8a2d1f7b3e90`）。Bing 报告明细可用后再与 45 条清单比对。
- **旧 404 链接修复**：`README.en-US.md` 已恢复为指向 `README.md` 与官网的重定向存根（原文件 8f7005f 删除，Bing 索引中的 `blob/main/README.en-US.md` 下次爬取将拿到 200 并更新索引）。
- **服务端核验全绿**：sitemap.xml（200，45 URL）、robots.txt（200，含各爬虫 Allow）、IndexNow key 文件（200）、zh-CN/multi-account-browser/（200）、`node site/verify-seo.mjs` 本地复跑通过（45 页、0 断链、0 重复标题/描述）。
- **仓库侧已完成项确认**：GitHub Homepage 字段已设为官网地址。

仍需人工（需平台账号，工具侧无法代办）：

- Google 站点地图报告复查（GSC 登录后看上次读取时间/状态/发现数）。
- 12 月 16 日起复查 `zh-CN/multi-account-browser/` 是否被 Google 收录，未收录再申请（当日配额）。
- Bing IndexNow 明细可用后比对 45 条清单。

status 保持 open，剩余项全部为登录态人工复查。
