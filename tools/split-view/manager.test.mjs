/* eslint @typescript-eslint/explicit-function-return-type: off -- Node 主进程逻辑测试（esbuild 打包真实 manager.ts + Electron 桩） */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { build } from 'esbuild'

const here = dirname(fileURLToPath(import.meta.url))
const stub = (name) => join(here, 'stubs', name)

/**
 * 主进程邻接模块桩替换（esbuild alias 不接受相对路径键，改用 onResolve 按原样
 * import 指示符拦截）：electron 与 manager 的 main 邻接依赖换成 tools 内桩模块；
 * shared/ 纯函数（browser/splitLayout/sessions/browserShortcuts/html/url）真实打包。
 * 拦截键与 manager.ts 的 import 指示符逐字对应（本包内无同名歧义）。
 */
const stubbedImports = {
  electron: stub('electron.mjs'),
  '../extensions/store-page': stub('store-page.mjs'),
  '../extensions/dev-entry': stub('dev-entry.mjs'),
  '../updatePreparation': stub('update-preparation.mjs'),
  '../i18n': stub('i18n.mjs'),
  './devtools': stub('devtools.mjs'),
  './roundedBottomContainer': stub('rounded-bottom-container.mjs'),
  './nativeBottomCorners': stub('native-bottom-corners.mjs')
}
const stubPlugin = {
  name: 'manager-test-stubs',
  setup(builder) {
    for (const [specifier, path] of Object.entries(stubbedImports)) {
      builder.onResolve(
        { filter: new RegExp(`^${specifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) },
        () => ({
          path
        })
      )
    }
  }
}

const { outputFiles } = await build({
  stdin: {
    contents: `
      export { createTabManager } from '${join(here, '../../src/main/browser/manager.ts')}'
      export * from '${join(here, '../../src/shared/splitLayout.ts')}'
      export { WebContentsView } from '${stub('electron.mjs')}'
      export { containers } from '${stub('rounded-bottom-container.mjs')}'
      export { engineAlignCalls } from '${stub('dev-entry.mjs')}'
      export { calls as cornerCalls, takeCalls as takeCornerCalls } from '${stub('native-bottom-corners.mjs')}'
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
  createTabManager,
  leavesInOrder,
  WebContentsView,
  containers,
  engineAlignCalls,
  takeCornerCalls
} = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
)

// —— 桩面工具 ——

const HIDDEN = { x: 0, y: 0, width: 0, height: 0 }
const COLLAPSE = { x: 0, y: 0, width: 1, height: 1 }

function fakeWindow(id, width = 800, height = 600) {
  const win = {
    id,
    destroyed: false,
    isDestroyed: () => win.destroyed,
    contentSize: [width, height],
    getContentSize: () => [...win.contentSize],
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

function createHarness() {
  // 桩登记数组是进程级共享（node:test 同文件单进程顺序执行）——以 harness 创建时刻
  // 的数组长度为基线偏移换算 tab 序号，避免跨测试用例的 tab-<n> 序号碰撞
  const viewBase = WebContentsView.instances.length
  const clipBase = containers.length
  const windows = new Map()
  const manager = createTabManager((id) => windows.get(id) ?? null, {
    sessionId: 'sess-1',
    partition: 'persist:test',
    getHomepageUrl: () => '',
    getFallbackBackground: () => '#ffffff',
    getResolvedTheme: () => 'light'
  })
  windows.set('main', fakeWindow('main'))
  return { manager, windows, viewBase, clipBase }
}

function addWindow(harness, id, width, height) {
  const win = fakeWindow(id, width, height)
  harness.windows.set(id, win)
  return win
}

/** 按 tab id（tab-<n>，n = 本 manager 创建序）取其 WebContentsView 与 clipHost 桩 */
function artifactFor(harness, tabId) {
  const seq = Number(tabId.slice(4))
  return {
    view: WebContentsView.instances[harness.viewBase + seq - 1],
    clip: containers[harness.clipBase + seq - 1]
  }
}

function wcOf(harness, tabId) {
  return artifactFor(harness, tabId).view.webContents
}

const rect = (x, y, width, height) => ({ x, y, width, height })

/** I1–I4 不变量清扫：任一操作后调用 */
function assertInvariants(snapshot, label = '') {
  const leaves = leavesInOrder(snapshot.layout)
  // I4：叶 ≤ 4
  assert.ok(leaves.length <= 4, `${label} I4 叶数 ${leaves.length} 超上限`)
  // I1：每 Tab 有 paneId 且属于树中窗格；窗格非空（0-Tab 空态 = 唯一空窗格）
  const paneIds = new Set(leaves.map((leaf) => leaf.paneId))
  const tabsByPane = new Map()
  for (const tab of snapshot.tabs) {
    assert.ok(typeof tab.paneId === 'string' && tab.paneId !== '', `${label} I1 Tab 缺 paneId`)
    assert.ok(paneIds.has(tab.paneId), `${label} I1 Tab paneId 不在树中`)
    const list = tabsByPane.get(tab.paneId) ?? []
    list.push(tab)
    tabsByPane.set(tab.paneId, list)
  }
  if (snapshot.tabs.length > 0) {
    for (const paneId of paneIds) {
      assert.ok(tabsByPane.has(paneId), `${label} I1 窗格 ${paneId} 无标签`)
    }
  }
  // I2：快照 tabs 顺序 = 阅读序拼接各窗格标签栏序（窗格内保持相对序）
  const expectedOrder = []
  for (const paneId of paneIds) expectedOrder.push(...(tabsByPane.get(paneId) ?? []))
  assert.deepEqual(
    snapshot.tabs.map((tab) => tab.id),
    expectedOrder.map((tab) => tab.id),
    `${label} I2 平铺序 ≠ 阅读序`
  )
  // I3：窗口激活 Tab = 焦点窗格激活 Tab（可观察面：激活 Tab 属焦点窗格）
  if (snapshot.activeTabId !== null) {
    const active = snapshot.tabs.find((tab) => tab.id === snapshot.activeTabId)
    assert.ok(active, `${label} I3 激活 Tab 不在快照`)
    assert.equal(active.paneId, snapshot.focusedPaneId, `${label} I3 激活 Tab 不在焦点窗格`)
  }
}

// —— 单窗格等价与不变量 ——

test('单窗格：新建/切换/关闭/重排与旧模型等价，I1–I4 全程成立', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const pane1 = s1.focusedPaneId
  const s2 = h.manager.newTab()
  const t2 = s2.activeTabId
  assert.notEqual(t1, t2)
  // I1/I2：两 Tab 同窗格（单叶）、顺序 = 创建序
  assertInvariants(s2, '新建两 Tab 后')
  assert.equal(s2.tabs[0].id, t1)
  assert.equal(s2.tabs[1].id, t2)
  assert.equal(s2.tabs[0].paneId, pane1)
  assert.equal(s2.tabs[1].paneId, pane1)
  assert.equal(leavesInOrder(s2.layout).length, 1)
  // I3：激活 = 焦点窗格激活 = 最后创建
  assert.equal(s2.activeTabId, t2)
  assert.equal(s2.focusedPaneId, pane1)

  // switchTab：切到 t1；重复切已激活 no-op 返回同引用
  const s3 = h.manager.switchTab(t1, 'main')
  assert.equal(s3.activeTabId, t1)
  assertInvariants(s3, '切换后')
  const s4 = h.manager.switchTab(t1, 'main')
  assert.equal(s4, s3)

  // reorderTabs（窗格全序）：合法序生效、非法序整单拒绝
  const s5 = h.manager.reorderTabs(pane1, [t2, t1], 'main')
  assert.deepEqual(
    s5.tabs.map((tab) => tab.id),
    [t2, t1]
  )
  assertInvariants(s5, '重排后')
  assert.throws(
    () => h.manager.reorderTabs(pane1, [t1, t1], 'main'),
    /errors.tabReorderInvalidOrder/
  )
  assert.throws(() => h.manager.reorderTabs(pane1, [t1], 'main'), /errors.tabReorderInvalidOrder/)

  // closeTab：主窗最后留一 no-op
  const s6 = h.manager.closeTab(t2, 'main')
  assert.equal(s6.tabs.length, 1)
  const s7 = h.manager.closeTab(t1, 'main')
  assert.equal(s7.tabs.length, 1)
  assert.equal(s7.tabs[0].id, t1)
})

test('单窗格：setBounds 应用到挂入 view，零容器收起（悬挂）后恢复', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const pane1 = s1.focusedPaneId
  const { clip } = artifactFor(h, t1)
  // 挂入时无任何缓存 → HIDDEN
  assert.deepEqual(clip.__state.layout.rect, HIDDEN)
  // 非零上报 → 窗格矩形应用到挂入 view
  h.manager.setBounds(
    { container: rect(0, 0, 800, 600), panes: [{ paneId: pane1, rect: rect(0, 0, 800, 600) }] },
    'main'
  )
  assert.deepEqual(clip.__state.layout.rect, rect(0, 0, 800, 600))
  assert.equal(clip.__state.layout.radius, 12)
  // 零容器 = 收起信号：悬挂态下应用 1×1 收起矩形，布局缓存保留
  h.manager.setBounds({ container: HIDDEN, panes: [] }, 'main')
  assert.deepEqual(clip.__state.layout.rect, COLLAPSE)
  // 非零恢复：缓存矩形重新应用
  h.manager.setBounds(
    { container: rect(0, 0, 800, 600), panes: [{ paneId: pane1, rect: rect(0, 0, 800, 600) }] },
    'main'
  )
  assert.deepEqual(clip.__state.layout.rect, rect(0, 0, 800, 600))
})

test('单窗格：HTML 全屏进/出——扩整窗归零圆角、退出恢复缓存布局', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const pane1 = s1.focusedPaneId
  h.manager.setBounds(
    { container: rect(0, 0, 800, 600), panes: [{ paneId: pane1, rect: rect(0, 0, 800, 600) }] },
    'main'
  )
  const { clip, view } = artifactFor(h, t1)
  view.webContents.__emit('enter-html-full-screen')
  assert.equal(h.manager.getSnapshot('main').htmlFullscreen, true)
  assert.deepEqual(clip.__state.layout.rect, rect(0, 0, 800, 600))
  assert.equal(clip.__state.layout.radius, 0)
  // 全屏期间的非零上报只应用不写缓存：视图恒保持整窗矩形（fullWindowRect），
  // 上报的 400×300 不入缓存——退出后的恢复布局可证
  h.manager.setBounds(
    { container: rect(0, 0, 400, 300), panes: [{ paneId: pane1, rect: rect(0, 0, 400, 300) }] },
    'main'
  )
  assert.deepEqual(clip.__state.layout.rect, rect(0, 0, 800, 600))
  view.webContents.__emit('leave-html-full-screen')
  assert.equal(h.manager.getSnapshot('main').htmlFullscreen, false)
  // 退出恢复进入全屏前最后正常布局（800×600，而非全屏期上报的 400×300）
  assert.deepEqual(clip.__state.layout.rect, rect(0, 0, 800, 600))
  assert.equal(clip.__state.layout.radius, 12)
})

test('单窗格：detachFromWindow 全摘保活、attachToWindow 全部重挂（切会话等价）', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const s2 = h.manager.newTab()
  const t2 = s2.activeTabId
  const pane1 = s2.focusedPaneId
  h.manager.setBounds(
    { container: rect(0, 0, 800, 600), panes: [{ paneId: pane1, rect: rect(0, 0, 800, 600) }] },
    'main'
  )
  const main = h.windows.get('main')
  h.manager.detachFromWindow('main')
  assert.equal(artifactFor(h, t1).clip.__state.attachedTo, null)
  assert.equal(artifactFor(h, t2).clip.__state.attachedTo, null)
  // 切回重挂：矩形按缓存折算（容器未变 → 原矩形），页面实例保活；
  // 仅各窗格激活 view 挂入（t2 是最后新建的激活 Tab，t1 保持脱离）
  h.manager.attachToWindow('main')
  assert.equal(artifactFor(h, t2).clip.__state.attachedTo, main)
  assert.equal(artifactFor(h, t1).clip.__state.attachedTo, null) // 非激活 view 保持脱离
  assert.deepEqual(artifactFor(h, t2).clip.__state.layout.rect, rect(0, 0, 800, 600))
})

test('快照结构共享：内容未变时重复取值/无副作用命令返回同一引用', () => {
  const h = createHarness()
  h.manager.newTab()
  h.manager.newTab()
  const a = h.manager.getSnapshot('main')
  const b = h.manager.getSnapshot('main')
  assert.equal(a, b)
  // 快照推送链（emitChange 无变化）同样保引用：focusPane 到当前焦点窗格触发一次
  // 无内容变化的推送
  let pushed = null
  h.manager.onSnapshotChanged((snapshot) => {
    pushed = snapshot
  })
  h.manager.focusPane('main', a.focusedPaneId)
  assert.equal(pushed, a)
})

// —— 多窗格 ——

test('applySplitPreset two-columns：原窗格留原标签、空槽开新页、焦点恢复', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const s2 = h.manager.newTab()
  const t2 = s2.activeTabId
  const pane1 = s1.focusedPaneId
  const s3 = h.manager.applySplitPreset('main', 'two-columns')
  assertInvariants(s3, '切两栏后')
  const leaves = leavesInOrder(s3.layout)
  assert.equal(leaves.length, 2)
  const pane2 = leaves[1].paneId
  // 原窗格保原标签；空槽各开一个新标签页
  assert.deepEqual(
    s3.tabs.filter((tab) => tab.paneId === pane1).map((tab) => tab.id),
    [t1, t2]
  )
  const newTab1 = s3.tabs.find((tab) => tab.paneId === pane2)
  assert.ok(newTab1, '新窗格应有一个新标签页')
  // 阅读序：pane1 组在先、pane2 组在后（I2）
  assert.deepEqual(
    s3.tabs.map((tab) => tab.id),
    [t1, t2, newTab1.id]
  )
  // 焦点收口：预设前焦点窗格仍在树中 → 恢复
  assert.equal(s3.focusedPaneId, pane1)
  assert.equal(s3.activeTabId, t2)
  // 0-Tab 新窗格的视图已挂入并激活
  assert.equal(artifactFor(h, newTab1.id).clip.__state.attachedTo, h.windows.get('main'))
})

test('多窗格：newTab 落焦点窗格；focusPane 切焦点后新建跟随', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const pane1 = s1.focusedPaneId
  const s2 = h.manager.applySplitPreset('main', 'two-columns')
  const pane2 = leavesInOrder(s2.layout)[1].paneId
  // 焦点在 pane1 → 新建落 pane1 末位并激活（阅读序 pane2 组在后，断言认激活 Tab）
  const s3 = h.manager.newTab()
  assert.equal(s3.tabs.find((tab) => tab.id === s3.activeTabId).paneId, pane1)
  assert.equal(s3.focusedPaneId, pane1)
  // focusPane → 新建落新焦点窗格
  const s4 = h.manager.focusPane('main', pane2)
  assert.equal(s4.focusedPaneId, pane2)
  const s5 = h.manager.newTab()
  assert.equal(s5.tabs.find((tab) => tab.id === s5.activeTabId).paneId, pane2)
  assert.equal(s5.focusedPaneId, pane2)
  assertInvariants(s5, '焦点切换与新建后')
  // 未知窗格 focusPane no-op
  const s6 = h.manager.focusPane('main', 'pane-nope')
  assert.equal(s6.focusedPaneId, pane2)
})

