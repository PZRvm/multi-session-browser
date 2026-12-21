#!/usr/bin/env node
/* eslint @typescript-eslint/explicit-function-return-type: off -- 录制工具脚本，非 src/ 产品代码 */
// README 操作演示 GIF 的录制脚本：在隔离数据目录里启动应用，用 CDP 驱动界面走完
// 「新建并重命名会话 → 打开同一网址 → 登录第二个账号 → 来回切换会话」，由常驻的
// capture.py 逐帧抓取真实窗口（含原生窗口框与红绿灯），再由 assemble.py 合成指针并
// 组装 GIF。
//
// 用法（仓库根执行，需要 Python 3 与 Pillow）：
//   node tools/readme-demo/record.mjs [--langs zh-CN,zh-TW,en-US] [--out .github/assets]
//        [--frames <目录>] [--attach <CDP 端口>] [--dry-run]
//
// - 每种界面语言各起一个全新的应用实例：会话默认名的序号在主进程里单调递增，只有新实例
//   才会从 1 起，成片里新建的会话才叫「会话 2」（--attach 附着已有实例时序号不重置）。
// - 录制每遍时窗口置前并保持活动（红绿灯点亮），约 20 秒，三种语言连着录完再把前台
//   交还给录制前的应用。
// - --dry-run 只走一遍驱动流程：不抓帧、不组装、不置前，窗口可以藏着，用于排查流程。
// - 脚本不移动系统指针，画面里的指针是 assemble.py 合成的。
// - 只支持 1x 显示器：窗口所在屏幕的 devicePixelRatio 不是 1 时直接退出。
import { execFileSync, spawn } from 'node:child_process'
import { closeSync, mkdirSync, mkdtempSync, openSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'
import { startDemoSite } from './demo-site.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const ALL_LANGS = ['zh-CN', 'zh-TW', 'en-US']
const OUTPUT_NAME = {
  'zh-CN': 'session-switching.gif',
  'zh-TW': 'session-switching.zh-TW.gif',
  'en-US': 'session-switching.en-US.gif'
}
// 成片窗口尺寸：宽沿用 2026-12-01 的演示，高取主窗最小高度
const WINDOW = { width: 1120, height: 680 }
// 节奏沿用首版演示：指针移动 8 帧×50ms，到位、点击、再点击各 70ms，随后停顿
const GLIDE = { frames: 8, ms: 50 }
const TAIL_MS = 70
const TYPE_MS = 50
const HOLDS = [1550, 1050, 950, 1000, 1250, 1530, 1550, 1800]
// 逐帧核对的依据：窗口是活动窗口时关闭钮（红绿灯左起第一颗）点亮——点亮时是柔和的红
// （实测约 230,116,100），未点亮是灰色，按红绿分量差区分；会话网页层出了帧时，网页区
// 左下方是演示站的页面底色（登录后的审批台是白底，登录页是浅灰画布，见 demo-site.mjs）
const CLOSE_BUTTON = [20, 20]
const PAGE_BG_DASH = [255, 255, 255]
const PAGE_BG_GUEST = [245, 245, 247]
const PAGE_BG_TOLERANCE = 12
const isCloseButtonLit = ([red, green]) => red > 150 && red - green > 60

const USAGE =
  '用法：node tools/readme-demo/record.mjs [--langs zh-CN,zh-TW,en-US] [--out .github/assets] [--frames <目录>] [--attach <CDP 端口>] [--dry-run]'

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const run = (command, args, options = {}) =>
  execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...options })
const osascript = (script) => run('osascript', ['-e', script]).trim()
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

// 在页面里取录制要点的几何信息（CSS 像素，相对窗口左上角）
const GEOMETRY = `(() => {
  const rect = (element) => {
    if (!element) return null
    const box = element.getBoundingClientRect()
    return { x: box.left, y: box.top, width: box.width, height: box.height, cx: box.left + box.width / 2, cy: box.top + box.height / 2 }
  }
  return {
    dpr: window.devicePixelRatio,
    sx: window.screenX,
    sy: window.screenY,
    rows: [...document.querySelectorAll('.session-row')].map((row) => ({
      row: rect(row),
      name: rect(row.querySelector('.session-name')),
      selected: row.classList.contains('selected')
    })),
    newSession: rect(document.querySelector('.sb-foot button.ghost:not(.icon)')),
    omnibox: rect(document.querySelector('.chrome-omnibox')),
    rename: rect(document.querySelector('.session-rename')),
    body: rect(document.querySelector('.chrome-body'))
  }
})()`
const rectOf = (selector) =>
  `(() => { const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { cx: box.left + box.width / 2, cy: box.top + box.height / 2 } })()`
