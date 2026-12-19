#!/usr/bin/env node
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  BASE_PATH,
  CHANGELOG_VERSIONS,
  GUIDES_PUBLISHED_DATE,
  INDEXNOW_KEY,
  LATEST_DATE,
  LATEST_VERSION,
  RELEASE_ASSETS,
  SITE_UPDATED_DATE,
  SITE_URL
} from './data/releases.mjs'
import { LOCALES, LOCALE_PREFIX } from './data/i18n.mjs'
import { GUIDES_EN } from './data/guides-en.mjs'
import { GUIDES_ZH_CN } from './data/guides-zh-cn.mjs'
import { GUIDES_ZH_TW } from './data/guides-zh-tw.mjs'

const SITE_DIR = dirname(fileURLToPath(import.meta.url))
const DIST_DIR = resolve(SITE_DIR, 'dist')

/* 三语共同的 slug 清单：首页 + download + changelog + guides 索引 + 全部专题。
   任一语言缺一页或 slug 对不齐，下面按语言分组断言时会直接报错。 */
const CORE_SLUGS = ['', 'download', 'changelog', 'guides']
const GUIDE_SLUGS = GUIDES_EN.map((g) => g.slug)
const EXPECTED_SLUGS = [...CORE_SLUGS, ...GUIDE_SLUGS].sort()

