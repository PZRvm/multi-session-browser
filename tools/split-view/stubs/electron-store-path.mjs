/* eslint @typescript-eslint/explicit-function-return-type: off, @typescript-eslint/no-empty-function: off -- 测试桩（persist.test.mjs 专用，不参与生产构建） */

// electron 桩（store.ts 消费面）：只暴露 app.getPath('userData')，路径指向测试注入的
// 临时目录（app.__userData，persist.test.mjs 每个 async 测试用 mkdtemp 换新目录——
// node:test 同文件单进程顺序执行，无并发互踩）。

export const app = {
  __userData: '',
  getPath(name) {
    if (name !== 'userData') throw new Error(`store 桩只支持 userData，收到 ${String(name)}`)
    return app.__userData
  }
}
