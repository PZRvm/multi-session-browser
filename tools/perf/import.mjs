/* eslint @typescript-eslint/explicit-function-return-type: off -- Electron 基准脚本 */
// Chrome 导入基准（性能与不变量第二轮遗留项）：合成 N 站点 localStorage 源
// profile，经真实应用 IPC 完成 dry-run + execute，分段计时输出。独立于
// tools/chrome-import/check.mjs 回归（夹具思路同源但互不引用，防止相互影响）。
// 用法：node tools/perf/import.mjs [--sites N] [--runs R]
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import electron from 'electron'

const args = process.argv.slice(2)
const argVal = (name, dflt) => {
  const i = args.indexOf(name)
  return i >= 0 ? Number(args[i + 1]) : dflt
}
const SITES = argVal('--sites', 30)
const RUNS = argVal('--runs', 2)

// ── CDP remote（复刻 check.mjs 机制：主进程 inspect 端点 + Runtime.evaluate）──
let inspector
let messageId = 0
function remote(fn, ...args) {
  const id = ++messageId
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      inspector.removeEventListener('message', receive)
      reject(new Error(`调试命令超时（${fn.toString().split('\n')[0]}）`))
    }, 60000)
    const receive = (event) => {
      const message = JSON.parse(String(event.data))
      if (message.id !== id) return
      clearTimeout(timer)
      inspector.removeEventListener('message', receive)
      const error = message.error?.message || message.result?.exceptionDetails?.exception?.description
      if (error) reject(new Error(error))
      else resolve(message.result?.result?.value)
    }
    inspector.addEventListener('message', receive)
    inspector.send(
      JSON.stringify({
        id,
        method: 'Runtime.evaluate',
        params: {
          expression: `(${fn.toString()})(...${JSON.stringify(args)})`,
          awaitPromise: true,
          returnByValue: true
        }
      })
    )
  })
}

function shell(fn, ...args) {
  return remote(
    (code) => globalThis.testShell.webContents.executeJavaScript(code),
    `(${fn.toString()})(...${JSON.stringify(args)})`
  )
}

async function waitFor(label, condition, timeoutMs = 30000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const value = await condition()
      if (value) return value
    } catch {
      // 未就绪的轮询异常按未命中处理
    }
    await delay(100)
  }
  throw new Error(`导入基准超时: ${label}`)
}

// ── 合成源 profile：N 个 origin 的 localStorage（每 origin 10 键）──
const root = await mkdtemp(join(tmpdir(), 'msb-import-bench-'))
const userData = join(root, 'target')
const chrome = join(root, 'chrome')
const profile = join(chrome, 'Default')
const origins = []
const servers = []
for (let i = 0; i < SITES; i++) {
  const server = createServer((_, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html' })
    response.end('<!doctype html><title>bench</title>')
  })
  await once(server.listen(0, '127.0.0.1'), 'listening')
  servers.push(server)
  origins.push(`http://127.0.0.1:${server.address().port}`)
}
await mkdir(profile, { recursive: true })
await writeFile(
  join(chrome, 'Local State'),
  JSON.stringify({ profile: { info_cache: { Default: { name: 'Bench' } } } })
)
const seed = join(root, 'seed.cjs')
await writeFile(
  seed,
  `const { app, BrowserWindow } = require('electron')
   app.setPath('userData', ${JSON.stringify(profile)})
   const origins = ${JSON.stringify(origins)}
   app.whenReady().then(async () => {
     const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true } })
     for (const origin of origins) {
       await win.loadURL(origin + '/seed')
       await win.webContents.executeJavaScript(
         'for (let i = 0; i < 10; i++) localStorage.setItem("k"+i, "v".repeat(200)); "ok"'
       )
     }
     win.destroy()
     app.quit()
   }).catch((error) => { console.error(error); app.exit(1) })`
)
const seedResult = await once(spawn(electron, [seed], { stdio: 'inherit' }), 'exit')
if (seedResult[0] !== 0) throw new Error('种子进程失败')
console.log(`已种 ${SITES} 个 origin 的 localStorage`)

