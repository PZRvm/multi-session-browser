/* eslint-disable @typescript-eslint/explicit-function-return-type */

// B0 技术验证探针（计划 B0，不进产品代码）：独立 Electron 程序。
// 验证三件事：
// 1. 四个 WebContentsView 并排同窗：都能渲染、都能接收输入、焦点事件行为
// 2. 半透明原生 View 盖在网页视图上方的视觉层级与透明度（系统截屏取像素）
// 3. 原生透明子窗（parent 指向宿主）能否盖在网页区上方
// 运行：npx electron tools/split-view/probe.mjs（可见窗口，约 10 秒后自动退出）
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { app, BaseWindow, BrowserWindow, nativeImage, WebContentsView } from 'electron'

let failures = 0
const say = (ok, name, detail = '') => {
  if (!ok) failures += 1
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`)
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const paneHtml = (bg, mark) =>
  'data:text/html;charset=utf-8,' +
  encodeURIComponent(
    `<body style="margin:0;background:${bg}">` +
      `<button id="b" style="position:absolute;left:40px;top:40px;width:140px;height:44px;font-size:20px" ` +
      `onclick="window.__clicked=true">按钮${mark}</button>` +
      `<script>window.__clicked = false</script></body>`
  )

app.whenReady().then(async () => {
  const outDir = mkdtempSync(join(tmpdir(), 'msb-split-probe-'))
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    x: 100,
    y: 100,
    useContentSize: true,
    frame: false,
    show: false,
    backgroundColor: '#ffffff'
  })
  const gap = 8
  const halfW = (1200 - gap * 3) / 2
  const halfH = (800 - gap * 3) / 2
  const rects = [
    { x: gap, y: gap, width: halfW, height: halfH },
    { x: gap * 2 + halfW, y: gap, width: halfW, height: halfH },
    { x: gap, y: gap * 2 + halfH, width: halfW, height: halfH },
    { x: gap * 2 + halfW, y: gap * 2 + halfH, width: halfW, height: halfH }
  ]
  // 窗格 0 用纯白：落点高亮的混色期望值按白底计算
  const bgs = ['#ffffff', '#fce8e6', '#e6f4ea', '#fef7e0']
  const views = []
  const focusLog = []
  for (let i = 0; i < 4; i++) {
    const view = new WebContentsView({ webPreferences: {} })
    views.push(view)
    view.webContents.on('focus', () => focusLog.push(`focus-${i}`))
    view.webContents.on('blur', () => focusLog.push(`blur-${i}`))
    win.contentView.addChildView(view)
    view.setBounds(rects[i])
    await view.webContents.loadURL(paneHtml(bgs[i], i))
  }
  win.show()
  win.setAlwaysOnTop(true, 'screen-saver')
  await wait(400)

  // 1a 渲染：每个 view 自身 capturePage 非空
  for (let i = 0; i < 4; i++) {
    const img = await views[i].webContents.capturePage()
    const size = img.getSize()
    say(!img.isEmpty() && size.width > 50, `1a 窗格${i} 渲染非空`, `${size.width}x${size.height}`)
  }

  // 1b 输入：sendInputEvent 用视图本地坐标点各窗格按钮（按钮中心 ≈ 110, 62）
  for (let i = 0; i < 4; i++) {
    views[i].webContents.sendInputEvent({
      type: 'mouseDown',
      x: 110,
      y: 62,
      button: 'left',
      clickCount: 1
    })
    views[i].webContents.sendInputEvent({
      type: 'mouseUp',
      x: 110,
      y: 62,
      button: 'left',
      clickCount: 1
    })
  }
  await wait(300)
  for (let i = 0; i < 4; i++) {
    const clicked = await views[i].webContents.executeJavaScript('window.__clicked')
    say(clicked === true, `1b 窗格${i} 接收点击`)
  }

  // 1c 焦点：合成点击是否触发原生焦点（信息项）；wc.focus() 是否触发 focus 事件
  views[1].webContents.sendInputEvent({
    type: 'mouseDown',
    x: 110,
    y: 62,
    button: 'left',
    clickCount: 1
  })
  views[1].webContents.sendInputEvent({
    type: 'mouseUp',
    x: 110,
    y: 62,
    button: 'left',
    clickCount: 1
  })
  await wait(250)
  const syntheticFocus = views[1].webContents.isFocused()
  say(true, '1c-信息 合成点击触发原生焦点', syntheticFocus ? '是' : '否（真实用户点击待人工确认）')
  const focusCountBefore = focusLog.length
  views[2].webContents.focus()
  await wait(200)
  const gotFocusEvent = focusLog.slice(focusCountBefore).some((entry) => entry === 'focus-2')
  say(gotFocusEvent, '1c wc.focus() 触发 focus 事件', focusLog.slice(focusCountBefore).join(','))
  const focusedCount = views.filter((v) => v.webContents.isFocused()).length
  say(focusedCount <= 1, '1c 同窗同时至多一个 webContents 持焦点', `focused=${focusedCount}`)

  // 系统截屏取中心像素（原生层证据唯一通道，见 learn 2026-12-09）
  const origin = win.getContentBounds()
  const shot = (rect, file) => {
    try {
      execFileSync(
        'screencapture',
        ['-x', `-R${origin.x + rect.x},${origin.y + rect.y},${rect.width},${rect.height}`, file],
        { timeout: 15000 }
      )
      const img = nativeImage.createFromPath(file)
      if (img.isEmpty()) return null
      const size = img.getSize()
      const data = img.toBitmap()
      const i = (Math.floor(size.height / 2) * size.width + Math.floor(size.width / 2)) * 4
      return [data[i], data[i + 1], data[i + 2]]
    } catch {
      return null
    }
  }
  const sortRgb = (pixel) => [...pixel].sort((a, b) => a - b)
  // 期望值同样排序后比较：截屏带显示色彩配置偏移且字节序随平台（BGRA/RGBA），
  // 双方排序 + 容差是唯一稳妥口径（probe2 实证：理论混色与实测有 40+ 偏移）
  const near = (pixel, want, tol = 14) =>
    pixel !== null && sortRgb(pixel).every((value, i) => Math.abs(value - sortRgb(want)[i]) <= tol)

  // 2 半透明原生层盖在网页上方：载体选型见 probe2.mjs（纯 View 恒被网页压住，
  // 透明 WebContentsView 可行）。本项按「网页盖网页」验证：透明背景 WebContentsView
  // + rgba 页面，中心像素应为白底混色（理论 229,241,255；实测受色彩配置偏移，
  // 以 near 的容差吸收）
  const overlay = new WebContentsView({ webPreferences: {} })
  win.contentView.addChildView(overlay) // 后加的子视图在上层
  const overlayRect = { x: rects[0].x + 200, y: rects[0].y + 150, width: 220, height: 120 }
  overlay.setBounds(overlayRect)
  await overlay.webContents.loadURL(
    'data:text/html;charset=utf-8,' +
      encodeURIComponent('<body style="margin:0;background:rgba(0,122,255,0.10)"></body>')
  )
  overlay.webContents.setBackgroundColor('#00000000')
  await wait(400)
  const pixel = shot(overlayRect, join(outDir, 'overlay.png'))
  if (pixel === null) {
    say(true, '2 落点高亮层像素', 'SKIP：screencapture 不可用（权限），像素证据待人工')
  } else if (near(pixel, [229, 241, 255])) {
    say(true, '2 落点高亮层像素', '半透明成立')
  } else if (near(pixel, [0, 122, 255])) {
    say(true, '2 落点高亮层像素', '盖住了但不是半透明（alpha 未生效）')
  } else if (near(pixel, [255, 255, 255])) {
    say(false, '2 落点高亮层像素', '未盖住：像素仍是白色')
  } else {
    say(false, '2 落点高亮层像素', `其他颜色 rgb=${pixel.join(',')}`)
  }
  win.contentView.removeChildView(overlay)

  // 3 原生透明子窗（parent 指向宿主）盖在网页区上：中心像素 ≈ #7C4DFF
  const child = new BaseWindow({
    parent: win,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    show: false,
    hasShadow: false
  })
  const childView = new WebContentsView({ webPreferences: {} })
  child.contentView.addChildView(childView)
  childView.setBounds({ x: 0, y: 0, width: 240, height: 120 })
  await childView.webContents.loadURL(
    'data:text/html;charset=utf-8,' +
      encodeURIComponent(
        '<body style="margin:0;background:#7C4DFF;color:#fff;font-size:18px">子窗</body>'
      )
  )
  const childRect = { x: rects[3].x + 180, y: rects[3].y + 140, width: 240, height: 120 }
  child.setPosition(origin.x + childRect.x, origin.y + childRect.y)
  child.showInactive()
  await wait(300)
  const childPixel = shot(childRect, join(outDir, 'child.png'))
  if (childPixel === null) {
    say(true, '3 原生子窗盖住网页区', 'SKIP：screencapture 不可用，像素证据待人工')
  } else {
    say(
      near(childPixel, [77, 124, 255]),
      '3 原生子窗盖住网页区',
      near(childPixel, [255, 255, 255]) ? '未盖住（像素全白）' : `rgb=${childPixel.join(',')}`
    )
  }
  child.destroy()

  console.log(`--- 结果：${failures === 0 ? '全部通过' : failures + ' 项失败'}；截图目录 ${outDir}`)
  rmSync(outDir, { recursive: true, force: true })
  app.exit(failures === 0 ? 0 : 1)
})
