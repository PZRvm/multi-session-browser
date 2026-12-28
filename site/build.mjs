#!/usr/bin/env node
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  BASE_PATH,
  CHANGELOG_VERSIONS,
  GUIDES_PUBLISHED_DATE,
  INDEXNOW_KEY,
  LATEST_DATE,
  LATEST_VERSION,
  RELEASE_ASSETS,
  RELEASES_URL,
  REPO_URL,
  SITE_UPDATED_DATE,
  SITE_URL
} from './data/releases.mjs'
import { LOCALE_META, LOCALE_PREFIX, LOCALES, SITE_COPY } from './data/i18n.mjs'
import { GUIDES_EN } from './data/guides-en.mjs'
import { GUIDES_ZH_CN } from './data/guides-zh-cn.mjs'
import { GUIDES_ZH_TW } from './data/guides-zh-tw.mjs'
import { canonicalUrl, esc, renderLayout, routePath } from './templates/layout.mjs'
import { renderHomePage } from './templates/home.mjs'
import {
  render404Page,
  renderChangelogPage,
  renderDownloadPage,
  renderGuidesIndexPage
} from './templates/pages.mjs'
import { renderGuidePage } from './templates/guide-page.mjs'

const SITE_DIR = dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = resolve(SITE_DIR, '..')
const DIST_DIR = join(SITE_DIR, 'dist')
const PUBLIC_DIR = join(SITE_DIR, 'public')

const GUIDES_BY_LOCALE = {
  en: GUIDES_EN,
  'zh-CN': GUIDES_ZH_CN,
  'zh-TW': GUIDES_ZH_TW
}

function stripFrontmatter(md) {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!m) return { description: '', body: md.trim() }
  const descMatch = m[1].match(/^description:\s*(.+)$/m)
  return {
    description: descMatch ? descMatch[1].trim().replace(/^["']|["']$/g, '') : '',
    body: m[2].trim()
  }
}

// 先整体转义，再把反引号包住的片段转成 <code>；片段里的内容已经转义过
function inlineToHtml(text) {
  return esc(text).replace(/`([^`]+)`/g, '<code>$1</code>')
}

function simpleMdToHtml(md) {
  const lines = md.split(/\r?\n/)
  const out = []
  let inList = false
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) {
      if (inList) {
        out.push('</ul>')
        inList = false
      }
      continue
    }
    if (line.startsWith('## ')) {
      if (inList) {
        out.push('</ul>')
        inList = false
      }
      out.push(`<h3>${inlineToHtml(line.slice(3))}</h3>`)
    } else if (line.startsWith('- ')) {
      if (!inList) {
        out.push('<ul>')
        inList = true
      }
      out.push(`<li>${inlineToHtml(line.slice(2))}</li>`)
    } else {
      if (inList) {
        out.push('</ul>')
        inList = false
      }
      out.push(`<p>${inlineToHtml(line)}</p>`)
    }
  }
  if (inList) out.push('</ul>')
  return out.join('\n')
}

function buildChangelogItems(locale) {
  return CHANGELOG_VERSIONS.map((entry) => {
    const fileKey = locale === 'zh-CN' ? 'zhCnFile' : locale === 'zh-TW' ? 'zhTwFile' : 'enFile'
    const relFile = entry[fileKey]
    if (relFile && existsSync(join(ROOT_DIR, relFile))) {
      const raw = readFileSync(join(ROOT_DIR, relFile), 'utf8')
      const { description, body } = stripFrontmatter(raw)
      return {
        version: entry.version,
        date: entry.date,
        summaryText: description || body.split(/\r?\n/)[0] || '',
        bodyHtml: simpleMdToHtml(body)
      }
    }
    const summaryText = entry.summary ? entry.summary[locale] : ''
    return {
      version: entry.version,
      date: entry.date,
      summaryText,
      bodyHtml: `<p>${esc(summaryText)}</p>`
    }
  })
}

function writeOut(relPath, content) {
  const full = join(DIST_DIR, relPath)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, content, 'utf8')
}

function guideToMarkdown(locale, guide) {
  const canon = canonicalUrl(locale, guide.slug)
  return [
    `# ${guide.title}`,
    '',
    `> **Canonical URL**: ${canon}`,
    `> **Project**: Multi Session Browser (\`multi-session-browser\` / \`多会话浏览器\`)`,
    `> **Repository**: ${REPO_URL}`,
    `> **Latest Release**: v${LATEST_VERSION} (${LATEST_DATE}) — ${RELEASES_URL}/latest`,
    '',
    `## Direct Answer`,
    '',
    guide.directAnswer,
    '',
    guide.heroSummary,
    '',
    ...guide.sections.flatMap((s) => [
      `## ${s.heading}`,
      '',
      ...s.paragraphs.flatMap((p) => [p, '']),
      // 与 guide-page.mjs 的 sec.table / sec.links 对应：Markdown 镜像输出原生表格与站内锚点链接
      ...(s.table
        ? [
            `| ${s.table.headers.join(' | ')} |`,
            `| ${s.table.headers.map(() => ':---').join(' | ')} |`,
            ...s.table.rows.map((row) => `| ${row.join(' | ')} |`),
            ''
          ]
        : []),
      ...(s.links
        ? [...s.links.map((l) => `- [${l.label}](${canonicalUrl(locale, l.slug)})`), '']
        : [])
    ]),
    `## Step-by-Step Workflow`,
    '',
    ...guide.steps.map((s, i) => `${i + 1}. ${s}`),
    '',
    `## Real Capabilities Used`,
    '',
    ...guide.capabilities.map((c) => `- ${c}`),
    '',
    `## Scope & Limitations`,
    '',
    ...guide.limitations.map((l) => `- ${l}`),
    '',
    `## FAQ`,
    '',
    ...guide.faq.flatMap((item) => [`### ${item.q}`, '', item.a, '']),
    `## Source References`,
    '',
    ...guide.sourceRefs.map((r) => `- \`${r.path}\` — ${r.label} (${REPO_URL}/blob/main/${r.path})`),
    ''
  ].join('\n')
}

