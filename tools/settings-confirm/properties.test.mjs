/* eslint @typescript-eslint/explicit-function-return-type: off -- 确认框结论回归 */
// 2026-12-14「下次不再提示」：dialog:confirm-destructive 的结论由原生框返回值与勾选态
// 经 resolveConfirmResult 单源推导（shared/dialog.ts）。规则：取消时勾了不算；不出
// 勾选的场景（恢复出厂）即使带上勾选态也不抑制。
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'

const { outputFiles } = await build({
  stdin: { contents: "export { resolveConfirmResult } from './dialog'", resolveDir: 'src/shared' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false
})
const { resolveConfirmResult } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
)

test('确认并勾选：确认且下次不再提示', () => {
  assert.deepEqual(
    resolveConfirmResult({ response: 1, checkboxChecked: true, canSuppress: true }),
    {
      confirmed: true,
      suppressNext: true
    }
  )
})

test('确认未勾选：确认且不抑制', () => {
  assert.deepEqual(
    resolveConfirmResult({ response: 1, checkboxChecked: false, canSuppress: true }),
    { confirmed: true, suppressNext: false }
  )
})

test('取消（含勾选后取消、Esc、关框）：不确认且不抑制', () => {
  for (const response of [0, -1, 2]) {
    for (const checkboxChecked of [true, false]) {
      assert.deepEqual(
        resolveConfirmResult({ response, checkboxChecked, canSuppress: true }),
        { confirmed: false, suppressNext: false },
        `response=${response} checkboxChecked=${checkboxChecked}`
      )
    }
  }
})

test('不出勾选的场景（恢复出厂）：带上勾选态也不抑制', () => {
  assert.deepEqual(
    resolveConfirmResult({ response: 1, checkboxChecked: true, canSuppress: false }),
    { confirmed: true, suppressNext: false }
  )
})
