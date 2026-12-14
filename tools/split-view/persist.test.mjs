/* eslint @typescript-eslint/explicit-function-return-type: off -- Node 持久化层测试（esbuild 打包真实 store.ts/splitLayout + electron 桩，B9 分栏随恢复集落盘） */
import assert from 'node:assert/strict'
import { test, mock } from 'node:test'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { build } from 'esbuild'
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'

const here = dirname(fileURLToPath(import.meta.url))
const stub = (name) => join(here, 'stubs', name)

/**
 * 桩替换（照 manager.test.mjs 的 onResolve 按原样 import 指示符拦截）：store.ts 的
 * electron 依赖换桩（app.getPath → 测试临时目录）；fs-utils / ipc-utils / shared/*
 * （guards/sessions/splitLayout）只依赖 node 内建与纯函数，真实打包。
 */
const stubbedImports = {
  electron: stub('electron-store-path.mjs')
}
const stubPlugin = {
  name: 'persist-test-stubs',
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
      export { loadSnapshot, saveSnapshot, mutateSnapshot, getForeignSnapshotVersion } from '${join(here, '../../src/main/store.ts')}'
      export * from '${join(here, '../../src/shared/splitLayout.ts')}'
      export { app } from '${stub('electron-store-path.mjs')}'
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
  loadSnapshot,
  saveSnapshot,
  mutateSnapshot,
  getForeignSnapshotVersion,
  isValidSplitTreeShape,
  app
} = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
)

// —— 桩面工具 ——

const pane = (paneId) => ({ type: 'pane', paneId })
const fork = (nodeId, direction, ratio, first, second) => ({
  type: 'split',
  nodeId,
  direction,
  ratio,
  children: [first, second]
})

/** 新建独立临时目录作为 userData（每个 async 测试一个，防跨用例文件互踩） */
async function makeStoreDir() {
  return mkdtemp(join(tmpdir(), 'msb-store-test-'))
}

/** 注入 userData 路径并写入原始落盘文本后 loadSnapshot（raw 缺省 = 不写文件） */
async function loadFrom(dir, raw) {
  app.__userData = dir
  if (raw !== undefined) {
    await writeFile(join(dir, 'sessions.json'), raw, 'utf-8')
  }
  return loadSnapshot()
}

/** 捕获 console.warn 的中文告警文本（store 坏数据矩阵的告警口径断言） */
function spyWarn() {
  return mock.method(console, 'warn', () => {})
}

function warnTexts(warnMock) {
  return warnMock.mock.calls.map((call) => call.arguments.map(String).join(' '))
}

const baseSession = (over = {}) => ({
  id: 'sess-1',
  name: 'S',
  note: '',
  pageTitle: '',
  lastUrl: 'https://a.example',
  tabs: [{ url: 'https://a.example' }],
  activeTabIndex: 0,
  workspaceId: null,
  proxy: null,
  ...over
})

// —— isValidSplitTreeShape 矩阵 ——

test('isValidSplitTreeShape：合法形态（单叶/四叶/带 activeTabId 附加字段）', () => {
  assert.equal(isValidSplitTreeShape(pane('pane-1')), true)
  // activeTabId 等附加字段忽略
  assert.equal(
    isValidSplitTreeShape({ type: 'pane', paneId: 'pane-1', activeTabId: 'tab-1' }),
    true
  )
  assert.equal(
    isValidSplitTreeShape(fork('f1', 'horizontal', 0.3, pane('pane-1'), pane('pane-2'))),
    true
  )
  // ratio 超出钳制区间仍是「形状合法」（钳制是消费方职责，校验只查有限数）
  assert.equal(
    isValidSplitTreeShape(fork('f1', 'vertical', 0.9, pane('pane-1'), pane('pane-2'))),
    true
  )
  const quad = fork(
    'f1',
    'vertical',
    0.5,
    fork('f2', 'horizontal', 0.5, pane('p1'), pane('p2')),
    fork('f3', 'horizontal', 0.5, pane('p3'), pane('p4'))
  )
  assert.equal(isValidSplitTreeShape(quad), true)
})