const RAF_TWICE = `new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))`
// 渲染层 store 一律经 store 动作调用（与界面同一条路），不直调变更类 IPC
const storeModule = (name) => `import('/src/stores/${name}.ts')`
const setLanguage = (lang) =>
  `(async () => { const store = (await ${storeModule('i18n')}).useI18nStore; await store.getState().setLanguage(${JSON.stringify(lang)}); return store.getState().language })()`
const setLightAppearance = `(async () => { await (await ${storeModule('appearance')}).useAppearanceStore.getState().setMode('light') })()`
const sessionIds = `(async () => (await ${storeModule('sessions')}).useSessionsStore.getState().sessions.map((session) => session.id))()`
const deleteSessions = (ids) =>
  `(async () => (await ${storeModule('sessions')}).useSessionsStore.getState().deleteSessions(${JSON.stringify(ids)}))()`
const activeSessionName = `(async () => { const { sessions, activeId } = (await ${storeModule('sessions')}).useSessionsStore.getState(); return sessions.find((session) => session.id === activeId)?.name ?? null })()`

const KEY_ENTER = {
  key: 'Enter',
  code: 'Enter',
  windowsVirtualKeyCode: 13,
  nativeVirtualKeyCode: 36
}
// ⌘A：全选经 commands 下发，不依赖平台按键映射
const KEY_SELECT_ALL = { key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 4 }

// 列出某个进程在屏幕上的普通层窗口（取 CGWindowID 供 capture.py 抓取）
const WINDOW_LIST_JS = `ObjC.import('CoreGraphics')
ObjC.import('Foundation')
function run(argv) {
  const pid = parseInt(argv[0], 10)
  const windows = ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo($.kCGWindowListOptionAll, $.kCGNullWindowID)))
  return JSON.stringify(windows.filter((item) => item.kCGWindowOwnerPID === pid && item.kCGWindowLayer === 0 && item.kCGWindowIsOnscreen === true).map((item) => ({ id: item.kCGWindowNumber, width: item.kCGWindowBounds.Width, height: item.kCGWindowBounds.Height })))
}
`

async function dial(url) {
  const socket = new WebSocket(url)
  await new Promise((done, reject) => {
    socket.onopen = done
    socket.onerror = () => reject(new Error(`CDP 连接失败：${url}`))
  })
  socket.onerror = () => {}
  let seq = 0
  const pending = new Map()
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data)
    const waiter = pending.get(message.id)
    if (!waiter) return
    pending.delete(message.id)
    if (message.error) waiter.reject(new Error(`${waiter.method}：${message.error.message}`))
    else waiter.resolve(message.result)
  }
  socket.onclose = () => {
    for (const waiter of pending.values()) waiter.reject(new Error('CDP 连接已关闭'))
    pending.clear()
  }
  const send = (method, params = {}) =>
    new Promise((done, reject) => {
      const id = ++seq
      pending.set(id, { resolve: done, reject, method })
      socket.send(JSON.stringify({ id, method, params }))
    })
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    })
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
    }
    return result.value
  }
  return { send, evaluate, close: () => socket.close() }
}

function parseArgs(argv) {
  const options = {
    langs: [...ALL_LANGS],
    out: '.github/assets',
    frames: '',
    attach: 0,
    dryRun: false
  }
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    const value = () => {
      const next = argv[index + 1]
      if (next === undefined) throw new Error(`${arg} 缺少参数值\n${USAGE}`)
      index++
      return next
    }
    if (arg === '--langs') options.langs = value().split(',')
    else if (arg === '--out') options.out = value()
    else if (arg === '--frames') options.frames = value()
    else if (arg === '--attach') options.attach = Number(value())
    else if (arg === '--dry-run') options.dryRun = true
    else throw new Error(`未知参数：${arg}\n${USAGE}`)
  }
  for (const lang of options.langs) {
    if (!ALL_LANGS.includes(lang))
      throw new Error(`不支持的语言：${lang}（可选 ${ALL_LANGS.join(', ')}）`)
  }
  return options
}

// 应用退出后所有等待立即失败（比如录制途中窗口被关掉）
let aborted = () => false

async function waitFor(probe, label, { timeout = 10000, interval = 100 } = {}) {
  const deadline = Date.now() + timeout
  for (;;) {
    if (aborted()) throw new Error(`应用已退出，中止：${label}`)
    const value = await probe().catch(() => undefined)
    if (value) return value
    if (Date.now() > deadline) throw new Error(`等待超时：${label}`)
    await sleep(interval)
  }
}