const GUIDE_COUNTS = new Map(
  Object.entries({ en: GUIDES_EN, 'zh-CN': GUIDES_ZH_CN, 'zh-TW': GUIDES_ZH_TW }).map(
    ([loc, list]) => [loc, list.map((g) => g.slug).sort()]
  )
)
for (const [loc, slugs] of GUIDE_COUNTS) {
  assert.deepEqual(
    slugs,
    EXPECTED_SLUGS.filter((s) => !CORE_SLUGS.includes(s)),
    `Language ${loc} guide slug set does not match the EN reference set`
  )
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

const allFiles = walk(DIST_DIR)
const htmlFiles = allFiles.filter((f) => f.endsWith('.html'))
const canonicalHtmlFiles = htmlFiles.filter((f) => !f.endsWith('/404.html') && !f.endsWith('\\404.html'))

assert.ok(existsSync(join(DIST_DIR, '404.html')), 'Missing 404.html')
assert.ok(existsSync(join(DIST_DIR, '.nojekyll')), 'Missing .nojekyll')
assert.ok(existsSync(join(DIST_DIR, 'sitemap.xml')), 'Missing sitemap.xml')
assert.ok(existsSync(join(DIST_DIR, 'sitemap.txt')), 'Missing sitemap.txt')
assert.ok(existsSync(join(DIST_DIR, 'robots.txt')), 'Missing robots.txt')
assert.ok(existsSync(join(DIST_DIR, 'llms.txt')), 'Missing llms.txt')
assert.ok(existsSync(join(DIST_DIR, 'llms-full.txt')), 'Missing llms-full.txt')
assert.ok(existsSync(join(DIST_DIR, `${INDEXNOW_KEY}.txt`)), 'Missing IndexNow key file')

/* ---------- 1. 三语页面齐全性：每种语言必须覆盖全部 slug，缺一报错 ---------- */
const EXPECTED_TOTAL = LOCALES.length * EXPECTED_SLUGS.length
assert.equal(
  canonicalHtmlFiles.length,
  EXPECTED_TOTAL,
  `Expected ${EXPECTED_TOTAL} canonical HTML pages (3 languages × ${EXPECTED_SLUGS.length} routes), got ${canonicalHtmlFiles.length}`
)

const byLocale = new Map(LOCALES.map((loc) => [loc, new Map()]))
for (const file of canonicalHtmlFiles) {
  const rel = relative(DIST_DIR, file).split('\\').join('/')
  const loc = LOCALES.find((l) => {
    const prefix = LOCALE_PREFIX[l].replace(/^\//, '')
    if (prefix) return rel.startsWith(prefix + '/')
    // EN 在仓库根：不属于任何语言子目录的页面都归英文
    return !rel.startsWith('zh-CN/') && !rel.startsWith('zh-TW/')
  })
  assert.ok(loc, `Cannot attribute page to a locale: ${rel}`)
  const slug = (() => {
    const prefix = LOCALE_PREFIX[loc].replace(/^\//, '')
    let inner = prefix ? rel.slice(prefix.length + 1) : rel
    inner = inner.replace(/\/index\.html$/, '').replace(/^index\.html$/, '')
    return inner
  })()
  assert.ok(!byLocale.get(loc).has(slug), `Duplicate page for ${loc}/${slug || '(home)'}`)
  byLocale.get(loc).set(slug, file)
}

for (const loc of LOCALES) {
  const got = [...byLocale.get(loc).keys()].sort()
  assert.deepEqual(
    got,
    EXPECTED_SLUGS,
    `Language ${loc} is missing pages or has extras.\n  expected: ${EXPECTED_SLUGS.join(', ')}\n  got:      ${got.join(', ')}`
  )
}

const seenTitles = new Set()
const seenDescriptions = new Set()
const seenCanonicals = new Set()

function routeFileExists(urlPath) {
  if (!urlPath.startsWith(BASE_PATH)) return false
  let rel = urlPath.slice(BASE_PATH.length)
  if (rel.startsWith('/')) rel = rel.slice(1)
  if (!rel || rel.endsWith('/')) rel = join(rel, 'index.html')
  const candidate = join(DIST_DIR, rel)
  if (existsSync(candidate)) return true
  if (existsSync(join(DIST_DIR, rel, 'index.html'))) return true
  return false
}

const GUIDE_DIRECT_ANSWERS = new Map()
for (const loc of LOCALES) {
  const list = loc === 'en' ? GUIDES_EN : loc === 'zh-CN' ? GUIDES_ZH_CN : GUIDES_ZH_TW
  for (const g of list) {
    const canon = `${SITE_URL}${LOCALE_PREFIX[loc]}/${g.slug}/`
    GUIDE_DIRECT_ANSWERS.set(canon, g.directAnswer)
  }
}

for (const file of canonicalHtmlFiles) {
  const html = readFileSync(file, 'utf8')
  assert.ok(!html.includes('.oil-ui'), `Leak of .oil-ui path in ${file}`)
  assert.ok(!html.includes('placeholder'), `Leak of placeholder text in ${file}`)

  // 1. Exactly one H1 & no skipped headings
  const h1Matches = html.match(/<h1[\s>]/g) || []
  assert.equal(h1Matches.length, 1, `Expected 1 <h1> in ${file}, found ${h1Matches.length}`)
  const headingLevels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]))
  for (let i = 1; i < headingLevels.length; i++) {
    assert.ok(
      headingLevels[i] <= headingLevels[i - 1] + 1,
      `Skipped heading level in ${file}: h${headingLevels[i - 1]} -> h${headingLevels[i]}`
    )
  }

  // 2. Unique Title & Meta Description
  const titleMatch = html.match(/<title>([^<]+)<\/title>/)
  assert.ok(titleMatch, `Missing <title> in ${file}`)
  assert.ok(!seenTitles.has(titleMatch[1]), `Duplicate <title> "${titleMatch[1]}" in ${file}`)
  seenTitles.add(titleMatch[1])

  const descMatch = html.match(/<meta name="description" content="([^"]+)"/)
  assert.ok(descMatch, `Missing meta description in ${file}`)
  assert.ok(!seenDescriptions.has(descMatch[1]), `Duplicate description in ${file}`)
  seenDescriptions.add(descMatch[1])

  // 3. Canonical URL
  const canonMatch = html.match(/<link rel="canonical" href="([^"]+)"/)
  assert.ok(canonMatch, `Missing canonical in ${file}`)
  assert.ok(canonMatch[1].startsWith(`${SITE_URL}/`), `Invalid canonical ${canonMatch[1]}`)
  seenCanonicals.add(canonMatch[1])

  // 4. Symmetric Hreflang (en, zh-CN, zh-TW, x-default)
  for (const lang of ['en', 'zh-CN', 'zh-TW', 'x-default']) {
    const hreflangRe = new RegExp(`<link rel="alternate" hreflang="${lang}" href="([^"]+)"`)
    const m = html.match(hreflangRe)
    assert.ok(m, `Missing hreflang=${lang} in ${file}`)
    const targetPath = m[1].replace('https://pzrvm.github.io', '')
    assert.ok(routeFileExists(targetPath), `Broken hreflang=${lang} target ${m[1]} in ${file}`)
  }

  // 5. OG & Twitter Card image check (< 1 MB)
  const ogImg = html.match(/<meta property="og:image" content="([^"]+)"/)
  assert.ok(ogImg, `Missing og:image in ${file}`)
  const ogRel = ogImg[1].replace(`${SITE_URL}/`, '')
  const ogDisk = join(DIST_DIR, ogRel)
  assert.ok(existsSync(ogDisk), `Missing og:image file ${ogDisk}`)
  assert.ok(statSync(ogDisk).size < 1024 * 1024, `og:image > 1MB: ${ogDisk}`)
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image"'), `Missing twitter:card in ${file}`)

  // 6. Parseable JSON-LD & Brand entity check
  const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  for (const m of ldMatches) {
    JSON.parse(m[1])
  }
  assert.ok(
    html.includes('Multi Session Browser') && html.includes('multi-session-browser'),
    `Missing brand identifiers in ${file}`
  )

  // 7. Image attributes & internal link checks
  const imgTags = [...html.matchAll(/<img\s+([^>]+)>/g)]
  for (const m of imgTags) {
    const attrs = m[1]
    assert.ok(/\balt="[^"]+"/.test(attrs), `Missing non-empty alt on <img> in ${file}`)
    assert.ok(/\bwidth="\d+"/.test(attrs) && /\bheight="\d+"/.test(attrs), `Missing width/height on <img> in ${file}`)
  }

  const localRefs = [...html.matchAll(/(?:href|src)="(\/multi-session-browser\/[^"#?]+)"/g)]
  for (const m of localRefs) {
    assert.ok(routeFileExists(m[1]), `Broken internal asset/link ${m[1]} in ${file}`)
  }

  // 8. GEO：专题详情页必须以直答开头；语言页必须含该语言的直答文本
  const directAnswer = GUIDE_DIRECT_ANSWERS.get(canonMatch[1])
  if (directAnswer) {
    assert.ok(
      html.includes(directAnswer.slice(0, 40)),
      `Guide page ${file} does not carry its directAnswer (GEO)`
    )
  }
}

// 9. 首页 GEO：直答段必须点名产品、受众、隔离机制与下载渠道
for (const loc of LOCALES) {
  const homeFile = byLocale.get(loc).get('')
  const html = readFileSync(homeFile, 'utf8')
  assert.ok(html.includes('id="download"'), `Home ${loc} lacks a download section anchor`)
  assert.ok(
    /persist:sess-/.test(html),
    `Home ${loc} does not explain partition isolation (GEO)`
  )
}

// 10. Check sitemaps match canonicals
const sitemapTxt = readFileSync(join(DIST_DIR, 'sitemap.txt'), 'utf8').trim().split('\n')
assert.equal(sitemapTxt.length, seenCanonicals.size, 'sitemap.txt count mismatch')
for (const u of sitemapTxt) {
  assert.ok(seenCanonicals.has(u), `Unexpected URL in sitemap.txt: ${u}`)
}

const sitemapXml = readFileSync(join(DIST_DIR, 'sitemap.xml'), 'utf8')
for (const u of seenCanonicals) {
  assert.ok(sitemapXml.includes(`<loc>${u}</loc>`), `Missing ${u} in sitemap.xml`)
  assert.ok(sitemapXml.includes('xhtml:link'), `Missing hreflang entries in sitemap.xml for ${u}`)
}

// 11. llms.txt / llms-full.txt：三语专题齐全 + 版本与下载链接以 releases.mjs 为准
const llmsTxt = readFileSync(join(DIST_DIR, 'llms.txt'), 'utf8')
const llmsFull = readFileSync(join(DIST_DIR, 'llms-full.txt'), 'utf8')
assert.ok(llmsTxt.length > 500 && llmsFull.length > 10000, 'llms files unexpectedly short')

for (const header of ['### English', '### 简体中文', '### 繁體中文']) {
  assert.ok(llmsTxt.includes(header), `llms.txt missing language section: ${header}`)
}

const mdUrls = [...llmsTxt.matchAll(/https:\/\/pzrvm\.github\.io(\/multi-session-browser\/[^\s)]+\.md)/g)]
const EXPECTED_MD_COUNT = LOCALES.length * GUIDE_SLUGS.length
assert.equal(
  mdUrls.length,
  EXPECTED_MD_COUNT,
  `Expected ${EXPECTED_MD_COUNT} .md links in llms.txt (3 languages × ${GUIDE_SLUGS.length} guides), found ${mdUrls.length}`
)
for (const m of mdUrls) {
  assert.ok(routeFileExists(m[1]), `Missing .md target referenced in llms.txt: ${m[1]}`)
}
for (const loc of LOCALES) {
  const prefix = `${BASE_PATH}${LOCALE_PREFIX[loc]}/`
  const isLocaleLink = (rel) =>
    LOCALE_PREFIX[loc] ? rel.startsWith(prefix) : !rel.startsWith(`${BASE_PATH}/zh-CN/`) && !rel.startsWith(`${BASE_PATH}/zh-TW/`)
  const count = mdUrls.filter((m) => isLocaleLink(m[1])).length
  assert.equal(
    count,
    GUIDE_SLUGS.length,
    `llms.txt lists ${count} .md links for ${loc}, expected ${GUIDE_SLUGS.length}`
  )
}

