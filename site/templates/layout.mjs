import {
  BASE_PATH,
  LATEST_VERSION,
  REPO_URL,
  RELEASES_URL,
  SITE_URL
} from '../data/releases.mjs'
import { LOCALE_META, LOCALE_PREFIX, LOCALES, SITE_COPY } from '../data/i18n.mjs'
import { HOME_V2 } from '../data/home-copy.mjs'

export function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function routePath(locale, slug = '') {
  return `${BASE_PATH}${localePath(locale, slug)}`
}

export function canonicalUrl(locale, slug = '') {
  return `${SITE_URL}${localePath(locale, slug)}`
}

function localePath(locale, slug = '') {
  const prefix = LOCALE_PREFIX[locale]
  const cleanSlug = slug ? `/${slug.replace(/^\/|\/$/g, '')}/` : '/'
  return `${prefix}${cleanSlug}`
}

/* 线性图标：24 栅格，1.75 描边，圆头；i-logo 为单色品牌图标（三扇叠窗，
   实心窗体互相遮挡、屏幕区挖空，currentColor 上色，页脚白色）。 */
const ICON_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <mask id="i-logo-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
      <rect x="6.6" y="2.4" width="16" height="11.5" rx="2.4" fill="#fff"/>
      <rect x="7.7" y="4.7" width="13.8" height="8" rx="1.2" fill="#000"/>
      <rect x="4" y="6.6" width="16" height="11.5" rx="2.4" fill="#fff"/>
      <rect x="5.1" y="8.9" width="13.8" height="8" rx="1.2" fill="#000"/>
      <rect x="1.4" y="10.8" width="16" height="11.5" rx="2.4" fill="#fff"/>
      <rect x="2.5" y="13.1" width="13.8" height="8" rx="1.2" fill="#000"/>
    </mask>
    <symbol id="i-logo" viewBox="0 0 24 24"><rect width="24" height="24" fill="currentColor" mask="url(#i-logo-cut)"/></symbol>
    <symbol id="i-ext" viewBox="0 0 24 24"><path d="M7 17L17 7M9.5 7H17v7.5"/></symbol>
    <symbol id="i-laptop" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2.5 19h19"/></symbol>
    <symbol id="i-win" viewBox="0 0 24 24"><path d="M4 6.6l7-1v6.2H4zM13 5.4l7-1V12h-7zM4 13.6h7v6.2l-7-1zM13 13.6h7v6.2l-7 1z"/></symbol>
    <symbol id="i-file" viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/></symbol>
  </defs>
</svg>`

export function renderLayout({
  locale,
  slug = '',
  activeNav = '',
  seoTitle,
  metaDescription,
  ogType = 'website',
  jsonLd = [],
  includeNoIndex = false,
  headExtra = '',
  scripts = [],
  bodyHtml
}) {
  const copy = SITE_COPY[locale]
  const v2 = HOME_V2[locale]
  const meta = LOCALE_META[locale]
  const canon = canonicalUrl(locale, slug)
  const verification =
    locale === 'en' && activeNav === 'home' && !slug
      ? `  <meta name="google-site-verification" content="5bCtyYo5eBRyRsKRqRnQHcaMBN4IggklqcvQvUNETHM" />
  <meta name="msvalidate.01" content="66A6992756A85386F12E0D6119DD3471" />