const freePort = () =>
  new Promise((done, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => done(port))
    })
  })

const listTargets = async (port) => (await fetch(`http://127.0.0.1:${port}/json`)).json()
// 主窗壳层页面：开发服务器地址、无 role 参数；子窗带 role，会话网页不是开发服务器地址
const isShell = (target) =>
  target.type === 'page' && !/[?&]role=/.test(target.url) && /[?&]lang=/.test(target.url)

// 启动常驻的窗口抓取助手 capture.py：逐帧请求走标准输入输出，每帧 20–40 毫秒
function startCaptureHelper() {
  const child = spawn('python3', ['-W', 'ignore', join(here, 'capture.py')], {
    stdio: ['pipe', 'pipe', 'inherit']
  })
  const queue = []
  child.on('exit', (code) => {
    for (const waiter of queue.splice(0)) {
      waiter.reject(new Error(`抓取助手已退出（代码 ${code}）`))
    }
  })
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    queue.shift()?.resolve(JSON.parse(line))
  })
  return {
    capture(windowId, file, probes) {
      return new Promise((done, reject) => {
        queue.push({ resolve: done, reject })
        child.stdin.write(`${JSON.stringify({ windowId, file, probes })}\n`)
      })
    },
    close: () => child.stdin.end()
  }
}

// 带网页的停顿帧核对网页层确实出了帧：取网页区左下方一处页面底色
const pagePoint = (ctx) => {
  const body = ctx.geometry.body
  return [Math.round(body.x + 40), Math.round(body.y + body.height - 40)]
}

// 抓一帧并当场核对：窗口必须是活动窗口（关闭钮点亮）；带网页的帧，网页层必须出了帧
async function captureWindow(ctx, file, entry) {
  const probes = [CLOSE_BUTTON]
  if (entry.pagePoint) probes.push(entry.pagePoint)
  const started = Date.now()
  const result = await ctx.capturer.capture(ctx.app.windowId, file, probes)
  const at = `（第 ${entry.index} 帧：${entry.label}）`
  if (result.error) throw new Error(`窗口抓取失败：${result.error}${at}`)
  if (result.width !== WINDOW.width || result.height !== WINDOW.height) {
    throw new Error(
      `抓到的窗口是 ${result.width}x${result.height}，应为 ${WINDOW.width}x${WINDOW.height}${at}`
    )
  }
  const [closeButton, page] = result.pixels
  if (!isCloseButtonLit(closeButton)) {
    throw new Error(`关闭钮未点亮 ${closeButton}，窗口不是活动窗口${at}`)
  }
  if (
    entry.pagePoint &&
    !page
      .slice(0, 3)
      .every(
        (channel, index) =>
          Math.abs(channel - (entry.pageBg ?? PAGE_BG_DASH)[index]) <= PAGE_BG_TOLERANCE
      )
  ) {
    throw new Error(`网页区 ${entry.pagePoint} 处颜色 ${page}，不是演示站底色，网页层没出帧${at}`)
  }
  // 单帧超过 3 秒多半是屏幕锁定了，不必让后面每帧都干等
  if (Date.now() - started > 3000) throw new Error(`单帧抓取超过 3 秒，屏幕可能已锁定${at}`)
}

// 真实操作里在页面上点击后键盘焦点会移到网页，地址栏随之失焦；CDP 合成的点击不改变
// 原生焦点，所以在这些位置手动让地址栏失焦，画面才与真实操作一致（也避免光标闪烁
// 让帧与帧之间不确定）
async function releaseOmniboxFocus(ctx) {
  await ctx.shell.evaluate(
    `document.activeElement instanceof HTMLElement && document.activeElement.blur()`
  )
}

