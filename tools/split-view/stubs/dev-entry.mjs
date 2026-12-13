/* eslint @typescript-eslint/explicit-function-return-type: off, @typescript-eslint/no-empty-function: off -- 测试桩（manager.test.mjs 专用，不参与生产构建） */

// 扩展引擎入口桩（manager.test.mjs 专用）：notifyEngineTab 记录对齐调用（挂摘/焦点
// 变化后的引擎「当前页」对齐验证面），invalidateEngineTabUrl no-op。

export const engineAlignCalls = []

export function notifyEngineTab(partition, wc, win) {
  engineAlignCalls.push({ partition, wc, win })
}

export function invalidateEngineTabUrl() {}
