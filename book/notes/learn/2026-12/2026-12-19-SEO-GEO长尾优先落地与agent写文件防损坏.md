---
description: 官网/GitHub SEO/GEO 长尾优先的定案结论、IndexNow 自动 ping 的接法，以及 agent 长中文文本写入的防损坏工作法。
---

# SEO/GEO 长尾优先落地与 agent 写文件防损坏

## SEO/GEO 定案（2026-12-19 拷问结论）

- 官网页面侧基建已齐（48 页 × 3 语言、llms.txt、JSON-LD、直答、对比表），短板在站外引用。「multi session browser」头部词被 2017 年同名仓库 pavloniym/multi-session-browser（github.com 域名权重 + 7 年年龄）压制，短期不可赢，**定案长尾优先**：先赢「SessionBox 开源替代」「电商多账号」「QA 多角色」这类可赢词，头部词靠时间与外链自然爬升。
- GSC/Bing WMT 验证标记已在线上，剩余动作是仪表盘提交（步骤见 marketing/distribution-checklist.md 第 0 节）。
- IndexNow 自动 ping：pages.yml 发布步骤加 `id: publish` 输出 gating，仅在 gh-pages 有实际推送时执行 `node site/ping-indexnow.mjs`（读 sitemap.txt POST api.indexnow.org；本地 `--dry-run` 自测，CI 上真实提交）。
- 电商多账号专题（ecommerce-multi-account-browser 三语）已上线，直答明示「会话隔离、不做指纹伪装」——GEO 问答覆盖电商场景但与 anti-detect 划清界限（用户裁决：加电商场景，红线保留）。
- AI 引用的本质是外部语料分布（awesome PR、Reddit、HN、dev.to、alternativeTo/SaaSHub）；官网的 llms.txt/直答只是容器，**分发才是 GEO 的杠杆**。

## agent 长文本写入防损坏（本 session 反复踩坑的实测结论）

- 长中文/混合文本经 Edit/Write/printf 生成时随机出现单点损坏（字符/词组错乱），old_string 也可能损坏导致 Edit 报 not found 甚至破坏既有行——**长文编辑一律改走「小文件源（写完立即 cat 回验）→ 短脚本拼接 → node --check → 关键词 bad-strings 校验」通道**，且每步写完立即验证。
- opencc-js（装在 /tmp 不入库）做 zh-CN→zh-TW 机械转换可行，但输出用词需对齐仓库惯例（窗口→視窗、登錄→登入、平臺→平台、賬號→帳號、硬件→硬體、後臺→後台、儀表板→儀表盤），对齐用「作用域限定的新条目替换」而非全文替换。
- 校验断言要写「能暴露错误」的：本次靠 bad-strings 清单抓出 googleapis.io 域名错误、Q=/A= 前缀残留、apostrophe 破坏单引号字符串三类问题。
