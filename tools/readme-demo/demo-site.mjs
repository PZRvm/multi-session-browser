/* eslint @typescript-eslint/explicit-function-return-type: off -- 演示站工具脚本，非 src/ 产品代码 */
// README 操作演示用的本地测试站：一个只有「当前登录账号」的页面，两个虚拟账号
// （Admin / Reviewer），登录态写在该会话分区自己的 Cookie 里——会话隔离由此可见：
// 另一个会话打开同一网址看到的是登录页。仅监听 127.0.0.1，无真实账号。
//
// 单独运行：node tools/readme-demo/demo-site.mjs [zh-CN|zh-TW|en-US]（默认 zh-CN，端口 18087）。
// 录制脚本在进程内引用 startDemoSite，按语言切换文案。
import { createServer } from 'node:http'

const PORT = 18087
const COOKIE = 'demo_user'

const STRINGS = {
  'zh-CN': {
    title: '测试工作台',
    signedInAs: '当前登录账号',
    adminDesc: '管理工作区设置和成员。',
    reviewerDesc: '审核变更并批准测试结果。',
    footer: '本地演示 · 虚拟账号',
    signInTitle: '登录',
    signInHint: '选择演示账号。',
    asAdmin: '以 Admin 身份登录',
    asReviewer: '以 Reviewer 身份登录'
  },
  'zh-TW': {
    title: '測試工作台',
    signedInAs: '目前登入帳號',
    adminDesc: '管理工作區設定與成員。',
    reviewerDesc: '審核變更並核准測試結果。',
    footer: '本機示範 · 虛擬帳號',
    signInTitle: '登入',
    signInHint: '選擇示範帳號。',
    asAdmin: '以 Admin 身份登入',
    asReviewer: '以 Reviewer 身份登入'
  },
  'en-US': {
    title: 'QA Sandbox',
    signedInAs: 'Signed in as',
    adminDesc: 'Manage workspace settings and members.',
    reviewerDesc: 'Review changes and approve test results.',
    footer: 'Local demo · No real accounts',
    signInTitle: 'Sign in',
    signInHint: 'Choose a demo account.',
    asAdmin: 'Sign in as Admin',
    asReviewer: 'Sign in as Reviewer'
  }
}

const ACCOUNTS = {
  admin: { name: 'Admin', letter: 'A', tile: '#DAEDE1' },
  reviewer: { name: 'Reviewer', letter: 'R', tile: '#E2E6F8' }
}

const STYLE = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { height: 100%; }
body {
  background: #EBF0EC;
  color: #0B1210;
  font: 15px/1.5 -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue', sans-serif;
  -webkit-font-smoothing: antialiased;
}
header {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 68px;
  padding: 0 36px;
  background: #FCFCFC;
  border-bottom: 1px solid #E2EAE5;
}
header svg { display: block; }
header h1 { font-size: 18px; font-weight: 600; line-height: 24px; }
main { padding-top: 66px; }
.card {
  width: 563px;
  max-width: calc(100% - 64px);
  min-height: 283px;
  margin: 0 auto;
  padding: 39px;
  background: #FCFCFC;
  border: 1px solid #D9E3DA;
  border-radius: 20px;
  box-shadow: 0 1px 2px rgba(20, 34, 28, 0.04);
}
.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  margin-bottom: 30px;
  border-radius: 14px;
  font-size: 24px;
  font-weight: 600;
  color: #1E2A28;
}
.label { margin-bottom: 2px; font-size: 13px; line-height: 18px; color: #2D3734; }
.name { font-size: 44px; font-weight: 700; line-height: 52px; letter-spacing: -0.5px; }
.desc { margin-top: 6px; font-size: 15px; line-height: 22px; color: #3C4642; }
footer {
  margin-top: 20px;
  font-size: 13px;
  line-height: 18px;
  text-align: center;
  color: #5A6460;
}
.sign-in { padding-top: 32px; }
.sign-in h2 { font-size: 48px; font-weight: 700; line-height: 58px; letter-spacing: -1px; }
.sign-in p { margin: 8px 0 26px; font-size: 15px; line-height: 22px; color: #3C4642; }
.actions { display: flex; gap: 12px; }
.actions button {
  height: 42px;
  padding: 0 20px;
  border: 1px solid #BFD2C3;
  border-radius: 8px;
  background: #ECF4EC;
  color: #0B1210;
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}
.actions button:hover { background: #E2EEE3; }
.actions button:active { background: #D8E7DA; }
`

const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

function layout(s, lang, inner) {
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(s.title)}</title>
<style>${STYLE}</style>
</head>
<body>
<header aria-label="${escapeHtml(s.title)}">
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="#283F3B"/>
    <path d="M9 16.5l4.8 4.8L23 12" fill="none" stroke="#FCFCFC" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
  <h1>${escapeHtml(s.title)}</h1>
</header>
<main>${inner}</main>
<footer>${escapeHtml(s.footer)}</footer>
</body>
</html>`
}

function signedInPage(s, lang, account) {
  const a = ACCOUNTS[account]
  const desc = account === 'admin' ? s.adminDesc : s.reviewerDesc
  return layout(
    s,
    lang,
    `<section class="card">
  <div class="avatar" style="background:${a.tile}" aria-hidden="true">${a.letter}</div>
  <div class="label">${escapeHtml(s.signedInAs)}</div>
  <div class="name">${a.name}</div>
  <p class="desc">${escapeHtml(desc)}</p>
</section>`
  )
}

function signInPage(s, lang) {
  return layout(
    s,
    lang,
    `<section class="card sign-in">
  <h2>${escapeHtml(s.signInTitle)}</h2>
  <p>${escapeHtml(s.signInHint)}</p>
  <form class="actions" method="post" action="/login">
    <button type="submit" name="as" value="admin">${escapeHtml(s.asAdmin)}</button>
    <button type="submit" name="as" value="reviewer">${escapeHtml(s.asReviewer)}</button>
  </form>
</section>`
  )
}

const readBody = (request) =>
  new Promise((resolve) => {
    const chunks = []
    request.on('data', (chunk) => chunks.push(chunk))
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
  })

/**
 * 启动演示站。返回 { port, setLang, url, close }；setLang 切换页面文案（只影响之后
 * 返回的页面，不改已登录会话的 Cookie）。
 */
export function startDemoSite({ lang = 'zh-CN', port = PORT } = {}) {
  if (!(lang in STRINGS)) throw new Error(`演示站不支持的语言：${lang}`)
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
    if (url.pathname !== '/') {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      response.end('Not found')
      return
    }
    const s = STRINGS[state.lang]
    const cookies = Object.fromEntries(
      (request.headers.cookie ?? '')
        .split(';')
        .map((part) => part.trim().split('='))
        .filter((pair) => pair.length === 2)
    )
    const account = cookies[COOKIE]
    const html =
      account === 'admin' || account === 'reviewer'
        ? signedInPage(s, state.lang, account)
        : signInPage(s, state.lang)
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    })
    response.end(html)
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      resolve({
        port,
        url: `http://127.0.0.1:${port}/`,
        setLang(next) {
          if (!(next in STRINGS)) throw new Error(`演示站不支持的语言：${next}`)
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
