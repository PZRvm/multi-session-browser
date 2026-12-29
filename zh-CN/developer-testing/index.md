# 前端开发与多用户调试实践：F12 专属 DevTools 与分栏联调

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-CN/developer-testing/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

前端开发在联调多租户权限、OAuth 回跳、CSRF 校验或 WebSocket 双端推送时，可以利用多会话测试浏览器在同一工作台打开多个本地开发身份，通过 F12 一键唤起绑定当前会话的原生 DevTools 并自动记忆浮动窗几何状态。

再也不用一边在普通 Chrome 调用户 A、一边去隐身窗口翻用户 B 的控制台。每个会话拥有自己的 Network、Console 与 Application 面板。

## 会跟随会话自动切换的 F12 原生 DevTools

在多会话测试浏览器中，DevTools 严格绑定到具体网页的 webContents，而非泛泛绑定整个窗口。v1.3.2 进一步完善了浮动 DevTools 的自动跟随机制：切走会话时浮动调试窗自动隐藏，切回原会话时原样恢复，彻底避免误看旧账号的 Network 面板。

## 地址栏多引擎搜索、悬浮查找与开发扩展

地址栏支持基于当前会话历史的行内自动补全与 Tab 切换 9 家搜索引擎；页内查找采用 Chrome 式右上角悬浮卡（v1.3.1 起不遮挡网页四周点击）；同时支持安装 React Developer Tools 等常见前端开发插件。

## Step-by-Step Workflow

1. 在会话 1 与会话 2 同时打开 http://localhost:5173（或本地开发端口）。
2. 分别以两个角色账号登录，验证不同 JWT / Cookie 下的前端路由守卫表现。
3. 在会话 1 按 F12 检查 Network 请求头与 WebSocket 帧，并支持切换设备模拟。
4. 使用 1–4 窗格分栏或拖出独立窗口，同步观察双端实时消息推送与状态更新。

## Real Capabilities Used

- F12 唤起 / Esc 关闭的会话级原生 DevTools（含设备模拟与浮动位置记忆）
- 切走会话自动隐藏 stale 浮动调试窗，切回自动恢复（v1.3.2）
- 1–4 窗格分栏与 Chrome 式页内悬浮查找条
- 支持加载 CRX / Chrome Web Store 开发者扩展

## Scope & Limitations

- 由于原版 Chromium DevTools 设备模拟已支持 User-Agent 与弱网模拟，本项目已主动裁撤独立的自定义 UA 与弱网模拟入口，避免功能冗余。

## FAQ

### 把标签拖出成独立窗口后，原来打开的 DevTools 会断开吗？

不会。跨窗口转移保留原 webContents 实例与已绑定的 DevTools 实例，调试上下文无缝延续。

### 为什么推荐用本工具而不是直接开多个无痕窗口做前端联调？

多会话测试浏览器不仅支持持久化保存 localhost 测试态、按会话记录独立历史补全，还自带会话绑定 F12、单会话代理与分栏。

## Source References

- `src/main/browser/devtools.ts` — src/main/browser/devtools.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/devtools.ts)
- `src/main/browser/devtoolsWindowState.ts` — src/main/browser/devtoolsWindowState.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/devtoolsWindowState.ts)
- `src/main/browser/findBarWindow.ts` — src/main/browser/findBarWindow.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/findBarWindow.ts)