test('多窗格：setBounds 逐窗格应用各矩形；未列出窗格按收起处理', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const pane1 = s1.focusedPaneId
  const s2 = h.manager.applySplitPreset('main', 'two-columns')
  const pane2 = leavesInOrder(s2.layout)[1].paneId
  const t2 = s2.tabs.find((tab) => tab.paneId === pane2).id
  const t3 = h.manager.newTab().activeTabId // 焦点 pane1 → pane1 双 Tab
  h.manager.switchTab(t1, 'main') // pane1 激活 = t1
  h.manager.setBounds(
    {
      container: rect(0, 0, 800, 600),
      panes: [
        { paneId: pane1, rect: rect(0, 0, 500, 600) },
        { paneId: pane2, rect: rect(500, 0, 300, 600) }
      ]
    },
    'main'
  )
  // 各窗格激活 view 应用各自矩形（applyWindowLayout）
  assert.deepEqual(artifactFor(h, t1).clip.__state.layout.rect, rect(0, 0, 500, 600))
  assert.deepEqual(artifactFor(h, t2).clip.__state.layout.rect, rect(500, 0, 300, 600))
  // 未列出窗格：缓存删除 → HIDDEN 收起
  h.manager.setBounds(
    { container: rect(0, 0, 800, 600), panes: [{ paneId: pane1, rect: rect(0, 0, 800, 600) }] },
    'main'
  )
  assert.deepEqual(artifactFor(h, t1).clip.__state.layout.rect, rect(0, 0, 800, 600))
  assert.deepEqual(artifactFor(h, t2).clip.__state.layout.rect, HIDDEN)
  // 窗格内切换标签：摘旧挂新，矩形随窗格
  h.manager.switchTab(t3, 'main')
  assert.equal(artifactFor(h, t3).clip.__state.attachedTo, h.windows.get('main'))
  assert.deepEqual(artifactFor(h, t3).clip.__state.layout.rect, rect(0, 0, 800, 600))
  assert.equal(artifactFor(h, t1).clip.__state.attachedTo, null)
})