assert.ok(llmsTxt.includes(`v${LATEST_VERSION}`), `llms.txt missing latest version v${LATEST_VERSION}`)
for (const asset of RELEASE_ASSETS) {
  assert.ok(llmsTxt.includes(asset.url), `llms.txt missing download asset: ${asset.url}`)
}
assert.ok(llmsFull.includes('### 繁體中文'), 'llms-full.txt missing zh-TW guide section')
const fullMdCount = (llmsFull.match(/## Direct Answer/g) || []).length
assert.equal(
  fullMdCount,
  EXPECTED_MD_COUNT,
  `llms-full.txt carries ${fullMdCount} guide texts, expected ${EXPECTED_MD_COUNT}`
)

// 12. robots.txt 必须放行主流搜索引擎与 AI 爬虫
const robotsTxt = readFileSync(join(DIST_DIR, 'robots.txt'), 'utf8')
for (const bot of ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'PerplexityBot', 'ClaudeBot', 'Bytespider']) {
  assert.ok(robotsTxt.includes(`User-agent: ${bot}`), `robots.txt missing AI/search bot: ${bot}`)
}
assert.ok(robotsTxt.includes(`Sitemap: ${SITE_URL}/sitemap.xml`), 'robots.txt missing sitemap.xml reference')

/* ---------- 13. 更新日志正文：行内代码必须渲染成 <code>，不残留反引号 ---------- */
for (const loc of LOCALES) {
  const html = readFileSync(byLocale.get(loc).get('changelog'), 'utf8')
  const entries = html.match(/<article class="log-ver">[\s\S]*?<\/article>/g) || []
  assert.equal(
    entries.length,
    CHANGELOG_VERSIONS.length,
    `Changelog ${loc} lists ${entries.length} versions, expected ${CHANGELOG_VERSIONS.length}`
  )
  for (const entry of entries) {
    const version = entry.match(/<h2 class="log-num">(v[\d.]+)<\/h2>/)[1]
    assert.ok(!entry.includes('`'), `Changelog ${loc} ${version}: unrendered backtick left in the page`)
  }
}

/* ---------- 14. 版本与日期对账：官网不超出 package.json，日期常量先后有序 ---------- */
const pkg = JSON.parse(readFileSync(resolve(SITE_DIR, '..', 'package.json'), 'utf8'))

function compareVersions(a, b) {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0)
    if (diff) return diff < 0 ? -1 : 1
  }
  return 0
}

