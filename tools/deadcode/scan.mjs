#!/usr/bin/env node
/* eslint @typescript-eslint/explicit-function-return-type: off -- 数据工具脚本，非 src/ 产品代码 */
// 死代码扫描器：提取 src/ 全部导出符号与 CSS 类名，统计引用次数。零引用即删减候选。
// 输出只是候选——删除前必须核对动态引用（字符串 import、vite 多入口、CSS 动态拼类名）。
// 用法：node tools/deadcode/scan.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, extname } from 'node:path'

const ROOT = process.cwd()
const SRC = join(ROOT, 'src')
const DIRS = ['src', 'tools', 'scripts', 'native', '.github', 'resources', 'build']
const EXTS = /\.(ts|tsx|mjs|cjs|css|html)$/

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git' || name === 'out' || name === 'book') continue
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) walk(p, files)
    else if (EXTS.test(name)) files.push(p)
  }
  return files
}

const allFiles = walk(ROOT)
const srcFiles = allFiles.filter((f) => f.startsWith(SRC))
const contents = new Map()
const read = (f) => {
  if (!contents.has(f)) contents.set(f, readFileSync(f, 'utf8'))
  return contents.get(f)
}

// ── 符号清单：src/ 导出符号 + 所在文件/行号 ──
const EXPORT_RE =
  /^export\s+(?:default\s+)?(?:declare\s+)?(?:async\s+)?(function|const|let|var|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/gm
const symbols = []
for (const f of srcFiles) {
  if (f.endsWith('.css') || f.endsWith('.html')) continue
  const c = read(f)
  let m
  while ((m = EXPORT_RE.exec(c)) !== null) {
    const line = c.slice(0, m.index).split('\n').length
    symbols.push({ file: f, name: m[2], kind: m[1], line })
  }
}

// ── 引用计数：符号名在整个工作区（含配置）的词边界出现 ──
const refTargets = allFiles
  .filter((f) => DIRS.some((d) => f.startsWith(join(ROOT, d))))
  .concat([join(ROOT, 'package.json'), join(ROOT, 'electron.vite.config.ts')])
const refBodies = refTargets.map((f) => ({ f, c: read(f) }))
function countRefs(name) {
  const re = new RegExp(`\\b${name.replace(/\$/g, '\\$')}\\b`, 'g')
  let n = 0
  for (const { f, c } of refBodies) {
    const hits = c.match(re)
    if (hits) n += hits.length
    else if (f.endsWith('scan.mjs')) n += 0
  }
  return n
}

// ── CSS 类名：app.css 定义 vs tsx/ts/html 使用 ──
const cssFiles = allFiles.filter((f) => f.endsWith('.css'))
const domFiles = allFiles.filter((f) => /\.(tsx|ts|html)$/.test(extname(f)))
const domBodies = domFiles.map((f) => read(f))
const cssCandidates = []
for (const cf of cssFiles) {
  const css = read(cf)
  const defRe = /\.([a-zA-Z][\w-]*)\s*[{,]/g
  let m
  while ((m = defRe.exec(css)) !== null) {
    const cls = m[1]
    let used = false
    for (const d of domBodies) {
      if (d.includes(cls)) {
        used = true
        break
      }
      // tsx 里 className 拼接/条件类名也按子串找
    }
    if (!used) cssCandidates.push({ file: cf, cls })
  }
}

// ── 整文件候选：basename 无扩展名在消费方目录零出现 ─⃒
for (const f of srcFiles) {
  if (f.endsWith('.css') || f.endsWith('.html')) continue
  const base = f
    .split('/')
    .pop()
    .replace(/\.\w+$/, '')
  if (['index', 'App', 'main'].includes(base)) continue
  let refs = 0
  for (const { f: tf, c } of refBodies) {
    if (tf === f) continue
    if (c.includes(base)) refs++
  }
  if (refs === 0) console.log(`[file-candidate] ${relative(ROOT, f)}`)
}

// ── 输出 ──
console.log(`符号总数: ${symbols.length}`)
const dead = []
for (const s of symbols) {
  const n = countRefs(s.name)
  if (n <= 1) dead.push({ ...s, n })
}
console.log(`\n== 零引用导出符号（≤1 次=仅声明处出现）==`)
for (const s of dead.sort((a, b) => a.file.localeCompare(b.file))) {
  console.log(`${relative(ROOT, s.file)}:${s.line}  ${s.name}  (${s.kind}, 引用 ${s.n})`)
}
console.log(`\n== 未使用的 CSS 类名候选 ==`)
for (const { file, cls } of cssCandidates.sort((a, b) => a.file.localeCompare(b.file))) {
  console.log(`${relative(ROOT, file)}  .${cls}`)
}