test('setSplitRatio：钳制 0.25–0.75、未知分叉错误上抛', () => {
  const h = createHarness()
  h.manager.newTab()
  const s2 = h.manager.applySplitPreset('main', 'two-columns')
  // two-columns 骨架的唯一分叉 nodeId = p1（presetSkeleton 按调用内序命名）
  const forkId = s2.layout.nodeId
  assert.equal(forkId, 'p1')
  const s3 = h.manager.setSplitRatio('main', forkId, 0.3)
  assert.equal(s3.layout.ratio, 0.3)
  const s4 = h.manager.setSplitRatio('main', forkId, 0.9)
  assert.equal(s4.layout.ratio, 0.75)
  const s5 = h.manager.setSplitRatio('main', forkId, 0.1)
  assert.equal(s5.layout.ratio, 0.25)
  assert.throws(() => h.manager.setSplitRatio('main', 'fork-nope', 0.5), /找不到分叉/)
})

test('closeTab 关掉窗格唯一标签：窗格移除、焦点按相邻规则转移（removePaneIfEmpty）', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const pane1 = s1.focusedPaneId
  const s2 = h.manager.applySplitPreset('main', 'two-columns')
  const pane2 = leavesInOrder(s2.layout)[1].paneId
  const t2 = s2.tabs.find((tab) => tab.paneId === pane2).id
  const s3 = h.manager.closeTab(t2, 'main')
  assertInvariants(s3, '关右窗格唯一 Tab 后')
  // 窗格移除 → 单叶；焦点回 pane1
  assert.deepEqual(
    leavesInOrder(s3.layout).map((leaf) => leaf.paneId),
    [pane1]
  )
  assert.equal(s3.focusedPaneId, pane1)
  assert.equal(s3.activeTabId, t1)
  assert.deepEqual(
    s3.tabs.map((tab) => tab.id),
    [t1]
  )
  // 被关 Tab 的 webContents 已销毁
  assert.equal(wcOf(h, t2).isDestroyed(), true)
})

test('applySplitPreset quad：四窗格各一页（I4 上限）；多窗格再切预设 no-op（2026-12-12 收窄）', () => {
  const h = createHarness()
  const t1 = h.manager.newTab().activeTabId
  const s2 = h.manager.applySplitPreset('main', 'quad')
  const leaves4 = leavesInOrder(s2.layout)
  assert.equal(leaves4.length, 4)
  assertInvariants(s2, '四宫格后')
  for (const leaf of leaves4) {
    assert.equal(s2.tabs.filter((tab) => tab.paneId === leaf.paneId).length, 1)
  }
  // 四宫格各窗格标签按阅读序为 [t1, t2, t3, t4]
  const quadIds = s2.tabs.map((tab) => tab.id)
  assert.deepEqual(quadIds, [t1, ...quadIds.slice(1)])
  // 2026-12-12 规则收窄：预设只在单窗格可用——多窗格再切预设一律 no-op（返回快照
  // 引用相等 = 零改动），树形只能经 splitPaneAt / 拖拽落区调整
  const s3 = h.manager.applySplitPreset('main', 'two-columns')
  assert.equal(s3, s2)
  assert.equal(leavesInOrder(s3.layout).length, 4)
  assert.deepEqual(
    s3.tabs.map((tab) => tab.id),
    quadIds
  )
})

test('applySplitPreset 多窗格 no-op：预设对已分栏窗口零副作用', () => {
  const h = createHarness()
  h.manager.newTab()
  const s2 = h.manager.applySplitPreset('main', 'two-columns')
  // 两种预设均 no-op：布局、标签、焦点全不动（结构共享使快照引用相等）
  const s3 = h.manager.applySplitPreset('main', 'two-rows')
  assert.equal(s3, s2)
  const s4 = h.manager.applySplitPreset('main', 'quad')
  assert.equal(s4, s2)
  assert.equal(leavesInOrder(s4.layout).length, 2)
  assertInvariants(s4, '多窗格预设 no-op 后')
  assert.equal(s4.tabs.length, 2)
})

// —— 2026-12-12 规则收窄：splitPaneAt（窗格按钮径的按方向拆分） ——

test('splitPaneAt 根叶横拆/纵拆：新窗格右/下侧、新窗格各开新页、焦点收口回原窗格', () => {
  // 横拆（horizontal → zone 'right'，新叶在阅读序后位）
  const h1 = createHarness()
  const s1 = h1.manager.newTab()
  const t1 = s1.activeTabId
  const pane1 = s1.focusedPaneId
  const s2 = h1.manager.splitPaneAt('main', pane1, 'horizontal')
  assertInvariants(s2, '根叶横拆后')
  const leaves2 = leavesInOrder(s2.layout)
  assert.equal(leaves2.length, 2)
  assert.equal(leaves2[0].paneId, pane1, '原窗格保留左位')
  const paneR = leaves2[1].paneId
  // 新窗格各开一个新标签页（原窗格标签不动）
  assert.equal(s2.tabs.filter((tab) => tab.paneId === paneR).length, 1)
  assert.deepEqual(
    s2.tabs.filter((tab) => tab.paneId === pane1).map((tab) => tab.id),
    [t1]
  )
  // 焦点收口回拆分前焦点窗格（原窗格），激活 Tab 不变
  assert.equal(s2.focusedPaneId, pane1)
  assert.equal(s2.activeTabId, t1)
  // 新窗格视图已挂入并激活其新页
  const newPaneTabId = s2.tabs.find((tab) => tab.paneId === paneR).id
  assert.equal(artifactFor(h1, newPaneTabId).clip.__state.attachedTo, h1.windows.get('main'))

  // 纵拆（vertical → zone 'bottom'，新叶在下）
  const h2 = createHarness()
  const p1 = h2.manager.newTab().focusedPaneId
  const s3 = h2.manager.splitPaneAt('main', p1, 'vertical')
  assertInvariants(s3, '根叶纵拆后')
  const rowsLeaves = leavesInOrder(s3.layout)
  assert.equal(rowsLeaves.length, 2)
  assert.equal(rowsLeaves[0].paneId, p1)
  // 纵切根：树形 = vertical [p1, 新叶]
  assert.equal(s3.layout.direction, 'vertical')
})

test('splitPaneAt 深度 1 垂直于父方向成功：横分叉子窗格上下拆出第三窗格', () => {
  const h = createHarness()
  const pane1 = h.manager.newTab().focusedPaneId
  const s2 = h.manager.splitPaneAt('main', pane1, 'horizontal')
  const pane2 = leavesInOrder(s2.layout)[1].paneId
  const tabsBefore = s2.tabs.length
  // 横分叉的子窗格按交替规则上下拆（'vertical'）→ 深度 2 嵌套，叶数 3
  const s3 = h.manager.splitPaneAt('main', pane2, 'vertical')
  assertInvariants(s3, '深度 1 纵拆后')
  const leaves = leavesInOrder(s3.layout)
  assert.equal(leaves.length, 3)
  // 树形恒逐层交替：根 horizontal，被拆子树 vertical
  assert.equal(s3.layout.direction, 'horizontal')
  const rightSubtree = s3.layout.children[1]
  assert.equal(rightSubtree.direction, 'vertical')
  assert.equal(rightSubtree.children[0].paneId, pane2)
  // 新窗格开新页（共 3 页：2 旧 + 1 新）
  assert.equal(s3.tabs.length, tabsBefore + 1)
  // 焦点收口回拆分前焦点窗格（第一次拆分后焦点在 pane1，本轮拆分不改变它）
  assert.equal(s3.focusedPaneId, pane1)
})

