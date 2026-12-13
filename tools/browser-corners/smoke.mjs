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

    // applyMulti：非法句柄
    assert.throws(() => bridge.applyMulti('invalid', [], []), /句柄/)
    // 合法两个不相交矩形（上下两窗格），每矩形两张底图
    assert.equal(
      bridge.applyMulti(
        handle,
        [200, 84, 592, 254, 12, 200, 346, 592, 254, 12],
        [png, png, png, png]
      ),
      true
    )
    // 空数组：清除语义
    assert.equal(bridge.applyMulti(handle, [], []), true)
    // 全部半径 0：等价清除
    assert.equal(bridge.applyMulti(handle, [200, 84, 592, 508, 0], []), true)
    // 长度不是 5 的倍数
    assert.throws(() => bridge.applyMulti(handle, [200, 84, 592, 508], []))
    // NaN / 负数 / 超界
    assert.throws(() => bridge.applyMulti(handle, [NaN, 84, 592, 508, 12], [png, png]), /无效/)
    assert.throws(() => bridge.applyMulti(handle, [-1, 84, 592, 508, 12], [png, png]), /无效/)
    assert.throws(() => bridge.applyMulti(handle, [0, 0, 200000, 100, 12], [png, png]), /无效/)
    // 底图数量不符：一个半径>0 矩形需要两张，只给一张
    assert.throws(() => bridge.applyMulti(handle, [200, 84, 592, 508, 12], [png]), /缺少|无效/)
    // 坏图片
    assert.throws(
      () => bridge.applyMulti(handle, [200, 84, 592, 508, 12], [Buffer.from('invalid'), png]),
      /解码/
    )
    // 单矩形与旧 apply 等价：同参数两次调用都成功
    assert.equal(bridge.applyMulti(handle, [200, 84, 592, 508, 12], [png, png]), true)
    assert.equal(bridge.apply(handle, 200, 84, 592, 508, 12, png, png), true)
    assert.equal(bridge.applyMulti(handle, [], []), true)
    window.destroy()
    console.log('原生底角桥：加载、底图解码、有效/极小/多矩形、清除和非法参数通过')
    app.quit()
  })
  .catch((error) => {
    console.error(error)
    app.exit(1)
  })