test('isValidSplitTreeShape：非法形态矩阵（非对象/空 paneId/重复/超限/坏分叉）', () => {
  // 非对象
  for (const bad of [null, undefined, 42, 'x', true, [], Symbol('s')]) {
    assert.equal(isValidSplitTreeShape(bad), false, String(typeof bad))
  }
  assert.equal(isValidSplitTreeShape({}), false)
  // pane 节点
  assert.equal(isValidSplitTreeShape({ type: 'pane', paneId: '' }), false)
  assert.equal(isValidSplitTreeShape({ type: 'pane' }), false)
  assert.equal(isValidSplitTreeShape({ type: 'pane', paneId: 5 }), false)
  assert.equal(isValidSplitTreeShape({ type: 'other' }), false)
  // paneId 全树重复
  assert.equal(isValidSplitTreeShape(fork('f1', 'horizontal', 0.5, pane('p1'), pane('p1'))), false)
  // 叶超限（5 叶）
  const five = fork(
    'f1',
    'horizontal',
    0.5,
    pane('p1'),
    fork(
      'f2',
      'horizontal',
      0.5,
      pane('p2'),
      fork(
        'f3',
        'horizontal',
        0.5,
        pane('p3'),
        fork('f4', 'horizontal', 0.5, pane('p4'), pane('p5'))
      )
    )
  )
  assert.equal(isValidSplitTreeShape(five), false)
  // 分叉节点
  const okPair = [pane('p1'), pane('p2')]
  assert.equal(
    isValidSplitTreeShape({ type: 'split', direction: 'horizontal', ratio: 0.5, children: okPair }),
    false
  )
  assert.equal(
    isValidSplitTreeShape({
      type: 'split',
      nodeId: '',
      direction: 'horizontal',
      ratio: 0.5,
      children: okPair
    }),
    false
  )
  assert.equal(
    isValidSplitTreeShape({
      type: 'split',
      nodeId: 'f',
      direction: 'diagonal',
      ratio: 0.5,
      children: okPair
    }),
    false
  )
  assert.equal(
    isValidSplitTreeShape({ type: 'split', nodeId: 'f', ratio: 0.5, children: okPair }),
    false
  )
  for (const ratio of ['0.5', Number.NaN, Number.POSITIVE_INFINITY, null]) {
    assert.equal(
      isValidSplitTreeShape({
        type: 'split',
        nodeId: 'f',
        direction: 'horizontal',
        ratio,
        children: okPair
      }),
      false,
      String(ratio)
    )
  }
  assert.equal(
    isValidSplitTreeShape({
      type: 'split',
      nodeId: 'f',
      direction: 'horizontal',
      ratio: 0.5,
      children: [pane('p1')]
    }),
    false
  )
  assert.equal(
    isValidSplitTreeShape({
      type: 'split',
      nodeId: 'f',
      direction: 'horizontal',
      ratio: 0.5,
      children: [...okPair, pane('p3')]
    }),
    false
  )
  assert.equal(
    isValidSplitTreeShape({ type: 'split', nodeId: 'f', direction: 'horizontal', ratio: 0.5 }),
    false
  )
  // 深层坏节点连带整树非法
  assert.equal(
    isValidSplitTreeShape(
      fork(
        'f1',
        'horizontal',
        0.5,
        pane('p1'),
        fork('f2', 'horizontal', 0.5, pane('p2'), { type: 'pane', paneId: '' })
      )
    ),
    false
  )
})

// —— store parse 层（schema v6：split / tab paneId 的迁移与净化） ——

test('v5 旧文件：缺 split/paneId 静默迁移单窗格，标签会话保留', async () => {
  const dir = await makeStoreDir()
  const v5 = JSON.stringify({
    version: 5,
    activeId: 'sess-1',
    workspaces: [],
    activeWorkspaceId: 'all',
    sessions: [baseSession()]
  })
  const warn = spyWarn()
  try {
    const snap = await loadFrom(dir, v5)
    assert.equal(snap.version, 6)
    assert.equal(snap.sessions.length, 1)
    assert.equal(snap.sessions[0].split, null)
    assert.deepEqual(snap.sessions[0].tabs, [{ url: 'https://a.example' }])
    assert.equal(snap.sessions[0].activeTabIndex, 0)
    // 迁移静默：无 split/paneId 相关告警
    const texts = warnTexts(warn).join('\n')
    assert.ok(!texts.includes('split'), 'v5 迁移不应告警 split')
    assert.ok(!texts.includes('paneId'), 'v5 迁移不应告警 paneId')
  } finally {
    warn.mock.restore()
  }
})

