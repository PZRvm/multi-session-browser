/* eslint @typescript-eslint/explicit-function-return-type: off, @typescript-eslint/no-empty-function: off -- 测试桩（manager.test.mjs 专用，不参与生产构建） */

// i18n 桩（manager.test.mjs 专用）：t 直通 key（params 存在时尾随 JSON），错误消息
// 断言用 includes(key 片段)。

export function t(key, params) {
  return params === undefined ? key : `${key}${JSON.stringify(params)}`
}
