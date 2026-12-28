import {
  BASE_PATH,
  LATEST_VERSION,
  LATEST_DATE,
  RELEASE_ASSETS,
  RELEASES_URL,
  REPO_URL
} from '../data/releases.mjs'
import { LOCALE_META, LOCALES, SITE_COPY } from '../data/i18n.mjs'
import { HOME_V2 } from '../data/home-copy.mjs'
import { esc, routePath } from './layout.mjs'

const EXT_ICON =
  '<svg class="ic" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-ext"/></svg>'

/* 页头标题按 demo 定稿分两行（.ln 各占一行），中文两行之间不留空格 */
const twoLine = (a, b) =>
  `<span class="ln"><i>${esc(a)}</i></span><span class="ln"><i>${esc(b)}</i></span>`

/* id 供所在 section 的 aria-labelledby 引用 */
function pageHead(id, eyebrow, titleHtml, lead) {
  return `
      <div class="page-head">
        <p class="eyebrow">${eyebrow}</p>
        <h1 class="h2" id="${id}">${titleHtml}</h1>
        <p class="lead lead-left">${lead}</p>
      </div>`
}

export function dlRowsHtml(locale, v2) {
  return RELEASE_ASSETS.map((asset) => {
    const iconId = asset.key === 'win-x64' ? 'i-win' : asset.key === 'sha256' ? 'i-file' : 'i-laptop'
    const btnLabel = asset.key === 'sha256' ? v2.dl.viewBtn : v2.dl.btn
    return `<div class="dl-row">
          <span class="os"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#${iconId}"/></svg><span>${esc(asset.platform[locale])}<small>${esc(asset.note[locale])}</small></span></span>
          <span class="meta">${esc(asset.arch)} · ${esc(asset.size)}</span>
          <a class="btn btn-sm${asset.key === 'sha256' ? ' btn-ghosty' : ''}" href="${esc(asset.url)}" rel="noopener noreferrer">${esc(btnLabel)}</a>
        </div>`
  }).join('\n        ')
}

export function renderDownloadPage({ locale }) {
  const copy = SITE_COPY[locale]
  const d = copy.downloadPage
  const v2 = HOME_V2[locale]
  const p = v2.downloadPageHead

  const reqHtml = d.requirements
    .map(([k, v]) => `<span>${esc(k)}：${esc(v)}</span>`)
    .join('\n          ')

  return `
  <section class="sec sec-page" aria-labelledby="dl-page-title">
    <div class="wrap">
      ${pageHead('dl-page-title', esc(p.eyebrow), twoLine(p.t1, p.t2), esc(p.lead))}
      <p class="dl-ver"><span>v${LATEST_VERSION} · ${LATEST_DATE}</span><span class="dot">·</span><a href="${esc(routePath(locale, 'changelog'))}">${esc(p.verNote)}</a><span class="dot">·</span><a href="${RELEASES_URL}" target="_blank" rel="noopener noreferrer">GitHub Releases ↗</a></p>

      <div class="dl-list">
        ${dlRowsHtml(locale, v2)}
      </div>

      <div class="dl-foot">
        <h2>${esc(v2.dl.notesTitle)}</h2>
        <ul class="notes">
          ${v2.dl.notes.map((n) => `<li>${esc(n)}</li>`).join('\n          ')}
        </ul>
        <p class="req">
          ${reqHtml}
        </p>
      </div>

      <div class="guides-start">
        <div>
          <h2>${esc(p.allName)}</h2>
          <p>${esc(p.allNote)}</p>
        </div>
        <a class="btn btn-sm" href="${RELEASES_URL}" target="_blank" rel="noopener noreferrer">${esc(p.allBtn)}</a>
      </div>

      <div class="dl-foot dl-foot-extra">
        <h2>${esc(d.sourceTitle)}</h2>
        <p class="notes-line">${esc(d.sourceNote)}</p>
        <pre class="code-block"><code>git clone ${REPO_URL}.git
cd multi-session-browser
npm install
npm run dev
# Package installers:
npm run build:mac    # macOS DMG / ZIP
npm run build:win    # Windows x64 NSIS
npm run build:linux  # Linux</code></pre>
      </div>
    </div>
  </section>`
}

