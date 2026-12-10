---
description: 透明自适应子窗的 dom-ready 首帧推送时序，以及避免 body 100% 高度锁死 preferred-size-changed
tags: [electron, BrowserWindow, enablePreferredSizeMode, dom-ready, css]
---

# 扩展面板首帧时序与 preferred-size 高度测量

1. **`ready-to-show` 可能早于 `<script type="module">` 监听挂接**：在 Vite dev 模式下，透明子窗第一次绘制时 `ready-to-show` 会先于入口模块执行完成而触发。若此时直接 `webContents.send(data)` 并清空 `pendingData`，渲染进程还没注册好监听器，首帧就会一直停留在 `null`。改为 `dom-ready` 时刷新 `pendingData`、`ready-to-show` 只标记窗口可显，两者均就绪后再 `show()`。
2. **全局 `html, body { height: 100%; overflow: hidden }` 会锁死 `preferred-size-changed`**：当 `BrowserWindow` 启用 `enablePreferredSizeMode: true` 且初始高度设得较小（例如 88px 内容高 + 48px 阴影环带），若子窗文档仍继承全局 `height: 100%` 且面板设了 `max-height: calc(100vh - 48px)`，网格会被压扁并在初始高度内滚动，导致 `preferred-size-changed` 无法报出真实多行高度。将子窗作用域 `html / body / #root` 设为 `height: auto; overflow: visible`，面板自身直接设像素上限（如 `max-height: 420px`）并将滚动下放到网格容器，同时在主进程扣除上下阴影环带宽度（`2 * margin`），即可得到严丝合缝的自适应窗口高度。
