/* eslint @typescript-eslint/explicit-function-return-type: off -- Node 属性测试 */
// 历史 Bug #1（3e0036f）转属性回归：removeInstall 存在性判断曾被反置
// （some(v.id !== id)），安装数≥2 时卸载任何插件恒返 NOT_FOUND。
// 属性：removeInstall(id) 的结果恒等于「id 是否存在于清单」；卸载成功后
// 该 id 移除、其余安装与无关 pins 原样保留，pins 同步清理。
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'esbuild'

const { outputFiles } = await build({
  stdin: {
    contents: "export * from './manifest-store'",
    resolveDir: 'src/main/extensions/install'
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false
})
const { createManifestStore } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
)

// 清单契约：id 须 [a-p]{32}，partitions 须数组。同一 label 确定性派生同一 id。
const record = (label, generation = 1) => {
  const alphabet = 'abcdefghijklmnop'
  let x = 2166136261
  for (const ch of label) {
    x ^= ch.charCodeAt(0)
    x = Math.imul(x, 16777619) >>> 0
  }
  let id = ''
  while (id.length < 32) {
    id += alphabet[x % 16]
    x = (Math.imul(x, 31) + 17) >>> 0
  }
  return {
    id,
    version: '1.0.0',
    name: `扩展${label}`,
    sha256: 'a'.repeat(64),
    source: { kind: 'store' },
    generation,
    partitions: []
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

test('卸载结果恒等于存在性判断（曾致全 UI 废的反置模式）', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'msb-manifest-'))
  try {
    const rnd = random(0xc0ffee)
    for (let round = 0; round < 20; round++) {
      const file = join(dir, `m${round}.json`)
      const store = createManifestStore(file)
      // 随机安装 0-5 个不同 id
      const universe = [...Array(8).keys()].map((i) => `ext${i}`)
      const installed = [] // label 列表
      for (const label of universe) {
        if (rnd(2) === 0) {
          await store.upsertInstall(record(label))
          installed.push(record(label).id)
        }
      }
      // 属性 1：卸载已装 id 成功并移除、卸载未装 id 报 NOT_FOUND
      for (const label of universe) {
        const realId = record(label).id
        if (installed.includes(realId)) {
          assert.equal(await store.removeInstall(realId), true, `卸载已装 ${label} 应成功`)
          assert.ok(
            !(await store.read()).installs.some((v) => v.id === realId),
            `卸载后 ${label} 应从清单移除`
          )
        } else {
          assert.equal(
            await store.removeInstall(realId),
            false,
            `卸载未装 ${label} 应返回 false（NOT_FOUND 在服务层翻译）`
          )
        }
      }
      // 卸载成功后重装，供下一属性使用
      for (const id of installed) {
        if (!(await store.read()).installs.some((v) => v.id === id)) {
          await store.upsertInstall(record(id))
        }
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('卸载移除记录并同步清理 pins，无关 pins 保留', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'msb-manifest-'))
  try {
    const file = join(dir, 'm.json')
    const store = createManifestStore(file)
    const idA = record('ext-a').id
    const idB = record('ext-b').id
    await store.upsertInstall(record('ext-a'))
    await store.upsertInstall(record('ext-b'))
    await store.setPins([idA, idB])
    assert.equal(await store.removeInstall(idA), true)
    const m = await store.read()
    assert.ok(!m.installs.some((v) => v.id === idA), '记录已移除')
    assert.ok(
      m.installs.some((v) => v.id === idB),
      '无关记录保留'
    )
    assert.deepEqual(m.pins, [idB], 'pins 同步清理')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('upsert 幂等：同 id 重复写入不产生重复记录', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'msb-manifest-'))
  try {
    const file = join(dir, 'm.json')
    const store = createManifestStore(file)
    for (let i = 0; i < 5; i++) await store.upsertInstall(record('ext-x', 1 + i))
    const m = await store.read()
    assert.equal(m.installs.length, 1, '不重复')
    assert.equal(m.generation, 6, `代次推进（初始 1 每写 +1）`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
