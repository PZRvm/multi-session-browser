# 多角色权限测试不登出切账号的方案对比

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-CN/switch-accounts-without-logging-out/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.11 (2026-12-28) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

在同一网站上测试多个角色而不互相登出，可选方案归为四类路：浏览器原生多配置/容器（Chrome Profile、Firefox 容器）、会话切换类浏览器扩展、独立多会话浏览器、自动化与后端模拟。前三类都能让多账号同时在线：浏览器多配置免费但每个账号一个独立窗口、角色一多窗口管理混乱，Firefox 容器绑死 Firefox 内核，会话扩展大多只替换 Cookie、对存放在 localStorage/IndexedDB 的登录态经常失效；独立多会话浏览器（如开源免费的 Multi Session Browser）为每个会话分配 Chromium 持久化分区，磁盘级隔离并以 F12 提供会话绑定 DevTools；自动化与后端模拟适合回归与长流程验证，但分别依赖脚本能力与开发排期配合。

四种路线各有边界：免费的未必顺手（窗口乱、内核绑定），顺手的未必隔离得深（扩展只换 Cookie）。一张对比表讲清同时在线、隔离层级、持久化、DevTools 与成本，再分别说清什么时候该选哪一个。

## 四类路线对比总表

按「同时在线、隔离层级、持久化、DevTools、成本」五个维度对齐如下，其中独立多会话浏览器一栏以本项目的实际能力为准（MIT 开源，免费）。

| 路线 | 同时在线 | 隔离层级 | 持久化 | DevTools | 成本 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 浏览器原生：Chrome/Edge 多 Profile、Firefox 容器、无痕窗口 | Profile 间可并存；无痕窗口为临时会话 | Profile 或容器级隔离 Cookie（Firefox 容器绑死 Firefox 内核） | Profile 持久保留；无痕窗口关闭即清空 | 每个窗口手动打开，无会话绑定 | 免费（系统内置） |
| 会话切换类扩展：SessionBox、Multisession、Cookie 快照类 | 部分同窗并存，部分为「替换当前标签」 | 扩展 JS 层为主，常覆盖不到 localStorage/IndexedDB | 依扩展实现，部分依赖云端同步 | 沿用宿主浏览器，无法按账号对照 | 免费额度 + 订阅（SessionBox One 约 $12–60+/月） |
| 独立多会话浏览器：Multi Session Browser | 会话数量不限，侧栏点击即切 | Chromium persist:sess-<id> 分区：Cookie/localStorage/sessionStorage/IndexedDB/缓存磁盘级分离 | 重启后登录态与布局完整保留 | F12 与当前会话 1:1 绑定 | 免费 · MIT 开源 |
| 自动化与后端模拟：Playwright/Cypress 多 context、后端 Impersonate | 脚本可并发多 context | 浏览器 context 级或服务端会话级 | 默认内存态，落盘需额外配置 | 无常规 F12，改用 Playwright Inspector/trace | 免费开源；后端方案需开发排期 |

## 路线一：浏览器原生多配置与容器，能做到与做不到

能做到：Chrome/Edge 多 Profile 给每个角色一套独立用户数据目录，Cookie 与 localStorage 天然分开、登录态持久保留，完全免费；Firefox Multi-Account Containers 用彩色标签容器在同一窗口隔离多组 Cookie，并排对照体验不错。

做不到：每个 Chrome Profile 都是一个完整的独立系统窗口，角色一多任务栏就堆满窗口、切换全靠系统级窗口切换；Firefox 容器绑死 Firefox 内核，当产品必须以 Chromium/Chrome 行为为准时帮不上忙；无痕窗口只适合临时角色，关闭即清空。

## 路线二：会话切换类扩展，能做到与做不到

能做到：SessionBox、Multisession、Account Switcher 等扩展在同一个窗口保存多组会话并一键切换，CookieVault 等快照类工具可保存/恢复 Cookie，上手最快、不必离开常用浏览器。

做不到：多数扩展工作在 JS 层、主要替换 Cookie，而现代单页应用普遍把访问令牌存在 localStorage、sessionStorage 或 IndexedDB，只换 Cookie 切换后页面仍会显示旧身份或数据串号；Manifest V3 的限制也让老扩展能力下降。商业扩展（如 SessionBox One）免费层有限制并按月订阅；DevTools 仍是宿主浏览器的那一个，无法按账号分别查看存储与网络。

## 路线三：独立多会话浏览器，能做到与做不到

能做到：Ghost Browser、uTools 影子浏览器、Multi Session Browser 等独立客户端把「多会话」做成产品本体。其中开源的 Multi Session Browser（MIT、免费、纯本地）面向软件测试场景：每个会话一个 Chromium 持久化分区（persist:sess-<id>），Cookie、localStorage、sessionStorage、IndexedDB 与缓存在磁盘上物理分离、重启保留；F12 打开的 DevTools 与当前会话 1:1 绑定；支持 1–4 窗格分栏、会话克隆、工作区分组、按会话 HTTP/SOCKS5 代理（代理账密以明文 JSON 存本地）、Chrome 数据导入与按会话隔离的扩展。

