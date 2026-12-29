# 如何在一个浏览器中同时登录同一网站的多个账号？

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-CN/multi-account-browser/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

想在一个浏览器里同时登录同一网站的多个账号，必须让每个账号拥有独立的 Chromium 存储分区，而不是共用普通标签页。使用多会话测试浏览器，只需在左侧栏新建对应数量的会话即可同时保持多账号长期在线。

无论是测试同一后台的不同租户、多角色审批流，还是管理多个业务测试号，每个会话都拥有互不干扰的登录凭证与状态恢复能力。

## 为什么开新标签页还是会把旧账号挤下线？

同一站点下的所有普通标签页共用一份 Cookie 罐、localStorage 与 IndexedDB。当你在第二个标签提交登录请求，后端返回的凭证会直接覆盖第一个标签的身份。

通过将每个账号隔离在独立的 persist:sess-<id> 分区中，哪怕打开完全相同的 URL，两个会话在服务端看来也是两个完全无关的浏览器客户端。

## 快速迁移：直接导入本机 Chrome 已登录态

如果你已在 Chrome 中登录了某个常用测试账号，可利用内置「Chrome 数据导入」功能，先通过 dry-run 预览即将导入的站点数据，再按需将 Cookie、localStorage、历史记录或 IndexedDB 快照导入指定会话。

## Step-by-Step Workflow

1. 打开多会话测试浏览器，按账号数量新建对应会话（如「管理员」「审核员」「普通用户」）。
2. 如有现成 Chrome 登录环境，右键或经设置入口执行 Chrome 数据导入。
3. 在每个会话中访问同一目标网址并分别完成登录。
4. 需要同时对比两个账号画面时，可将其中一个标签拖出为独立窗口并排摆放。

## Real Capabilities Used

- 本地会话数量无限制，点击左侧栏瞬间无刷新切换
- 支持会话克隆与独立 HTTP/SOCKS5 代理配置
- Chrome Profile 探测、dry-run 预览与四类型数据导入
- 拖出独立窗口与 1–4 窗格分栏联动

## Scope & Limitations

- 若目标网站服务端针对同一账号 ID 强制单设备踢出，客户端隔离无法阻止服务端主动使旧 Token 失效；若网站按 IP 限流，可为会话配置独立代理。
- 不提供浏览器指纹修改能力，不用于绕过风控或反爬虫检测。

## FAQ

### 能把两个不同账号的页面左右并排放在屏幕上同时看吗？

可以。将第二个会话的标签页拖出成为独立窗口，即可与主窗口并排放置；两个窗口各自保持原始会话分区绑定与完整隔离。

### Chrome 数据导入遇到站点冲突怎么办？

导入前会弹出原生冲突裁决提示，由你一次性选择「以 Chrome 为准」或「以当前会话为准」，绝不静默覆盖。

## Source References

- `src/main/sessions.ts` — src/main/sessions.ts（会话创建、重命名与克隆） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/sessions.ts)
- `src/main/browser/chromeImport` — src/main/browser/chromeImport/（Chrome 登录态导入） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/chromeImport)
