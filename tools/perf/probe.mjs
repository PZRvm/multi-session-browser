#!/usr/bin/env node
/* eslint @typescript-eslint/explicit-function-return-type: off -- 数据工具脚本，非 src/ 产品代码 */
// 进程内计时关键操作，结果按 PERF JSON 行写 stdout，外部编排脚本聚合。
// 只观察与计时，不改变任何产品行为。
import { performance } from 'node:perf_hooks'
import { app } from 'electron'

async function waitFor(desc, predicate, timeoutMs = 20000) {
  const start = performance.now()
  while (!(await predicate())) {
    if (performance.now() - start > timeoutMs) throw new Error(`perf-probe 超时: ${desc}`)
    await new Promise((r) => setTimeout(r, 20))
  }
}

export async function run({ registry }) {
  const line = (payload) => console.log(`PERF ${JSON.stringify(payload)}`)

  // ── 启动时间线 ──
  await waitFor('启动恢复', () => registry.getActiveSessionId() !== null)
  const restoredAt = Math.round(performance.now())
  const activeId = registry.getActiveSessionId()
  await waitFor('激活会话页加载', () => registry.getStatuses().statuses[activeId] === 'idle')
  line({ op: 'startup', restoredAt, pageLoadedAt: Math.round(performance.now()) })

  // ── 会话切换 ×20（10 会话轮转：冷=首切建 manager，暖=回切）──
  const ids = [...Array(10).keys()].map((i) => `sess-bench-${String(i + 1).padStart(2, '0')}`)
  let prev = activeId
  let coldSeen = false
  let coldMs = 0
  let warmSum = 0
  let warmN = 0
  for (let i = 0; i < 20; i++) {
    const target = ids[i % ids.length]
    if (target === prev) continue
    const t = performance.now()
    registry.switchSession(target)
    await waitFor('切换页加载', () => registry.getStatuses().statuses[target] === 'idle')
    const dt = Math.round(performance.now() - t)
    if (!coldSeen) {
      coldSeen = true
      coldMs = dt
    } else {
      warmSum += dt
      warmN++
    }
    prev = target
  }
  line({ op: 'switch', cold: coldMs, warmAvg: warmN ? Math.round(warmSum / warmN) : 0 })

  // ── 开标签 ×10（newUserTab 空白页，避免主页差异）──
  const tabTimes = []
  for (let i = 0; i < 10; i++) {
    const t = performance.now()
    registry.newUserTab()
    tabTimes.push(Math.round(performance.now() - t))
  }
  line({ op: 'tab', times: tabTimes })

  console.log('PERF_DONE')
  app.exit(0)
}
