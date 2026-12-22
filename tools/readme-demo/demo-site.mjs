/* eslint @typescript-eslint/explicit-function-return-type: off -- 演示站工具脚本，非 src/ 产品代码 */
// README 操作演示与官网截图共用的本地演示站：虚构发布审批工具「Wren」（Acme 工作区）。
// 设计与官网首页窗口里的演示站点（site/public/vendor/wren.*）完全同源：启动时直接读取
// vendor 里的 wren.css 与 wren.js，抽出样式、图标和三语文案来渲染页面，保证真实应用截图
// 与官网窗口里的内容一致。两个虚拟账号 Admin / Reviewer，登录态写在该会话分区自己的
// Cookie 里——会话隔离由此可见：另一个会话打开同一网址看到的是登录页。
// 仅监听 127.0.0.1，无真实账号。
//
// 单独运行：node tools/readme-demo/demo-site.mjs [zh-CN|zh-TW|en-US]（默认 zh-CN，端口 18087）。
// 录制脚本在进程内引用 startDemoSite，按语言切换文案。
import { createServer } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'

const here = dirname(fileURLToPath(import.meta.url))
const PORT = 18087
const COOKIE = 'demo_user'
// 官网 vendor 目录：wren 资产的设计源
const WREN_DIR = join(here, '../../site/public/vendor')

// 从 wren.js 源码里抽出一段对象字面量（括号配对），返回求值后的对象
function extractObject(source, name) {
  const start = source.indexOf(`const ${name} = {`)
  if (start < 0) throw new Error(`wren.js 里找不到 ${name}`)
  let depth = 0
  let end = -1
  for (let index = start + `const ${name} = `.length; index < source.length; index++) {
    const char = source[index]
    if (char === '{') depth++
    else if (char === '}') {
      depth--
      if (depth === 0) {
        end = index + 1
        break
      }
    }
  }
  if (end < 0) throw new Error(`wren.js 里 ${name} 的括号不闭合`)
  return new Function(`return (${source.slice(start + `const ${name} = `.length, end)})`)()
}

const wrenSource = readFileSync(join(WREN_DIR, 'wren.js'), 'utf8')
const wrenCss = readFileSync(join(WREN_DIR, 'wren.css'), 'utf8')
// wren 的语言键是 en / zh / tw，演示站按 zh-CN / zh-TW / en-US 切换
const LANG_KEY = { 'zh-CN': 'zh', 'zh-TW': 'tw', 'en-US': 'en' }
const WREN_ICON = extractObject(wrenSource, 'ICON')
const WREN_STR = extractObject(wrenSource, 'STR')

// wren 文案之外补充的三语字符串：登录卡的演示账号行与页面底部的演示标识
const EXTRA = {
  'zh-CN': {
    guestOr: '或选择演示账号',
    acctAdminMail: 'admin@acme.com',
    acctReviewerMail: 'reviewer@acme.com',
    mark: '本地演示 · 虚拟账号'
  },
  'zh-TW': {
    guestOr: '或選擇示範帳號',
    acctAdminMail: 'admin@acme.com',
    acctReviewerMail: 'reviewer@acme.com',
    mark: '本機示範 · 虛擬帳號'
  },
  'en-US': {
    guestOr: 'or pick a demo account',
    acctAdminMail: 'admin@acme.com',
    acctReviewerMail: 'reviewer@acme.com',
    mark: 'Local demo · No real accounts'
  }
}

const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
const esc = escapeHtml

// 登录卡的演示账号行与页面底部演示标识，是 wren.css 之外补充的少量样式
const DEMO_CSS = `
.wren-acct {
  display: flex;
  align-items: center;
  gap: 0.8em;
  width: 100%;
  height: 3.1em;
  margin-top: 0.5em;
  padding: 0 0.9em 0 0.5em;
  border: none;
  border-radius: 0.6em;
  background: #fff;
  box-shadow: inset 0 0 0 1px var(--w-ring);
  color: var(--w-ink);
  font: inherit;
  font-size: max(0.85em, 12px);
  text-align: left;
  cursor: pointer;
}
.wren-acct .who {
  display: grid;
  flex: none;
  place-items: center;
  width: 2.2em;
  height: 2.2em;
  overflow: hidden;
  border-radius: 50%;
  background: #e0e3ea;
}
.wren-acct img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.wren-acct-main {
  min-width: 0;
  text-align: left;
}
.wren-acct-name {
  display: block;
  font-size: 1.1em;
  font-weight: 600;
  line-height: 1.3;
}
.wren-acct-mail {
  display: block;
  overflow: hidden;
  font-size: 0.9em;
  font-weight: 400;
  color: var(--w-ink-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wren-acct:hover {
  box-shadow: inset 0 0 0 1.5px var(--w-blue);
}
.wren-mark {
  position: absolute;
  bottom: 0.8em;
  left: 0;
  right: 0;
  text-align: center;
  font-size: max(0.6875em, 11px);
  color: var(--w-ink-3);
  pointer-events: none;
}
`

