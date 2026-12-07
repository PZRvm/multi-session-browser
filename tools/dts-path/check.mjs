// d.ts 动态 import 路径回归（第二轮扫描 F 组发现）：preload/index.d.ts 曾有六处
// '../../shared/...' 坏相对深度被 skipLibCheck 掩盖（TS2307 不报错），extensions
// 域六个 IPC 方法签名实际退化为 any 不受编译期保护。本检查扫描 src/preload/*.d.ts
// 内 import('...') 的相对路径，目标不存在即失败。用法：node tools/dts-path/check.mjs
import { readdirSync, existsSync, statSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import assert from 'node:assert/strict'

const dir = 'src/preload'
let checked = 0
for (const name of readdirSync(dir)) {
  if (!name.endsWith('.d.ts')) continue
  const file = join(dir, name)
  const text = await import('node:fs').then((m) => m.readFileSync(file, 'utf8'))
  const re = /import\('([^']+)'\)/g
  let m
  while ((m = re.exec(text)) !== null) {
    const spec = m[1]
    if (!spec.startsWith('.')) continue
    const base = resolve(dirname(file), spec)
    const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}.d.ts`, join(base, 'index.ts')]
    const ok = candidates.some((c) => existsSync(c) && statSync(c).isFile())
    assert.ok(ok, `${file}: import('${spec}') 指向不存在的文件（尝试 ${base} 及 TS 扩展名）`)
    checked++
  }
}
console.log(`PASS dts-path ${checked} 处动态 import 全部可解析`)