`
      : ''
  const ogImg = `${SITE_URL}/og/${meta.ogImage}`

  const hreflangLinks = LOCALES.map(
    (loc) =>
      `  <link rel="alternate" hreflang="${LOCALE_META[loc].htmlLang}" href="${esc(canonicalUrl(loc, slug))}" />`
  ).join('\n')

  const xDefaultLink = `  <link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl('en', slug))}" />`

  const ldScripts = jsonLd
    .map(
      (obj) =>
        `  <script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`
    )
    .join('\n')

  const navItemsHtml = copy.nav
    .map((item) => {
      const href = routePath(locale, item.slug)
      const current = activeNav === item.key ? ' aria-current="page"' : ''
      return `<a class="site-nav-link" href="${esc(href)}"${current}>${esc(item.label)}</a>`
    })
    .join('')

  /* 语言切换：原生 select（demo 已确认形态），change 由 app.js 跳转对应语言 URL；
     无 JS 时由 noscript 里的三个文字链接兜底（可被搜索引擎抓取）。 */
  const langOptions = LOCALES.map((loc) => {
    const href = canonicalUrl(loc, slug)
    const selected = loc === locale ? ' selected' : ''
    return `        <option value="${esc(href)}" lang="${LOCALE_META[loc].htmlLang}"${selected}>${esc(LOCALE_META[loc].label)}</option>`
  }).join('\n')

  const langNoscript = LOCALES.map(
    (loc) =>
      `<a href="${esc(canonicalUrl(loc, slug))}" hreflang="${LOCALE_META[loc].htmlLang}">${esc(LOCALE_META[loc].short)}</a>`
  ).join(' · ')

  const homeHref = routePath(locale, '')
  const downloadHref = routePath(locale, 'download')
  const changelogHref = routePath(locale, 'changelog')
  const guidesHref = routePath(locale, 'guides')

  const footerNav = [
    `<a href="${esc(homeHref)}">${esc(copy.nav[0].label)}</a>`,
    `<a href="${esc(guidesHref)}">${esc(copy.nav[1].label)}</a>`,
    `<a href="${esc(downloadHref)}">${esc(copy.nav[2].label)} (v${LATEST_VERSION})</a>`,
    `<a href="${esc(changelogHref)}">${esc(copy.nav[3].label)}</a>`,
    `<a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>`,
    `<a href="${RELEASES_URL}" target="_blank" rel="noopener noreferrer">${esc(copy.footer.releasesLink)} ↗</a>`,
    `<a href="${BASE_PATH}/llms.txt">${esc(copy.footer.llmsTxt)}</a>`,
    `<a href="${BASE_PATH}/llms-full.txt">${esc(copy.footer.llmsFullTxt)}</a>`,
    `<a href="${BASE_PATH}/sitemap.xml">${esc(copy.footer.sitemapXml)}</a>`
  ].join('\n        ')

  const scriptsHtml = scripts.map((s) => `  <script src="${esc(s)}" defer></script>`).join('\n')

  return `<!doctype html>
<html lang="${meta.htmlLang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(seoTitle)}</title>
  <meta name="description" content="${esc(metaDescription)}" />
  ${includeNoIndex ? '<meta name="robots" content="noindex,follow" />' : '<meta name="robots" content="index,follow,max-image-preview:large" />'}
${verification}  <link rel="canonical" href="${esc(canon)}" />
${hreflangLinks}
${xDefaultLink}
  <meta property="og:type" content="${esc(ogType)}" />
  <meta property="og:site_name" content="Multi Session Browser" />
  <meta property="og:title" content="${esc(seoTitle)}" />
  <meta property="og:description" content="${esc(metaDescription)}" />
  <meta property="og:url" content="${esc(canon)}" />
  <meta property="og:locale" content="${esc(meta.ogLocale)}" />
  <meta property="og:image" content="${esc(ogImg)}" />
  <meta property="og:image:width" content="1280" />
  <meta property="og:image:height" content="640" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(seoTitle)}" />
  <meta name="twitter:description" content="${esc(metaDescription)}" />
  <meta name="twitter:image" content="${esc(ogImg)}" />
  <link rel="icon" type="image/png" sizes="32x32" href="${BASE_PATH}/assets/favicon-32.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="${BASE_PATH}/assets/apple-touch-icon.png" />
  <link rel="stylesheet" href="${BASE_PATH}/styles.css" />
${headExtra}  <script>
    (function () {
      try {
        document.documentElement.classList.add('js');
      } catch (e) {}
    })();
  </script>
${ldScripts}
</head>
<body>
${ICON_DEFS}
  <a class="sr" href="#main">${esc(copy.skipToContent)}</a>

  <header class="sitebar">
    <div class="wrap sitebar-inner">
      <a class="brand" href="${esc(homeHref)}">
        <img src="${BASE_PATH}/assets/logo-transparent.png" alt="${esc(copy.brandName)} logo" width="28" height="28" />
        <span>Multi Session Browser</span>
      </a>
      <nav class="site-nav" aria-label="Primary">
        ${navItemsHtml}
      </nav>
      <div class="lang">
        <select class="lang-select" aria-label="Language">
${langOptions}
        </select>
        <noscript><div class="lang-links">${langNoscript}</div></noscript>
      </div>
    </div>
  </header>

  <main id="main">
    ${bodyHtml}
  </main>

  <footer class="footer">
    <div class="wrap">
      <div class="footer-inner">
        <span class="footer-brand"><svg class="brand-mark" aria-hidden="true"><use href="#i-logo"/></svg>Multi Session Browser</span>
        <nav aria-label="Footer">
        ${footerNav}
        </nav>
      </div>
      <p class="footer-note">${esc(v2.footNote)}</p>
      <p class="footer-note footer-note-2">${esc(copy.brandName)} · multi-session-browser · Multi Session Browser</p>
    </div>
  </footer>
  ${scriptsHtml}
  <script src="${BASE_PATH}/app.js" defer></script>
</body>
</html>
`
}
