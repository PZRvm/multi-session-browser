/* eslint @typescript-eslint/explicit-function-return-type: off, @typescript-eslint/no-empty-function: off -- 测试桩（manager.test.mjs 专用，不参与生产构建） */

// 更新准备期桩（manager.test.mjs 专用）：恒不在更新准备期。

export function isUpdatePreparing() {
  return false
}

export function canCompleteUpdateRestore() {
  return false
}