export function renderChangelogPage({ locale, changelogItems }) {
  const copy = SITE_COPY[locale]
  const c = copy.changelogPage
  const v2 = HOME_V2[locale]
  const head = v2.changelogPageHead

  const itemsHtml = changelogItems
    .map(
      (item) => `<article class="log-ver">
        <header class="log-head">
          <h2 class="log-num">v${esc(item.version)}</h2>
          <span class="log-date">${esc(item.date)}</span>
          <a class="log-gh" href="${RELEASES_URL}/tag/v${esc(item.version)}" target="_blank" rel="noopener noreferrer">${EXT_ICON}<span class="mono">v${esc(item.version)}</span></a>
        </header>
        <div class="log-body">
          ${item.bodyHtml}
        </div>
      </article>`
    )
    .join('\n      ')

  return `
  <section class="sec sec-page" aria-labelledby="log-page-title">
    <div class="wrap">
      ${pageHead('log-page-title', esc(head.eyebrow), esc(head.t1), esc(head.lead))}
      <div class="log-list">
        ${itemsHtml}
      </div>
    </div>
  </section>`
}

/* 页头大标题篇数占位符 {n}：随 guides 数组长度动态解析，新增专题不再手改文案 */
const EN_COUNT_WORDS = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const ZH_COUNT_DIGITS = '一二三四五六七八九'

function countWord(locale, n) {
  if (locale === 'en') {
    return EN_COUNT_WORDS[n - 10] ?? String(n)
  }
  if (n < 10) return ZH_COUNT_DIGITS[n - 1]
  if (n === 10) return '十'
  const tens = Math.floor(n / 10)
  const ones = n % 10
  const tensPart = tens === 1 ? '十' : `${ZH_COUNT_DIGITS[tens - 1]}十`
  return ones ? `${tensPart}${ZH_COUNT_DIGITS[ones - 1]}` : tensPart
}

export function renderGuidesIndexPage({ locale, guides }) {
  const copy = SITE_COPY[locale]
  const v2 = HOME_V2[locale]
  const g = copy.guidesPage
  const head = v2.guidesPageHead
  const firstGuide = guides[0]
  const t1a = head.t1a.replace('{n}', countWord(locale, guides.length))

  const rowsHtml = guides
    .map(
      (item, idx) => `<a class="cap-row cap-row-link" href="${esc(routePath(locale, item.slug))}">
        <span class="cap-num" aria-hidden="true">0${idx + 1}</span>
        <div class="cap-main">
          <h2>${esc(item.title)}</h2>
          <p>${esc(item.metaDescription)}</p>
        </div>
        <span class="cap-row-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></span>
      </a>`
    )
    .join('\n      ')

  return `
  <section class="sec sec-page" aria-labelledby="guides-page-title">
    <div class="wrap">
      ${pageHead('guides-page-title', esc(head.eyebrow), twoLine(t1a, head.t1b), esc(head.lead))}
      <div class="cap-list cap-list-page">
        ${rowsHtml}
      </div>
      <div class="guides-start">
        <div>
          <h2>${esc(head.startT)}</h2>
          <p>${esc(head.startP)}</p>
        </div>
        <a class="btn btn-sm" href="${esc(routePath(locale, firstGuide.slug))}">${esc(head.startBtn)}</a>
      </div>
    </div>
  </section>`
}

export function render404Page() {
  return `
  <section class="sec sec-page" aria-labelledby="not-found-title">
    <div class="wrap">
      <div class="page-head">
        <p class="eyebrow">HTTP 404</p>
        <h1 class="h2" id="not-found-title">Page not found / 页面未找到 / 找不到頁面</h1>
        <p class="lead lead-left">The requested URL does not exist under /multi-session-browser/. Choose your language or jump to downloads and guides.</p>
      </div>
      <div class="hero-cta" style="margin-top:26px;">
        ${LOCALES.map(
          (loc) => `<a class="btn btn-sm" href="${esc(routePath(loc, ''))}">${esc(LOCALE_META[loc].label)}</a>`
        ).join('\n        ')}
        <a class="btn btn-sm btn-ghosty" href="${esc(routePath('en', 'guides'))}">Technical Guides</a>
        <a class="btn btn-sm btn-ghosty" href="${esc(routePath('en', 'download'))}">Download v${LATEST_VERSION}</a>
      </div>
    </div>
  </section>`
}
