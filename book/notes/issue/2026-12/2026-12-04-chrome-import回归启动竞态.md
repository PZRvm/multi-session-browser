---
description: tools/chrome-import/check.mjs 连接调试端口过早导致 process.mainModule 未就绪而偶发失败
status: resolved
---
# chrome-import 回归脚本启动期读取 process.mainModule 存在竞态

- **现象**：2026-12-04 合并 PR #30 触发的 `CI`（Run `47182080222`，`push: main`）中，`macOS Chrome 导入回归`（`node tools/chrome-import/check.mjs`）在连接调试端口后立即失败，报错 `TypeError: Cannot read properties of undefined (reading 'require')`（指向 `tools/chrome-import/check.mjs:508` 回调抛出的远端异常）；同次运行的 `检查与构建` 与 `Windows Chrome 导入回归` 以及合并前 PR #30 的 macOS 回归均通过。
- **复现条件**：`tools/chrome-import/check.mjs:95-109` 在 stderr 刚输出 `Debugger listening on ws://...` 后立刻建立 WebSocket 并调用 `remote(() => process.mainModule.require('electron'))`。当 Electron 主进程 CJS 入口尚未完成加载时，`process.mainModule` 为 `undefined`；外层 `waitFor()`（`tools/chrome-import/check.mjs:551-559`）未捕获 `condition()` 抛出的异常，直接中止整个回归。
- **建议方向**：在 `tools/chrome-import/check.mjs:102-109` 读取 `process.mainModule?.require`（未就绪时返回 `false` 继续轮询），或在首屏等待轮询中对启动期未就绪异常做有界重试；此条目仅记录，不顺手改动代码。

## 处置（2026-12-14 修复轮）

按建议方向落地：首轮「主窗口」等待的远端求值改为 `process.mainModule?.require?.('electron')` 双重短路，未就绪返回 false 继续轮询。其余裸 `mainModule.require` 调用在首屏等待通过后执行，启动期必然就绪，不再防御。
