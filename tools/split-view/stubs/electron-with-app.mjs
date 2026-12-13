/* eslint @typescript-eslint/explicit-function-return-type: off, @typescript-eslint/no-empty-function: off -- 测试桩（persist.test.mjs 专用，不参与生产构建） */

// electron 组合桩（persist.test.mjs 的 manager+persistence 联合打包用）：'electron'
// 指示符只能映射一个桩模块，manager 需要 WebContentsView/session/BrowserWindow
//（复用 electron.mjs 的视图桩），store 需要 app.getPath('userData')（复用
// electron-store-path.mjs）——本文件把两者合并为一个出口。

export * from './electron.mjs'
export { app } from './electron-store-path.mjs'
