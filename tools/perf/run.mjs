#!/usr/bin/env node
/* eslint @typescript-eslint/explicit-function-return-type: off -- 数据工具脚本，非 src/ 产品代码 */
// 隔离目录预置 N 会话（每会话 5 个 file:// Tab），冷启动计时到激活页加载完成。
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import electron from 'electron'

const args = process.argv.slice(2)
const argVal = (name, dflt) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : dflt
}
const SESSIONS = Number(argVal('--sessions', '30'))
const RUNS = Number(argVal('--runs', '3'))

function seedJson() {
  const sessions = [...Array(SESSIONS).keys()].map((i) => {
    const id = `sess-bench-${String(i + 1).padStart(2, '0')}`
    const page = `file://${join(process.cwd(), 'out/renderer/index.html')}`
    return {
      id,
      name: `基准会话${i + 1}`,
      note: '',
      pageTitle: '',
      lastUrl: page,
      tabs: [1, 2, 3, 4, 5].map((n) => ({ url: `${page}?t=${i}-${n}` })),
      activeTabIndex: 0,
      workspaceId: null,
      proxy: null
    }
  })
  return {
    version: 5,
    sessions,
    activeId: sessions[0].id,
    workspaces: [],
    activeWorkspaceId: 'all'
  }
}

function launch(userData) {
  return new Promise((resolve) => {
    const t0 = Date.now()
    const child = spawn(electron, ['.'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        MSB_USER_DATA: userData,
        MSB_PERF_SELFTEST: '1',
        MSB_AGENT_DEBUG_PORT: '9231'
      },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    const lines = []
    const collect = (buf) => {
      for (const l of buf.toString().split('\n')) {
        if (l.startsWith('PERF ')) lines.push(l.slice(5))
      }
    }
    child.stdout.on('data', collect)
    child.stderr.on('data', collect)
    child.on('exit', (code) =>
      resolve({ code, ms: Date.now() - t0, lines: lines.map((l) => JSON.parse(l)) })
    )
  })
}

const results = []
for (let run = 1; run <= RUNS; run++) {
  const dir = mkdtempSync(join(tmpdir(), 'msb-perf-'))
  writeFileSync(join(dir, 'sessions.json'), JSON.stringify(seedJson()))
  const r = await launch(dir)
  results.push({ run, wall: r.ms, ...Object.fromEntries(r.lines.map((l) => [l.op, l])) })
  console.log(`run ${run}: 墙钟=${r.ms}ms`, JSON.stringify(r.lines))
  rmSync(dir, { recursive: true, force: true })
}
const med = (a) => {
  const s = [...a].sort((x, y) => x - y)
  return s[Math.floor(s.length / 2)]
}
const starts = results.map((r) => r.startup?.pageLoadedAt ?? 0)
const wallArr = results.map((r) => r.wall)
console.log(
  `\n== 汇总（${RUNS} 次，${SESSIONS} 会话 × 5 Tab，隔离目录冷启动）==\n` +
    `启动到可用(进程内): 中位 ${med(starts)}ms\n` +
    `启动到退出(墙钟): 中位 ${med(wallArr)}ms\n` +
    `切换: 冷 ${results.at(-1)?.switch?.cold}ms / 暖均 ${Math.round(results.at(-1)?.switch?.warmAvg ?? 0)}ms\n` +
    `开标签: 中位 ${med(results.at(-1)?.tab?.times ?? [0])}ms`
)
