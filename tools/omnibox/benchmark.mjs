/* eslint @typescript-eslint/explicit-function-return-type: off -- Node 性能基准 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { dirname } from 'node:path'
import { build } from 'esbuild'

const baseline = process.argv[2] ?? '7b412b4'
const file = 'src/renderer/src/components/browser/omniboxSuggest.ts'
const baselineSource = execFileSync('git', ['show', `${baseline}:${file}`], { encoding: 'utf8' })

async function load(source) {
  const inputs = source
    ? { stdin: { contents: source, resolveDir: dirname(file), loader: 'ts' } }
    : { entryPoints: [file] }
  const { outputFiles } = await build({ ...inputs, bundle: true, format: 'esm', write: false })
  return await import(
    `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
  )
}

const [before, after] = await Promise.all([load(baselineSource), load()])
const now = 1_800_000_000_000
const entries = Array.from({ length: 2000 }, (_, i) => ({
  url: `https://www.qa-${i}.invalid/build/${i % 30}?env=${i % 2 ? 'staging' : 'dev'}&seed=${i}`,
  title: `回归用例 ${i} / account ${i % 60}`,
  faviconUrl: null,
  visitCount: (i % 15) + 1,
  lastVisitedAt: now - i * 100_000
}))
const queries = [
  'qa',
  'qa-1',
  'qa-19',
  'qa-199',
  'env=staging',
  'build/12',
  'account 2',
  'useast',
  '用例 23',
  'seed=900'
]

function measure(search, iterations, repeats, cold, round) {
  const histories = cold
    ? Array.from({ length: iterations }, () => entries.map((entry) => ({ ...entry })))
    : [entries]
  let hits = 0
  const start = performance.now()
  for (let i = 0; i < iterations; i++) {
    const history = cold ? histories[i] : histories[0]
    const query = queries[(i + round) % queries.length]
    for (let repeat = 0; repeat < repeats; repeat++) hits += search(history, query).length
  }
  return { ms: (performance.now() - start) / iterations, hits }
}

function median(values) {
  return values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]
}

const rows = []
const dateNow = Date.now
Date.now = () => now
try {
  for (const query of queries)
    assert.deepEqual(after.suggest(entries, query), before.suggest(entries, query))
  for (const [workload, iterations, repeats, cold] of [
    ['冷查询', 25, 1, true],
    ['暖查询', 400, 1, false],
    ['暖击键（同一输入查询两次）', 400, 2, false]
  ]) {
    const times = [[], []]
    for (let round = 0; round < 9; round++) {
      const versions = [before.suggest, after.suggest]
      const first = round % 2
      const second = 1 - first
      const a = measure(versions[first], iterations, repeats, cold, round)
      const b = measure(versions[second], iterations, repeats, cold, round)
      assert.equal(a.hits, b.hits)
      if (round === 0) continue
      times[first].push(a.ms)
      times[second].push(b.ms)
    }
    const [oldMs, newMs] = times.map(median)
    rows.push({
      workload,
      '基线 ms': oldMs.toFixed(4),
      '当前 ms': newMs.toFixed(4),
      '基线 / 当前': (oldMs / newMs).toFixed(2)
    })
  }
} finally {
  Date.now = dateNow
}

console.log(
  `Node ${process.version} ${process.platform}/${process.arch}，基线 ${baseline}，每组 2000 条历史，8 轮中位数`
)
console.table(rows)