test('splitPaneAt no-op 矩阵：错误方向 / 深度 2 / 叶满 4 / 全屏 / 未知窗格', () => {
  const h = createHarness()
  const pane1 = h.manager.newTab().focusedPaneId
  const s1 = h.manager.splitPaneAt('main', pane1, 'horizontal')
  const pane2 = leavesInOrder(s1.layout)[1].paneId
  // 错误方向（horizontal 分叉子只能 vertical）：no-op 返回同引用快照
  assert.equal(h.manager.splitPaneAt('main', pane1, 'horizontal'), s1)
  assert.equal(h.manager.splitPaneAt('main', pane2, 'horizontal'), s1)
  // 深度 1 正确方向推进到四叶（vertical → 每窗格深度 2）
  h.manager.splitPaneAt('main', pane1, 'vertical')
  const s3 = h.manager.splitPaneAt('main', pane2, 'vertical')
  assert.equal(leavesInOrder(s3.layout).length, 4)
  assertInvariants(s3, '四叶后')
  // 深度 2：任一窗格任一方向 no-op
  for (const leaf of leavesInOrder(s3.layout)) {
    assert.equal(h.manager.splitPaneAt('main', leaf.paneId, 'horizontal'), s3)
    assert.equal(h.manager.splitPaneAt('main', leaf.paneId, 'vertical'), s3)
  }
  // 全屏期间布局命令不生效：no-op
  const activeId = s3.activeTabId
  artifactFor(h, activeId).view.webContents.__emit('enter-html-full-screen')
  const s4 = h.manager.splitPaneAt('main', leavesInOrder(s3.layout)[0].paneId, 'horizontal')
  assert.equal(leavesInOrder(s4.layout).length, 4)
  // 未知窗格 no-op
  assert.equal(h.manager.splitPaneAt('main', 'pane-nope', 'horizontal'), s4)
  wcOf(h, activeId).__emit('leave-html-full-screen')
})

test('多窗格 HTML 全屏：只挂全屏一个视图、其余摘下保活，退出全部重挂', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const pane1 = s1.focusedPaneId
  const s2 = h.manager.applySplitPreset('main', 'two-columns')
  const pane2 = leavesInOrder(s2.layout)[1].paneId
  const t2 = s2.tabs.find((tab) => tab.paneId === pane2).id
  h.manager.setBounds(
    {
      container: rect(0, 0, 800, 600),
      panes: [
        { paneId: pane1, rect: rect(0, 0, 500, 600) },
        { paneId: pane2, rect: rect(500, 0, 300, 600) }
      ]
    },
    'main'
  )
  assert.equal(artifactFor(h, t1).clip.__state.attachedTo, h.windows.get('main'))
  assert.equal(artifactFor(h, t2).clip.__state.attachedTo, h.windows.get('main'))
  // pane2 的激活 Tab 进入全屏：焦点随全屏转移、pane1 摘下保活、pane2 扩整窗
  wcOf(h, t2).__emit('enter-html-full-screen')
  const s3 = h.manager.getSnapshot('main')
  assert.equal(s3.htmlFullscreen, true)
  assert.equal(s3.focusedPaneId, pane2)
  assert.equal(s3.activeTabId, t2)
  assert.deepEqual(artifactFor(h, t2).clip.__state.layout.rect, rect(0, 0, 800, 600))
  assert.equal(artifactFor(h, t1).clip.__state.attachedTo, null)
  // 退出：全部窗格激活视图重挂，全屏 Tab 收回窗格矩形
  wcOf(h, t2).__emit('leave-html-full-screen')
  const s4 = h.manager.getSnapshot('main')
  assert.equal(s4.htmlFullscreen, false)
  assert.equal(artifactFor(h, t1).clip.__state.attachedTo, h.windows.get('main'))
  assert.equal(artifactFor(h, t2).clip.__state.attachedTo, h.windows.get('main'))
  assert.deepEqual(artifactFor(h, t2).clip.__state.layout.rect, rect(500, 0, 300, 600))
  assertInvariants(s4, '退出全屏后')
})

// —— tab 右键菜单原语（2026-12-14 交互调整）——

test('tabMenuState：多窗格三项全真；窗格末标签 closeRight=false', () => {
  const h = createHarness()
  h.manager.newTab()
  h.manager.newTab()
  h.manager.newTab()
  const s2 = h.manager.applySplitPreset('main', 'two-columns')
  const leaves = leavesInOrder(s2.layout)
  const pane1 = leaves[0].paneId
  const pane2 = leaves[1].paneId
  const pane1Ids = s2.tabs.filter((tab) => tab.paneId === pane1).map((tab) => tab.id)
  const t2 = s2.tabs.find((tab) => tab.paneId === pane2).id
  const st1 = h.manager.tabMenuState('main', pane1Ids[0])
  assert.deepEqual(st1, { closeCurrent: true, closeAll: true, closeRight: true })
  // 窗格末标签：closeRight=false，其余照真
  const stLast = h.manager.tabMenuState('main', pane1Ids[pane1Ids.length - 1])
  assert.deepEqual(stLast, { closeCurrent: true, closeAll: true, closeRight: false })
  // pane2 单标签：closeRight=false、closeAll=true（多窗格无守卫面）
  assert.deepEqual(h.manager.tabMenuState('main', t2), {
    closeCurrent: true,
    closeAll: true,
    closeRight: false
  })
})

test('tabMenuState：主窗整窗仅一标签时 closeCurrent/closeAll 均假（最后留一守卫呈现）', () => {
  const h = createHarness()
  const t1 = h.manager.newTab().activeTabId
  assert.deepEqual(h.manager.tabMenuState('main', t1), {
    closeCurrent: false,
    closeAll: false,
    closeRight: false
  })
  // 主窗唯一窗格多标签：closeAll 真（守卫后仍可关除锚点外全部）
  const t2 = h.manager.newTab().activeTabId
  assert.deepEqual(h.manager.tabMenuState('main', t1), {
    closeCurrent: true,
    closeAll: true,
    closeRight: true
  })
  assert.deepEqual(h.manager.tabMenuState('main', t2), {
    closeCurrent: true,
    closeAll: true,
    closeRight: false
  })
  // stale id：null
  assert.equal(h.manager.tabMenuState('main', 'tab-999'), null)
})

test('closePaneTabs：多窗格全关移除窗格、webContents 销毁、单次快照收口', () => {
  const h = createHarness()
  h.manager.newTab()
  h.manager.newTab()
  const s2 = h.manager.applySplitPreset('main', 'two-columns')
  const pane2 = leavesInOrder(s2.layout)[1].paneId
  const t2 = s2.tabs.find((tab) => tab.paneId === pane2).id
  let pushes = 0
  h.manager.onSnapshotChanged(() => {
    pushes += 1
  })
  const s3 = h.manager.closePaneTabs('main', t2)
  assertInvariants(s3, '窗格全关后')
  assert.deepEqual(
    leavesInOrder(s3.layout).map((leaf) => leaf.paneId),
    leavesInOrder(s2.layout)
      .slice(0, 1)
      .map((leaf) => leaf.paneId)
  )
  assert.equal(s3.tabs.length, 2)
  assert.equal(wcOf(h, t2).isDestroyed(), true)
  // 单次 emitChange 收口（严格 1 次；拆除路径内部无 emit）
  assert.equal(pushes, 1, `快照推送次数异常：${pushes}`)
})

test('closePaneTabs：主窗唯一窗格整窗即窗格时保留锚点（最后留一守卫）', () => {
  const h = createHarness()
  const t1 = h.manager.newTab().activeTabId
  const t2 = h.manager.newTab().activeTabId
  // 锚点 t1：关 t2 保 t1
  const s3 = h.manager.closePaneTabs('main', t1)
  assert.deepEqual(
    s3.tabs.map((tab) => tab.id),
    [t1]
  )
  assert.equal(s3.activeTabId, t1)
  assert.equal(wcOf(h, t2).isDestroyed(), true)
  assert.equal(wcOf(h, t1).isDestroyed(), false)
  // 再发一次：无可关 → no-op
  const s4 = h.manager.closePaneTabs('main', t1)
  assert.equal(s4.tabs.length, 1)
})

