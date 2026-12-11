import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Node-API 8 不绑定 Electron ABI；两架构共用当前 Node 发行包的 C 头文件。 */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- 原生 ESM 构建函数仅返回 void
export function buildBrowserCorners() {
  if (process.platform !== 'darwin') return
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const source = join(root, 'native/browser-corners/bridge.m')
  const include = resolve(dirname(process.execPath), '../include/node')
  if (!existsSync(join(include, 'node_api.h'))) {
    throw new Error('缺少 Node-API 头文件，请使用包含 include/node 的完整 Node.js 发行包')
  }
  const directory = join(root, 'resources/native')
  const output = join(directory, 'browser-corners.node')
  const stamp = join(directory, 'browser-corners.build.json')
  const hash = createHash('sha256')
    .update(readFileSync(source))
    .update(readFileSync(fileURLToPath(import.meta.url)))
    .update(readFileSync(join(include, 'node_version.h')))
    .digest('hex')
  if (existsSync(output) && existsSync(stamp)) {
    try {
      if (JSON.parse(readFileSync(stamp, 'utf8')).hash === hash) return
    } catch {
      // 摘要损坏时重新构建，不让旧产物冒充当前源码。
    }
  }
  mkdirSync(directory, { recursive: true })
  const temporary = mkdtempSync(join(directory, '.browser-corners-'))
  try {
    for (const arch of ['arm64', 'x86_64']) {
      execFileSync(
        'xcrun',
        [
          '--sdk',
          'macosx',
          'clang',
          '-fobjc-arc',
          '-Wall',
          '-Werror',
          '-O2',
          '-mmacosx-version-min=11.0',
          '-arch',
          arch,
          '-shared',
          '-undefined',
          'dynamic_lookup',
          '-DNAPI_VERSION=8',
          '-I',
          include,
          '-framework',
          'Cocoa',
          '-framework',
          'QuartzCore',
          source,
          '-o',
          join(temporary, `${arch}.node`)
        ],
        { stdio: 'inherit' }
      )
    }
    const universal = join(temporary, 'browser-corners.node')
    execFileSync('xcrun', [
      'lipo',
      '-create',
      join(temporary, 'arm64.node'),
      join(temporary, 'x86_64.node'),
      '-output',
      universal
    ])
    renameSync(universal, output)
    writeFileSync(stamp, JSON.stringify({ hash }) + '\n')
  } finally {
    rmSync(temporary, { recursive: true, force: true })
  }
}
