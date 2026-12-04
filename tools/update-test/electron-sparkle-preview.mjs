/* eslint-disable @typescript-eslint/explicit-function-return-type -- 本地试用工具 */
import { execFileSync, spawn } from 'node:child_process'
import { generateKeyPairSync, randomBytes } from 'node:crypto'
import {
  createReadStream,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { createServer } from 'node:http'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateAppcast } from './appcast.mjs'

const appName = '多会话浏览器 Sparkle 试用版'
const packageName = 'multi-session-browser-sparkle-preview'
const oldVersion = '90.0.1'
const newVersion = '90.0.2'
const arch = process.arch
const script = fileURLToPath(import.meta.url)
const root = fileURLToPath(new URL('../../', import.meta.url))
const builderConfig = fileURLToPath(new URL('./electron-sparkle-preview.cjs', import.meta.url))
// 试用构建的 kit 配置：允许临时版本号、允许本地更新源、写入测试标记。
const kitConfig = fileURLToPath(new URL('./release-kit.preview.json', import.meta.url))
const appPath = (directory, version) =>
  join(directory, version, `mac${arch === 'arm64' ? '-arm64' : ''}`, `${appName}.app`)
const archiveName = `${packageName}-${newVersion}-mac-${arch}.zip`
const run = (command, args, env = process.env) =>
  execFileSync(command, args, { cwd: root, env, stdio: 'inherit' })
const shellArg = (value) => "'" + value.replaceAll("'", "'\\''") + "'"

if (process.platform !== 'darwin' || !['arm64', 'x64'].includes(arch)) {
  throw new Error('此试用工具需要 Apple Silicon 或 Intel Mac')
}

async function listen(server, port) {
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', resolve)
  })
  return server.address().port
}

async function build() {
  const id = randomBytes(6).toString('hex')
  const directory = join(root, 'dist', 'electron-sparkle-preview', id)
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const reservation = createServer()
  const port = await listen(reservation, 0)
  try {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519')
    const privateKeySeed = privateKey
      .export({ format: 'der', type: 'pkcs8' })
      .subarray(-32)
      .toString('base64')
    // 一对临时密钥，构建与签名都用它；覆盖开发环境里可能存在的正式密钥。
    const env = {
      ...process.env,
      SPARKLE_PUBLIC_ED_KEY: publicKey
        .export({ format: 'der', type: 'spki' })
        .subarray(-32)
        .toString('base64'),
      SPARKLE_PRIVATE_KEY: privateKeySeed,
      SPARKLE_FEED_URL: `http://127.0.0.1:${port}/appcast-<arch>.xml`,
      ERK_KIT_CONFIG: kitConfig,
      // 试用包的 publish 为空，kit 从这个变量确定仓库，用来拼 appcast 地址。
      GITHUB_REPOSITORY: 'PZRvm/multi-session-browser',
      MAIN_VITE_UPDATE_TEST: 'true',
      MAIN_VITE_UPDATE_HEADER: 'false',
      MAIN_VITE_UPDATE_SETTINGS: 'true',
      MSB_SPARKLE_PREVIEW_DIRECTORY: directory,
      MSB_SPARKLE_PREVIEW_PORT: String(port),
      MSB_SPARKLE_PREVIEW_ID: id
    }
    run('npm', ['run', 'build'], env)
    for (const version of [oldVersion, newVersion]) {
      run(
        'npm',
        [
          'exec',
          '--no-install',
          'electron-release-kit',
          '--',
          'build',
          '--config',
          builderConfig,
          '--mac',
          `--${arch}`,
          '--dir',
          '--publish',
          'never'
        ],
        {
          ...env,
          MSB_SPARKLE_PREVIEW_VERSION: version
        }
      )
      run('/usr/bin/codesign', ['--verify', '--deep', '--strict', appPath(directory, version)])
    }
    run('/usr/bin/ditto', [
      '-c',
      '-k',
      '--sequesterRsrc',
      '--keepParent',
      appPath(directory, newVersion),
      join(directory, archiveName)
    ])
    process.env.SPARKLE_PUBLIC_ED_KEY = env.SPARKLE_PUBLIC_ED_KEY
    process.env.SPARKLE_PRIVATE_KEY = privateKeySeed
    try {
      generateAppcast(directory, packageName, newVersion, arch, {
        base: `http://127.0.0.1:${port}`,
        notes: 'Sparkle 原生更新窗口试用\n\n安装本次更新后，应用将重启并显示版本 90.0.2。'
      })
    } finally {
      delete process.env.SPARKLE_PRIVATE_KEY
    }
    writeFileSync(join(directory, 'preview.json'), JSON.stringify({ port, arch }))
    const launcher = join(directory, '打开 Sparkle 试用.command')
    writeFileSync(
      launcher,
      `#!/bin/zsh\nexec ${[process.execPath, script, 'start', directory].map(shellArg).join(' ')}\n`,
      { mode: 0o700 }
    )
    console.log(`试用启动器 ${launcher}`)
  } finally {
    reservation.close()
  }
}

async function start(input) {
  const directory = resolve(input)
  const { port, arch: targetArch } = JSON.parse(
    readFileSync(join(directory, 'preview.json'), 'utf8')
  )
  if (targetArch !== arch) throw new Error('试用包架构与本机不符')
  const files = new Map([
    [`appcast-${arch}.xml`, 'application/rss+xml; charset=UTF-8'],
    [archiveName, 'application/zip'],
    [`release-notes-v${newVersion}.md`, 'text/plain; charset=UTF-8']
  ])
  const server = createServer((req, res) => {
    const filename = req.url?.slice(1)
    const contentType = files.get(filename)
    if (!contentType || (req.method !== 'GET' && req.method !== 'HEAD')) {
      res.writeHead(404).end()
      return
    }
    const path = join(directory, filename)
    console.log(`Sparkle ${req.method} ${filename}`)
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': statSync(path).size,
      'Cache-Control': 'no-store'
    })
    if (req.method === 'HEAD') res.end()
    else createReadStream(path).pipe(res)
  })
  await listen(server, port)
  const trial = mkdtempSync(join(directory, 'trial-'))
  const app = join(trial, basename(appPath(directory, oldVersion)))
  run('/usr/bin/ditto', [appPath(directory, oldVersion), app])
  const binary = execFileSync(
    '/usr/bin/plutil',
    ['-extract', 'CFBundleExecutable', 'raw', '-o', '-', join(app, 'Contents', 'Info.plist')],
    { encoding: 'utf8' }
  ).trim()
  const agentArgs = process.argv.includes('--agent-debug')
    ? ['--agent-debug', '--inspect=127.0.0.1:0']
    : []
  const profile = join(trial, 'profile')
  console.log(`隔离数据 ${profile}\n请在应用菜单选择「检查更新」。退出终端可停止本地更新源。`)
  const child = spawn(join(app, 'Contents', 'MacOS', binary), agentArgs, {
    env: { ...process.env, MSB_USER_DATA: profile, MSB_AGENT_DEBUG_PORT: '0' },
    stdio: 'inherit'
  })
  child.once('error', (error) => {
    console.error(error)
    process.exitCode = 1
    server.close()
  })
}

const [command, directory] = process.argv.slice(2)
if (command === 'build') await build()
else if (command === 'start' && directory) await start(directory)
else throw new Error('用法：electron-sparkle-preview.mjs build | start <产物目录>')
