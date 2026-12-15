import {
  BASE_PATH,
  LATEST_RELEASE_URL,
  LATEST_VERSION,
  RELEASE_ASSETS,
  RELEASES_URL,
  REPO_URL
} from '../data/releases.mjs'
import { LOCALE_META, LOCALES, SITE_COPY } from '../data/i18n.mjs'
import { esc, routePath } from './layout.mjs'

export function renderDownloadPage({ locale }) {
  const copy = SITE_COPY[locale]
  const d = copy.downloadPage
  const ds = copy.home.downloadSection

  const downloadsHtml = RELEASE_ASSETS.map((asset, idx) => {
    const isPrimary = idx === 0
    return `<div class="download-row" data-download-key="${esc(asset.key)}">
      <div>
        <div class="download-name">
          <span>${esc(asset.platform[locale])}</span>
          ${isPrimary ? `<span class="download-badge">${esc(ds.recommendedBadge)}</span>` : ''}
        </div>
        <div class="download-sub">${esc(asset.note[locale])}</div>
      </div>
      <div class="download-meta">${esc(asset.arch)} · ${esc(asset.size)}</div>
      <div>
        <a class="btn ${asset.key === 'sha256' ? 'btn-secondary' : 'btn-primary'} btn-sm" href="${esc(asset.url)}" rel="noopener noreferrer">${esc(ds.downloadBtn)}</a>
      </div>
    </div>`
  }).join('')

  return `
  <section class="section" style="border-top:0;">
    <div class="container">
      <div class="section-head">
        <p class="section-kicker">GitHub Releases · v${LATEST_VERSION}</p>
        <h1 class="section-title">${esc(d.h1)}</h1>
        <p class="section-desc">${esc(d.lead)}</p>
      </div>
      <div class="download-table-list">
        ${downloadsHtml}
      </div>
      <div class="disclosure-box">
        <strong>${esc(ds.disclosuresTitle)}</strong>
        <ul style="margin:8px 0 0;padding-left:20px;">
          ${ds.disclosures.map((x) => `<li>${esc(x)}</li>`).join('')}
        </ul>
      </div>
      <div class="table-wrap" style="margin-top:18px;">
        <table>
          <tbody>
            ${ds.requirements
              .map(([k, v]) => `<tr><th style="width:180px;">${esc(k)}</th><td>${esc(v)}</td></tr>`)
              .join('')}
          </tbody>
        </table>
      </div>
      <div style="margin-top:36px;">
        <h2 style="margin:0 0 8px;font-size:22px;">${esc(d.sourceTitle)}</h2>
        <p style="margin:0;color:var(--ink-2);">${esc(d.sourceNote)}</p>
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
  </section>
  `
}

export function renderChangelogPage({ locale, changelogItems }) {
  const copy = SITE_COPY[locale]
  const c = copy.changelogPage

  const itemsHtml = changelogItems
    .map(
      (item) => `<article class="changelog-entry">
        <h2>v${esc(item.version)} <span style="font-size:14px;font-weight:500;color:var(--ink-3);">${esc(item.date)}</span></h2>
        ${item.bodyHtml}
        <p style="margin-top:10px;font-size:13.5px;">
          <a href="${RELEASES_URL}/tag/v${esc(item.version)}" target="_blank" rel="noopener noreferrer">${esc(c.viewOnGithub)} ↗</a>
        </p>
      </article>`
    )
    .join('')

  return `
  <section class="section" style="border-top:0;">
    <div class="container-narrow">
      <div class="section-head">
        <p class="section-kicker">Releases</p>
        <h1 class="section-title">${esc(c.h1)}</h1>
        <p class="section-desc">${esc(c.lead)}</p>
      </div>
      ${itemsHtml}
    </div>
  </section>
  `
}

export function renderGuidesIndexPage({ locale, guides }) {
  const copy = SITE_COPY[locale]
  const g = copy.guidesPage

  return `
  <section class="section" style="border-top:0;">
    <div class="container">
      <div class="section-head">
        <p class="section-kicker">Knowledge Base</p>
        <h1 class="section-title">${esc(g.h1)}</h1>
        <p class="section-desc">${esc(g.lead)}</p>
      </div>
      <div class="guides-list">
        ${guides
          .map(
            (item) => `<article class="guide-link-row">
              <h2 style="margin:0;font-size:17px;line-height:1.35;"><a href="${esc(routePath(locale, item.slug))}">${esc(item.title)}</a></h2>
              <p>${esc(item.metaDescription)}</p>
              <p style="margin-top:6px;font-family:var(--font-mono);font-size:12px;">
                <a href="${esc(routePath(locale, item.slug))}index.md" style="font-weight:500;color:var(--accent);">index.md</a>
              </p>
            </article>`
          )
          .join('')}
      </div>
    </div>
  </section>
  `
}