function softwareJsonLd(locale, canon) {
  const copy = SITE_COPY[locale]
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Multi Session Browser',
      alternateName: [
        'multi-session-browser',
        'Multi Session Browser',
        '多会话浏览器',
        '多会话测试浏览器',
        '多會話瀏覽器'
      ],
      applicationCategory: 'DeveloperApplication',
      applicationSubCategory: 'QA Testing Browser',
      operatingSystem: 'macOS, Windows',
      softwareVersion: LATEST_VERSION,
      datePublished: LATEST_DATE,
      license: 'https://opensource.org/licenses/MIT',
      isAccessibleForFree: true,
      url: canon,
      downloadUrl: `${RELEASES_URL}/latest`,
      image: `${SITE_URL}/og/${LOCALE_META[locale].ogImage}`,
      description: copy.home.metaDescription,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD'
      },
      author: {
        '@type': 'Person',
        name: 'PZRvm',
        url: 'https://github.com/PZRvm'
      }
    },
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareSourceCode',
      name: 'multi-session-browser',
      codeRepository: REPO_URL,
      programmingLanguage: ['TypeScript', 'JavaScript'],
      runtimePlatform: 'Electron 45 / Chromium',
      license: 'https://opensource.org/licenses/MIT',
      version: LATEST_VERSION
    }
  ]
}

function faqJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a
      }
    }))
  }
}

function guideJsonLd(locale, guide) {
  const copy = SITE_COPY[locale]
  const canon = canonicalUrl(locale, guide.slug)
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: guide.title,
      description: guide.metaDescription,
      datePublished: GUIDES_PUBLISHED_DATE,
      dateModified: SITE_UPDATED_DATE,
      inLanguage: LOCALE_META[locale].htmlLang,
      mainEntityOfPage: canon,
      image: `${SITE_URL}/og/${LOCALE_META[locale].ogImage}`,
      author: {
        '@type': 'Person',
        name: 'PZRvm',
        url: 'https://github.com/PZRvm'
      },
      publisher: {
        '@type': 'Organization',
        name: 'Multi Session Browser',
        url: SITE_URL
      },
      about: {
        '@type': 'SoftwareApplication',
        name: 'Multi Session Browser',
        alternateName: ['multi-session-browser', '多会话浏览器'],
        url: SITE_URL
      }
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: copy.guideUi.homeCrumb,
          item: canonicalUrl(locale, '')
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: copy.guideUi.guidesCrumb,
          item: canonicalUrl(locale, 'guides')
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: guide.title,
          item: canon
        }
      ]
    },
    faqJsonLd(guide.faq)
  ]
}

