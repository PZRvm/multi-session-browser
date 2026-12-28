import {
  BASE_PATH,
  LATEST_RELEASE_URL,
  REPO_URL,
  SITE_UPDATED_DATE
} from '../data/releases.mjs'
import { SITE_COPY } from '../data/i18n.mjs'
import { HOME_V2 } from '../data/home-copy.mjs'
import { esc, routePath } from './layout.mjs'

const EXT_ICON =
  '<svg class="ic" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-ext"/></svg>'

/* 专题详情页（v2-type 编辑式文章版式：面包屑 + 页头 + GEO 直答导语 + 正文） */
export function renderGuidePage({ locale, guide, guideIndex, allGuides }) {
  const copy = SITE_COPY[locale]
  const ui = copy.guideUi
  const v2cta = HOME_V2[locale].cta.download
  const homeHref = routePath(locale, '')
  const guidesHref = routePath(locale, 'guides')

  const related = (guide.relatedSlugs || [])
    .map((s) => allGuides.find((x) => x.slug === s))
    .filter(Boolean)

  const sectionsHtml = guide.sections
    .map((sec) => {
      // 可选的对比表与站内专题锚点：仅在数据条目声明 sec.table / sec.links 时渲染，旧专题不受影响
      const tableHtml = sec.table
        ? `<div class="table-wrap"><table>
            <thead><tr>${sec.table.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
            <tbody>
              ${sec.table.rows
                .map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`)
                .join('\n              ')}
            </tbody>
          </table></div>`
        : ''
      const linksHtml = sec.links
        ? `<ul class="notes">
          ${sec.links
            .map((l) => `<li><a href="${esc(routePath(locale, l.slug))}">${esc(l.label)}</a></li>`)
            .join('\n          ')}
        </ul>`
        : ''
      return [
        `<h2>${esc(sec.heading)}</h2>`,
        ...sec.paragraphs.map((par) => `<p>${esc(par)}</p>`),
        tableHtml,
        linksHtml
      ]
        .filter(Boolean)
        .join('\n        ')
    })
    .join('\n        ')

  const faqHtml = guide.faq
    .map(
      (item, idx) => `<details class="faq-item"${idx === 0 ? ' open' : ''}>
          <summary>${esc(item.q)}</summary>
          <div class="faq-answer">${esc(item.a)}</div>
        </details>`
    )
    .join('\n        ')

  const relatedHtml = related.length
    ? `
        <h2>${esc(ui.relatedTitle)}</h2>
        <ul>
          ${related
            .map(
              (r) =>
                `<li><a href="${esc(routePath(locale, r.slug))}">${esc(r.title)}</a> — ${esc(r.metaDescription)}</li>`
            )
            .join('\n          ')}
        </ul>`
    : ''

  return `
  <article class="sec sec-page">
    <div class="wrap">
      <nav class="crumbs mono" aria-label="Breadcrumb">
        <a href="${esc(homeHref)}">${esc(ui.homeCrumb)}</a>
        <span aria-hidden="true">/</span>
        <a href="${esc(guidesHref)}">${esc(ui.guidesCrumb)}</a>
        <span aria-hidden="true">/</span>
        <span>${esc(guide.title)}</span>
      </nav>

      <div class="page-head">
        <p class="eyebrow">${esc(ui.guidesCrumb)} · 0${guideIndex + 1}</p>
        <h1 class="h2">${esc(guide.title)}</h1>
        <p class="article-meta-line mono">${esc(ui.updatedLabel)}: ${SITE_UPDATED_DATE} · <a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">${esc(ui.sourceLabel)} ${EXT_ICON}</a></p>
        <p class="lead lead-left">${esc(guide.directAnswer)}</p>
      </div>

      <div class="article-body">
        <p>${esc(guide.heroSummary)}</p>

        <figure class="article-figure">
          <div class="shot"><img src="${BASE_PATH}/assets/demo/${esc(guide.screenshot.file)}" alt="${esc(guide.screenshot.alt)}" width="1120" height="680" loading="lazy" /></div>
          <figcaption class="shot-cap">${esc(guide.screenshot.caption)}</figcaption>
        </figure>

        ${sectionsHtml}

        <h2>${esc(ui.stepsTitle)}</h2>
        <ol class="steps">
          ${guide.steps.map((step) => `<li>${esc(step)}</li>`).join('\n          ')}
        </ol>

        <h2>${esc(ui.capsTitle)}</h2>
        <ul class="notes">
          ${guide.capabilities.map((cap) => `<li>${esc(cap)}</li>`).join('\n          ')}
        </ul>

        <h2>${esc(ui.limitsTitle)}</h2>
        <ul class="notes">
          ${guide.limitations.map((lim) => `<li>${esc(lim)}</li>`).join('\n          ')}
        </ul>

        <h2>${esc(ui.faqTitle)}</h2>
        <div class="faq-list">
          ${faqHtml}
        </div>

        <h2>${esc(ui.refsTitle)}</h2>
        <ul class="refs">
          ${guide.sourceRefs
            .map(
              (ref) =>
                `<li><a href="${REPO_URL}/blob/main/${esc(ref.path)}" target="_blank" rel="noopener noreferrer"><code>${esc(ref.path)}</code></a> — ${esc(ref.label)}</li>`
            )
            .join('\n          ')}
        </ul>
        ${relatedHtml}

        <div class="guide-cta">
          <strong>${esc(ui.ctaTitle)}</strong>
          <p>${esc(ui.ctaDesc)}</p>
          <div class="hero-cta">
            <a class="btn btn-sm" href="${esc(routePath(locale, 'download'))}">${esc(v2cta)}</a>
            <a class="btn btn-sm btn-ghosty" href="${LATEST_RELEASE_URL}" target="_blank" rel="noopener noreferrer">GitHub Releases ${EXT_ICON}</a>
          </div>
        </div>
      </div>
    </div>
  </article>`
}
