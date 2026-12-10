---
description: agent 调试直调 IPC 会造成主进程/渲染层状态分叉误判为产品缺陷；capturePage 类 surface 依赖 API 在隐藏窗必败，用原生 CDP 参数起可见窗验证
---

# CDP 调试双状态源应用勿绕过 store 直调 IPC

2026-12-10 清理死代码的冒烟中踩到：在 renderer 的 `evaluate_script` 里直调
`window.api.sessions.clone(...)`（绕过 sessions store 的 `cloneSession` 编排）后，
主进程与渲染层状态分叉——随后 `browser:find-start` 报「未选择会话」、截图报
「当前没有可截图的标签页」，看似产品 bug 实为调试手段造成的污染。

## 经验

- **agent 调试一律走 store action**（`useSessionsStore.getState().cloneSession(id)`），
  不要直调 `window.api.*` 的变更类 IPC：store 编排里有乐观更新、状态镜像同步与
  守卫链，直调即分叉。
- **`capturePage` 类依赖窗口 surface 的主进程 API 在 agent 隐藏窗下必败**
  （`UnknownVizError`，Chromium fromSurface 依赖可见 surface——index.ts:406 注释
  早有预案「若黑帧退一档改 showInactive()」）。需要验证这类链路时，直接给 electron
  传原生参数起**可见窗**：`npm run dev -- --remote-debugging-port=9222`（不带
  `--agent-debug`，窗口照常 show、CDP 落在 electron-devtools MCP 期待的 9222）。
- 瞬态 UI（转轮）抓不住时优先用**慢速导航**（如 https://httpbin.dev/delay/2 ）拉长
  loading 窗口；克隆空分区瞬时完成抓不到，DOM 断言（`.session-row-spin` 存在）已足。
- 反馈胶囊等透明原子窗 CDP 截图会挂起（MCP attach 问题），改查其 DOM + 计算样式
  （文本/底色/圆角），验证效力等价。
- `screencapture -x` 全屏抓屏会带入用户屏幕上的无关内容（隐私），且被遮挡窗口
  不会出现——agent 验证窗口像素一律走 CDP DOM/样式检查，不走全屏截屏。
