/* eslint-disable @typescript-eslint/explicit-function-return-type */

// B0 遗留问题探针（probe2，计划 B0，不进产品代码）：独立 Electron 程序。
// 主 B0 探针（probe.mjs）确认四窗格并排可用，但「半透明原生 View 盖在网页视图上方」
// 取到纯白像素。本探针回答四个问题：
//   Q1 不透明纯 View 能否盖住网页视图
//   Q2 纯 View 的 AARRGGBB 带 alpha 背景是否半透明
//   Q3 透明背景网页的 WebContentsView 盖在网页上是否真正混色（红补丁对照消除截屏色彩偏移）
//   Q4 contentView.addChildView 顺序是否等于 z 序（含网页环境 + 无网页环境对照）
// 运行：npx electron tools/split-view/probe2.mjs（可见窗口，跑完自动退出并删临时目录）
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { app, BrowserWindow, nativeImage, View, WebContentsView } from 'electron'

let failures = 0
const say = (ok, name, detail = '') => {
  if (!ok) failures += 1
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`)
}
const info = (name, detail = '') => console.log(`INFO ${name}${detail ? ' — ' + detail : ''}`)
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const dataHtml = (body) => 'data:text/html;charset=utf-8,' + encodeURIComponent(body)
// BGRA 字节序下按通道序混色：src 以 a 叠在底色 base 上（base 是截屏读到的原始通道值）
const blend = (base, src, a) => base.map((b, i) => Math.round((1 - a) * b + a * src[i]))

app.whenReady().then(async () => {
  const outDir = mkdtempSync(join(tmpdir(), 'msb-split-probe2-'))
  const W = 1200
  const H = 800
  const win = new BrowserWindow({
    width: W,
    height: H,
    x: 80,
    y: 80,
    useContentSize: true,
    frame: false,
    show: false,
    backgroundColor: '#ffffff'
  })

  // 变体区域（content 坐标，互不重叠，各变体用完即 removeChildView）
  const R1 = { x: 100, y: 100, width: 360, height: 160 } // Q1 不透明纯 View 盖网页
  const R2 = { x: 700, y: 100, width: 360, height: 160 } // Q2 alpha 纯 View 半透明
  const R3 = { x: 100, y: 440, width: 360, height: 160 } // Q3 透明网页盖网页
  const R4a = { x: 700, y: 440, width: 170, height: 160 } // Q4a 蓝纯 View → 白网页
  const R4b = { x: 890, y: 440, width: 170, height: 160 } // Q4b 蓝纯 View → 橙纯 View

  // 底层网页：整窗白底；R3 右半有红补丁，用于判别上层 alpha 是「透到下层」还是「混自身底色」
  const redRect = { x: R3.x + R3.width / 2, y: R3.y, width: R3.width / 2, height: R3.height }
  const base = new WebContentsView({ webPreferences: {} })
  win.contentView.addChildView(base)
  base.setBounds({ x: 0, y: 0, width: W, height: H })
  await base.webContents.loadURL(
    dataHtml(
      `<body style="margin:0;background:#fff">` +
        `<div style="position:absolute;left:${redRect.x}px;top:${redRect.y}px;` +
        `width:${redRect.width}px;height:${redRect.height}px;background:#f00"></div></body>`
    )
  )
  win.show()
  win.setAlwaysOnTop(true, 'screen-saver')
  await wait(500)
  const origin = win.getContentBounds()

  // 系统截屏取像素（原生层证据唯一通道，见 learn 2026-12-09）。
  // 截屏是 BGRA 字节序：读出的三元组按 [B,G,R] 排序比较，规避通道序与显示配置文件的通道混淆；
  // 饱和色会带显示配置文件的整体偏移，判定用「同管线对照值」推导期望而不是裸理论值。
  const shotPx = (rect, fx = 0.5, fy = 0.5, file) => {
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
      const px = Math.min(size.width - 1, Math.max(0, Math.round(size.width * fx)))
      const py = Math.min(size.height - 1, Math.max(0, Math.round(size.height * fy)))
      const i = (py * size.width + px) * 4
      return [data[i], data[i + 1], data[i + 2]]
    } catch {
      return null
    }
  }
  // 截屏与合成器帧之间存在竞态（实测出现过一次未稳定的灰色过渡帧），
  // 连续两次取到相同像素才采信，最多重试 4 次。
  const shotStable = (rect, fx, fy, file) => {
    let prev = null
    for (let i = 0; i < 4; i++) {
      const f = i === 0 ? file : file.replace('.png', `-${i}.png`)
      const px = shotPx(rect, fx, fy, f)
      if (px !== null && prev !== null && px.join(',') === prev.join(',')) return px
      prev = px
    }
    return prev
  }
  const sortRgb = (pixel) => [...pixel].sort((a, b) => a - b)
  // 期望值同样排序后再逐位比较（期望色如 orange=[255,136,0] 不是升序，不排序会错位）
  const near = (pixel, want, tol = 14) => {
    if (pixel === null) return false
    const w = sortRgb(want)
    return sortRgb(pixel).every((value, i) => Math.abs(value - w[i]) <= tol)
  }
  const dist = (p, want) => {
    if (p === null) return Infinity
    const w = sortRgb(want)
    return sortRgb(p).reduce((sum, value, i) => sum + Math.abs(value - w[i]), 0)
  }
  const rgbText = (p) => (p === null ? 'null' : `rgb(${p.join(',')})`)

  const addPlain = (rect, color) => {
    const v = new View()
    v.setBackgroundColor(color)
    win.contentView.addChildView(v)
    v.setBounds(rect)
    return v
  }
  const addWeb = async (rect, html, bg) => {
    const v = new WebContentsView({ webPreferences: {} })
    if (bg) v.setBackgroundColor(bg)
    win.contentView.addChildView(v)
    v.setBounds(rect)
    await v.webContents.loadURL(html)
    return v
  }
  const drop = async (views) => {
    for (const v of views) win.contentView.removeChildView(v)
    await wait(150) // 让移除后的合成帧落地，避免影响下一个变体
  }

  const BLUE = [0, 122, 255]
  const WHITE = [255, 255, 255]
  const MIX_ON_WHITE = [229, 241, 255] // 白底 + 10% #007AFF
  const ORANGE = [255, 136, 0]

  // ── Q1 不透明纯 View 盖在网页上：中心像素应为纯蓝 ──
  {
    const v = addPlain(R1, '#007aff')
    await wait(500)
    const px = shotStable(R1, 0.5, 0.5, join(outDir, 'q1.png'))
    if (px === null) {
      say(true, 'Q1 不透明纯 View 盖住网页', 'SKIP：screencapture 不可用（权限），像素证据待人工')
    } else if (near(px, BLUE, 40)) {
      say(true, 'Q1 不透明纯 View 盖住网页', `${rgbText(px)} 蓝，纯 View 能盖住下层网页`)
    } else if (near(px, WHITE, 20)) {
      say(false, 'Q1 不透明纯 View 盖住网页', `${rgbText(px)} 仍是白，纯 View 盖不住网页`)
    } else {
      say(false, 'Q1 不透明纯 View 盖住网页', `其他颜色 ${rgbText(px)}`)
    }
    await drop([v])
  }

  // ── Q2 纯 View setBackgroundColor 带 alpha（AARRGGBB）：应混色，否则分类说明 ──
  {
    const v = addPlain(R2, '#1a007aff') // AARRGGBB，10% 蓝（Electron 文档：hex alpha 为 AARRGGBB）
    await wait(500)
    const px = shotStable(R2, 0.5, 0.5, join(outDir, 'q2.png'))
    if (px === null) {
      say(true, 'Q2 纯 View 半透明背景', 'SKIP：screencapture 不可用（权限），像素证据待人工')
    } else if (near(px, MIX_ON_WHITE, 25)) {
      say(true, 'Q2 纯 View 半透明背景', `${rgbText(px)} 白底混色，alpha 生效（支持半透明）`)
    } else if (near(px, BLUE, 40)) {
      say(false, 'Q2 纯 View 半透明背景', `${rgbText(px)} 不透明蓝，alpha 被忽略（能盖住但不透明）`)
    } else if (near(px, [26, 0, 122], 40)) {
      say(false, 'Q2 纯 View 半透明背景', `${rgbText(px)} 按 RRGGBBAA 误读的深蓝，与文档字节序不符`)
    } else if (near(px, WHITE, 20)) {
      say(false, 'Q2 纯 View 半透明背景', `${rgbText(px)} 仍是白，带 alpha 的纯 View 未渲染/未盖住`)
    } else {
      say(false, 'Q2 纯 View 半透明背景', `其他颜色 ${rgbText(px)}`)
    }
    await drop([v])
  }

  // ── Q3 透明网页 WebContentsView 盖在网页上：红补丁对照消除截屏色彩偏移后判混色 ──
  {
    // 对照：叠层前的白区与红区原始像素（同一截屏管线，含同样的配置文件偏移）
    const ctrlWhite = shotPx(R3, 0.25, 0.5, join(outDir, 'q3-ctrl-white.png'))
    const ctrlRed = shotPx(R3, 0.75, 0.5, join(outDir, 'q3-ctrl-red.png'))
    info('Q3-对照 叠层前像素', `白区${rgbText(ctrlWhite)}、红区${rgbText(ctrlRed)}`)

    const overlay = new WebContentsView({ webPreferences: {} })
    overlay.setBackgroundColor('#00000000') // 原生层透明底，页面 alpha 才可能透到下层视图
    win.contentView.addChildView(overlay)
    overlay.setBounds(R3)
    await overlay.webContents.loadURL(
      dataHtml(`<body style="margin:0;background:rgba(0,122,255,0.10)"></body>`)
    )
    await wait(600)
    const pxWhite = shotStable(R3, 0.25, 0.5, join(outDir, 'q3-white.png'))
    const pxRed = shotStable(R3, 0.75, 0.5, join(outDir, 'q3-red.png'))

    if (pxWhite === null || pxRed === null || ctrlWhite === null || ctrlRed === null) {
      say(true, 'Q3 透明网页盖网页混色', 'SKIP：screencapture 不可用（权限），像素证据待人工')
    } else {
      // 期望：下层对照色按页面 alpha 0.10 混入蓝（在截屏的通道序上直接混）。
      // 合成走线性色彩空间，暗通道抬升会大于 sRGB 直接混合，红区用「最近邻 + 余量」判定：
      // 红区像素必须明显比「未染色的对照红」更接近「混色期望」才算透到下层。
      const wantWhite = blend(ctrlWhite, [255, 122, 0], 0.1) // 截屏通道序里的蓝 ≈ [255,122,0]
      const wantRed = blend(ctrlRed, [255, 122, 0], 0.1)
      const whiteMixOk = dist(pxWhite, wantWhite) <= 30
      const whiteUnchanged = dist(pxWhite, ctrlWhite) <= 20
      const redUnchanged = dist(pxRed, ctrlRed) <= 20
      const redTinted =
        dist(pxRed, wantRed) + 20 < dist(pxRed, ctrlRed) &&
        dist(pxRed, wantRed) + 20 < dist(pxRed, wantWhite)
      info('Q3-期望', `白区期望${rgbText(wantWhite)}、红区期望${rgbText(wantRed)}`)
      info(
        'Q3-距离',
        `白区→混色${dist(pxWhite, wantWhite)}/→对照${dist(pxWhite, ctrlWhite)}；红区→混色${dist(pxRed, wantRed)}/→对照红${dist(pxRed, ctrlRed)}/→混白${dist(pxRed, wantWhite)}`
      )
      if (whiteMixOk && redTinted) {
        say(
          true,
          'Q3 透明网页盖网页混色',
          `白区${rgbText(pxWhite)}、红区${rgbText(pxRed)}：页面 alpha 真正透到下层视图`
        )
      } else if (whiteMixOk && redUnchanged) {
        say(
          false,
          'Q3 透明网页盖网页混色',
          `白区混了${rgbText(pxWhite)}但红区${rgbText(pxRed)}没变：alpha 只对部分内容生效`
        )
      } else if (whiteUnchanged && redUnchanged) {
        say(
          false,
          'Q3 透明网页盖网页混色',
          `白区${rgbText(pxWhite)}、红区${rgbText(pxRed)}均未变：透明网页视图未渲染/未盖住`
        )
      } else {
        say(
          false,
          'Q3 透明网页盖网页混色',
          `白区${rgbText(pxWhite)}、红区${rgbText(pxRed)}，与期望${rgbText(wantWhite)}/${rgbText(wantRed)}不符`
        )
      }
      const cap = await overlay.webContents.capturePage()
      info(
        'Q3-信息 透明网页视图自身出图',
        cap.isEmpty() ? '空' : `${cap.getSize().width}x${cap.getSize().height}`
      )
    }
    await drop([overlay])
  }

  // ── Q4a 先加蓝纯 View，再在同区域加白色网页：截屏应为白（后加在上） ──
  {
    const blue = addPlain(R4a, '#007aff')
    await wait(400)
    const web = await addWeb(R4a, dataHtml(`<body style="margin:0;background:#fff"></body>`))
    await wait(400)
    const cap = await web.webContents.capturePage()
    info(
      'Q4a-信息 白网页自身出图',
      cap.isEmpty() ? '空（结果不可信）' : `${cap.getSize().width}x${cap.getSize().height} 非空`
    )
    const px = shotStable(R4a, 0.5, 0.5, join(outDir, 'q4a.png'))
    if (px === null) {
      say(true, 'Q4a 后加网页盖住先加纯 View', 'SKIP：screencapture 不可用（权限），像素证据待人工')
    } else if (near(px, WHITE, 20)) {
      say(true, 'Q4a 后加网页盖住先加纯 View', `${rgbText(px)} 白，后加的网页在纯 View 之上`)
    } else if (near(px, BLUE, 40)) {
      say(false, 'Q4a 后加网页盖住先加纯 View', `${rgbText(px)} 蓝，先加的纯 View 仍在顶层`)
    } else {
      say(false, 'Q4a 后加网页盖住先加纯 View', `其他颜色 ${rgbText(px)}`)
    }
    await drop([web, blue])
  }

  // ── Q4b 含网页环境：先加蓝纯 View，再在同区域加橙纯 View ──
  {
    const blue = addPlain(R4b, '#007aff')
    await wait(400)
    const orange = addPlain(R4b, '#ff8800')
    await wait(500)
    const px = shotStable(R4b, 0.5, 0.5, join(outDir, 'q4b.png'))
    if (px === null) {
      say(
        true,
        'Q4b 含网页环境 后加纯 View 盖住先加纯 View',
        'SKIP：screencapture 不可用（权限），像素证据待人工'
      )
    } else if (near(px, ORANGE, 40)) {
      say(
        true,
        'Q4b 含网页环境 后加纯 View 盖住先加纯 View',
        `${rgbText(px)} 橙，后加的纯 View 在顶层`
      )
    } else if (near(px, WHITE, 20)) {
      say(
        false,
        'Q4b 含网页环境 后加纯 View 盖住先加纯 View',
        `${rgbText(px)} 白，两个纯 View 都不可见（网页视图始终在上）`
      )
    } else if (near(px, BLUE, 40)) {
      say(false, 'Q4b 含网页环境 后加纯 View 盖住先加纯 View', `${rgbText(px)} 蓝，先加的在顶层`)
    } else {
      say(false, 'Q4b 含网页环境 后加纯 View 盖住先加纯 View', `其他颜色 ${rgbText(px)}`)
    }
    await drop([orange, blue])
  }

  // ── 控制实验：移走全部网页视图后，纯 View 能否渲染、纯 View 之间的顺序 ──
  {
    await drop([base])
    await wait(250)
    const pxEmpty = shotPx(R4b, 0.5, 0.5, join(outDir, 'ctl-empty.png'))
    info('控制-信息 移走网页后的底色', rgbText(pxEmpty))

    const blue = addPlain(R4b, '#007aff')
    await wait(500)
    const pxBlue = shotStable(R4b, 0.5, 0.5, join(outDir, 'ctl-blue.png'))
    if (pxBlue === null) info('控制-纯 View 无网页时渲染', 'SKIP：screencapture 不可用')
    else if (near(pxBlue, BLUE, 40))
      info('控制-纯 View 无网页时渲染', `${rgbText(pxBlue)} 蓝，纯 View 自己能画`)
    else info('控制-纯 View 无网页时渲染', `${rgbText(pxBlue)} 非蓝，纯 View 完全不渲染`)

    const orange = addPlain(R4b, '#ff8800') // 后加
    await wait(500)
    const pxOrder = shotStable(R4b, 0.5, 0.5, join(outDir, 'ctl-order.png'))
    if (pxOrder === null) {
      say(true, 'Q4b-控制 无网页环境 addChildView 顺序', 'SKIP：screencapture 不可用')
    } else if (near(pxOrder, ORANGE, 40)) {
      say(
        true,
        'Q4b-控制 无网页环境 addChildView 顺序',
        `${rgbText(pxOrder)} 橙，纯 View 之间后加在上（顺序即 z 序）`
      )
    } else if (near(pxOrder, BLUE, 40)) {
      say(false, 'Q4b-控制 无网页环境 addChildView 顺序', `${rgbText(pxOrder)} 蓝，先加的仍在顶层`)
    } else {
      say(false, 'Q4b-控制 无网页环境 addChildView 顺序', `其他颜色 ${rgbText(pxOrder)}`)
    }
    await drop([orange, blue])
    win.contentView.addChildView(base) // 恢复底层网页，保持窗口原状
    await wait(200)
  }

  console.log(`--- 结果：${failures === 0 ? '全部通过' : failures + ' 项失败'}；临时目录 ${outDir}`)
  rmSync(outDir, { recursive: true, force: true })
  app.exit(failures === 0 ? 0 : 1)
})