function distRelForRoute(locale, slug = '') {
  const prefix = LOCALE_PREFIX[locale].replace(/^\//, '')
  const parts = [prefix, slug].filter(Boolean)
  return parts.length ? join(...parts, 'index.html') : 'index.html'
}

function buildLlmsFiles() {
  const guideSets = [
    { locale: 'en', label: 'English', guides: GUIDES_EN },
    { locale: 'zh-CN', label: '简体中文', guides: GUIDES_ZH_CN },
    { locale: 'zh-TW', label: '繁體中文', guides: GUIDES_ZH_TW }
  ]

  const llmsTxt = `# Multi Session Browser (multi-session-browser / 多会话浏览器)

> Experimental AI reading index (\`llms.txt\`). Provided as a structured plain-text entry point for LLM retrieval and citation; inclusion here does not guarantee indexing or ranking in any search engine. All facts below are grounded in repository source code (\`PZRvm/multi-session-browser\`).

- **Canonical Website (EN)**: ${SITE_URL}/
- **Simplified Chinese Website**: ${SITE_URL}/zh-CN/
- **Traditional Chinese Website**: ${SITE_URL}/zh-TW/
- **GitHub Repository**: ${REPO_URL}
- **Latest Release**: v${LATEST_VERSION} (${LATEST_DATE}) — ${RELEASES_URL}/latest
- **License**: MIT License
- **Tech Stack**: Electron 45, Chromium WebContentsView, React 19, Ant Design 6, Zustand 5, TypeScript 5.9

## Core Identity & Product Summary

Multi Session Browser (\`multi-session-browser\`, Chinese: \`多会话浏览器\` / \`多会话测试浏览器\` / \`多會話瀏覽器\`) is a free, open-source, local-first desktop multi-account browser built primarily for QA engineers and web developers. Every session runs in its own isolated Chromium persistent partition (\`session.fromPartition('persist:sess-<id>')\` in \`src/main/browser/registry.ts\`), keeping cookies, localStorage, sessionStorage, IndexedDB, cache, and optional HTTP/SOCKS5 proxies completely separated so multiple roles (e.g., Admin, Reviewer, Customer) can stay signed in on the same website simultaneously. Pressing \`F12\` opens native Chromium DevTools bound 1:1 to the active session.

## Explicit Boundaries (What It Does NOT Do)

- **No browser fingerprint spoofing / anti-detect evasion**: Does NOT spoof Canvas, WebGL, fonts, or hardware fingerprints (unlike commercial anti-detect browsers such as GoLogin or Multilogin).
- **No cloud sync, accounts, or telemetry**: 100% local storage under \`<userData>/Partitions/sess-<id>\` and \`<userData>/sessions.json\`.
- **Platform binaries**: Prebuilt installers ship for macOS (Apple Silicon arm64 & Intel x64, ad-hoc signed, Sparkle EdDSA updates) and Windows (x64 NSIS, unsigned, electron-updater). Linux requires building from source (\`npm run build:linux\`).
- **Proxy credentials note**: Per-session proxy credentials are stored locally in plain JSON inside \`sessions.json\`.

## Core Downloads (v${LATEST_VERSION})

${RELEASE_ASSETS.map((a) => `- [${a.platform.en} (${a.arch})](${a.url})`).join('\n')}

## Technical Guides (Markdown Mirrors)

${guideSets
  .map(
    (set) => `### ${set.label}
${set.guides.map((g) => `- [${g.title}](${canonicalUrl(set.locale, g.slug)}index.md): ${g.directAnswer}`).join('\n')}`
  )
  .join('\n\n')}

## Full Corpus
- [llms-full.txt](${SITE_URL}/llms-full.txt): Consolidated technical reference, factual competitor comparison table, FAQs (EN / 简体中文 / 繁體中文), and full guide texts in all three languages.
`

  const llmsFull = [
    llmsTxt,
    '---',
    '',
    '# Factual Competitor Comparison',
    '',
    '| Tool | Isolation Mechanism | DevTools Binding | Fingerprint Spoofing | License / Pricing | Best Fit |',
    '| :--- | :--- | :--- | :--- | :--- | :--- |',
    ...SITE_COPY.en.home.comparisonSection.rows.map(
      (r) => `| ${r.cells.join(' | ')} |`
    ),
    '',
    '# Frequently Asked Questions (EN)',
    '',
    ...SITE_COPY.en.home.faqSection.items.flatMap((f) => [`## ${f.q}`, '', f.a, '']),
    '# 常见问题 (简体中文)',
    '',
    ...SITE_COPY['zh-CN'].home.faqSection.items.flatMap((f) => [`## ${f.q}`, '', f.a, '']),
    '# 常見問題 (繁體中文)',
    '',
    ...SITE_COPY['zh-TW'].home.faqSection.items.flatMap((f) => [`## ${f.q}`, '', f.a, '']),
    '---',
    '',
    '# Complete Technical Guides (English)',
    '',
    ...GUIDES_EN.map((g) => guideToMarkdown('en', g)),
    '---',
    '',
    '# 完整技术专题 (简体中文)',
    '',
    ...GUIDES_ZH_CN.map((g) => guideToMarkdown('zh-CN', g)),
    '---',
    '',
    '# 完整技術專題 (繁體中文)',
    '',
    ...GUIDES_ZH_TW.map((g) => guideToMarkdown('zh-TW', g))
  ].join('\n')

  writeOut('llms.txt', llmsTxt)
  writeOut('llms-full.txt', llmsFull)
}

function buildSitemapsAndRobots(canonicalEntries) {
  const xmlRows = canonicalEntries
    .map((entry) => {
      const altLinks = LOCALES.map(
        (loc) =>
          `    <xhtml:link rel="alternate" hreflang="${LOCALE_META[loc].htmlLang}" href="${esc(canonicalUrl(loc, entry.slug))}" />`
      ).join('\n')
      const xDef = `    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl('en', entry.slug))}" />`
      return `  <url>\n    <loc>${esc(entry.url)}</loc>\n    <lastmod>${SITE_UPDATED_DATE}</lastmod>\n${altLinks}\n${xDef}\n  </url>`
    })
    .join('\n')

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${xmlRows}
</urlset>
`

  const sitemapTxt = canonicalEntries.map((e) => e.url).join('\n') + '\n'

  // Note: On GitHub Pages project subpaths (/multi-session-browser/), search crawlers check
  // domain root https://pzrvm.github.io/robots.txt first, and still accept subpath sitemaps via GSC/Bing.
  const robotsTxt = `User-agent: *
Allow: ${BASE_PATH}/

User-agent: Googlebot
Allow: ${BASE_PATH}/

User-agent: Bingbot
Allow: ${BASE_PATH}/

User-agent: OAI-SearchBot
Allow: ${BASE_PATH}/

User-agent: ChatGPT-User
Allow: ${BASE_PATH}/

User-agent: GPTBot
Allow: ${BASE_PATH}/

User-agent: PerplexityBot
Allow: ${BASE_PATH}/

User-agent: Bytespider
Allow: ${BASE_PATH}/

User-agent: ClaudeBot
Allow: ${BASE_PATH}/

Sitemap: ${SITE_URL}/sitemap.xml
Sitemap: ${SITE_URL}/sitemap.txt
`

  writeOut('sitemap.xml', sitemapXml)
  writeOut('sitemap.txt', sitemapTxt)
  writeOut('robots.txt', robotsTxt)
  writeOut('.nojekyll', '')
  writeOut(`${INDEXNOW_KEY}.txt`, `${INDEXNOW_KEY}\n`)
}

function build() {
  rmSync(DIST_DIR, { recursive: true, force: true })
  mkdirSync(DIST_DIR, { recursive: true })
  cpSync(PUBLIC_DIR, DIST_DIR, { recursive: true })

  const canonicalEntries = []

  // 子页通用脚本（GSAP 出场动效；首页另有窗口组件，见下方 home 分支）
  const SITE_SCRIPTS = [
    `${BASE_PATH}/vendor/gsap.min.js`,
    `${BASE_PATH}/vendor/ScrollTrigger.min.js`
  ]

  for (const locale of LOCALES) {
    const copy = SITE_COPY[locale]
    const guides = GUIDES_BY_LOCALE[locale]
    const changelogItems = buildChangelogItems(locale)

    // 1. Home（v2-type 首页：窗口组件与动效库仅首页需要）
    const homeCanon = canonicalUrl(locale, '')
    canonicalEntries.push({ locale, slug: '', url: homeCanon })
    writeOut(
      distRelForRoute(locale, ''),
      renderLayout({
        locale,
        slug: '',
        activeNav: 'home',
        seoTitle: copy.home.seoTitle,
        metaDescription: copy.home.metaDescription,
        jsonLd: [
          ...softwareJsonLd(locale, homeCanon),
          faqJsonLd(copy.home.faqSection.items)
        ],
        headExtra: `  <link rel="stylesheet" href="${BASE_PATH}/vendor/wren.css" />
  <link rel="stylesheet" href="${BASE_PATH}/vendor/msbwin.css" />
`,
        scripts: [`${BASE_PATH}/vendor/gsap.min.js`, `${BASE_PATH}/vendor/ScrollTrigger.min.js`, `${BASE_PATH}/vendor/wren.js`, `${BASE_PATH}/vendor/msbwin.js`],
        bodyHtml: renderHomePage({ locale })
      })
    )

    // 2. Download
    const dlCanon = canonicalUrl(locale, 'download')
    canonicalEntries.push({ locale, slug: 'download', url: dlCanon })
    writeOut(
      distRelForRoute(locale, 'download'),
      renderLayout({
        locale,
        slug: 'download',
        activeNav: 'download',
        seoTitle: copy.downloadPage.seoTitle,
        metaDescription: copy.downloadPage.metaDescription,
        jsonLd: softwareJsonLd(locale, dlCanon),
        scripts: SITE_SCRIPTS,
        bodyHtml: renderDownloadPage({ locale })
      })
    )

    // 3. Changelog
    const clCanon = canonicalUrl(locale, 'changelog')
    canonicalEntries.push({ locale, slug: 'changelog', url: clCanon })
    writeOut(
      distRelForRoute(locale, 'changelog'),
      renderLayout({
        locale,
        slug: 'changelog',
        activeNav: 'changelog',
        seoTitle: copy.changelogPage.seoTitle,
        metaDescription: copy.changelogPage.metaDescription,
        jsonLd: [],
        scripts: SITE_SCRIPTS,
        bodyHtml: renderChangelogPage({ locale, changelogItems })
      })
    )

    // 4. Guides Index
    const giCanon = canonicalUrl(locale, 'guides')
    canonicalEntries.push({ locale, slug: 'guides', url: giCanon })
    writeOut(
      distRelForRoute(locale, 'guides'),
      renderLayout({
        locale,
        slug: 'guides',
        activeNav: 'guides',
        seoTitle: copy.guidesPage.seoTitle,
        metaDescription: copy.guidesPage.metaDescription,
        jsonLd: [],
        scripts: SITE_SCRIPTS,
        bodyHtml: renderGuidesIndexPage({ locale, guides })
      })
    )

    // 5. 11 Technical Guides + .md mirrors
    for (let gi = 0; gi < guides.length; gi++) {
      const guide = guides[gi]
      const gCanon = canonicalUrl(locale, guide.slug)
      canonicalEntries.push({ locale, slug: guide.slug, url: gCanon })
      writeOut(
        distRelForRoute(locale, guide.slug),
        renderLayout({
          locale,
          slug: guide.slug,
          activeNav: 'guides',
          seoTitle: guide.seoTitle,
          metaDescription: guide.metaDescription,
          ogType: 'article',
          jsonLd: guideJsonLd(locale, guide),
          scripts: SITE_SCRIPTS,
          bodyHtml: renderGuidePage({ locale, guide, guideIndex: gi, allGuides: guides })
        })
      )
      const mdRel = distRelForRoute(locale, guide.slug).replace(/index\.html$/, 'index.md')
      writeOut(mdRel, guideToMarkdown(locale, guide))
    }
  }

  // 404.html (GitHub Pages custom 404)
  writeOut(
    '404.html',
    renderLayout({
      locale: 'en',
      slug: '',
      activeNav: '',
      seoTitle: SITE_COPY.en.notFound.seoTitle,
      metaDescription: SITE_COPY.en.notFound.lead,
      includeNoIndex: true,
      bodyHtml: render404Page()
    })
  )

  buildLlmsFiles()
  buildSitemapsAndRobots(canonicalEntries)

  console.log(
    `Built ${canonicalEntries.length} canonical HTML pages (+ 404.html), ${GUIDES_EN.length * 3} Markdown mirrors, sitemaps, robots.txt, llms.txt & llms-full.txt into site/dist/`
  )
}

build()
