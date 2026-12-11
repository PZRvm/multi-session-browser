---
description: 官方 DevTools 停靠拖动条藏在 Shadow DOM，本机正确 CDP 拖动会同步布局，原生自动拖动的 buttons 为零需单独识别
tags: [DevTools, Electron, Shadow DOM, resizer, CDP, pointermove]
---

# DevTools 停靠拖动条要进入 Shadow DOM 查找

2026-12-11 在 Electron 45.3.0、本机 macOS 的隔离实例验证：根 `.split-widget` 的 `shadowRoot` 含 `.shadow-split-widget-resizer`。普通 `document.querySelectorAll('[class*=resizer]')` 不会查到它。交接中的“零 resize 元素、官方拖动通道不可用”结论据此撤回。

右侧停靠时，1023×728 的完整前端内，初始拖动条为 `x=467,width=6`；网页宽 468，部分命中区域被原生网页覆盖。正确向该边界发送 CDP 鼠标按住左键的拖动，网页宽从 468 变到 618；官方工具面板同步从 x=469 移到 x=619。底部停靠时，拖动条 `y=425,height=6`，正确拖动使网页高度从 428 变到 328。主进程视图 bounds 与前端内容同步，无须用第二份 dock size 驱动前端布局。

打包的 `ui/legacy/legacy.js` 中 ResizerWidget 的 `sendDragStart` / `sendDragMove` 是内部事件分发，不能仅凭函数名认定为 Electron 未实现的 embedder 方法。

原生 UI 自动拖动另有验收限制：本轮驱动在 pointerdown 上报 `buttons=1`，紧接着的 pointermove 却是 `buttons=0`，DevTools 的 ElementDragHelper 会立即取消拖动。应用壳的分栏拖动对照也收到 `buttons=0`，只因其不校验 buttons 仍能调整。不能把这次驱动失败直接当成真实鼠标缺陷，也不能据此在产品中放宽按钮校验。需要反馈平台、真实鼠标操作或有效的原生输入驱动继续复现。

热更新后的验收还要选对实例：从 performance resources 找带时间参数的现用 store 模块，避免动态导入无参数模块创建空 store；CDP 主窗选择排除 `role=settings`、`role=extensions-panel` 等子页。停止 electron-vite 父进程后核对 Electron 子进程与端口，避免旧实例残留、同一隔离目录同时启动两次。