test('v6 缺 split：告警并按单窗格迁移，会话保留', async () => {
  const dir = await makeStoreDir()
  const v6 = JSON.stringify({
    version: 6,
    activeId: 'sess-1',
    workspaces: [],
    activeWorkspaceId: 'all',
    sessions: [baseSession()]
  })
  const warn = spyWarn()
  try {
    const snap = await loadFrom(dir, v6)
    assert.equal(snap.sessions[0].split, null)
    assert.equal(snap.sessions.length, 1)
    assert.ok(
      warnTexts(warn).some((t) => t.includes('缺 split')),
      '应有缺 split 告警'
    )
  } finally {
    warn.mock.restore()
  }
})

test('v6 坏 split：丢布局保标签和会话（结构非法/焦点窗格类型错矩阵）', async () => {
  const badSplits = [
    // children 恰二破坏
    {
      layout: {
        type: 'split',
        nodeId: 'f',
        direction: 'horizontal',
        ratio: 0.5,
        children: [pane('p1')]
      },
      focusedPaneId: 'p1'
    },
    // ratio 非有限数
    { layout: fork('f', 'horizontal', 'wide', pane('p1'), pane('p2')), focusedPaneId: 'p1' },
    // direction 闭集外
    { layout: fork('f', 'diagonal', 0.5, pane('p1'), pane('p2')), focusedPaneId: 'p1' },
    // 焦点窗格类型错
    { layout: fork('f', 'horizontal', 0.5, pane('p1'), pane('p2')), focusedPaneId: 42 },
    // layout 非对象
    { layout: 'two-columns', focusedPaneId: 'p1' }
  ]
  for (const [i, split] of badSplits.entries()) {
    const dir = await makeStoreDir()
    const raw = JSON.stringify({
      version: 6,
      activeId: 'sess-1',
      workspaces: [],
      activeWorkspaceId: 'all',
      sessions: [
        baseSession({
          tabs: [
            { url: 'https://a.example', paneId: 'p1' },
            { url: 'https://b.example', paneId: 'p2' }
          ],
          split
        })
      ]
    })
    const warn = spyWarn()
    try {
      const snap = await loadFrom(dir, raw)
      // 丢布局：split 置 null；保标签和会话
      assert.equal(snap.sessions[0].split, null, `badSplits[${i}]`)
      assert.equal(snap.sessions.length, 1, `badSplits[${i}]`)
      assert.deepEqual(
        snap.sessions[0].tabs.map((tab) => tab.url),
        ['https://a.example', 'https://b.example'],
        `badSplits[${i}]`
      )
      assert.ok(
        warnTexts(warn).some((t) => t.includes('split 非法')),
        `badSplits[${i}] 应有 split 非法告警`
      )
    } finally {
      warn.mock.restore()
    }
  }
})

test('v6 坏 tab paneId：剔除并告警，标签本体保留', async () => {
  const dir = await makeStoreDir()
  const raw = JSON.stringify({
    version: 6,
    activeId: 'sess-1',
    workspaces: [],
    activeWorkspaceId: 'all',
    sessions: [
      baseSession({
        tabs: [
          { url: 'https://a.example', paneId: 42 },
          { url: 'https://b.example', paneId: 'pane-1' },
          { url: 'https://c.example', paneId: '' }
        ]
      })
    ]
  })
  const warn = spyWarn()
  try {
    const snap = await loadFrom(dir, raw)
    assert.deepEqual(snap.sessions[0].tabs, [
      { url: 'https://a.example' },
      { url: 'https://b.example', paneId: 'pane-1' },
      { url: 'https://c.example' }
    ])
    const texts = warnTexts(warn).join('\n')
    assert.ok(texts.includes('paneId'), '应有 paneId 非法告警')
    assert.equal(texts.match(/非法 paneId/g)?.length, 2, '数字与空串两处坏 paneId 各告警一次')
  } finally {
    warn.mock.restore()
  }
})

// —— 未来版本快照只读降级（2026-12-14 降级保护修复）——

test('未来版本快照（v7）：照常解析、不隔离、置外版本标志', async () => {
  const dir = await makeStoreDir()
  const raw = JSON.stringify({
    version: 7,
    sessions: [baseSession()],
    activeId: 'sess-1',
    workspaces: [],
    activeWorkspaceId: 'all'
  })
  const warn = spyWarn()
  const snap = await loadFrom(dir, raw)
  warn.mock.restore()
  // 会话照常解析展示（容错读取按 version >= N 门控，未知未来字段被契约重建剔除）
  assert.equal(snap.sessions.length, 1)
  assert.equal(snap.sessions[0].id, 'sess-1')
  assert.equal(getForeignSnapshotVersion(), 7)
  // 落盘文件字节不动：无 .corrupt- 隔离文件产生；解析告警口径为只读降级
  const entries = await readdir(dir)
  assert.deepEqual(
    entries.filter((n) => n.includes('corrupt')),
    []
  )
  assert.ok(
    warnTexts(warn).some((t) => t.includes('只读降级')),
    '应告警只读降级'
  )
})