// 逐帧录制器：frame 抓一帧，glide 录一段指针滑动加点击，type 录一段输入
function createRecorder(ctx, lang) {
  const dir = join(ctx.framesRoot, lang)
  mkdirSync(join(dir, 'raw'), { recursive: true })
  const frames = []
  const settle = async () => {
    await Promise.race([ctx.shell.evaluate(RAF_TWICE).catch(() => undefined), sleep(80)])
    await sleep(40)
  }
  // 抓一帧：按需先移动指针或输入文字，等界面稳定后抓取窗口，记下指针位置与时长
  const frame = async ({
    x = ctx.pointer.x,
    y = ctx.pointer.y,
    duration,
    ring = false,
    text,
    page = false,
    pageBg = PAGE_BG_DASH,
    label
  }) => {
    if (text !== undefined) await ctx.input.insertText(text)
    else if (!ring) await ctx.input.movePointer(x, y)
    await settle()
    const index = frames.length
    const entry = { index, x, y, duration, label }
    if (ring) entry.ring = true
    if (page) {
      entry.pagePoint = pagePoint(ctx)
      entry.pageBg = pageBg
    }
    frames.push(entry)
    if (!ctx.options.dryRun) {
      await captureWindow(ctx, join(dir, 'raw', `f${String(index).padStart(3, '0')}.png`), entry)
    }
  }
  // 指针从当前位置滑到目标：8 帧滑动 + 1 帧到位，执行动作（点击）后再留两帧点击环
  const glide = async (x, y, action, label) => {
    const from = { ...ctx.pointer }
    for (let step = 1; step <= GLIDE.frames; step++) {
      const t = easeInOut(step / GLIDE.frames)
      await frame({
        x: from.x + (x - from.x) * t,
        y: from.y + (y - from.y) * t,
        duration: GLIDE.ms,
        label
      })
    }
    await frame({ x, y, duration: TAIL_MS, label: `${label}（到位）` })
    await action()
    await frame({ x, y, duration: TAIL_MS, ring: true, label: `${label}（点击）` })
    await frame({ x, y, duration: TAIL_MS, ring: true, label: `${label}（点击）` })
  }
  // 分几帧把文字敲进当前聚焦的输入框
  const type = async (text, chunkSize, label) => {
    for (let offset = 0; offset < text.length; offset += chunkSize) {
      await frame({ text: text.slice(offset, offset + chunkSize), duration: TYPE_MS, label })
    }
  }
  return { frames, dir, frame, glide, type }
}

async function refreshGeometry(ctx) {
  ctx.geometry = await ctx.shell.evaluate(GEOMETRY)
  return ctx.geometry
}

// 指针落在会话网页上时事件发给该网页的会话（坐标换算到网页自己的视口），其余发给壳层
function route(ctx, x, y) {
  const view = ctx.activeView
  const body = ctx.geometry.body
  if (view && x >= body.x && x <= body.x + body.width && y >= body.y && y <= body.y + body.height) {
    return { session: view.session, x: x - view.offset.x, y: y - view.offset.y }
  }
  return { session: ctx.shell, x, y }
}

function createInput(ctx) {
  const mouse = async (target, type, extra = {}) => {
    const params = { type, x: Math.round(target.x), y: Math.round(target.y), ...extra }
    try {
      await target.session.send('Input.dispatchMouseEvent', params)
    } catch (error) {
      throw new Error(`${error.message}（参数 ${JSON.stringify(params)}）`)
    }
  }
  const movePointer = async (x, y) => {
    ctx.pointer = { x, y }
    await mouse(route(ctx, x, y), 'mouseMoved')
  }
  return {
    movePointer,
    // count 为 2 时是双击
    async click(x, y, count = 1) {
      await movePointer(x, y)
      const target = route(ctx, x, y)
      for (let press = 1; press <= count; press++) {
        await mouse(target, 'mousePressed', { button: 'left', buttons: 1, clickCount: press })
        await mouse(target, 'mouseReleased', { button: 'left', buttons: 0, clickCount: press })
      }
    },
    async pressKey(definition, extra = {}) {
      await ctx.shell.send('Input.dispatchKeyEvent', {
        type: 'rawKeyDown',
        ...definition,
        ...extra
      })
      await ctx.shell.send('Input.dispatchKeyEvent', { type: 'keyUp', ...definition })
    },
    async insertText(text) {
      await ctx.shell.send('Input.insertText', { text })
    }
  }
}

const rowPoint = (row) => ({ x: row.row.x + row.row.width * 0.55, y: row.row.cy })
const namePoint = (row) => ({
  x: row.name.x + Math.min(row.name.width / 2, 26),
  y: row.name.cy
})
const omniboxPoint = (geometry) => ({
  x: geometry.omnibox.x + geometry.omnibox.width * 0.3,
  y: geometry.omnibox.cy
})

// 等一个新的会话网页打开演示站（不在 known 里的目标），返回它的 CDP 会话
async function waitDemoView(ctx, known) {
  const target = await waitFor(
    async () =>
      (await listTargets(ctx.cdpPort).catch(() => [])).find(
        (item) => item.type === 'page' && item.url.startsWith(ctx.demoUrl) && !known.has(item.id)
      ),
    '演示页出现'
  )
  const session = await dial(target.webSocketDebuggerUrl)
  await waitFor(
    () =>
      session.evaluate(`document.readyState === 'complete' && !!document.querySelector('.wren')`),
    '演示页加载完成'
  )
  return { session, id: target.id, offset: { x: 0, y: 0 } }
}