export function renderGuidePage({ locale, guide, allGuides }) {
  const copy = SITE_COPY[locale]
  const ui = copy.guideUi
  const homeHref = routePath(locale, '')
  const guidesHref = routePath(locale, 'guides')
  const mdHref = `${routePath(locale, guide.slug)}index.md`

  const related = (guide.relatedSlugs || [])
    .map((s) => allGuides.find((x) => x.slug === s))
    .filter(Boolean)

  return `
  <article>
    <div class="container-narrow">
      <nav class="breadcrumbs" aria-label="Breadcrumb">
        <a href="${esc(homeHref)}">${esc(ui.homeCrumb)}</a>
        <span aria-hidden="true">/</span>
        <a href="${esc(guidesHref)}">${esc(ui.guidesCrumb)}</a>
        <span aria-hidden="true">/</span>
        <span>${esc(guide.title)}</span>
      </nav>

      <header class="article-header">
        <h1>${esc(guide.title)}</h1>
        <div class="article-meta">
          <span>Multi Session Browser (multi-session-browser)</span>
          <span>·</span>
          <span>${esc(ui.updatedLabel)}: 2026-12-15</span>
          <span>·</span>
          <a href="${esc(mdHref)}">${esc(ui.markdownLabel)}</a>
          <span>·</span>
          <a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">${esc(ui.sourceLabel)} ↗</a>
        </div>
        <div class="direct-answer">
          ${esc(guide.directAnswer)}
        </div>
      </header>

      <div class="article-body">
        <p>${esc(guide.heroSummary)}</p>

        <figure class="article-figure">
          <img src="${BASE_PATH}/assets/demo/${esc(guide.screenshot.file)}" alt="${esc(guide.screenshot.alt)}" width="1120" height="680" loading="lazy" />
          <figcaption>${esc(guide.screenshot.caption)}</figcaption>
        </figure>

        ${guide.sections
          .map(
            (sec) => `<h2>${esc(sec.heading)}</h2>
            ${sec.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}`
          )
          .join('')}

        <h2>${esc(ui.stepsTitle)}</h2>
        <ol>
          ${guide.steps.map((step) => `<li>${esc(step)}</li>`).join('')}
        </ol>

        <h2>${esc(ui.capsTitle)}</h2>
        <ul>
          ${guide.capabilities.map((cap) => `<li>${esc(cap)}</li>`).join('')}
        </ul>

        <h2>${esc(ui.limitsTitle)}</h2>
        <ul>
          ${guide.limitations.map((lim) => `<li>${esc(lim)}</li>`).join('')}
        </ul>

        <h2>${esc(ui.faqTitle)}</h2>
        <div class="faq-list" style="margin-bottom:28px;">
          ${guide.faq
            .map(
              (item, idx) => `<details class="faq-item"${idx === 0 ? ' open' : ''}>
                <summary>${esc(item.q)}</summary>
                <div class="faq-answer">${esc(item.a)}</div>
              </details>`
            )
            .join('')}
        </div>

        <h2>${esc(ui.refsTitle)}</h2>
        <ul>
          ${guide.sourceRefs
            .map(
              (ref) =>
                `<li><a href="${REPO_URL}/blob/main/${esc(ref.path)}" target="_blank" rel="noopener noreferrer"><code>${esc(ref.path)}</code></a> — ${esc(ref.label)}</li>`
            )
            .join('')}
        </ul>

        ${
          related.length
            ? `<h2>${esc(ui.relatedTitle)}</h2>
               <ul>
                 ${related
                   .map(
                     (r) =>
                       `<li><a href="${esc(routePath(locale, r.slug))}">${esc(r.title)}</a> — ${esc(r.metaDescription)}</li>`
                   )
                   .join('')}
               </ul>`
            : ''
        }

        <div class="disclosure-box" style="margin-top:32px;">
          <strong>${esc(ui.ctaTitle)}</strong>
          <p style="margin:6px 0 14px;">${esc(ui.ctaDesc)}</p>
          <div style="display:flex;flex-wrap:wrap;gap:10px;">
            <a class="btn btn-primary btn-sm" href="${esc(routePath(locale, 'download'))}">${esc(copy.home.ctaPrimary)}</a>
            <a class="btn btn-secondary btn-sm" href="${LATEST_RELEASE_URL}" target="_blank" rel="noopener noreferrer">GitHub Releases ↗</a>
          </div>
        </div>
      </div>
    </div>
  </article>
  `
}

export function render404Page() {
  return `
  <section class="section" style="border-top:0;">
    <div class="container-narrow" style="text-align:center;">
      <p class="section-kicker">HTTP 404</p>
      <h1 class="section-title">Page Not Found / 页面未找到 / 找不到頁面</h1>
      <p class="section-desc" style="margin-inline:auto;">
        The requested URL does not exist under <code>/multi-session-browser/</code>. Choose your language or explore the guides below.
      </p>
      <div class="hero-actions" style="margin-top:24px;">
        ${LOCALES.map(
          (loc) =>
            `<a class="btn btn-primary btn-sm" href="${esc(routePath(loc, ''))}">${esc(LOCALE_META[loc].label)}</a>`
        ).join('')}
        <a class="btn btn-secondary btn-sm" href="${esc(routePath('en', 'guides'))}">Technical Guides</a>
        <a class="btn btn-secondary btn-sm" href="${esc(routePath('en', 'download'))}">Download v${LATEST_VERSION}</a>
      </div>
    </div>
  </section>
  `
}
