/* eslint @typescript-eslint/explicit-function-return-type: off -- Node 属性测试 */
// 历史 Bug #2（1aff676）转属性回归：dataURL base64 主体必须按 ';base64,' 标记
// 定位而非首个逗号——MIME codecs 参数自带逗号（avc1,mp4a.40.2），按逗号截取会把
// 参数混进主体、对齐整体错位、录屏产物从第 0 字节全坏。
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'

const { outputFiles } = await build({
  stdin: { contents: "export * from './capture'", resolveDir: 'src/shared' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false
})
const { extractBase64Body } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
)

function random(seed) {
  return (max) => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) % max
  }
}

test('codecs 含逗号的 MIME 不再混入主体（历史缺陷场景）', () => {
  const body = 'AAAAIGZ0eXBpc29tAAACUGl0fQ=='
  const dataUrl = 'data:video/mp4;codecs=avc1,mp4a.40.2;base64,' + body
  assert.equal(extractBase64Body(dataUrl), body, '主体不含 codecs 参数')
})

test('生成输入：主体恒等于标记之后的全段', () => {
  const rnd = random(0xba5e)
  const mimeParams = [
    'video/mp4;codecs=avc1,mp4a.40.2',
    'image/png',
    'text/plain;charset=utf-8,extra',
    'video/webm;codecs="vp8,vorbis"'
  ]
  for (let i = 0; i < 300; i++) {
    const mime = mimeParams[rnd(mimeParams.length)]
    const len = rnd(64)
    let body = ''
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/='
    for (let j = 0; j < len; j++) body += chars[rnd(chars.length)]
    const dataUrl = `data:${mime};base64,${body}`
    assert.equal(extractBase64Body(dataUrl), body, `round${i}`)
  }
})

test('无标记返回 null（含首个逗号在标记之前的形态）', () => {
  assert.equal(extractBase64Body('data:image/png,rawpercentencoded'), null)
  assert.equal(extractBase64Body('plain text'), null)
  assert.equal(extractBase64Body(''), null)
})