// 服务端渲染出与官网 wren 组件同一套 DOM（bar / list / guest 三种形态）
function bar(role, s) {
  if (role === 'guest') {
    return `<div class="wren-bar"><span class="wren-logo">${WREN_ICON.logo}<span>Wren</span></span></div>`
  }
  const reviewer = role === 'reviewer'
  return `<div class="wren-bar">
      ${logo()}
      <div class="wren-nav">
        <span>${esc(s['nav.dashboard'])}</span>
        <span class="on">${esc(s['nav.approvals'])}<span class="wren-badge">2</span></span>
        <span>${esc(s['nav.members'])}</span>
        <span class="${reviewer ? 'off' : ''}">${reviewer ? WREN_ICON.lock : ''}${esc(s['nav.settings'])}</span>
      </div>
      <div class="wren-me"><span class="avc avc-${reviewer ? 'r' : 'a'}"><img src="/avatars/${reviewer ? 'reviewer' : 'admin'}.jpg" alt=""></span><span class="wren-me-name">${esc(reviewer ? s['me.reviewer'] : s.me)}</span></div>
    </div>`
}

function logo() {
  return `<span class="wren-logo">${WREN_ICON.logo}<span>Wren</span></span>`
}

// 三条审批（与官网一致：网页区约 870px 宽，落在窄容器断点内只显示前三条）
const ROWS = [
  { img: 'mia.jpg', key: 'r1', tag: 'risk' },
  { img: 'jonas.jpg', key: 'r2', tag: 'low' },
  { img: 'arjun.jpg', key: 'r3', tag: 'done' }
]
const TAG_KEY = { risk: 'tag.risk', low: 'tag.low', done: 'tag.done' }

function list(role, s) {
  const reviewer = role === 'reviewer'
  const rows = ROWS.map(
    (r) => `<div class="wren-row">
        <span class="who"><img src="/avatars/${r.img}" alt=""></span>
        <div class="wren-row-main">
          <div class="t">${esc(s[`${r.key}.t`])}</div>
          <div class="s">${esc(s[`${r.key}.s`])}</div>
        </div>
        <span class="wren-tag ${r.tag}">${esc(s[TAG_KEY[r.tag]])}</span>
        <span class="wren-time">${esc(s[`${r.key}.time`])}</span>
        <div class="wren-row-act">${
          r.tag === 'done'
            ? ''
            : `<span class="wren-btn sec">${esc(s['btn.changes'])}</span><span class="wren-btn pri">${esc(reviewer ? s['btn.recommend'] : s['btn.approve'])}</span>`
        }</div>
      </div>`
  ).join('')
  return `<div class="wren-main">
      <div class="wren-crumb">${esc(s.crumb)}</div>
      <div class="wren-h">
        <div class="wren-h-t"><h4>${esc(s.title)}</h4><p>${esc(s.sub)}</p></div>
        <div class="wren-stats">
          <div class="wren-st"><span class="v">2</span><span class="l">${esc(s['stats.pending'])}</span></div>
          <div class="wren-st"><span class="v">14</span><span class="l">${esc(s['stats.week'])}</span></div>
          <div class="wren-st"><span class="v">${esc(s['stats.medianV'])}</span><span class="l">${esc(s['stats.median'])}</span></div>
        </div>
      </div>
      ${reviewer ? `<div class="wren-note">${WREN_ICON.info}<span>${esc(s.note)}</span></div>` : ''}
      <div class="wren-segrow"><div class="wren-seg"><span class="on">${esc(s['seg.pending'])}</span><span>${esc(s['seg.done'])}</span></div></div>
      <div class="wren-thead">
        <span class="h-sp"></span>
        <span class="h-main">${esc(s['thead.change'])}</span>
        <span class="h-tag">${esc(s['thead.status'])}</span>
        <span class="h-time">${esc(s['thead.updated'])}</span>
        <span class="h-act"></span>
      </div>
      <div class="wren-list">${rows}</div>
    </div>`
}