test('未来版本快照：mutateSnapshot 拒绝写盘、原文件字节不变', async () => {
  const dir = await makeStoreDir()
  const raw = JSON.stringify({
    version: 9,
    sessions: [baseSession()],
    activeId: 'sess-1',
    workspaces: [],
    activeWorkspaceId: 'all'
  })
  await writeFile(join(dir, 'sessions.json'), raw, 'utf-8')
  app.__userData = dir
  await loadSnapshot()
  assert.equal(getForeignSnapshotVersion(), 9)
  await assert.rejects(
    mutateSnapshot((snapshot) => {
      snapshot.sessions = []
    }),
    /只读保护/
  )
  // 原文件字节不变（未被改写也未生成替代文件）
  const after = await readFile(join(dir, 'sessions.json'), 'utf-8')
  assert.equal(after, raw)
  const entries = await readdir(dir)
  assert.deepEqual(
    entries.filter((n) => n.includes('corrupt')),
    []
  )
})

test('未来版本快照结构损坏：降级返回空快照、不隔离、文件不动', async () => {
  const dir = await makeStoreDir()
  const raw = JSON.stringify({ version: 8, sessions: 'not-an-array', activeId: null })
  const warn = spyWarn()
  const snap = await loadFrom(dir, raw)
  warn.mock.restore()
  assert.deepEqual(snap.sessions, [])
  assert.equal(getForeignSnapshotVersion(), 8)
  const entries = await readdir(dir)
  assert.deepEqual(
    entries.filter((n) => n.includes('corrupt')),
    []
  )
  assert.ok(
    warnTexts(warn).some((t) => t.includes('落盘文件未动')),
    '应告警文件未动'
  )
})

test('应用升级追上盘面版本后只读保护自动解除', async () => {
  const dir = await makeStoreDir()
  await writeFile(
    join(dir, 'sessions.json'),
    JSON.stringify({
      version: 7,
      sessions: [],
      activeId: null,
      workspaces: [],
      activeWorkspaceId: 'all'
    }),
    'utf-8'
  )
  app.__userData = dir
  await loadSnapshot()
  assert.equal(getForeignSnapshotVersion(), 7)
  // 模拟升级：盘面版本回到当前支持范围（v6）
  await writeFile(
    join(dir, 'sessions.json'),
    JSON.stringify({
      version: 6,
      sessions: [baseSession()],
      activeId: 'sess-1',
      workspaces: [],
      activeWorkspaceId: 'all'
    }),
    'utf-8'
  )
  await loadSnapshot()
  assert.equal(getForeignSnapshotVersion(), null)
  await mutateSnapshot((snapshot) => {
    snapshot.activeId = 'sess-1'
  })
  const after = JSON.parse(await readFile(join(dir, 'sessions.json'), 'utf-8'))
  assert.equal(after.version, 6)
})

test('v6 往返：split/tab paneId 落盘-读盘保持一致，叶 activeTabId 读侧剥离', async () => {
  const dir = await makeStoreDir()
  const splitIn = {
    layout: fork(
      'fork-1',
      'horizontal',
      0.3,
      { type: 'pane', paneId: 'pane-1', activeTabId: 'tab-9' },
      pane('pane-2')
    ),
    focusedPaneId: 'pane-2'
  }
  const raw = JSON.stringify({
    version: 6,
    activeId: 'sess-1',
    workspaces: [],
    activeWorkspaceId: 'all',
    sessions: [
      baseSession({
        tabs: [
          { url: 'https://a.example', paneId: 'pane-1' },
          { url: 'https://b.example', paneId: 'pane-2' }
        ],
        activeTabIndex: 1,
        split: splitIn
      })
    ]
  })
  const snap = await loadFrom(dir, raw)
  const stored = snap.sessions[0]
  // 读侧重建为纯契约结构：叶上注入的 activeTabId 被剥离
  assert.deepEqual(stored.split, {
    layout: fork('fork-1', 'horizontal', 0.3, pane('pane-1'), pane('pane-2')),
    focusedPaneId: 'pane-2'
  })
  assert.deepEqual(stored.tabs, [
    { url: 'https://a.example', paneId: 'pane-1' },
    { url: 'https://b.example', paneId: 'pane-2' }
  ])
  // 写盘往返：saveSnapshot → 读原始文件 → 再 loadSnapshot，split/tab paneId 不变
  await saveSnapshot(snap)
  const rawAfter = await readFile(join(dir, 'sessions.json'), 'utf-8')
  assert.equal(JSON.parse(rawAfter).version, 6)
  const reloaded = await loadFrom(dir)
  assert.deepEqual(reloaded.sessions[0].split, stored.split)
  assert.deepEqual(reloaded.sessions[0].tabs, stored.tabs)
  assert.equal(reloaded.sessions[0].activeTabIndex, 1)
})