// 会话网页铺满壳层的 .chrome-body。网页里 window.screenX/Y 报的是窗口原点而不是网页
// 视口的位置，所以偏移取宿主矩形的左上角；尺寸对不上说明布局没落定，直接报错
async function refreshViewOffset(ctx, view) {
  const viewport = await view.session.evaluate('({ width: innerWidth, height: innerHeight })')
  const { body } = await refreshGeometry(ctx)
  if (Math.abs(viewport.width - body.width) > 1 || Math.abs(viewport.height - body.height) > 1) {
    throw new Error(
      `会话网页尺寸 ${viewport.width}x${viewport.height} 与宿主 ${body.width}x${body.height} 不一致`
    )
  }
  view.offset = { x: body.x, y: body.y }
  ctx.activeView = view
}

// 进入行内重命名并全选：之后敲入的文字直接替换原名
async function beginRename(ctx, index) {
  const point = namePoint((await refreshGeometry(ctx)).rows[index])
  await ctx.input.click(point.x, point.y, 2)
  await waitFor(async () => (await ctx.shell.evaluate(GEOMETRY)).rename !== null, '进入重命名')
  await ctx.input.pressKey(KEY_SELECT_ALL, { commands: ['selectAll'] })
}

// 开场状态：一个名为 Admin 的会话，已在演示站以 Admin 登录，指针停在它这一行
async function setupOpeningState(ctx) {
  let geometry = await refreshGeometry(ctx)
  await ctx.input.click(geometry.newSession.cx, geometry.newSession.cy)
  await waitFor(async () => (await ctx.shell.evaluate(sessionIds)).length === 1, '首个会话创建')
  await sleep(400)
  await beginRename(ctx, 0)
  await ctx.input.insertText('Admin')
  await ctx.input.pressKey(KEY_ENTER)
  await waitFor(async () => (await ctx.shell.evaluate(GEOMETRY)).rename === null, '重命名提交')
  geometry = await refreshGeometry(ctx)
  const omnibox = omniboxPoint(geometry)
  await ctx.input.click(omnibox.x, omnibox.y)
  await waitFor(
    () =>
      ctx.shell.evaluate(`document.activeElement === document.querySelector('.chrome-omnibox')`),
    '地址栏聚焦'
  )
  await ctx.input.insertText(ctx.demoUrl)
  await ctx.input.pressKey(KEY_ENTER)
  ctx.adminView = await waitDemoView(ctx, new Set())
  await refreshViewOffset(ctx, ctx.adminView)
  const button = await ctx.adminView.session.evaluate(rectOf('button[value="admin"]'))
  await ctx.input.click(button.cx + ctx.adminView.offset.x, button.cy + ctx.adminView.offset.y)
  await waitFor(
    () =>
      ctx.adminView.session.evaluate(
        `document.querySelector('.wren-me-name')?.textContent === 'Admin'`
      ),
    'Admin 登录'
  )
  await releaseOmniboxFocus(ctx)
  await sleep(300)
  const parked = rowPoint((await refreshGeometry(ctx)).rows[0])
  await ctx.input.movePointer(parked.x, parked.y)
  await sleep(300)
}

async function resetForLanguage(ctx, lang) {
  ctx.site.setLang(lang)
  const applied = await ctx.shell.evaluate(setLanguage(lang))
  if (applied !== lang) throw new Error(`界面语言切换失败：${applied}`)
  await ctx.shell.evaluate(setLightAppearance)
  const ids = await ctx.shell.evaluate(sessionIds)
  if (ids.length > 0 && !(await ctx.shell.evaluate(deleteSessions(ids)))) {
    throw new Error('清空会话失败')
  }
  await waitFor(async () => (await ctx.shell.evaluate(sessionIds)).length === 0, '会话清空')
  await sleep(400)
}

async function activateWindow(ctx) {
  // 试运行不置前，也不探测红绿灯（此时还没有窗口编号）
  if (ctx.options.dryRun) return
  osascript(
    `tell application "System Events" to set frontmost of (first process whose unix id is ${ctx.app.pid}) to true`
  )
  await waitFor(
    async () =>
      osascript(
        `tell application "System Events" to get frontmost of (first process whose unix id is ${ctx.app.pid})`
      ) === 'true',
    '窗口置前',
    { timeout: 5000, interval: 200 }
  )
  // 置前后红绿灯有一小段渐亮动画，等关闭钮亮稳再开录
  await waitFor(
    async () => {
      const probe = await ctx.capturer.capture(
        ctx.app.windowId,
        join(ctx.framesRoot, 'probe.png'),
        [CLOSE_BUTTON]
      )
      return isCloseButtonLit(probe.pixels[0])
    },
    '关闭钮点亮',
    { timeout: 5000, interval: 150 }
  )
}