assert.equal(
  CHANGELOG_VERSIONS[0].version,
  LATEST_VERSION,
  `CHANGELOG_VERSIONS[0] is v${CHANGELOG_VERSIONS[0].version}, expected the latest v${LATEST_VERSION}`
)
assert.ok(GUIDES_PUBLISHED_DATE <= SITE_UPDATED_DATE, `GUIDES_PUBLISHED_DATE ${GUIDES_PUBLISHED_DATE} is later than SITE_UPDATED_DATE ${SITE_UPDATED_DATE}`)
assert.ok(LATEST_DATE <= SITE_UPDATED_DATE, `LATEST_DATE ${LATEST_DATE} is later than SITE_UPDATED_DATE ${SITE_UPDATED_DATE}`)
assert.ok(sitemapXml.includes(`<lastmod>${SITE_UPDATED_DATE}</lastmod>`), `sitemap lastmod is not ${SITE_UPDATED_DATE}`)

for (const loc of LOCALES) {
  for (const slug of GUIDE_SLUGS) {
    const html = readFileSync(byLocale.get(loc).get(slug), 'utf8')
    const article = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => JSON.parse(m[1]))
      .flat()
      .find((block) => block['@type'] === 'TechArticle')
    assert.equal(article.datePublished, GUIDES_PUBLISHED_DATE, `Guide ${loc}/${slug} datePublished is ${article.datePublished}, expected ${GUIDES_PUBLISHED_DATE}`)
    assert.equal(article.dateModified, SITE_UPDATED_DATE, `Guide ${loc}/${slug} dateModified is ${article.dateModified}, expected ${SITE_UPDATED_DATE}`)
  }
}

const order = compareVersions(LATEST_VERSION, pkg.version)
assert.ok(order <= 0, `Site v${LATEST_VERSION} is newer than package.json ${pkg.version}: download links would 404`)
if (order < 0) {
  const message = `Site is on v${LATEST_VERSION} while package.json is ${pkg.version}: sync site/data/releases.mjs after the release`
  // main 是已发布状态，官网落后即失败；dev 从准备版本到正式发布之间允许 package.json 领先，只告警
  if (process.env.GITHUB_REF_NAME === 'main') assert.fail(message)
  console.log(
    process.env.GITHUB_ACTIONS ? `::warning title=Site version behind::${message}` : `Warning: ${message}`
  )
}

console.log(
  `SEO & GEO verification passed: ${canonicalHtmlFiles.length} HTML pages across ${LOCALES.length} languages × ${EXPECTED_SLUGS.length} routes, ${mdUrls.length} llms.txt .md links, 0 broken links, 0 duplicate titles/descriptions.`
)
