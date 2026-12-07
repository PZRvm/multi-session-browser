/* eslint @typescript-eslint/explicit-function-return-type: off -- Node 属性测试 */
// 历史 Bug #6（98b4368）转属性回归：删除会话后的激活位级联规则单源化
// （shared/sessions.ts cascadeActiveAfterDelete，单条 delete 与 deleteBatch 共用）。
// 规则：全部视野取剩余全局首项；工作区/未分组视野取该视野剩余首项；当前视野
// 删空则清空激活位（分组保留、右侧留白）；悬空工作区激活记忆净化置 null。
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'

const { outputFiles } = await build({
  stdin: { contents: "export * from './sessions'", resolveDir: 'src/shared' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false
})
const { cascadeActiveAfterDelete, WORKSPACE_VIEW_ALL, WORKSPACE_VIEW_UNGROUPED } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
)

function session(id, workspaceId = null) {
  return {
    id,
    name: id,
    note: '',
    pageTitle: '',
    lastUrl: '',
    tabs: [],
    activeTabIndex: 0,
    workspaceId,
    proxy: null
  }
}

function snapshot({ sessions, activeId, view = WORKSPACE_VIEW_ALL, workspaces = [] }) {
  return {
    version: 5,
    sessions,
    activeId,
    workspaces,
    activeWorkspaceId: view
  }
}

function random(seed) {
  return (max) => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) % max
  }
}

test('全部视野：删除激活会话后取剩余全局首项，删空清空激活位', () => {
  const s = snapshot({
    sessions: [session('sess-a'), session('sess-b'), session('sess-c')],
    activeId: 'sess-b'
  })
  s.sessions.splice(1, 1)
  cascadeActiveAfterDelete(s, new Set(['sess-b']))
  assert.equal(s.activeId, 'sess-a', '取剩余全局首项')
  const empty = snapshot({ sessions: [session('sess-a')], activeId: 'sess-a' })
  empty.sessions.splice(0, 1)
  cascadeActiveAfterDelete(empty, new Set(['sess-a']))
  assert.equal(empty.activeId, null, '删空清空激活位')
})

test('工作区视野：删除激活会话后取该视野剩余首项，删空视野保留分组并清激活位', () => {
  const ws = { id: 'ws-1', name: '分组', lastActiveSessionId: 'sess-a1' }
  const s = snapshot({
    sessions: [session('sess-a1', 'ws-1'), session('sess-a2', 'ws-1'), session('sess-b1')],
    activeId: 'sess-a1',
    view: 'ws-1',
    workspaces: [ws]
  })
  s.sessions.splice(0, 1)
  cascadeActiveAfterDelete(s, new Set(['sess-a1']))
  assert.equal(s.activeId, 'sess-a2', '视野内接替')
  assert.equal(s.workspaces.length, 1, '分组保留')
  s.sessions.splice(0, 1)
  cascadeActiveAfterDelete(s, new Set(['sess-a2']))
  assert.equal(s.activeId, null, '删空视野清激活位')
  assert.equal(s.workspaces.length, 1, '分组仍保留')
})

test('未分组视野：级联取全序首个未分组会话', () => {
  const s = snapshot({
    sessions: [session('sess-w1', 'ws-1'), session('sess-u1'), session('sess-u2')],
    activeId: 'sess-u1',
    view: WORKSPACE_VIEW_UNGROUPED
  })
  s.sessions.splice(1, 1)
  cascadeActiveAfterDelete(s, new Set(['sess-u1']))
  assert.equal(s.activeId, 'sess-u2', '取首个未分组')
})

test('删除非激活会话：激活位与记忆不变', () => {
  const ws = { id: 'ws-1', name: '分组', lastActiveSessionId: 'sess-live' }
  const s = snapshot({
    sessions: [session('sess-live'), session('sess-dead')],
    activeId: 'sess-live',
    workspaces: [ws]
  })
  s.sessions.splice(1, 1)
  cascadeActiveAfterDelete(s, new Set(['sess-dead']))
  assert.equal(s.activeId, 'sess-live', '激活位不动')
  assert.equal(ws.lastActiveSessionId, 'sess-live', '记忆不动')
})

test('悬空激活记忆净化：指向被删会话的记忆置 null', () => {
  const ws = { id: 'ws-1', name: '分组', lastActiveSessionId: 'sess-doomed' }
  const s = snapshot({
    sessions: [session('sess-doomed', 'ws-1'), session('sess-keep', 'ws-1')],
    activeId: 'sess-keep',
    view: 'ws-1',
    workspaces: [ws]
  })
  s.sessions.splice(0, 1)
  cascadeActiveAfterDelete(s, new Set(['sess-doomed']))
  assert.equal(ws.lastActiveSessionId, null, '记忆净化')
  assert.equal(s.activeId, 'sess-keep', '激活位不受非删除影响')
})

test('生成输入：随机删除序列下激活位恒指向视野内剩余会话或 null', () => {
  const rnd = random(0x5eed)
  for (let round = 0; round < 50; round++) {
    const wsId = 'ws-x'
    const pool = [...Array(6).keys()].map((i) => session(`sess-${i}`, rnd(2) ? wsId : null))
    const view = rnd(3) === 0 ? WORKSPACE_VIEW_ALL : rnd(2) ? wsId : WORKSPACE_VIEW_UNGROUPED
    const activeId = pool.length ? pool[rnd(pool.length)].id : null
    const ws = view === wsId ? [{ id: wsId, name: 'x', lastActiveSessionId: null }] : []
    const s = snapshot({ sessions: pool, activeId, view, workspaces: ws })
    const doomed = s.sessions.find((x) => x.id === s.activeId)
    if (!doomed) continue
    s.sessions = s.sessions.filter((x) => x.id !== doomed.id)
    cascadeActiveAfterDelete(s, new Set([doomed.id]))
    if (s.sessions.length === 0) {
      assert.equal(s.activeId, null, `round${round}: 删空必清空`)
    } else if (view === WORKSPACE_VIEW_ALL) {
      assert.equal(s.activeId, s.sessions[0].id, `round${round}: 全局首项`)
    } else {
      const wid = view === WORKSPACE_VIEW_UNGROUPED ? null : view
      const first = s.sessions.find((x) => x.workspaceId === wid)
      assert.equal(s.activeId, first ? first.id : null, `round${round}: 视野内首项或 null`)
    }
  }
})