// 录一遍完整操作，帧信息写入 meta.json
async function recordTake(ctx, lang) {
  const recorder = createRecorder(ctx, lang)
  const { frame, glide } = recorder
  let geometry = await refreshGeometry(ctx)
  await frame({
    ...rowPoint(geometry.rows[0]),
    duration: HOLDS[0],
    page: true,
    label: 'Admin 会话已登录'
  })

  await glide(
    geometry.newSession.cx,
    geometry.newSession.cy,
    () => {
      ctx.input.click(geometry.newSession.cx, geometry.newSession.cy)
    },
    '移到新建会话'
  )
  await waitFor(async () => (await ctx.shell.evaluate(sessionIds)).length === 2, '第二个会话创建')
  await sleep(300)
  await frame({ duration: HOLDS[1], label: '新会话已创建' })

  const name = namePoint((await refreshGeometry(ctx)).rows[1])
  await glide(name.x, name.y, () => ctx.input.click(name.x, name.y, 2), '移到会话名称')
  await waitFor(async () => (await ctx.shell.evaluate(GEOMETRY)).rename !== null, '进入重命名')
  await ctx.input.pressKey(KEY_SELECT_ALL, { commands: ['selectAll'] })
  await recorder.type('Reviewer', 1, '输入 Reviewer')
  await frame({ duration: HOLDS[2], label: '重命名待提交' })

  await ctx.input.pressKey(KEY_ENTER)
  await waitFor(async () => (await ctx.shell.evaluate(GEOMETRY)).rename === null, '重命名提交')
  const omnibox = omniboxPoint(await refreshGeometry(ctx))
  await glide(omnibox.x, omnibox.y, () => ctx.input.click(omnibox.x, omnibox.y), '移到地址栏')
  await waitFor(
    () =>
      ctx.shell.evaluate(`document.activeElement === document.querySelector('.chrome-omnibox')`),
    '地址栏聚焦'
  )
  await recorder.type(ctx.demoUrl, 3, '输入网址')
  await frame({ duration: HOLDS[3], label: '网址待打开' })

  await ctx.input.pressKey(KEY_ENTER)
  ctx.signInView = await waitDemoView(ctx, new Set([ctx.adminView.id]))
  await releaseOmniboxFocus(ctx)
  await refreshViewOffset(ctx, ctx.signInView)
  await sleep(200)
  await frame({
    duration: HOLDS[4],
    page: true,
    pageBg: PAGE_BG_GUEST,
    label: '新会话打开同一网址，尚未登录'
  })

  const button = await ctx.signInView.session.evaluate(rectOf('button[value="reviewer"]'))
  const login = {
    x: button.cx + ctx.signInView.offset.x,
    y: button.cy + ctx.signInView.offset.y
  }
  await glide(login.x, login.y, () => ctx.input.click(login.x, login.y), '移到 Reviewer 登录')
  await waitFor(
    () =>
      ctx.signInView.session.evaluate(
        `document.querySelector('.wren-me-name')?.textContent === 'Reviewer'`
      ),
    'Reviewer 登录'
  )
  await sleep(200)
  await frame({ duration: HOLDS[5], page: true, label: 'Reviewer 已登录' })

  const back = rowPoint((await refreshGeometry(ctx)).rows[0])
  await glide(back.x, back.y, () => ctx.input.click(back.x, back.y), '移到 Admin 会话')
  await waitFor(
    async () => (await ctx.shell.evaluate(activeSessionName)) === 'Admin',
    '切到 Admin 会话'
  )
  ctx.activeView = ctx.adminView
  await sleep(250)
  await frame({ duration: HOLDS[6], page: true, label: '切回 Admin 会话，登录态保留' })

  const forth = rowPoint((await refreshGeometry(ctx)).rows[1])
  await glide(forth.x, forth.y, () => ctx.input.click(forth.x, forth.y), '移到 Reviewer 会话')
  await waitFor(
    async () => (await ctx.shell.evaluate(activeSessionName)) === 'Reviewer',
    '切到 Reviewer 会话'
  )
  ctx.activeView = ctx.signInView
  await sleep(250)
  await frame({ duration: HOLDS[7], page: true, label: '切到 Reviewer 会话' })

  writeFileSync(
    join(recorder.dir, 'meta.json'),
    JSON.stringify(
      {
        lang,
        canvas: [WINDOW.width, WINDOW.height],
        closeButton: CLOSE_BUTTON,
        pageBg: PAGE_BG_DASH,
        frames: recorder.frames
      },
      null,
      2
    )
  )
  return recorder.dir
}

