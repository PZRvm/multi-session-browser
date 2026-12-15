import {
  BASE_PATH,
  LATEST_VERSION,
  REPO_URL,
  RELEASES_URL,
  SITE_URL
} from '../data/releases.mjs'
import { LOCALE_META, LOCALE_PREFIX, LOCALES, SITE_COPY } from '../data/i18n.mjs'

export function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function routePath(locale, slug = '') {
  const prefix = LOCALE_PREFIX[locale]
  const cleanSlug = slug ? `/${slug.replace(/^\/|\/$/g, '')}/` : '/'
  return `${BASE_PATH}${prefix}${cleanSlug}`
}

export function canonicalUrl(locale, slug = '') {
  const prefix = LOCALE_PREFIX[locale]
  const cleanSlug = slug ? `/${slug.replace(/^\/|\/$/g, '')}/` : '/'
  return `${SITE_URL}${prefix}${cleanSlug}`
}

export function renderLayout({
  locale,
  slug = '',
  activeNav = '',
  seoTitle,
  metaDescription,
  ogType = 'website',
  jsonLd = [],
  includeNoIndex = false,
  bodyHtml
}) {
  const copy = SITE_COPY[locale]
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
      return `<li><a href="${esc(href)}"${current}>${esc(item.label)}</a></li>`
    })
    .join('')

  const langSwitchHtml = LOCALES.map((loc) => {
    const href = routePath(loc, slug)
    const current = loc === locale ? ' aria-current="true"' : ''
    return `<a href="${esc(href)}" hreflang="${LOCALE_META[loc].htmlLang}" lang="${LOCALE_META[loc].htmlLang}"${current}>${esc(LOCALE_META[loc].label)}</a>`
  }).join('')

  const homeHref = routePath(locale, '')
  const downloadHref = routePath(locale, 'download')
  const changelogHref = routePath(locale, 'changelog')
  const guidesHref = routePath(locale, 'guides')

  const keyGuides =
    locale === 'en'
      ? [
          ['multi-session-browser', 'What Is a Multi-Session Browser?'],
          ['session-isolation', 'How Session Isolation Works'],
          ['qa-testing-browser', 'QA Multi-Account Testing'],
          ['sessionbox-alternative', 'SessionBox Alternative']
        ]
      : locale === 'zh-CN'
        ? [
            ['multi-session-browser', '什么是多会话浏览器'],
            ['session-isolation', '会话隔离工作原理'],
            ['qa-testing-browser', '软件测试多账号指南'],
            ['sessionbox-alternative', 'SessionBox 免费开源替代']
          ]
        : [
            ['multi-session-browser', '什麼是多會話瀏覽器'],
            ['session-isolation', '會話隔離工作原理'],
            ['qa-testing-browser', '軟體測試多帳號指南'],
            ['sessionbox-alternative', 'SessionBox 免費開源替代']
          ]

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
  <script>
    (function () {
      document.documentElement.classList.add('js');
      try {
        var saved = localStorage.getItem('msb-site-theme');
        var dark = saved === 'dark' || (!saved && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      } catch (e) {}
    })();
  </script>
${ldScripts}
</head>
<body>
  <a class="skip-link" href="#main-content">${esc(copy.skipToContent)}</a>
  <header class="site-header">
    <div class="container nav-inner">
      <a class="brand" href="${esc(homeHref)}">
        <img src="${BASE_PATH}/assets/logo.png" alt="${esc(copy.brandName)} logo" width="28" height="28" />
        <span>${esc(copy.brandName)}</span>
      </a>
      <nav aria-label="Main navigation">
        <ul class="nav-links">
          ${navItemsHtml}
          <li><a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub ↗</a></li>
        </ul>
      </nav>
      <div class="nav-actions">
        <div class="lang-switch" role="group" aria-label="Language switcher">
          ${langSwitchHtml}
        </div>
        <button type="button" class="icon-btn" data-theme-toggle aria-label="${esc(copy.themeToggleLabel)}" title="${esc(copy.themeToggleLabel)}" aria-pressed="false">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4"></circle>
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>
          </svg>
        </button>
        <button type="button" class="icon-btn mobile-toggle" data-menu-toggle aria-label="${esc(copy.menuToggleLabel)}" aria-expanded="false" aria-controls="mobile-nav-drawer">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <line x1="4" y1="7" x2="20" y2="7"></line>
            <line x1="4" y1="12" x2="20" y2="12"></line>
            <line x1="4" y1="17" x2="20" y2="17"></line>
          </svg>
        </button>
      </div>
    </div>
  </header>

  <div id="mobile-nav-drawer" class="mobile-drawer" data-mobile-drawer hidden>
    <ul class="mobile-drawer-nav">
      ${navItemsHtml}
      <li><a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub ↗</a></li>
    </ul>
    <div class="mobile-drawer-langs" aria-label="Language switcher">
      ${langSwitchHtml}
    </div>
  </div>

  <main id="main-content">
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-col">
          <div class="brand" style="margin-bottom: 10px;">
            <img src="${BASE_PATH}/assets/logo.png" alt="${esc(copy.brandName)} logo" width="24" height="24" />
            <span>Multi Session Browser</span>
          </div>
          <p style="margin: 0; max-width: 340px;">${esc(copy.footer.about)}</p>
        </div>
        <div class="footer-col">
          <p class="footer-heading">${esc(copy.footer.colProduct)}</p>
          <ul>
            <li><a href="${esc(homeHref)}">${esc(copy.nav[0].label)}</a></li>
            <li><a href="${esc(downloadHref)}">${esc(copy.nav[2].label)} (v${LATEST_VERSION})</a></li>
            <li><a href="${esc(changelogHref)}">${esc(copy.nav[3].label)}</a></li>
            <li><a href="${RELEASES_URL}" target="_blank" rel="noopener noreferrer">${esc(copy.footer.releasesLink)} ↗</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <p class="footer-heading">${esc(copy.footer.colGuides)}</p>
          <ul>
            ${keyGuides
              .map(
                ([gSlug, gTitle]) =>
                  `<li><a href="${esc(routePath(locale, gSlug))}">${esc(gTitle)}</a></li>`
              )
              .join('')}
            <li><a href="${esc(guidesHref)}">${esc(copy.nav[1].label)} →</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <p class="footer-heading">${esc(copy.footer.colResources)}</p>
          <ul>
            <li><a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">PZRvm/multi-session-browser ↗</a></li>
            <li><a href="${BASE_PATH}/llms.txt">${esc(copy.footer.llmsTxt)}</a></li>
            <li><a href="${BASE_PATH}/llms-full.txt">${esc(copy.footer.llmsFullTxt)}</a></li>
            <li><a href="${BASE_PATH}/sitemap.xml">${esc(copy.footer.sitemapXml)}</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>${esc(copy.brandName)} · multi-session-browser · Multi Session Browser</span>
        <span>${esc(copy.footer.licenseNote)}</span>
      </div>
    </div>
  </footer>
  <script src="${BASE_PATH}/app.js" defer></script>
</body>
</html>
`
}