// ── 启动应用（预置单会话）+ CDP 连接 ──
await mkdir(userData, { recursive: true })
await writeFile(
  join(userData, 'sessions.json'),
  JSON.stringify({
    version: 5,
    sessions: [
      {
        id: 'sess-bench-01',
        name: '导入基准',
        note: '',
        pageTitle: '',
        lastUrl: '',
        tabs: [],
        activeTabIndex: 0,
        workspaceId: null,
        proxy: null
      }
    ],
    activeId: 'sess-bench-01',
    workspaces: [],
    activeWorkspaceId: 'all'
  })
)
const app = spawn(electron, ['--inspect=0', '.', '--agent-debug'], {
  env: {
    ...process.env,
    MSB_USER_DATA: userData,
    MSB_CHROME_USER_DATA: chrome,
    MSB_AGENT_DEBUG_PORT: '0'
  },
  stdio: ['ignore', 'inherit', 'pipe']
})
let stderr = ''
app.stderr.on('data', (chunk) => {
  stderr += chunk.toString()
})
const endpoint = await waitFor('调试入口', () => /Debugger listening on (ws:\/\/[^\s]+)/.exec(stderr)?.[1])
console.log('调试端点:', endpoint)
inspector = new WebSocket(endpoint)
await once(inspector, 'open')
await waitFor('主窗口', () =>
  remote(() => {
    const electron = process.mainModule.require('electron')
    return electron.BrowserWindow.getAllWindows().some((win) =>
      win.webContents.getURL().includes('index.html')
    )
  })
)
// 主窗 webContents 引用（window.api 只在渲染进程存在——导入 IPC 须在渲染端
// invoke，经主进程 executeJavaScript 中转，check.mjs 同款机制）
await remote(() => {
  const electron = process.mainModule.require('electron')
  globalThis.testShell = electron.BrowserWindow.getAllWindows().find(
    (win) => !win.webContents.getURL().includes('?role=')
  )
  return true
})

// ── 基准：dry-run + execute 分段计时 ──
const sessionId = 'sess-bench-01'
const profileDir = 'Default'  // 契约：profile 目录名（profileDir 拒路径分隔符）
let dryMs = 0
let execMs = 0
try {
  for (let run = 1; run <= RUNS; run++) {
    const t0 = Date.now()
    const { planId } = await shell(
      async (sessionId, profileDir) => {
        const api = window.api.chromeImport
        return api.dryRun({ sessionId, profileDir, scopes: ['localStorage'] })
      },
      sessionId,
      profileDir
    )
    const t1 = Date.now()
    const { results } = await shell(
      async (planId) => {
        const api = window.api.chromeImport
        return api.execute({ planId, policy: 'chrome' })
      },
      planId
    )
    const t2 = Date.now()
    const outcome = results.find((r) => r.scope === 'localStorage')
    dryMs += t1 - t0
    execMs += t2 - t1
    console.log(
      `run ${run}: dry-run ${t1 - t0}ms / execute ${t2 - t1}ms（新增 ${outcome?.added ?? '?'}、合并 ${outcome?.merged ?? '?'}）`
    )
  }
  console.log(
    `\n== 汇总（${RUNS} 次，${SITES} 站点 localStorage，policy=chrome）==\ndry-run 中位: ${Math.round(dryMs / RUNS)}ms\nexecute 中位: ${Math.round(execMs / RUNS)}ms\n端到端: ${Math.round((dryMs + execMs) / RUNS)}ms`
  )
} finally {
  try {
    inspector?.close()
    app.kill()
    for (const server of servers) server.close()
    await delay(1500)
    await rm(root, { recursive: true, force: true })
  } catch {
    // 清理失败容忍：临时目录由系统回收，不掩盖基准结果
  }
}
