/* 生成三语分享预览图（og:image，1280×640）。
   用法：先 `node site/build.mjs`，再 `npx electron tools/social-preview/capture.mjs`。
   预览图就是官网首页的首屏本身：三语首页在 1280×640 视口下的真实渲染，
   以 2 倍像素密度截取后缩回 1280×640。不另画卡片，预览图不会和官网脱节。
   产物同时写入 site/public/og/（线上引用）与 .github/assets/social-preview/（仓库素材）。 */
/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { createServer } from 'node:http'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

if (!process.versions.electron) {
  console.error('请用项目自带的 Electron 运行：npx electron tools/social-preview/capture.mjs')
  process.exit(1)
}

const { app, BrowserWindow, nativeImage } = await import('electron')
const { BASE_PATH } = await import('../../site/data/releases.mjs')
const { LOCALES, LOCALE_META, LOCALE_PREFIX } = await import('../../site/data/i18n.mjs')

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const DIST = join(ROOT, 'site/dist')
const OUTPUT_DIRS = [join(ROOT, 'site/public/og'), join(ROOT, '.github/assets/social-preview')]
const WIDTH = 1280
const HEIGHT = 640

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8'
}

if (!existsSync(join(DIST, 'index.html'))) {
  console.error(`找不到构建产物 ${DIST}，先运行 node site/build.mjs`)
  process.exit(1)
}

app.setPath('userData', mkdtempSync(join(tmpdir(), 'msb-social-preview-')))

// 页面里的资源都是 /multi-session-browser/ 开头的绝对路径，需要按同样的前缀起一个本地服务
function startServer() {
  const server = createServer((req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname
    if (!pathname.startsWith(`${BASE_PATH}/`)) {
      res.writeHead(404).end()
      return
    }
    let rel = decodeURIComponent(pathname.slice(BASE_PATH.length))
    if (rel.endsWith('/')) rel += 'index.html'
    const file = resolve(DIST, `.${rel}`)
    // 只提供 dist 目录内的文件
    if (!file.startsWith(DIST + sep) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' })
    res.end(readFileSync(file))
  })
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)))
}

async function prepareViewport(win) {
  // 窗口刚建好时还没有渲染帧，仿真指令会一直不返回；先加载一个空页面再发
  await win.loadURL('about:blank')
  const debuggerApi = win.webContents.debugger
  if (!debuggerApi.isAttached()) debuggerApi.attach('1.3')
  await debuggerApi.sendCommand('Emulation.setDeviceMetricsOverride', {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 2,
    mobile: false
  })
  // 减少动态效果时页面不跑入场动效，直接是结尾的静止画面；必须在加载页面前设好
  await debuggerApi.sendCommand('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
  })
}

async function capturePage(win, url) {
  await win.loadURL(url)
  // 截图里不要带滚动条
  await win.webContents.insertCSS('html { scrollbar-width: none; }')
  // 只等首屏会用到的非懒加载图片和字体；懒加载图片不在视口内时永远等不到 load
  await win.webContents.executeJavaScript(
    `Promise.all([
      document.fonts.ready,
      ...[...document.images]
        .filter((img) => img.loading !== 'lazy')
        .map((img) => (img.complete ? null : new Promise((done) => { img.onload = done; img.onerror = done })))
    ]).then(() => true)`,
    true
  )
  // 字体与客户端渲染的窗口组件挂载后留一帧余量
  await new Promise((done) => setTimeout(done, 600))
  const { data } = await win.webContents.debugger.sendCommand('Page.captureScreenshot', {
    format: 'png'
  })
  const image = nativeImage
    .createFromBuffer(Buffer.from(data, 'base64'))
    .resize({ width: WIDTH, height: HEIGHT })
  return image.toPNG()
}

// Electron 的 ESM 入口要等本模块求值结束才发 ready，所以不能用顶层 await 等 whenReady
app
  .whenReady()
  .then(async () => {
    const server = await startServer()
    const win = new BrowserWindow({
      width: WIDTH,
      height: HEIGHT,
      show: false,
      webPreferences: { backgroundThrottling: false }
    })

    try {
      await prepareViewport(win)
      for (const locale of LOCALES) {
        const url = `http://127.0.0.1:${server.address().port}${BASE_PATH}${LOCALE_PREFIX[locale]}/`
        const png = await capturePage(win, url)
        for (const dir of OUTPUT_DIRS) {
          writeFileSync(join(dir, LOCALE_META[locale].ogImage), png)
        }
        console.log(`${locale}: ${LOCALE_META[locale].ogImage} ${png.length} 字节`)
      }
    } finally {
      server.close()
      win.destroy()
      rmSync(app.getPath('userData'), { recursive: true, force: true })
    }

    app.exit(0)
  })
  .catch((error) => {
    console.error(`生成分享预览图失败：${error && error.message ? error.message : error}`)
    app.exit(1)
  })
