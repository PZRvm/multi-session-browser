#!/usr/bin/env node
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BASE_PATH, INDEXNOW_KEY, SITE_URL } from './data/releases.mjs'

const SITE_DIR = dirname(fileURLToPath(import.meta.url))
const DIST_DIR = resolve(SITE_DIR, 'dist')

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

assert.equal(canonicalHtmlFiles.length, 45, `Expected 45 canonical HTML files, got ${canonicalHtmlFiles.length}`)
assert.ok(existsSync(join(DIST_DIR, '404.html')), 'Missing 404.html')
assert.ok(existsSync(join(DIST_DIR, '.nojekyll')), 'Missing .nojekyll')
assert.ok(existsSync(join(DIST_DIR, 'sitemap.xml')), 'Missing sitemap.xml')
assert.ok(existsSync(join(DIST_DIR, 'sitemap.txt')), 'Missing sitemap.txt')
assert.ok(existsSync(join(DIST_DIR, 'robots.txt')), 'Missing robots.txt')
assert.ok(existsSync(join(DIST_DIR, 'llms.txt')), 'Missing llms.txt')
assert.ok(existsSync(join(DIST_DIR, 'llms-full.txt')), 'Missing llms-full.txt')
assert.ok(existsSync(join(DIST_DIR, `${INDEXNOW_KEY}.txt`)), 'Missing IndexNow key file')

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

for (const file of canonicalHtmlFiles) {
  const html = readFileSync(file, 'utf8')
  assert.ok(!html.includes('.oil-ui'), `Leak of .oil-ui path in ${file}`)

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
}

// 8. Check sitemaps match canonicals
const sitemapTxt = readFileSync(join(DIST_DIR, 'sitemap.txt'), 'utf8').trim().split('\n')
assert.equal(sitemapTxt.length, seenCanonicals.size, 'sitemap.txt count mismatch')
for (const u of sitemapTxt) {
  assert.ok(seenCanonicals.has(u), `Unexpected URL in sitemap.txt: ${u}`)
}

const sitemapXml = readFileSync(join(DIST_DIR, 'sitemap.xml'), 'utf8')
for (const u of seenCanonicals) {
  assert.ok(sitemapXml.includes(`<loc>${u}</loc>`), `Missing ${u} in sitemap.xml`)
}

// 9. Check llms.txt & llms-full.txt + .md mirrors
const llmsTxt = readFileSync(join(DIST_DIR, 'llms.txt'), 'utf8')
const llmsFull = readFileSync(join(DIST_DIR, 'llms-full.txt'), 'utf8')
assert.ok(llmsTxt.length > 500 && llmsFull.length > 10000, 'llms files unexpectedly short')
const mdUrls = [...llmsTxt.matchAll(/https:\/\/pzrvm\.github\.io(\/multi-session-browser\/[^\s)]+\.md)/g)]
assert.ok(mdUrls.length >= 22, `Expected >=22 .md links in llms.txt, found ${mdUrls.length}`)
for (const m of mdUrls) {
  assert.ok(routeFileExists(m[1]), `Missing .md target referenced in llms.txt: ${m[1]}`)
}

console.log(`SEO & GEO verification passed: ${canonicalHtmlFiles.length} HTML pages, ${mdUrls.length} llms.txt .md links, 0 broken links, 0 duplicate titles/descriptions.`)