test('closePaneTabs：独立窗单窗格全关至空（窗格保留，收口走 registry 空作用域面）', () => {
  const h = createHarness()
  const t1 = h.manager.newTab().activeTabId
  addWindow(h, 'win-1', 600, 400)
  h.manager.moveTabToWindow(t1, 'main', 'win-1')
  const t2 = h.manager.newUserTab('win-1').activeTabId
  const s3 = h.manager.closePaneTabs('win-1', t1)
  assert.equal(s3.tabs.length, 0)
  // 唯一窗格保留路径：激活槽须清空（快照 activeTabId 不得指向已销毁 Tab，I3）
  assert.equal(s3.activeTabId, null)
  assert.equal(wcOf(h, t1).isDestroyed(), true)
  assert.equal(wcOf(h, t2).isDestroyed(), true)
})

test('closeTabsToRight：右关销毁、锚点保留、激活槽被关时激活锚点', () => {
  const h = createHarness()
  const t1 = h.manager.newTab().activeTabId
  const t2 = h.manager.newTab().activeTabId
  const t3 = h.manager.newTab().activeTabId
  // t3 为激活位；关 t2 右侧 → 仅 t3 被关，激活位修复为锚点 t2
  const s3 = h.manager.closeTabsToRight('main', t2)
  assert.deepEqual(
    s3.tabs.map((tab) => tab.id),
    [t1, t2]
  )
  assert.equal(s3.activeTabId, t2)
  assert.equal(wcOf(h, t3).isDestroyed(), true)
  assert.equal(wcOf(h, t2).isDestroyed(), false)
  // t2 已是窗格末标签：no-op
  const s4 = h.manager.closeTabsToRight('main', t2)
  assert.equal(s4.tabs.length, 2)
})

test('closeTabsToRight / closePaneTabs：stale id no-op 快照', () => {
  const h = createHarness()
  const t1 = h.manager.newTab().activeTabId
  const s2 = h.manager.closeTabsToRight('main', 'tab-999')
  assert.deepEqual(
    s2.tabs.map((tab) => tab.id),
    [t1]
  )
  const s3 = h.manager.closePaneTabs('main', 'tab-999')
  assert.deepEqual(
    s3.tabs.map((tab) => tab.id),
    [t1]
  )
})

// —— 跨窗迁移 ——

test('moveTabToWindow：目标窗格重 assign、源窗格变空即移除、目标即时挂入', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const s2 = h.manager.newTab()
  const t2 = s2.activeTabId
  const pane1 = s1.focusedPaneId
  addWindow(h, 'win-1', 600, 400)
  h.manager.moveTabToWindow(t1, 'main', 'win-1')
  const mainSnap = h.manager.getSnapshot('main')
  const winSnap = h.manager.getSnapshot('win-1')
  assertInvariants(mainSnap, '迁出后主窗')
  assertInvariants(winSnap, '迁入后独立窗')
  // 源窗格（唯一窗格）保留空态；剩余 Tab 留守原窗格
  assert.deepEqual(
    mainSnap.tabs.map((tab) => tab.id),
    [t2]
  )
  assert.equal(mainSnap.tabs[0].paneId, pane1)
  // 目标窗格 = 目标窗焦点窗格，paneId 重 assign
  const moved = winSnap.tabs[0]
  assert.equal(moved.id, t1)
  assert.equal(winSnap.focusedPaneId, moved.paneId)
  assert.notEqual(moved.paneId, pane1)
  assert.equal(winSnap.activeTabId, t1)
  // 目标窗已就绪 → activate 收尾即时挂入
  assert.equal(artifactFor(h, t1).clip.__state.attachedTo, h.windows.get('win-1'))
  // 同一会话两窗各有一份布局
  assert.equal(leavesInOrder(mainSnap.layout).length, 1)
  assert.equal(leavesInOrder(winSnap.layout).length, 1)
  assert.notEqual(mainSnap.layout, winSnap.layout)
})

test('mergeAllTabsToMain：标签按序追加主窗焦点窗格末位、激活页保留、源窗格收尾', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const paneMain = s1.focusedPaneId
  addWindow(h, 'win-1', 600, 400)
  h.manager.moveTabToWindow(t1, 'main', 'win-1')
  const t2 = h.manager.newUserTab('win-1').activeTabId
  // win-1 激活页 = t2（合并后主窗应激活它）
  h.manager.mergeAllTabsToMain('win-1')
  const mainSnap = h.manager.getSnapshot('main')
  assertInvariants(mainSnap, '合并回主窗后')
  assert.deepEqual(
    mainSnap.tabs.map((tab) => tab.id),
    [t1, t2]
  )
  for (const tab of mainSnap.tabs) assert.equal(tab.paneId, paneMain)
  assert.equal(mainSnap.activeTabId, t2)
  assert.equal(mainSnap.focusedPaneId, paneMain)
  // 源窗 0-Tab 合法空态（唯一窗格保留）
  const winSnap = h.manager.getSnapshot('win-1')
  assert.deepEqual(winSnap.tabs, [])
  assert.equal(winSnap.activeTabId, null)
})

test('tearOffTab：目标窗只置激活位不挂 view（防白屏时序）、源窗格收尾', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const pane1 = s1.focusedPaneId
  addWindow(h, 'win-2', 600, 400)
  h.manager.tearOffTab(t1, 'main', 'win-2')
  const winSnap = h.manager.getSnapshot('win-2')
  assertInvariants(winSnap, 'tear-off 后')
  assert.equal(winSnap.activeTabId, t1)
  assert.equal(winSnap.focusedPaneId, winSnap.tabs[0].paneId)
  // 只置位不挂 view：建窗 ready-to-show 后 attachToWindow 重挂
  assert.equal(artifactFor(h, t1).clip.__state.attachedTo, null)
  // 源窗空态（唯一窗格保留）
  const mainSnap = h.manager.getSnapshot('main')
  assert.deepEqual(mainSnap.tabs, [])
  assert.equal(leavesInOrder(mainSnap.layout).length, 1)
  assert.notEqual(
    mainSnap.layout.paneId,
    pane1 === undefined ? '' : leavesInOrder(winSnap.layout)[0].paneId
  )
})

test('destroyTabsInWindow：销毁 webContents 并清全部窗格槽位；窗格 id 不复用', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const paneMain = s1.focusedPaneId
  addWindow(h, 'win-1', 600, 400)
  h.manager.tearOffTab(t1, 'main', 'win-1')
  const oldPaneId = h.manager.getSnapshot('win-1').tabs[0].paneId
  h.manager.destroyTabsInWindow('win-1')
  assert.equal(wcOf(h, t1).isDestroyed(), true)
  const winSnap = h.manager.getSnapshot('win-1')
  assert.deepEqual(winSnap.tabs, [])
  assert.equal(winSnap.activeTabId, null)
  assert.equal(winSnap.focusedPaneId, null)
  // 布局槽已清：快照回落单空叶占位
  assert.deepEqual(winSnap.layout, { type: 'pane', paneId: '', activeTabId: null })
  // 窗格 id 会话存活期间不复用：重建窗格分配新 id
  const t2 = h.manager.newTab().activeTabId // 主窗新建
  h.manager.moveTabToWindow(t2, 'main', 'win-1')
  const rebuilt = h.manager.getSnapshot('win-1').tabs[0].paneId
  assert.notEqual(rebuilt, oldPaneId)
  assert.notEqual(rebuilt, paneMain)
})

test('引擎对齐：挂摘与焦点变化后对齐焦点窗格激活 Tab（notifyEngineTab）', () => {
  const h = createHarness()
  engineAlignCalls.length = 0
  h.manager.newTab()
  const s2 = h.manager.applySplitPreset('main', 'two-columns')
  const pane2 = leavesInOrder(s2.layout)[1].paneId
  engineAlignCalls.length = 0
  h.manager.focusPane('main', pane2)
  assert.ok(engineAlignCalls.length > 0, 'focusPane 应触发引擎对齐')
})

// —— B8 splitTabToPane / getPaneRects（拖拽分栏的原语面） ——

