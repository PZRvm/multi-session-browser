// 用 Electron GUI 主进程验证原生桥；不依赖网页、用户数据或操作系统输入驱动。
import assert from 'node:assert/strict'
import path from 'node:path'
import os from 'node:os'
import { createRequire } from 'node:module'
import { app, BrowserWindow, nativeImage } from 'electron'
const bridge = createRequire(import.meta.url)(
  process.env.MSB_CORNER_BRIDGE || '../../resources/native/browser-corners.node'
)
app.setPath('userData', path.join(os.tmpdir(), `msb-corner-smoke-${process.pid}`))
app
  .whenReady()
  .then(() => {
    const window = new BrowserWindow({ show: false, width: 800, height: 600 })
    const handle = window.getNativeWindowHandle()
    const png = nativeImage.createFromBitmap(Buffer.alloc(4), { width: 1, height: 1 }).toPNG()
    assert.throws(() => bridge.apply('invalid', 0, 0, 100, 100, 12), /句柄/)
    assert.throws(() => bridge.apply(handle, 0, 0, 100, 100, NaN), /无效/)
    assert.throws(() => bridge.apply(handle, -1, 0, 100, 100, 12), /无效/)
    assert.throws(() => bridge.apply(handle, 200, 84, 592, 508, 12), /缺少/)
    assert.throws(
      () => bridge.apply(handle, 200, 84, 592, 508, 12, Buffer.from('invalid'), png),
      /解码/
    )
    assert.equal(bridge.apply(handle, 200, 84, 592, 508, 12, png, png), true)
    assert.equal(bridge.apply(handle, 200, 84, 1, 1, 12, png, png), true)
    assert.equal(bridge.apply(handle, 0, 0, 0, 0, 0), true)
    window.destroy()
    console.log('原生底角桥：加载、底图解码、有效/极小矩形、清除和非法参数通过')
    app.quit()
  })
  .catch((error) => {
    console.error(error)
    app.exit(1)
  })