test('version 7：只读降级解析展示（2026-12-14 起不再按坏数据隔离重置）', async () => {
  const dir = await makeStoreDir()
  const raw = JSON.stringify({
    version: 7,
    activeId: 'sess-1',
    workspaces: [],
    activeWorkspaceId: 'all',
    sessions: [baseSession()]
  })
  const warn = spyWarn()
  try {
    const snap = await loadFrom(dir, raw)
    // 会话照常解析展示（v7 按容错读取门控等效 v6 读）；盘面文件不动、外版本标志置位
    assert.equal(snap.version, 6)
    assert.deepEqual(
      snap.sessions.map((session) => session.id),
      ['sess-1']
    )
    assert.equal(getForeignSnapshotVersion(), 7)
    assert.ok(warnTexts(warn).some((t) => t.includes('只读降级')))
    const entries = await readdir(dir)
    assert.deepEqual(
      entries.filter((n) => n.includes('corrupt')),
      []
    )
  } finally {
    warn.mock.restore()
  }
})

// —— applyRestore 恢复链路（manager + persistence 联合打包，端到端） ——

const stubbedImports2 = {
  electron: stub('electron-with-app.mjs'),
  '../extensions/store-page': stub('store-page.mjs'),
  '../extensions/dev-entry': stub('dev-entry.mjs'),
  '../updatePreparation': stub('update-preparation.mjs'),
  '../i18n': stub('i18n.mjs'),
  './devtools': stub('devtools.mjs'),
  './roundedBottomContainer': stub('rounded-bottom-container.mjs'),
  // manager 的合成层底角聚合会调原生桥（需真实窗口句柄），联合打包同样走桩
  './nativeBottomCorners': stub('native-bottom-corners.mjs')
}
const stubPlugin2 = {
  name: 'persist-restore-stubs',
  setup(builder) {
    for (const [specifier, path] of Object.entries(stubbedImports2)) {
      builder.onResolve(
        { filter: new RegExp(`^${specifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) },
        () => ({
          path
        })
      )
    }
  }
}

const { outputFiles: outputFiles2 } = await build({
  stdin: {
    contents: `
      export { createTabManager } from '${join(here, '../../src/main/browser/manager.ts')}'
      export { createSessionPersistence } from '${join(here, '../../src/main/browser/persistence.ts')}'
      export { leavesInOrder } from '${join(here, '../../src/shared/splitLayout.ts')}'
    `,
    resolveDir: here
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  plugins: [stubPlugin2]
})

const { createTabManager, createSessionPersistence, leavesInOrder } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles2[0].text).toString('base64')}`
)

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

function createRestoreHarness() {
  const windows = new Map()
  windows.set('main', fakeWindow('main'))
  const manager = createTabManager((id) => windows.get(id) ?? null, {
    sessionId: 'sess-1',
    partition: 'persist:test',
    getHomepageUrl: () => '',
    getFallbackBackground: () => '#ffffff',
    getResolvedTheme: () => 'light'
  })
  const persistence = createSessionPersistence({
    hasManager: () => true,
    listSessionSnapshots: () => [manager.getSnapshot('main')]
  })
  return { manager, persistence }
}

/** 向恢复集缓存注入一个 v6 会话（ingest 单源入口，split 缺省单窗格） */
function ingestSession(persistence, over = {}) {
  persistence.ingest({
    version: 6,
    activeId: 'sess-1',
    workspaces: [],
    activeWorkspaceId: 'all',
    sessions: [
      {
        id: 'sess-1',
        name: 'S',
        note: '',
        pageTitle: '',
        lastUrl: 'https://a.example',
        tabs: [],
        activeTabIndex: 0,
        workspaceId: null,
        proxy: null,
        split: null,
        ...over
      }
    ]
  })
}

const twoPaneSplit = (focusedPaneId) => ({
  layout: {
    type: 'split',
    nodeId: 'fork-1',
    direction: 'horizontal',
    ratio: 0.3,
    children: [
      { type: 'pane', paneId: 'pane-1' },
      { type: 'pane', paneId: 'pane-2' }
    ]
  },
  focusedPaneId
})

test('applyRestore 分栏链路：布局重建 → 逐条按落盘 paneId → 末叶追加 → 焦点按落盘收口', () => {
  const h = createRestoreHarness()
  ingestSession(h.persistence, {
    tabs: [
      { url: 'https://a.example', paneId: 'pane-1' },
      { url: 'https://b.example', paneId: 'pane-2' },
      { url: 'https://c.example', paneId: 'pane-9' } // 不在树中（独立窗标签恢复形态）
    ],
    activeTabIndex: 0,
    split: twoPaneSplit('pane-2')
  })
  h.persistence.applyRestore(h.manager, 'sess-1', false)
  const snap = h.manager.getSnapshot('main')
  // 布局按落盘树重建：两叶、落盘 paneId 原样、比例 0.3
  assert.deepEqual(
    leavesInOrder(snap.layout).map((leaf) => leaf.paneId),
    ['pane-1', 'pane-2']
  )
  assert.equal(snap.layout.ratio, 0.3)
  // paneId 命中原窗格；pane-9 追加到阅读序末叶 pane-2（平铺序 = 阅读序）
  assert.deepEqual(
    snap.tabs.map((tab) => tab.paneId),
    ['pane-1', 'pane-2', 'pane-2']
  )
  assert.ok(snap.tabs.every((tab) => tab.url.startsWith('https://')))
  // activeTabIndex 0 → switchTab 到 a；随后焦点窗格按落盘 focusedPaneId（pane-2）收口
  //（覆盖 switchTab 的焦点转移），快照 activeTabId = pane-2 的激活 Tab（创建序末位 c）
  assert.equal(snap.focusedPaneId, 'pane-2')
  const active = snap.tabs.find((tab) => tab.id === snap.activeTabId)
  assert.equal(active.url, 'https://c.example')
})

test('applyRestore split 缺失：走现状单窗格路径（全部落同一窗格、激活位钳制生效）', () => {
  const h = createRestoreHarness()
  ingestSession(h.persistence, {
    tabs: [{ url: 'https://a.example' }, { url: 'https://b.example' }],
    activeTabIndex: 1,
    split: null
  })
  h.persistence.applyRestore(h.manager, 'sess-1', false)
  const snap = h.manager.getSnapshot('main')
  // 无布局信息：懒创建单窗格，全部标签同窗格，激活位落 b
  assert.equal(leavesInOrder(snap.layout).length, 1)
  assert.deepEqual(
    snap.tabs.map((tab) => tab.paneId),
    [snap.tabs[0].paneId, snap.tabs[0].paneId]
  )
  assert.equal(snap.focusedPaneId, snap.tabs[0].paneId)
  assert.equal(snap.tabs.find((tab) => tab.id === snap.activeTabId).url, 'https://b.example')
})

test('applyRestore 分栏 + 补载径：恢复前的空白占位关闭，不留僵尸 Tab', () => {
  const h = createRestoreHarness()
  // 补载径场景：恢复集未命中时已建了一个空白占位（单窗格懒创建）
  const placeholderId = h.manager.newTab().activeTabId
  assert.notEqual(placeholderId, null)
  ingestSession(h.persistence, {
    tabs: [
      { url: 'https://a.example', paneId: 'pane-1' },
      { url: 'https://b.example', paneId: 'pane-2' }
    ],
    activeTabIndex: 0,
    split: twoPaneSplit('pane-1')
  })
  h.persistence.applyRestore(h.manager, 'sess-1', true)
  const snap = h.manager.getSnapshot('main')
  // 只剩恢复标签，占位不在（先建恢复页后关占位，主窗「最后留一」不拦）
  assert.equal(snap.tabs.length, 2)
  assert.ok(!snap.tabs.some((tab) => tab.id === placeholderId))
  assert.deepEqual(
    snap.tabs.map((tab) => tab.paneId),
    ['pane-1', 'pane-2']
  )
  assert.equal(snap.focusedPaneId, 'pane-1')
})