test('splitTabToPane 同窗单窗格拆分：被拖 Tab 进新窗格并激活，唯一源窗格补新页（两窗格落地）', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const pane1 = s1.focusedPaneId
  h.manager.setBounds(
    { container: rect(0, 0, 800, 600), panes: [{ paneId: pane1, rect: rect(0, 0, 800, 600) }] },
    'main'
  )
  const s2 = h.manager.splitTabToPane(t1, 'main', 'main', pane1, 'right')
  assertInvariants(s2, '单窗格拆分后')
  const leaves = leavesInOrder(s2.layout)
  // right 拆分：老叶在前、新叶在后
  assert.equal(leaves.length, 2)
  assert.equal(leaves[0].paneId, pane1)
  const newPane = leaves[1].paneId
  // 被拖 Tab paneId 路由到新窗格并激活（拆分意图的焦点在被拖 Tab）
  const moved = s2.tabs.find((tab) => tab.id === t1)
  assert.equal(moved.paneId, newPane)
  assert.equal(s2.focusedPaneId, newPane)
  assert.equal(s2.activeTabId, t1)
  // 唯一源窗格变空 → 补一个新标签页（源窗格保留）
  const sourceTabs = s2.tabs.filter((tab) => tab.paneId === pane1)
  assert.equal(sourceTabs.length, 1)
  assert.notEqual(sourceTabs[0].id, t1)
  // 新窗格视图即时挂入（activate 收尾）
  assert.equal(artifactFor(h, t1).clip.__state.attachedTo, h.windows.get('main'))
})

test('splitTabToPane 同窗多窗格拆分：源窗格变空即移除、焦点落新窗格', () => {
  const h = createHarness()
  const t1 = h.manager.newTab().activeTabId
  h.manager.applySplitPreset('main', 'two-columns')
  const before = h.manager.getSnapshot('main')
  const paneA = before.tabs.find((tab) => tab.id === t1).paneId
  const paneB = leavesInOrder(before.layout)
    .map((leaf) => leaf.paneId)
    .find((id) => id !== paneA)
  const s3 = h.manager.splitTabToPane(t1, 'main', 'main', paneA, 'right')
  assertInvariants(s3, '多窗格拆分后')
  const leaves = leavesInOrder(s3.layout)
  // paneA 变空被移除，其叶位由新窗格顶替（原 paneA 位置的 right 拆分折叠回单叶）
  assert.equal(leaves.length, 2)
  const newPane = leaves.find((leaf) => leaf.paneId !== paneB).paneId
  assert.equal(s3.tabs.find((tab) => tab.id === t1).paneId, newPane)
  assert.equal(s3.focusedPaneId, newPane)
  assert.equal(s3.activeTabId, t1)
  assert.ok(!leaves.some((leaf) => leaf.paneId === paneA), '空源窗格应被移除')
})

test('splitTabToPane 跨窗拆分：目标窗新窗格收编被拖 Tab，源窗唯一窗格补新页', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  const paneMain = s1.focusedPaneId
  addWindow(h, 'win-1', 600, 400)
  h.manager.newUserTab('win-1')
  const paneWin = h.manager.getSnapshot('win-1').focusedPaneId
  const mainSnap = h.manager.splitTabToPane(t1, 'main', 'win-1', paneWin, 'bottom')
  assertInvariants(mainSnap, '源窗迁出后')
  // 源窗唯一窗格变空 → 补新页（Tab 原位不丢）
  assert.equal(mainSnap.tabs.length, 1)
  assert.equal(mainSnap.tabs[0].paneId, paneMain)
  assert.notEqual(mainSnap.tabs[0].id, t1)
  // 目标窗：bottom 拆分 → 纵切两叶，老叶在前、新叶在后且收编被拖 Tab
  const winSnap = h.manager.getSnapshot('win-1')
  assertInvariants(winSnap, '目标窗拆分后')
  const winLeaves = leavesInOrder(winSnap.layout)
  assert.equal(winLeaves.length, 2)
  assert.equal(winLeaves[0].paneId, paneWin)
  const movedPane = winSnap.tabs.find((tab) => tab.id === t1).paneId
  assert.equal(movedPane, winLeaves[1].paneId)
  assert.equal(winSnap.focusedPaneId, movedPane)
  assert.equal(winSnap.activeTabId, t1)
  // 目标窗已就绪 → activate 收尾即时挂入
  assert.equal(artifactFor(h, t1).clip.__state.attachedTo, h.windows.get('win-1'))
})

test('splitTabToPane 前置守卫：满四叶/center 抛错、未知窗格与失效 Tab no-op、全屏抛错', () => {
  const h = createHarness()
  const t1 = h.manager.newTab().activeTabId
  const s1 = h.manager.applySplitPreset('main', 'quad')
  const paneIds = leavesInOrder(s1.layout).map((leaf) => leaf.paneId)
  // 满 4 叶：splitPane 上抛（拖拽控制器按窗格矩形数预判退化移入，不进本原语）
  assert.throws(() => h.manager.splitTabToPane(t1, 'main', 'main', paneIds[0], 'left'), /最多/)
  assert.throws(() => h.manager.splitTabToPane(t1, 'main', 'main', paneIds[0], 'center'), /center/)
  const before = h.manager.getSnapshot('main')
  // 未知窗格 no-op 返回源快照（引用相等 = 零改动）
  assert.equal(h.manager.splitTabToPane(t1, 'main', 'main', 'pane-unknown', 'left'), before)
  // 失效 Tab no-op
  assert.equal(h.manager.splitTabToPane('tab-404', 'main', 'main', paneIds[0], 'left'), before)
  // 全屏期间布局命令不生效：抛错（拖拽控制器回退移入）
  const pane1 = h.manager.getSnapshot('main').focusedPaneId
  const { view } = artifactFor(h, t1)
  view.webContents.__emit('enter-html-full-screen')
  assert.throws(() => h.manager.splitTabToPane(t1, 'main', 'main', pane1, 'left'), /全屏/)
})

test('getPaneRects：正常逐叶矩形、未列出窗格（收起）不列入、悬挂空集、全屏单叶整窗', () => {
  const h = createHarness()
  h.manager.newTab()
  const s1 = h.manager.applySplitPreset('main', 'two-columns')
  const panes = leavesInOrder(s1.layout).map((leaf) => leaf.paneId)
  h.manager.setBounds(
    {
      container: rect(0, 0, 800, 600),
      panes: [
        { paneId: panes[0], rect: rect(0, 0, 400, 600) },
        { paneId: panes[1], rect: rect(400, 0, 400, 600) }
      ]
    },
    'main'
  )
  assert.deepEqual(h.manager.getPaneRects('main'), [
    { paneId: panes[0], rect: rect(0, 0, 400, 600) },
    { paneId: panes[1], rect: rect(400, 0, 400, 600) }
  ])
  // 未列出的窗格按收起处理（HIDDEN_RECT 缓存）→ 不列入
  h.manager.setBounds(
    { container: rect(0, 0, 800, 600), panes: [{ paneId: panes[0], rect: rect(0, 0, 400, 600) }] },
    'main'
  )
  assert.deepEqual(h.manager.getPaneRects('main'), [
    { paneId: panes[0], rect: rect(0, 0, 400, 600) }
  ])
  // 悬挂（零容器收起信号）→ 空集
  h.manager.setBounds({ container: rect(0, 0, 0, 0), panes: [] }, 'main')
  assert.deepEqual(h.manager.getPaneRects('main'), [])
  // 恢复后切焦点到第二窗格并进入 HTML 全屏：单叶整窗（全屏 Tab 所在窗格）
  h.manager.setBounds(
    {
      container: rect(0, 0, 800, 600),
      panes: [
        { paneId: panes[0], rect: rect(0, 0, 400, 600) },
        { paneId: panes[1], rect: rect(400, 0, 400, 600) }
      ]
    },
    'main'
  )
  const activeId = h.manager.focusPane('main', panes[1]).activeTabId
  const { view } = artifactFor(h, activeId)
  view.webContents.__emit('enter-html-full-screen')
  assert.deepEqual(h.manager.getPaneRects('main'), [
    { paneId: panes[1], rect: rect(0, 0, 800, 600) }
  ])
})