async function launchApp(ctx) {
  const userData = mkdtempSync(join(tmpdir(), 'msb-readme-demo-data-'))
  const log = openSync(join(ctx.framesRoot, 'app.log'), 'w')
  const child = spawn('npm', ['run', 'dev', '--', `--remote-debugging-port=${ctx.cdpPort}`], {
    cwd: ctx.root,
    detached: true,
    stdio: ['ignore', log, log],
    env: { ...process.env, MSB_USER_DATA: userData, MSB_DEV_PORT: String(ctx.devPort) }
  })
  closeSync(log)
  const app = { child, userData, pid: 0, windowId: 0, exited: false, attached: false }
  child.on('exit', () => {
    app.exited = true
  })
  ctx.app = app
  await waitFor(
    async () => (await listTargets(ctx.cdpPort).catch(() => [])).some(isShell),
    '应用启动（CDP 就绪）',
    { timeout: 90000, interval: 300 }
  )
}

async function stopApp(ctx) {
  const app = ctx.app
  ctx.app = null
  if (!app || app.attached) return
  if (!app.exited) {
    const group = -app.child.pid
    const alive = () => {
      try {
        process.kill(app.pid, 0)
        return true
      } catch {
        return false
      }
    }
    try {
      process.kill(group, 'SIGTERM')
      // 等应用主进程自己退干净再删数据目录，否则会撞上它退出时的写盘
      const deadline = Date.now() + 6000
      while (alive() && Date.now() < deadline) await sleep(100)
      if (alive()) process.kill(group, 'SIGKILL')
      while (alive() && Date.now() < deadline + 2000) await sleep(100)
    } catch {
      // 进程组已不存在
    }
  }
  rmSync(app.userData, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 })
}

// 断开与当前实例的全部 CDP 连接
async function closeConnections(ctx) {
  for (const view of [ctx.adminView, ctx.signInView]) view?.session.close()
  ctx.adminView = null
  ctx.signInView = null
  ctx.activeView = null
  ctx.shell?.close()
  ctx.shell = null
  ctx.browser?.close()
  ctx.browser = null
}

// 连上应用：找到壳层页面与浏览器端点，定位窗口并摆到屏幕中央
async function connectApp(ctx) {
  const [targets, version] = await Promise.all([
    listTargets(ctx.cdpPort),
    fetch(`http://127.0.0.1:${ctx.cdpPort}/json/version`).then((response) => response.json())
  ])
  const shellTarget = targets.find(isShell)
  if (!shellTarget) throw new Error('未找到主窗页面目标')
  ctx.shell = await dial(shellTarget.webSocketDebuggerUrl)
  ctx.browser = await dial(version.webSocketDebuggerUrl)
  await waitFor(
    () =>
      ctx.shell.evaluate(
        `document.readyState === 'complete' && !!document.querySelector('.sb-foot button.ghost')`
      ),
    '主窗界面就绪',
    { timeout: 30000, interval: 200 }
  )
  const { processInfo } = await ctx.browser.send('SystemInfo.getProcessInfo')
  ctx.app.pid = Number(processInfo.find((item) => item.type === 'browser')?.id)
  if (!Number.isInteger(ctx.app.pid) || ctx.app.pid <= 0) {
    throw new Error('未取到应用主进程 pid')
  }
  const place = await ctx.shell.evaluate(`(() => {
    const { width, height } = ${JSON.stringify(WINDOW)}
    const x = screen.availLeft + Math.round((screen.availWidth - width) / 2)
    const y = screen.availTop + Math.round((screen.availHeight - height) / 2)
    window.resizeTo(width, height)
    window.moveTo(x, y)
    return { dpr: window.devicePixelRatio, width: window.outerWidth, height: window.outerHeight }
  })()`)
  if (place.dpr !== 1) {
    throw new Error(
      `窗口所在屏幕的缩放是 ${place.dpr}x，本脚本只在 1x 显示器上验证过；请把主显示器设为 1x 屏后重试`
    )
  }
  const windowList = join(ctx.framesRoot, 'windows.js')
  writeFileSync(windowList, WINDOW_LIST_JS)
  if (ctx.options.dryRun) return
  const window = await waitFor(
    async () =>
      JSON.parse(run('osascript', ['-l', 'JavaScript', windowList, String(ctx.app.pid)])).find(
        (item) => item.width === WINDOW.width && item.height === WINDOW.height
      ),
    '主窗在屏幕上且为录制尺寸',
    { timeout: 5000, interval: 200 }
  )
  ctx.app.windowId = window.id
}