做不到与定位差异：指纹类商业浏览器（AdsPower、Multilogin）隔离强且可配代理，但按反检测定位收费订阅，普通权限测试用不上指纹伪装、成本偏重——本项目同样明确不做指纹伪装。Multi Session Browser 自身的边界也要讲清：macOS 安装包 ad-hoc 签名未公证、Windows 安装包未签名、暂无 Linux 官方包（需源码构建）；无自动化 API，不能录制回放脚本。

## 路线四：自动化与后端模拟，能做到与做不到

能做到：Playwright/Cypress 为每个角色建一个独立 context（浏览器级隔离），是自动化回归的标准做法；后端提供「模拟为某用户」（Impersonate）能力则是企业内部最高效的路线，测试直接以目标角色身份操作系统，不依赖浏览器环境隔离。

做不到：Playwright 是自动化框架，不是日常手工浏览工具，没有常规 F12，也不适合手工探索性测试；后端 Impersonate 需要开发排期配合，测试第三方网站或外包验收时根本无从使用。

## 什么时候选 Multi Session Browser

你要做的是人工多角色并发测试或前端联调：角色矩阵要长期在线、需要按会话分别抓包与查看存储、需要并排对照不同角色的界面、希望工具免费开源且全程本地可审计。它不替代自动化框架，而是把手工测试里「登出再登录」的时间省下来。

- [多角色并排测试实战（分栏与独立窗口）](https://pzrvm.github.io/multi-session-browser/zh-CN/multi-role-testing/)
- [会话隔离原理：persist:sess-<id> 分区](https://pzrvm.github.io/multi-session-browser/zh-CN/session-isolation/)
- [隔离 Cookie、localStorage 与 IndexedDB](https://pzrvm.github.io/multi-session-browser/zh-CN/cookie-isolation/)
- [同一网站多账号同时登录](https://pzrvm.github.io/multi-session-browser/zh-CN/multi-account-browser/)

## 什么时候选别的方案

自动化回归优先 → Playwright 多 context；后端代码可改 → 推动开发做 Impersonate，一劳永逸；只在 Firefox 内核验证 → Multi-Account Containers；临时看一眼另一个角色 → 无痕窗口足够；需要伪装浏览器指纹规避平台风控 → 那是反检测浏览器的品类，本项目明确不做，也请遵守目标平台的规则。

## Step-by-Step Workflow

1. 按角色数量新建会话，双击侧栏条目命名为管理员、审核员、普通用户等。
2. 在每个会话中打开同一测试网址，分别完成登录；如已有现成 Chrome 登录态，可先执行 Chrome 数据导入。
3. 需要并排对照时，用 1–4 窗格分栏观察同一账号的多个页面，或把其他会话的标签拖出为独立窗口。
4. 按 F12 唤起当前会话的 DevTools，在 Network 与 Application 面板核对接口权限与存储隔离。
5. 收工直接关闭：重启后各角色登录态、标签与分栏布局自动恢复，无需重新登录。

## Real Capabilities Used

- 每角色一个独立会话：Chromium persist:sess-<id> 分区在磁盘级隔离 Cookie、localStorage、sessionStorage、IndexedDB 与缓存
- F12 DevTools 与当前会话 1:1 绑定，按账号分别查看 Network 与 Application 存储
- 1–4 窗格分栏与拖出独立窗口，同屏并排对照不同角色界面
- 工作区分组、会话克隆、按会话 HTTP/SOCKS5 代理（账密明文 JSON 存本地）与 Chrome 数据导入

## Scope & Limitations

- 定位手工探索性测试与前端联调：无自动化 API 与脚本回放，CI 自动化回归请配合 Playwright 等框架。
- 不做指纹伪装/反检测；macOS 安装包 ad-hoc 签名未公证、Windows 安装包未签名，暂无 Linux 官方包（需源码构建）。

## FAQ

### 只换 Cookie 的扩展切完账号，页面为什么还显示旧身份？

单页应用普遍把访问令牌保存在 localStorage、sessionStorage 或 IndexedDB 里。扩展若只替换 Cookie，这些键值仍是旧账号的，前端初始化时依旧按旧身份渲染。要彻底切换，需要让整类存储一起隔离——独立分区或多 context 方案才能做到。

### 已经在用 Playwright 多 context，还需要多会话浏览器吗？

两者定位互补。Playwright 多 context 适合可脚本化的回归测试；手工探索性测试、跨角色交互联调与按会话抓包取证用桌面多会话浏览器更直接，二者可以并存使用。

## Source References

- `src/main/browser/registry.ts` — src/main/browser/registry.ts（会话分区分配单源） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/registry.ts)
- `src/main/browser/devtools.ts` — src/main/browser/devtools.ts（会话绑定 DevTools） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/devtools.ts)
- `PRODUCT.md` — PRODUCT.md（产品事实与边界声明） (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
