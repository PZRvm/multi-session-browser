/* eslint @typescript-eslint/explicit-function-return-type: off, @typescript-eslint/no-empty-function: off -- 测试桩（manager.test.mjs / persist.test.mjs 共用，不参与生产构建） */

// 更新准备期桩：恒不在更新准备期。completeUpdateRestore 按真实语义直通执行恢复体
//（persist.test.mjs 的 applyRestore 链路组消费——restoreSetOf/applyRestore 包裹在
// completeUpdateRestore 内，桩缺失该导出会让联合打包失败）。

export function isUpdatePreparing() {
  return false
}

export function canCompleteUpdateRestore() {
  return false
}

export function completeUpdateRestore(restore) {
  restore()
}