function assemble(ctx, lang) {
  const framesDir = join(ctx.framesRoot, lang)
  const output = resolve(ctx.root, ctx.options.out, OUTPUT_NAME[lang])
  const script = join(here, 'assemble.py')
  try {
    const report = JSON.parse(run('python3', ['-W', 'ignore', script, framesDir, output]))
    return { ok: report.problems.length === 0, ...report }
  } catch (error) {
    const stdout = String(error.stdout ?? '').trim()
    if (stdout.startsWith('{')) return { ok: false, ...JSON.parse(stdout) }
    throw error
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const root = resolve(here, '../..')
  const framesRoot = options.frames
    ? (mkdirSync(resolve(options.frames), { recursive: true }), resolve(options.frames))
    : mkdtempSync(join(tmpdir(), 'msb-readme-demo-'))
  const ctx = {
    root,
    options,
    framesRoot,
    cdpPort: options.attach || (await freePort()),
    devPort: await freePort(),
    demoUrl: '',
    site: null,
    app: null,
    shell: null,
    browser: null,
    adminView: null,
    signInView: null,
    activeView: null,
    pointer: { x: 0, y: 0 },
    geometry: null
  }
  ctx.input = createInput(ctx)
  ctx.capturer = startCaptureHelper()
  aborted = () => ctx.app?.exited === true
  const site = await startDemoSite()
  ctx.site = site
  ctx.demoUrl = site.url
  const reports = []
  let failure = null
  // 录制前的前台应用：录完把前台还给它（取不到就跳过）
  let previousFrontmost = null
  try {
    previousFrontmost = osascript(
      'tell application "System Events" to get name of first process whose frontmost is true'
    )
  } catch {
    // 没有前台应用时不归还
  }
  console.log(`演示站 ${site.url}；帧目录 ${framesRoot}`)
  try {
    for (const lang of options.langs) {
      if (options.attach) {
        ctx.app = { pid: 0, windowId: 0, exited: false, attached: true }
      } else {
        await launchApp(ctx)
      }
      await connectApp(ctx)
      console.log(`[${lang}] 应用就绪：pid ${ctx.app.pid}，窗口 ${ctx.app.windowId}`)
      console.log(`[${lang}] 准备开场状态…`)
      await resetForLanguage(ctx, lang)
      await setupOpeningState(ctx)
      await activateWindow(ctx)
      console.log(`[${lang}] 录制中…`)
      await recordTake(ctx, lang)
      // 录完就收掉这一遍的实例，下一种语言再起全新的
      await closeConnections(ctx)
      await stopApp(ctx)
      if (options.dryRun) {
        console.log(`[${lang}] 流程走通（试运行，未抓帧）`)
        continue
      }
      const report = assemble(ctx, lang)
      reports.push({ lang, ...report })
      console.log(
        `[${lang}] ${report.frames} 帧 / ${report.durationMs}ms / ${report.bytes} 字节 → ${report.output}` +
          (report.ok ? '' : `\n  核对未通过：\n   - ${report.problems.join('\n   - ')}`)
      )
    }
  } catch (error) {
    failure = error
  } finally {
    // 清理环节各自兜住，不能盖住录制阶段的真实报错
    await closeConnections(ctx).catch(() => {})
    ctx.capturer.close()
    try {
      await stopApp(ctx)
    } catch (error) {
      console.error(`清理测试实例失败：${error.message}`)
    }
    await site.close()
    // 把前台交还录制前的应用
    if (!options.dryRun && previousFrontmost) {
      try {
        osascript(
          `tell application "System Events" to set frontmost of process "${previousFrontmost}" to true`
        )
      } catch {
        // 原应用已退出等情况，忽略
      }
    }
  }
  if (failure) {
    console.error(`录制失败：${failure.message}\n帧目录保留在 ${framesRoot}`)
    process.exit(1)
  }
  if (options.frames || options.dryRun) console.log(`帧目录保留在 ${framesRoot}`)
  else rmSync(framesRoot, { recursive: true, force: true })
  process.exit(reports.every((report) => report.ok) ? 0 : 1)
}

main().catch((error) => {
  console.error(`录制失败：${error.message}`)
  process.exit(1)
})