test('moveTabToWindow 窗格定向：插入位按窗格自身序列计、其余窗格相对序不受扰动、未知窗格回退焦点窗格', () => {
  // 场景基座：main 有 t1（tab-1）；win-1 两窗格 paneW1（tab-2）/ paneW2（tab-3，
  // 预设空槽填充），阅读序 [paneW1, paneW2]。快照断言取 win-1 作用域
  //（moveTabToWindow 返回源作用域快照）
  const build = () => {
    const h = createHarness()
    h.manager.newTab()
    const t1 = h.manager.getSnapshot('main').activeTabId
    addWindow(h, 'win-1', 800, 600)
    h.manager.newUserTab('win-1')
    h.manager.applySplitPreset('win-1', 'two-columns')
    const winPanes = leavesInOrder(h.manager.getSnapshot('win-1').layout).map((leaf) => leaf.paneId)
    return { h, t1, winPanes }
  }

  // index 0 → paneW1 内 [t1, tab-2]：阅读序 [t1, tab-2, tab-3]
  {
    const { h, t1, winPanes } = build()
    h.manager.moveTabToWindow(t1, 'main', 'win-1', 0, winPanes[0])
    const snap = h.manager.getSnapshot('win-1')
    assertInvariants(snap, '窗格定向 index 0')
    assert.deepEqual(
      snap.tabs.map((tab) => tab.id),
      [t1, 'tab-2', 'tab-3']
    )
    assert.equal(snap.tabs[0].paneId, winPanes[0])
  }
  // index 1 → paneW1 内 [tab-2, t1]：阅读序 [tab-2, t1, tab-3]
  {
    const { h, t1, winPanes } = build()
    h.manager.moveTabToWindow(t1, 'main', 'win-1', 1, winPanes[0])
    const snap = h.manager.getSnapshot('win-1')
    assertInvariants(snap, '窗格定向 index 1')
    assert.deepEqual(
      snap.tabs.map((tab) => tab.id),
      ['tab-2', t1, 'tab-3']
    )
    assert.equal(snap.tabs[1].paneId, winPanes[0])
  }
  // index 0 → paneW2：窗格内 [t1, tab-3]，阅读序 [tab-2, t1, tab-3]
  {
    const { h, t1, winPanes } = build()
    h.manager.moveTabToWindow(t1, 'main', 'win-1', 0, winPanes[1])
    const snap = h.manager.getSnapshot('win-1')
    assertInvariants(snap, '窗格定向另一窗格')
    assert.deepEqual(
      snap.tabs.map((tab) => tab.id),
      ['tab-2', t1, 'tab-3']
    )
    assert.equal(snap.tabs[1].paneId, winPanes[1])
  }
  // 未知窗格 → 回退焦点窗格（paneW1），插入位按窗作用域序列计（现行为）：
  // Map 序 [tab-2, tab-3, t1]，阅读序 paneW1 [tab-2, t1] / paneW2 [tab-3]
  {
    const { h, t1, winPanes } = build()
    h.manager.moveTabToWindow(t1, 'main', 'win-1', undefined, 'pane-unknown')
    const snap = h.manager.getSnapshot('win-1')
    assertInvariants(snap, '未知窗格回退')
    assert.deepEqual(
      snap.tabs.map((tab) => tab.id),
      ['tab-2', t1, 'tab-3']
    )
    assert.equal(snap.tabs[1].paneId, winPanes[0])
  }
  // 无窗格定向（缺省）保持现行为：焦点窗格 + 窗作用域末位（同上回退形态）
  {
    const { h, t1, winPanes } = build()
    h.manager.moveTabToWindow(t1, 'main', 'win-1')
    const snap = h.manager.getSnapshot('win-1')
    assertInvariants(snap, '缺省现行为')
    assert.deepEqual(
      snap.tabs.map((tab) => tab.id),
      ['tab-2', t1, 'tab-3']
    )
    assert.equal(snap.tabs[1].paneId, winPanes[0])
  }
})

test('moveTabToWindow 同窗窗格定向：跨窗格移入放行（registry 守卫只在无窗格定向时拒绝同窗）', () => {
  const h = createHarness()
  const s1 = h.manager.newTab()
  const t1 = s1.activeTabId
  h.manager.applySplitPreset('main', 'two-columns')
  const before = h.manager.getSnapshot('main')
  const paneA = before.tabs.find((tab) => tab.id === t1).paneId
  const paneB = leavesInOrder(before.layout)
    .map((leaf) => leaf.paneId)
    .find((id) => id !== paneA)
  const t2 = h.manager.newUserTab('main', paneA).activeTabId
  const snap = h.manager.moveTabToWindow(t1, 'main', 'main', 0, paneB)
  assertInvariants(snap, '同窗跨窗格移入')
  assert.equal(snap.tabs.find((tab) => tab.id === t1).paneId, paneB)
  assert.equal(snap.tabs.find((tab) => tab.id === t2).paneId, paneA)
  // 阅读序：paneA（t2）在前、paneB（t1 → 预设填充 Tab）在后
  assert.deepEqual(
    snap.tabs.map((tab) => tab.id),
    [t2, t1, 'tab-2']
  )
})

// —— B9 restoreLayout（分栏随恢复集落盘的恢复原语） ——

const paneNode = (paneId) => ({ type: 'pane', paneId })
const forkNode = (nodeId, ratio, first, second, direction = 'horizontal') => ({
  type: 'split',
  nodeId,
  direction,
  ratio,
  children: [first, second]
})

test('restoreLayout 形状拒绝：叶超限/重复 paneId/非法节点返回 false 且零槽位改动', () => {
  const h = createHarness()
  // 叶 > 4（五叶链）
  const five = forkNode(
    'f1',
    0.5,
    paneNode('pane-1'),
    forkNode(
      'f2',
      0.5,
      paneNode('pane-2'),
      forkNode(
        'f3',
        0.5,
        paneNode('pane-3'),
        forkNode('f4', 0.5, paneNode('pane-4'), paneNode('pane-5'))
      )
    )
  )
  assert.equal(h.manager.restoreLayout('main', five, 'pane-1'), false)
  // 重复 paneId
  assert.equal(
    h.manager.restoreLayout(
      'main',
      forkNode('f1', 0.5, paneNode('pane-1'), paneNode('pane-1')),
      'pane-1'
    ),
    false
  )
  // 非法节点：children 恰二破坏、direction 闭集外、ratio 非有限数、空串 paneId、非对象
  assert.equal(
    h.manager.restoreLayout(
      'main',
      {
        type: 'split',
        nodeId: 'f1',
        direction: 'horizontal',
        ratio: 0.5,
        children: [paneNode('pane-1')]
      },
      null
    ),
    false
  )
  assert.equal(
    h.manager.restoreLayout(
      'main',
      forkNode('f1', 0.5, paneNode('pane-1'), paneNode('pane-2'), 'diagonal'),
      'pane-1'
    ),
    false
  )
  assert.equal(
    h.manager.restoreLayout(
      'main',
      forkNode('f1', Number.NaN, paneNode('pane-1'), paneNode('pane-2')),
      'pane-1'
    ),
    false
  )
  assert.equal(h.manager.restoreLayout('main', paneNode(''), null), false)
  assert.equal(h.manager.restoreLayout('main', 'not-a-tree', null), false)
  // 拒绝后零槽位改动：布局仍是空态占位单叶，焦点仍 null
  const snap = h.manager.getSnapshot('main')
  assert.deepEqual(snap.layout, { type: 'pane', paneId: '', activeTabId: null })
  assert.equal(snap.focusedPaneId, null)
})

test('restoreLayout 成功：落盘 paneId 直用、焦点钳制回退首叶、有效焦点生效、叶 activeTabId 忽略', () => {
  const h = createHarness()
  // 叶带 activeTabId（写侧剥离前的快照形态）照常通过：形状校验忽略该字段
  const leafWithActive = (paneId) => ({ type: 'pane', paneId, activeTabId: 'tab-x' })
  // 焦点无效（不在树中）→ 回退首叶；落盘 paneId 原样入树（不走分配器）
  assert.equal(
    h.manager.restoreLayout(
      'main',
      forkNode('fork-7', 0.3, leafWithActive('pane-11'), leafWithActive('pane-12')),
      'pane-nope'
    ),
    true
  )
  let snap = h.manager.getSnapshot('main')
  assert.deepEqual(
    leavesInOrder(snap.layout).map((leaf) => leaf.paneId),
    ['pane-11', 'pane-12']
  )
  assert.equal(snap.layout.ratio, 0.3)
  assert.equal(snap.focusedPaneId, 'pane-11')
  // 重建后的树不带落盘残留激活态（快照叶的 activeTabId 由 activeByPane 现算，无 Tab 为 null）
  assert.deepEqual(leavesInOrder(snap.layout)[0], {
    type: 'pane',
    paneId: 'pane-11',
    activeTabId: null
  })
  assertInvariants(snap, 'restore 后')
  // 焦点有效 → 生效
  assert.equal(
    h.manager.restoreLayout(
      'main',
      forkNode('fork-7', 0.5, paneNode('pane-11'), paneNode('pane-12')),
      'pane-12'
    ),
    true
  )
  snap = h.manager.getSnapshot('main')
  assert.equal(snap.focusedPaneId, 'pane-12')
})

