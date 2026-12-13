/* eslint @typescript-eslint/explicit-function-return-type: off, @typescript-eslint/no-empty-function: off -- 拖拽分栏裁决测试（esbuild 打包真实 dragging.ts/dropHighlight.ts + Electron 桩） */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { build } from 'esbuild'

const here = dirname(fileURLToPath(import.meta.url))
const stub = (name) => join(here, 'stubs', name)

/**
 * 主进程邻接模块桩替换（esbuild alias 不接受相对路径键，改用 onResolve 按原样
 * import 指示符拦截）：electron 换成带可变光标 screen 的桩（electron-drag.mjs）；
 * shared/（browser/splitLayout）与 dragging.ts/dropHighlight.ts 真实打包。
 */
const stubbedImports = {
  electron: stub('electron-drag.mjs')
}
const stubPlugin = {
  name: 'dragging-test-stubs',
  setup(builder) {
    for (const [specifier, path] of Object.entries(stubbedImports)) {
      builder.onResolve(
        { filter: new RegExp(`^${specifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) },
        () => ({ path })
      )
    }
  }
}

const { outputFiles } = await build({
  stdin: {
    contents: `
      export { createTabDragController, dropZoneFor, dropZoneRect } from '${join(here, '../../src/main/browser/dragging.ts')}'
      export { createDropHighlight } from '${join(here, '../../src/main/browser/dropHighlight.ts')}'
      export { screen, WebContentsView } from '${stub('electron-drag.mjs')}'
    `,
    resolveDir: here
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  plugins: [stubPlugin]
})

const {
  createTabDragController,
  dropZoneFor,
  dropZoneRect,
  createDropHighlight,
  screen,
  WebContentsView
} = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
)

// —— 桩面工具 ——

const rect = (x, y, width, height) => ({ x, y, width, height })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function fakeWindow(id, contentBounds = { x: 0, y: 0, width: 800, height: 600 }) {
  const win = {
    id,
    focused: false,
    destroyed: false,
    contentBounds,
    isDestroyed: () => win.destroyed,
    isMinimized: () => false,
    isFocused: () => win.focused,
    getContentBounds: () => ({ ...win.contentBounds }),
    contentView: {
      children: [],
      addChildView(child) {
        win.contentView.children.push(child)
      },
      removeChildView(child) {
        win.contentView.children = win.contentView.children.filter((item) => item !== child)
      }
    }
  }
  return win
}

// 几何常数：主窗原点 0,0（源窗格 pane-A）；同会话独立窗 w2 原点 900,0（pane-B 左半 /
// pane-C 右半）；异会话独立窗 w3 原点 0,700（pane-X）。全部 800×600。
const PANE_A = 'pane-A'
const PANE_B = 'pane-B'
const PANE_C = 'pane-C'
const PANE_D = 'pane-D'
const PANE_X = 'pane-X'
const MAIN_BOUNDS = { x: 0, y: 0, width: 800, height: 600 }
const W2_BOUNDS = { x: 900, y: 0, width: 800, height: 600 }
const W3_BOUNDS = { x: 0, y: 700, width: 800, height: 600 }

function createHarness() {
  const independents = new Map()
  const focusSeqs = new Map()
  const paneRects = new Map()
  const calls = { move: [], split: [], tearOff: [] }
  const viewBase = WebContentsView.instances.length
  const mainWin = fakeWindow('main', MAIN_BOUNDS)
  const dropHighlight = createDropHighlight()
  const windows = {
    listAll: () =>
      [...independents.entries()].map(([windowId, entry]) => ({
        windowId,
        win: entry.win,
        sessionId: entry.sessionId
      })),
    listForSession: (sessionId) =>
      [...independents.entries()]
        .filter(([, entry]) => entry.sessionId === sessionId)
        .map(([windowId, entry]) => ({ windowId, win: entry.win, sessionId: entry.sessionId })),
    getWindowById: (windowId) => independents.get(windowId)?.win ?? null,
    getFocusSeq: (windowId) => focusSeqs.get(windowId) ?? 0
  }
  const controller = createTabDragController({
    getMainWindow: () => mainWin,
    windows,
    getActiveSessionId: () => 'sess-1',
    isTabInScope: (tabId, windowId) => windowId === 'main' && tabId === 'tab-1',
    moveTabToWindow: (tabId, sourceWindowId, targetWindowId, insertIndex, targetPaneId) => {
      calls.move.push({ tabId, sourceWindowId, targetWindowId, insertIndex, targetPaneId })
    },
    splitTabToPane: (tabId, sourceWindowId, targetWindowId, targetPaneId, zone) => {
      calls.split.push({ tabId, sourceWindowId, targetWindowId, targetPaneId, zone })
    },
    getPaneContentRects: (windowId) => paneRects.get(windowId) ?? [],
    dropHighlight,
    preview: {
      show() {},
      moveTo() {},
      hide() {}
    },
    tearOffAt: (tabId, sourceWindowId, at) => {
      calls.tearOff.push({ tabId, sourceWindowId, at })
      return Promise.resolve()
    },
    // 测试缝：4ms 轮询步进 + sleep(40) 稳定驱动轮询路径（间隔 16ms 的生产装配不受影响）
    pollIntervalMs: 4
  })
  return { controller, mainWin, independents, paneRects, calls, viewBase, dropHighlight, windows }
}

function addWindow(h, id, sessionId, contentBounds) {
  const win = fakeWindow(id, contentBounds)
  h.independents.set(id, { win, sessionId })
  return win
}

/** 源窗格 pane-A 的栏/网页区矩形（主窗原点 0,0）——单窗格根叶，四向落区全开 */
function setupSourcePane(h) {
  h.controller.setTabstripRect('main', PANE_A, rect(0, 0, 800, 40))
  h.paneRects.set('main', [
    { paneId: PANE_A, rect: rect(0, 40, 800, 560), zones: ['left', 'right', 'top', 'bottom'] }
  ])
}

/**
 * 同会话双窗格独立窗 w2：pane-B（x 0–400）/ pane-C（x 400–800），栏 y 0–40、网页区
 * y 40–600。窗格语义 = 上下分栏布局的深度 1 子窗格（2026-12-12 逐层交替规则）：
 * zones 只留 left/right——top/bottom 落区由控制器按 center 移入收口
 */
function setupTwoPaneTarget(h) {
  const win = addWindow(h, 'w2', 'sess-1', W2_BOUNDS)
  h.controller.setTabstripRect('w2', PANE_B, rect(0, 0, 400, 40))
  h.controller.setTabstripRect('w2', PANE_C, rect(400, 0, 400, 40))
  h.paneRects.set('w2', [
    { paneId: PANE_B, rect: rect(0, 40, 400, 560), zones: ['left', 'right'] },
    { paneId: PANE_C, rect: rect(400, 40, 400, 560), zones: ['left', 'right'] }
  ])
  return win
}

/** 异会话独立窗 w3（pane-X 全宽） */
function setupForeignTarget(h) {
  addWindow(h, 'w3', 'sess-2', W3_BOUNDS)
  h.controller.setTabstripRect('w3', PANE_X, rect(0, 0, 800, 40))
  h.paneRects.set('w3', [
    { paneId: PANE_X, rect: rect(0, 40, 800, 560), zones: ['left', 'right', 'top', 'bottom'] }
  ])
}

/** 开启拖拽会话：光标默认停在源窗格栏上（无悬停反馈的中性起点） */
function startDrag(h, at = { x: 10, y: 10 }) {
  screen.__cursor = at
  h.controller.dragStart({
    sessionId: 'sess-1',
    tabId: 'tab-1',
    sourceWindowId: 'main',
    sourcePaneId: PANE_A
  })
}

async function endDrag(h, x, y, extra = {}) {
  return h.controller.dragEnd({
    tabId: 'tab-1',
    sourceWindowId: 'main',
    scopeSessionId: 'sess-1',
    screenX: x,
    screenY: y,
    ...extra
  })
}

// —— 落区判定纯函数 ——

test('dropZoneFor：四向 25% 边带与 center，边带边界含等号，平距并列按 left/right/top/bottom 取先', () => {
  // 四向边带内
  assert.equal(dropZoneFor(10, 300, 400, 560), 'left')
  assert.equal(dropZoneFor(390, 300, 400, 560), 'right')
  assert.equal(dropZoneFor(200, 10, 400, 560), 'top')
  assert.equal(dropZoneFor(200, 550, 400, 560), 'bottom')
  // 居中
  assert.equal(dropZoneFor(200, 300, 400, 560), 'center')
  // 边带边界（= 25%）算命中，刚出界算 center
  assert.equal(dropZoneFor(100, 300, 400, 560), 'left')
  assert.equal(dropZoneFor(101, 300, 400, 560), 'center')
  assert.equal(dropZoneFor(200, 140, 400, 560), 'top')
  assert.equal(dropZoneFor(200, 141, 400, 560), 'center')
  // 平距并列（窄窗格角部）：left 先于 top、right 先于 top
  assert.equal(dropZoneFor(5, 5, 30, 30), 'left')
  assert.equal(dropZoneFor(25, 5, 30, 30), 'right')
  assert.equal(dropZoneFor(5, 25, 30, 30), 'left')
})

test('dropZoneRect：四向落区各盖对应对半，center 保持整区（2026-12-14 高亮辨识度）', () => {
  const rect = { x: 100, y: 50, width: 400, height: 200 }
  assert.deepEqual(dropZoneRect(rect, 'left'), { x: 100, y: 50, width: 200, height: 200 })
  assert.deepEqual(dropZoneRect(rect, 'right'), { x: 300, y: 50, width: 200, height: 200 })
  assert.deepEqual(dropZoneRect(rect, 'top'), { x: 100, y: 50, width: 400, height: 100 })
  assert.deepEqual(dropZoneRect(rect, 'bottom'), { x: 100, y: 150, width: 400, height: 100 })
  assert.deepEqual(dropZoneRect(rect, 'center'), { x: 100, y: 50, width: 400, height: 200 })
  // 带小数/奇数尺寸：精确对半（0.5 px 级别由高亮层 setBounds 取整收敛）
  assert.deepEqual(dropZoneRect({ x: 0, y: 0, width: 5, height: 5 }, 'right'), {
    x: 2.5,
    y: 0,
    width: 2.5,
    height: 5
  })
})

// —— 拖拽裁决矩阵（dragEnd 按上报坐标重算落点） ——

test('源窗格标签栏与源窗格网页区 center 释放 → stayed（零副作用）', async () => {
  const h = createHarness()
  setupSourcePane(h)
  setupTwoPaneTarget(h)
  startDrag(h)
  assert.equal(await endDrag(h, 200, 20), 'stayed')
  startDrag(h)
  assert.equal(await endDrag(h, 400, 300), 'stayed')
  assert.deepEqual(h.calls.move, [])
  assert.deepEqual(h.calls.split, [])
  assert.deepEqual(h.calls.tearOff, [])
})

test('源窗格网页区四向释放 → 同窗拆出新窗格（split）', async () => {
  const h = createHarness()
  setupSourcePane(h)
  startDrag(h)
  assert.equal(await endDrag(h, 40, 300), 'split')
  assert.deepEqual(h.calls.split, [
    {
      tabId: 'tab-1',
      sourceWindowId: 'main',
      targetWindowId: 'main',
      targetPaneId: PANE_A,
      zone: 'left'
    }
  ])
  assert.deepEqual(h.calls.move, [])
})

test('同窗口其他窗格标签栏释放 → 移入该窗格（moved-window，同窗放行）', async () => {
  const h = createHarness()
  // 主窗双窗格：pane-D 在左、源窗格 pane-A 在右
  h.controller.setTabstripRect('main', PANE_D, rect(0, 0, 400, 40))
  h.controller.setTabstripRect('main', PANE_A, rect(400, 0, 400, 40))
  h.paneRects.set('main', [
    { paneId: PANE_D, rect: rect(0, 40, 400, 560) },
    { paneId: PANE_A, rect: rect(400, 40, 400, 560) }
  ])
  startDrag(h)
  assert.equal(await endDrag(h, 200, 20), 'moved-window')
  assert.equal(h.calls.move.length, 1)
  assert.equal(h.calls.move[0].targetWindowId, 'main')
  assert.equal(h.calls.move[0].targetPaneId, PANE_D)
  assert.equal(h.calls.move[0].insertIndex, undefined)
})

test('同会话其他窗口：标签栏按 hint 插入移入、网页区 center 移入激活、允许方向拆分（zones 过滤收窄 top → center）', async () => {
  const h = createHarness()
  setupSourcePane(h)
  setupTwoPaneTarget(h)

  // 标签栏命中（pane-B）：无 hint 回退末位
  startDrag(h)
  assert.equal(await endDrag(h, 1000, 20), 'moved-window')
  assert.equal(h.calls.move[0].targetWindowId, 'w2')
  assert.equal(h.calls.move[0].targetPaneId, PANE_B)
  assert.equal(h.calls.move[0].insertIndex, undefined)

  // hint（windowId+paneId 双匹配）→ 按位插入
  startDrag(h)
  h.controller.setInsertHint({ windowId: 'w2', paneId: PANE_B, index: 2 })
  assert.equal(await endDrag(h, 1000, 20), 'moved-window')
  assert.equal(h.calls.move[1].insertIndex, 2)
  assert.equal(h.calls.move[1].targetPaneId, PANE_B)

  // hint 窗格不匹配命中窗格（pane-C 的 hint 对 pane-B 栏释放）→ 回退末位
  startDrag(h)
  h.controller.setInsertHint({ windowId: 'w2', paneId: PANE_C, index: 1 })
  assert.equal(await endDrag(h, 1000, 20), 'moved-window')
  assert.equal(h.calls.move[2].insertIndex, undefined)

  // hint 窗口不匹配 → 回退末位
  startDrag(h)
  h.controller.setInsertHint({ windowId: 'main', paneId: PANE_B, index: 1 })
  assert.equal(await endDrag(h, 1000, 20), 'moved-window')
  assert.equal(h.calls.move[3].insertIndex, undefined)

  // 网页区 center → 移入该窗格并激活（插入位恒该窗格末位，hint 不消费）
  startDrag(h)
  h.controller.setInsertHint({ windowId: 'w2', paneId: PANE_B, index: 0 })
  assert.equal(await endDrag(h, 1100, 300), 'moved-window')
  assert.equal(h.calls.move[4].targetPaneId, PANE_B)
  assert.equal(h.calls.move[4].insertIndex, undefined)

  // 网页区允许方向（left ∈ zones）→ 拆分（zone 透传）
  startDrag(h)
  assert.equal(await endDrag(h, 910, 300), 'split')
  assert.deepEqual(h.calls.split, [
    {
      tabId: 'tab-1',
      sourceWindowId: 'main',
      targetWindowId: 'w2',
      targetPaneId: PANE_B,
      zone: 'left'
    }
  ])

  // 右窗格 top 落区：不在 zones（只留 left/right）内 → center 移入（2026-12-12 收窄）
  startDrag(h)
  assert.equal(await endDrag(h, 1350, 60), 'moved-window')
  assert.equal(h.calls.move[5].targetWindowId, 'w2')
  assert.equal(h.calls.move[5].targetPaneId, PANE_C)
  assert.equal(h.calls.split.length, 1, 'top 落区不应触发拆分')
})

test('满 4 叶四向释放退化移入该窗格（moved-window，不拆分）', async () => {
  const h = createHarness()
  setupSourcePane(h)
  setupTwoPaneTarget(h)
  // 目标窗补足 4 窗格矩形（pane-D/E 仅作矩形，无栏条目——栏外命中；zones 空集 = 深度 2 语义）
  const panes = h.paneRects.get('w2')
  panes.push(
    { paneId: PANE_D, rect: rect(0, 320, 400, 280), zones: [] },
    { paneId: 'pane-E', rect: rect(400, 320, 400, 280), zones: [] }
  )
  startDrag(h)
  assert.equal(await endDrag(h, 910, 300), 'moved-window')
  assert.equal(h.calls.move.length, 1)
  assert.equal(h.calls.move[0].targetPaneId, PANE_B)
  assert.deepEqual(h.calls.split, [])
})

// —— zones 过滤（2026-12-12 规则收窄）：可拆性在 paneContentAt 单点收口 ——

test('zones 过滤：不可拆窗格四向均按 center 移入（悬停 dropZone 同步退化）', async () => {
  const h = createHarness()
  setupSourcePane(h)
  setupTwoPaneTarget(h)
  // 深度 2 形态（四宫格叶语义）：pane-B/C zones 空集 → 四向落区全部退化 center
  h.paneRects.set('w2', [
    { paneId: PANE_B, rect: rect(0, 40, 400, 560), zones: [] },
    { paneId: PANE_C, rect: rect(400, 40, 400, 560), zones: [] }
  ])
  // 左带内释放 → center → moved-window
  startDrag(h)
  assert.equal(await endDrag(h, 910, 300), 'moved-window')
  // top 带内释放 → center → moved-window
  startDrag(h)
  assert.equal(await endDrag(h, 1100, 60), 'moved-window')
  assert.deepEqual(h.calls.split, [])
  assert.equal(h.calls.move.length, 2)
  // 悬停推送的 dropZone 同步退化 center（窗格级高亮保留，kind 仍 content）
  const payloads = []
  h.controller.onHoverChanged((p) => payloads.push(p))
  screen.__cursor = { x: 910, y: 300 }
  h.controller.dragStart({
    sessionId: 'sess-1',
    tabId: 'tab-1',
    sourceWindowId: 'main',
    sourcePaneId: PANE_A
  })
  assert.equal(payloads[payloads.length - 1].hoverWindowId, 'w2')
  assert.equal(payloads[payloads.length - 1].dropPaneId, PANE_B)
  assert.equal(payloads[payloads.length - 1].dropZone, 'center')
  await endDrag(h, 910, 300)
})

test('zones 过滤：横分叉子窗格 left/right → center、top/bottom → split', async () => {
  const h = createHarness()
  setupSourcePane(h)
  setupTwoPaneTarget(h)
  // 左右分栏布局的深度 1 子窗格语义：zones 只留 top/bottom
  h.paneRects.set('w2', [
    { paneId: PANE_B, rect: rect(0, 40, 400, 560), zones: ['top', 'bottom'] },
    { paneId: PANE_C, rect: rect(400, 40, 400, 560), zones: ['top', 'bottom'] }
  ])
  // left 落区不在 zones 内 → center 移入
  startDrag(h)
  assert.equal(await endDrag(h, 910, 300), 'moved-window')
  assert.equal(h.calls.move[0].targetPaneId, PANE_B)
  // top 落区在 zones 内 → split（zone 透传）
  startDrag(h)
  assert.equal(await endDrag(h, 1100, 60), 'split')
  assert.deepEqual(h.calls.split, [
    {
      tabId: 'tab-1',
      sourceWindowId: 'main',
      targetWindowId: 'w2',
      targetPaneId: PANE_B,
      zone: 'top'
    }
  ])
})

test('异会话标签栏 rejected（零副作用）；异会话网页区不接收、按现状建新窗', async () => {
  const h = createHarness()
  setupSourcePane(h)
  setupTwoPaneTarget(h)
  setupForeignTarget(h)

  startDrag(h)
  assert.equal(await endDrag(h, 400, 720), 'rejected')
  assert.deepEqual(h.calls.move, [])
  assert.deepEqual(h.calls.split, [])
  assert.deepEqual(h.calls.tearOff, [])

  // 异会话窗格网页区：目标不接收，落点附近建新窗（分栏计划 B8 验证口径）
  startDrag(h)
  assert.equal(await endDrag(h, 400, 900), 'moved-new-window')
  assert.equal(h.calls.tearOff.length, 1)
  assert.equal(h.calls.tearOff[0].tabId, 'tab-1')
  assert.equal(h.calls.tearOff[0].sourceWindowId, 'main')
  assert.deepEqual(h.calls.tearOff[0].at, { x: 400, y: 900 })
  assert.deepEqual(h.calls.move, [])
})

test('其余位置（软件外空白）释放建新窗；(0,0) 陈旧上报径用轮询点裁决；canceled 一律 stayed', async () => {
  const h = createHarness()
  setupSourcePane(h)
  setupTwoPaneTarget(h)

  // 空白 → 建新窗
  startDrag(h)
  assert.equal(await endDrag(h, 2000, 2000), 'moved-new-window')
  assert.equal(h.calls.tearOff.length, 1)

  // 陈旧 (0,0)：dragStart 时光标在 content pane-B 左边带，(0,0) 与轮询点相距超阈值
  // → 径用轮询点裁决（若误用 (0,0) 会命中源窗格栏裁成 stayed）
  startDrag(h, { x: 910, y: 300 })
  assert.equal(await endDrag(h, 0, 0), 'split')
  assert.equal(h.calls.split.length, 1)

  // Esc 取消：坐标假想点落在可拆分位置也不裁决
  startDrag(h)
  assert.equal(await endDrag(h, 910, 300, { canceled: true }), 'stayed')
  assert.equal(h.calls.split.length, 1)
  assert.deepEqual(h.calls.move, [])
})

// —— 悬停推送载荷新字段 ——

test('悬停推送：网页区命中带 dropPaneId/dropZone，标签栏命中省 zone，无命中/源窗格省两字段，落点变化即时发', async () => {
  const h = createHarness()
  setupSourcePane(h)
  setupTwoPaneTarget(h)
  const payloads = []
  h.controller.onHoverChanged((p) => payloads.push(p))

  // dragStart 时光标在 content pane-B 左边带 → 初始推送即 content 命中（携带窗内坐标）
  screen.__cursor = { x: 910, y: 300 }
  h.controller.dragStart({
    sessionId: 'sess-1',
    tabId: 'tab-1',
    sourceWindowId: 'main',
    sourcePaneId: PANE_A
  })
  assert.equal(payloads.length, 1)
  assert.equal(payloads[0].hoverWindowId, 'w2')
  assert.equal(payloads[0].dropPaneId, PANE_B)
  assert.equal(payloads[0].dropZone, 'left')
  assert.equal(payloads[0].cursorX, 10)
  assert.equal(payloads[0].cursorY, 300)

  // 同落点微动（≤2px）不重发；同落点大动重发（zone 不变）
  screen.__cursor = { x: 911, y: 301 }
  await sleep(40)
  assert.equal(payloads.length, 1)
  screen.__cursor = { x: 940, y: 300 }
  await sleep(40)
  assert.equal(payloads.length, 2)
  assert.equal(payloads[1].dropPaneId, PANE_B)
  assert.equal(payloads[1].dropZone, 'left')

  // 切到同窗 pane-B 标签栏：dropPaneId 保持、dropZone 省略（移入语义）、即时发
  screen.__cursor = { x: 1000, y: 20 }
  await sleep(40)
  assert.equal(payloads.length, 3)
  assert.equal(payloads[2].hoverWindowId, 'w2')
  assert.equal(payloads[2].dropPaneId, PANE_B)
  assert.equal(payloads[2].dropZone, undefined)

  // 切到源窗格栏（stayed 语义）：无落点反馈，字段全省略
  screen.__cursor = { x: 100, y: 10 }
  await sleep(40)
  assert.equal(payloads.length, 4)
  assert.equal(payloads[3].hoverWindowId, null)
  assert.equal(payloads[3].dropPaneId, undefined)
  assert.equal(payloads[3].dropZone, undefined)

  // 收尾终态：hoverWindowId null
  await endDrag(h, 100, 10)
  assert.equal(payloads[payloads.length - 1].hoverWindowId, null)
})

// —— 高亮覆盖层生命周期（真实 dropHighlight + stub View） ——

test('dropHighlight 挂/摘随落点切换：网页区命中挂载末位、标签栏/离开即摘、同窗重定位、dragEnd 清场', async () => {
  const h = createHarness()
  const w2 = setupTwoPaneTarget(h)
  setupSourcePane(h)
  screen.__cursor = { x: 910, y: 300 }
  h.controller.dragStart({
    sessionId: 'sess-1',
    tabId: 'tab-1',
    sourceWindowId: 'main',
    sourcePaneId: PANE_A
  })
  // 网页区命中 → 覆盖层挂 w2（透明底）并定位「落区半区矩形」（2026-12-14 交互调整：
  // 光标局部 x=10 在左侧 25% 边带 → left 半区，不再整窗格）
  assert.equal(w2.contentView.children.length, 1)
  const overlay = WebContentsView.instances[h.viewBase]
  assert.ok(w2.contentView.children.includes(overlay))
  assert.deepEqual(overlay.bounds, { x: 0, y: 40, width: 200, height: 560 })
  assert.equal(overlay.backgroundColor, '#00000000')
  // 同窗格内切到右侧边带 → 幂等重定位为 right 半区
  screen.__cursor = { x: 1290, y: 300 }
  await sleep(40)
  assert.deepEqual(overlay.bounds, { x: 200, y: 40, width: 200, height: 560 })
  // 切到标签栏命中 → 摘（高亮层只服务网页区落点）
  screen.__cursor = { x: 1000, y: 20 }
  await sleep(40)
  assert.equal(w2.contentView.children.length, 0)
  // 回到网页区 → 同一实例复用重挂（零重建）
  screen.__cursor = { x: 910, y: 300 }
  await sleep(40)
  assert.equal(w2.contentView.children.length, 1)
  assert.ok(w2.contentView.children.includes(overlay))
  assert.equal(WebContentsView.instances.length, h.viewBase + 1)
  // 同窗切换窗格 → 幂等重定位（不换实例；pane2 光标局部 x=50 → left 半区）
  screen.__cursor = { x: 1350, y: 300 }
  await sleep(40)
  assert.equal(w2.contentView.children.length, 1)
  assert.ok(w2.contentView.children.includes(overlay))
  assert.deepEqual(overlay.bounds, { x: 400, y: 40, width: 200, height: 560 })
  // Esc 收尾 → 清场
  await endDrag(h, 1350, 300, { canceled: true })
  assert.equal(w2.contentView.children.length, 0)
})

test('dropHighlight 状态机：挂载/重定位/摘除/页面复用/销毁级联/宿主重建重挂', () => {
  const highlight = createDropHighlight()
  const win1 = fakeWindow('w1')
  const before = WebContentsView.instances.length
  highlight.show('w1', win1, rect(10, 20, 300, 400))
  assert.equal(win1.contentView.children.length, 1)
  const overlay = WebContentsView.instances[before]
  assert.deepEqual(overlay.bounds, { x: 10, y: 20, width: 300, height: 400 })
  // 同窗重定位：不新建视图
  highlight.show('w1', win1, rect(0, 0, 100, 100))
  assert.equal(WebContentsView.instances.length, before + 1)
  assert.deepEqual(overlay.bounds, { x: 0, y: 0, width: 100, height: 100 })
  // 摘除 → 脱离；再挂 → 同一实例复用
  highlight.hide('w1')
  assert.equal(win1.contentView.children.length, 0)
  highlight.show('w1', win1, rect(0, 0, 100, 100))
  assert.equal(win1.contentView.children.length, 1)
  assert.ok(win1.contentView.children.includes(overlay))
  // 销毁级联：摘除 + 关页面清条目；再 show 重建新视图
  highlight.disposeWindow('w1')
  assert.equal(win1.contentView.children.length, 0)
  assert.equal(overlay.webContents.isDestroyed(), true)
  highlight.show('w1', win1, rect(0, 0, 100, 100))
  assert.equal(WebContentsView.instances.length, before + 2)
  // 已销毁宿主窗：show no-op，hide/dispose 不抛
  win1.destroyed = true
  highlight.show('w1', win1, rect(0, 0, 100, 100))
  highlight.hide('w1')
  highlight.disposeWindow('w1')
})

test('dropHighlight：宿主窗重建后凭引用同一性重挂（macOS 主窗关窗重开场景）', () => {
  const highlight = createDropHighlight()
  const win1 = fakeWindow('main')
  highlight.show('main', win1, rect(0, 0, 100, 100))
  const overlay = win1.contentView.children[0]
  // 旧窗销毁（contentView 随之回收），同名新窗重建后 show 重挂同一实例
  win1.destroyed = true
  const win2 = fakeWindow('main')
  highlight.show('main', win2, rect(0, 0, 200, 200))
  assert.equal(win2.contentView.children.length, 1)
  assert.ok(win2.contentView.children.includes(overlay))
  assert.deepEqual(overlay.bounds, { x: 0, y: 0, width: 200, height: 200 })
})

// —— tabstripRects 按窗格存取与清条目 ——

test('setTabstripRect：按窗格分条命中，零矩形/null 清该窗格条目，其余窗格不受影响', async () => {
  const h = createHarness()
  addWindow(h, 'w2', 'sess-1', W2_BOUNDS)
  h.controller.setTabstripRect('w2', PANE_B, rect(0, 0, 400, 40))
  h.controller.setTabstripRect('w2', PANE_C, rect(400, 0, 400, 40))

  startDrag(h)
  assert.equal(await endDrag(h, 1000, 20), 'moved-window')
  assert.equal(h.calls.move[0].targetPaneId, PANE_B)

  // 零矩形清 pane-B 条目：同点不再命中栏（无网页区矩形 → 建新窗）
  h.controller.setTabstripRect('w2', PANE_B, rect(0, 0, 0, 0))
  startDrag(h)
  assert.equal(await endDrag(h, 1000, 20), 'moved-new-window')

  // pane-C 条目仍在：pane-C 栏命中不受 pane-B 清理影响
  startDrag(h)
  assert.equal(await endDrag(h, 1400, 20), 'moved-window')
  assert.equal(h.calls.move[1].targetPaneId, PANE_C)

  // null 清 pane-C：同点不再命中
  h.controller.setTabstripRect('w2', PANE_C, null)
  startDrag(h)
  assert.equal(await endDrag(h, 1400, 20), 'moved-new-window')
})
