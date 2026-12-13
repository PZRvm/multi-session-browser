/* eslint @typescript-eslint/explicit-function-return-type: off -- 测试桩（manager.test.mjs 专用，不参与生产构建） */

// nativeBottomCorners 桩（manager.test.mjs 专用）：记录型 stub——把每次写入的
// 「窗口 → 矩形列表」记进 calls，供断言 manager 的按窗口聚合语义（2026-12-12
// 验收修复：分栏后同窗口多个容器各自调桥会互相覆盖蒙版，改由 manager 聚合后
// 一次写入多矩形入口）。真实桥需要 Electron 原生窗口句柄，测试进程不可用。

export const calls = []

function record(window, rects) {
  calls.push({
    window,
    rects: rects.map((rect) => ({ ...rect }))
  })
}

export function applyNativeBottomCornersList(window, rects) {
  record(window, rects)
}

export function applyNativeBottomCorners(window, bounds, radius) {
  record(window, [{ x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, radius }])
}

/** 测试辅助：清空记录并返回清空前的快照 */
export function takeCalls() {
  const snapshot = calls.slice()
  calls.length = 0
  return snapshot
}