test('restore 后 paneSeq 不复用：恢复树后再拆分分配的窗格 id 落在落盘最大编号之后', () => {
  const h = createHarness()
  // 落盘编号恰好与分配器起点撞号（pane-1/pane-2）：不推进则新拆分窗格会复用这两个 id
  assert.equal(
    h.manager.restoreLayout(
      'main',
      forkNode('fork-7', 0.5, paneNode('pane-1'), paneNode('pane-2')),
      'pane-1'
    ),
    true
  )
  // 恢复链先建齐各窗格标签（applyRestore 同构，I1「窗格至少一标签」前提）
  h.manager.newTab('https://a.example', 'main', 'pane-1')
  h.manager.newTab('https://b.example', 'main', 'pane-2')
  // 2026-12-12 规则收窄：预设只在单窗格可用，恢复树（两叶）上的新窗格走 splitPaneAt
  const s2 = h.manager.splitPaneAt('main', 'pane-1', 'vertical')
  const ids = leavesInOrder(s2.layout).map((leaf) => leaf.paneId)
  // 阅读序：pane-1 纵切（原叶保上位），新分配 pane-3 为其下叶（不复用落盘编号 pane-1/pane-2）
  assert.deepEqual(ids, ['pane-1', 'pane-3', 'pane-2'])
  assertInvariants(s2, 'restore 后拆分')
})

test('restore 后 newTab：paneId 命中落指定窗格、不在树中回退焦点窗格（newTab 既有语义）', () => {
  const h = createHarness()
  assert.equal(
    h.manager.restoreLayout(
      'main',
      forkNode('fork-7', 0.5, paneNode('pane-11'), paneNode('pane-12')),
      'pane-12'
    ),
    true
  )
  // paneId 命中树中窗格 → 落指定窗格；activate 随之把焦点带到该窗格
  const a = h.manager.newTab('https://a.example', 'main', 'pane-11')
  assert.equal(a.tabs[0].paneId, 'pane-11')
  assert.equal(a.focusedPaneId, 'pane-11')
  // paneId 不在树中（越权/悬空 id）→ newTab 既有回退语义：落当前焦点窗格。
  // （applyRestore 的「paneId 不在树 → 追加阅读序末叶」是显式传末叶 paneId 的编排层
  // 行为，端到端覆盖见 persist.test.mjs 的 applyRestore 链路组）
  const b = h.manager.newTab('https://b.example', 'main', 'pane-99')
  assert.equal(b.tabs[1].paneId, 'pane-11')
  // paneId 缺省 → 落焦点窗格
  h.manager.focusPane('main', 'pane-12')
  const c = h.manager.newTab('https://c.example', 'main')
  assert.equal(c.tabs[2].paneId, 'pane-12')
  assertInvariants(c, 'restore 后逐条建标签')
})

// —— 原生底角按窗口聚合（2026-12-12 验收修复回归）——
// 缺陷：分栏后同窗口多个 BottomRoundedContainer 各自调单矩形桥，蒙版状态按窗口
// 存一份，后到者清掉先到者——四宫格下只有「最后调用」的那个窗格有圆弧。修复后
// 由 manager 聚合全部挂入容器的矩形，一次写入多矩形入口。
// 平台门控：原生桥仅 darwin 生效（nativeBottomCorners 对非 darwin 直接 return），
// 非 macOS runner 断言桥调用必败——与 browser-corners smoke 的「仅 macOS」口径一致。

test(
  '原生底角：四窗格一次聚合写入 4 个矩形，而非逐容器互相覆盖',
  { skip: process.platform !== 'darwin' && '原生桥仅 macOS 生效' },
  () => {
    const h = createHarness()
    h.manager.newTab('https://a.example')
    h.manager.applySplitPreset('main', 'quad')
    const snap = h.manager.getSnapshot('main')
    const leaves = leavesInOrder(snap.layout)
    assert.equal(leaves.length, 4)
    takeCornerCalls()
    // 触发一次全窗布局应用（setBounds 载荷 → applyWindowLayout → 聚合）
    h.manager.setBounds(
      {
        container: { x: 0, y: 0, width: 800, height: 600 },
        panes: leaves.map((leaf, index) => ({
          paneId: leaf.paneId,
          rect: { x: (index % 2) * 400, y: Math.floor(index / 2) * 300, width: 400, height: 300 }
        }))
      },
      'main'
    )
    // 聚合语义：本次只应有 1 次写入、且该次携带全部 4 个窗格矩形
    const writes = takeCornerCalls()
    const windowWrites = writes.filter((call) => call.window === h.windows.get('main'))
    assert.equal(windowWrites.length, 1, '应为一次聚合写入')
    assert.equal(windowWrites[0].rects.length, 4, '应一次携带 4 个窗格矩形')
    assert.deepEqual(
      windowWrites[0].rects.map((rect) => rect.x).sort((a, b) => a - b),
      [0, 0, 400, 400],
      '四个窗格的矩形坐标都进入蒙版'
    )
    assert.ok(
      windowWrites[0].rects.every((rect) => rect.radius > 0),
      '非全屏下每个窗格都带正半径（两底角圆弧）'
    )
  }
)

/** 上报一套完整窗格矩形（渲染层 setBounds 载荷的最小等价物） */
function reportPanes(harness, rects) {
  harness.manager.setBounds(
    {
      container: { x: 0, y: 0, width: 800, height: 600 },
      panes: rects.map(({ paneId, rect }) => ({ paneId, rect }))
    },
    'main'
  )
}

test(
  '原生底角：切走会话全部摘下后清除蒙版（空集），切回重挂恢复逐窗格裁切',
  { skip: process.platform !== 'darwin' && '原生桥仅 macOS 生效' },
  () => {
    const h = createHarness()
    h.manager.newTab('https://a.example')
    const snap = h.manager.applySplitPreset('main', 'two-columns')
    const [left, right] = leavesInOrder(snap.layout)
    // 先上报有效窗格矩形：裁切只作用于有尺寸的窗格（零尺寸窗格不参与，符合预期）
    reportPanes(h, [
      { paneId: left.paneId, rect: { x: 0, y: 0, width: 400, height: 600 } },
      { paneId: right.paneId, rect: { x: 408, y: 0, width: 392, height: 600 } }
    ])
    h.manager.attachToWindow('main')
    const mainWin = h.windows.get('main')
    takeCornerCalls()
    h.manager.detachFromWindow('main')
    const afterDetach = takeCornerCalls().filter((call) => call.window === mainWin)
    assert.equal(afterDetach.length, 1)
    assert.equal(afterDetach[0].rects.length, 0, '全部摘下后应清除蒙版')
    h.manager.attachToWindow('main')
    const afterAttach = takeCornerCalls().filter((call) => call.window === mainWin)
    assert.equal(afterAttach.length, 1)
    assert.equal(afterAttach[0].rects.length, 2, '切回重挂恢复两窗格裁切')
  }
)

test(
  '原生底角：HTML 全屏期间半径归零（画布扩满整窗）',
  { skip: process.platform !== 'darwin' && '原生桥仅 macOS 生效' },
  () => {
    const h = createHarness()
    const first = h.manager.newTab('https://a.example')
    h.manager.attachToWindow('main')
    takeCornerCalls()
    wcOf(h, first.activeTabId).__emit('enter-html-full-screen')
    const during = takeCornerCalls().filter((call) => call.window === h.windows.get('main'))
    assert.equal(during.length, 1)
    assert.equal(during[0].rects.length, 1)
    assert.equal(during[0].rects[0].radius, 0, '全屏时不应裁切底角')
  }
)