// 登录卡：装饰性邮箱输入位 + 两个演示账号行（点击即登录）
function guest(s, extra) {
  const acct = (
    account,
    name,
    mail
  ) => `<button type="submit" name="as" value="${account}" class="wren-acct">
          <span class="who"><img src="/avatars/${account}.jpg" alt=""></span>
          <span class="wren-acct-main">
            <span class="wren-acct-name">${esc(name)}</span>
            <span class="wren-acct-mail">${esc(mail)}</span>
          </span>
        </button>`
  return `<div class="wren-guest">
      <form class="wren-card" method="post" action="/login">
        ${logo()}
        <h4>${esc(s['guest.title'])}</h4>
        <p>${esc(s['guest.sub'])}</p>
        <div class="wren-field">${WREN_ICON.mail}<span>${esc(s['guest.ph'])}</span></div>
        <div class="wren-or">${esc(extra.guestOr)}</div>
        ${acct('admin', s.me, extra.acctAdminMail)}
        ${acct('reviewer', s['me.reviewer'], extra.acctReviewerMail)}
      </form>
    </div>`
}

// 整页 HTML：wren.css 全量 + 演示补充样式
function page(role, langKey, s, extra) {
  const htmlLang = { tw: 'zh-TW', zh: 'zh-CN', en: 'en' }[langKey]
  return `<!doctype html>
<html lang="${htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Wren</title>
<style>${wrenCss}${DEMO_CSS}</style>
</head>
<body>
  <div class="wren ${role === 'guest' ? 'wren--guest' : ''}" lang="${langKey}">
    ${bar(role, s)}
    ${role === 'guest' ? guest(s, extra) : list(role, s)}
    <div class="wren-mark">${esc(extra.mark)}</div>
  </div>
</body>
</html>`
}

const readBody = (request) =>
  new Promise((resolve) => {
    const chunks = []
    request.on('data', (chunk) => chunks.push(chunk))
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
  })

/**
 * 启动演示站。返回 { port, url, setLang, close }；setLang 切换页面文案（只影响之后
 * 返回的页面，不改已登录会话的 Cookie）。
 */
export function startDemoSite({ lang = 'zh-CN', port = PORT } = {}) {
  const state = { lang }
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, `http://127.0.0.1:${port}`)
    if (request.method === 'POST' && url.pathname === '/login') {
      const body = new URLSearchParams(await readBody(request))
      const account = body.get('as') === 'reviewer' ? 'reviewer' : 'admin'
      response.writeHead(303, {
        Location: '/',
        'Set-Cookie': `${COOKIE}=${account}; Path=/; HttpOnly; SameSite=Lax`
      })
      response.end()
      return
    }
    if (url.pathname.startsWith('/avatars/')) {
      const name = url.pathname.slice('/avatars/'.length)
      const safe = name.replace(/[^a-z.]/g, '')
      try {
        const jpg = readFileSync(join(here, 'avatars', safe))
        response.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' })
        response.end(jpg)
      } catch {
        response.writeHead(404).end('Not found')
      }
      return
    }
    if (url.pathname !== '/') {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      response.end('Not found')
      return
    }
    const langKey = LANG_KEY[state.lang]
    const dict = WREN_STR[langKey] ?? WREN_STR.en
    const extra = EXTRA[state.lang] ?? EXTRA['en-US']
    const cookies = Object.fromEntries(
      (request.headers.cookie ?? '')
        .split(';')
        .map((part) => part.trim().split('='))
        .filter((pair) => pair.length === 2)
    )
    const account = cookies[COOKIE]
    const role = account === 'admin' || account === 'reviewer' ? account : 'guest'
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    })
    response.end(page(role, langKey, dict, extra))
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      resolve({
        port,
        url: `http://127.0.0.1:${port}/`,
        setLang(next) {
          if (!(next in LANG_KEY)) throw new Error(`演示站不支持的语言：${next}`)
          state.lang = next
        },
        close: () => new Promise((done) => server.close(done))
      })
    })
  })
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const lang = process.argv[2] ?? 'zh-CN'
  const site = await startDemoSite({ lang })
  console.log(`演示站已启动：${site.url}（${lang}）`)
}
