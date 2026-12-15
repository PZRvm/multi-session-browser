import { BASE_PATH, LATEST_RELEASE_URL, RELEASE_ASSETS, REPO_URL } from '../data/releases.mjs'
import { LOCALE_META, SITE_COPY } from '../data/i18n.mjs'
import { esc, routePath } from './layout.mjs'

export function renderHomePage({ locale, guides, changelogItems }) {
  const copy = SITE_COPY[locale]
  const h = copy.home
  const meta = LOCALE_META[locale]

  const tabsHtml = h.showcase.tabs
    .map(
      (tab, idx) =>
        `<button type="button" class="switcher-tab" role="tab" aria-selected="${idx === 0 ? 'true' : 'false'}" data-showcase-tab="${esc(tab.id)}" data-partition="${esc(tab.partition)}">${esc(tab.label)}</button>`
    )
    .join('')

  const panelsHtml = h.showcase.tabs
    .map((tab, idx) => {
      const loadingAttr = idx === 0 ? 'fetchpriority="high"' : 'loading="lazy"'
      const hiddenAttr = idx === 0 ? '' : ' hidden'
      return `<div class="showcase-panel" role="tabpanel" data-showcase-panel="${esc(tab.id)}"${hiddenAttr}>
        <img src="${BASE_PATH}/assets/demo/${esc(tab.img)}" alt="${esc(tab.alt)}" width="1120" height="680" ${loadingAttr} />
        <div class="showcase-caption">
          <strong>${esc(tab.captionTitle)}</strong>
          <span>${esc(tab.captionText)}</span>
        </div>
      </div>`
    })
    .join('')

  const demoGif = `session-switching.${meta.demoLang}.webp`
  const demoGifFallback = `session-switching.${meta.demoLang}.gif`
  const signinImg = `signin-session.${meta.demoLang}.webp`

  const lanesHtml = h.isolationSection.lanes
    .map(
      (lane, idx) => `<article class="partition-lane lane-${idx + 1}" data-lane-index="${idx}">
        <p class="partition-id">${esc(lane.id)}</p>
        <h3 class="partition-role">${esc(lane.role)}</h3>
        <ul class="partition-kv">
          ${lane.items.map(([k, v]) => `<li><span>${esc(k)}</span><code>${esc(v)}</code></li>`).join('')}
        </ul>
      </article>`
    )
    .join('')

  const capabilitiesHtml = h.capabilitiesSection.items
    .slice(0, 4)
    .map(
      (item) => `<article class="cap-cell">
        <p class="feature-row-label">${esc(item.label)}</p>
        <h3>${esc(item.title)}</h3>
        <p>${esc(item.body)}</p>
      </article>`
    )
    .join('')

  const scenariosHtml = h.scenariosSection.items
    .map(
      (item, idx) => `<li class="step-item">
        <span class="step-num">${idx + 1}</span>
        <div>
          <h3>${esc(item.title)}</h3>
          <p>${esc(item.body)}</p>
        </div>
      </li>`
    )
    .join('')

  const tableRowsHtml = h.comparisonSection.rows
    .map(
      (row) => `<tr${row.highlight ? ' class="row-highlight"' : ''}>
        ${row.cells
          .map((cell, ci) => `<td>${ci === 0 ? `<strong>${esc(cell)}</strong>` : esc(cell)}</td>`)
          .join('')}
      </tr>`
    )
    .join('')

  const downloadsHtml = RELEASE_ASSETS.map((asset, idx) => {
    const isPrimary = idx === 0
    return `<div class="download-row" data-download-key="${esc(asset.key)}">
      <div>
        <div class="download-name">
          <span>${esc(asset.platform[locale])}</span>
          ${isPrimary ? `<span class="download-badge">${esc(h.downloadSection.recommendedBadge)}</span>` : ''}
        </div>
        <div class="download-sub">${esc(asset.note[locale])}</div>
      </div>
      <div class="download-meta">${esc(asset.arch)} · ${esc(asset.size)}</div>
      <div>
        <a class="btn ${asset.key === 'sha256' ? 'btn-secondary' : 'btn-primary'} btn-sm" href="${esc(asset.url)}" rel="noopener noreferrer">${esc(h.downloadSection.downloadBtn)}</a>
      </div>
    </div>`
  }).join('')

  const faqHtml = h.faqSection.items
    .map(
      (item, idx) => `<details class="faq-item"${idx === 0 ? ' open' : ''}>
        <summary>${esc(item.q)}</summary>
        <div class="faq-answer">${esc(item.a)}</div>
      </details>`
    )
    .join('')

  const guidesPreviewHtml = guides
    .slice(0, 6)
    .map(
      (g) => `<div class="guide-link-row">
        <a href="${esc(routePath(locale, g.slug))}">${esc(g.title)}</a>
        <p>${esc(g.metaDescription)}</p>
      </div>`
    )
    .join('')

  const changelogPreviewHtml = changelogItems
    .slice(0, 3)
    .map(
      (c) => `<article class="changelog-entry">
        <h3>v${esc(c.version)} <span style="font-size:14px;font-weight:500;color:var(--ink-3);">${esc(c.date)}</span></h3>
        <p style="margin:0;color:var(--ink-2);">${esc(c.summaryText)}</p>
      </article>`
    )
    .join('')

  const routerLabels =
    locale === 'en'
      ? ['01 Request & Session ID', '02 session.fromPartition()', '03 Isolated Silos Active']
      : locale === 'zh-CN'
        ? ['01 请求到达会话', '02 分配 persist:sess-<id>', '03 三路分区并行隔离']
        : ['01 請求到達會話', '02 分配 persist:sess-<id>', '03 三路分區平行隔離']

  const migrationSliceNote =
    locale === 'en'
      ? 'Opening the same URL in Session 2 starts with zero inherited cookies.'
      : locale === 'zh-CN'
        ? '在会话 2 打开相同测试网址，默认呈现零继承Cookie 的纯净未登录态。'
        : '於會話 2 開啟相同測試網址，預設呈現零繼承 Cookie 的純淨未登入狀態。'

  return `
  <section class="hero">
    <div class="container">
      <div class="hero-header">
        <h1 class="hero-title">${esc(h.heroTitlePre)}<span class="accent">${esc(h.heroTitleAccent)}</span>${esc(h.heroTitlePost)}</h1>
        <p class="hero-subtitle">${esc(h.heroSubtitle)}</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="${esc(routePath(locale, 'download'))}">${esc(h.ctaPrimary)}</a>
          <a class="btn btn-secondary" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">${esc(h.ctaSecondary)} ↗</a>
        </div>
        <ul class="hero-meta" aria-label="Platform and license">
          ${h.heroMeta.map((m) => `<li>${esc(m)}</li>`).join('')}
        </ul>
      </div>

      <div class="showcase">
        <div class="showcase-toolbar">
          <div class="switcher-tabs" role="tablist" aria-label="Product workspace states">
            ${tabsHtml}
          </div>
          <div class="showcase-status">
            <span>${esc(h.showcase.statusPrefix)}</span>
            <span data-showcase-status>${esc(h.showcase.tabs[0].partition)}</span>
          </div>
        </div>
        <div class="showcase-frame">
          ${panelsHtml}
        </div>
      </div>
    </div>
  </section>

  <section id="demo" class="section section-alt">
    <div class="container">
      <div class="section-head">
        <h2 class="section-title">${esc(h.demoSection.title)}</h2>
        <p class="section-desc">${esc(h.demoSection.desc)}</p>
      </div>
      <div class="split-band">
        <div class="split-media">
          <picture>
            <source srcset="${BASE_PATH}/assets/demo/${esc(demoGif)}" type="image/webp" />
            <img src="${BASE_PATH}/assets/demo/${esc(demoGifFallback)}" alt="${esc(h.demoSection.gifAlt)}" width="1120" height="680" />
          </picture>
        </div>
        <ol class="step-list">
          ${h.demoSection.steps
            .map(
              (s, i) => `<li class="step-item">
                <span class="step-num">${i + 1}</span>
                <div>
                  <h3>${esc(s.title)}</h3>
                  <p>${esc(s.body)}</p>
                </div>
              </li>`
            )
            .join('')}
        </ol>
      </div>
    </div>
  </section>

  <section id="isolation" class="section">
    <div class="container">
      <div class="section-head">
        <p class="section-kicker">${esc(h.isolationSection.kicker)}</p>
        <h2 class="section-title">${esc(h.isolationSection.title)}</h2>
        <p class="section-desc">${esc(h.isolationSection.desc)}</p>
      </div>
      <div id="isolation-stage" class="isolation-stage">
        <div class="isolation-router" aria-hidden="true">
          <div class="isolation-router-labels">
            ${routerLabels.map((lbl, idx) => `<span data-router-step="${idx}">${esc(lbl)}</span>`).join('')}
          </div>
          <div class="isolation-router-track">
            <div class="isolation-router-bar" data-router-bar></div>
          </div>
        </div>
        <div class="partition-track">
          ${lanesHtml}
        </div>
        <p class="arch-note">${esc(h.isolationSection.archNote)}</p>
      </div>
    </div>
  </section>

  <section id="features" class="section section-alt">
    <div class="container">
      <div class="section-head">
        <h2 class="section-title">${esc(h.capabilitiesSection.title)}</h2>
        <p class="section-desc">${esc(h.capabilitiesSection.desc)}</p>
      </div>
      <div class="cap-grid">
        ${capabilitiesHtml}
      </div>
      <div class="split-band split-band-reverse" style="margin-top:44px;padding-top:40px;border-top:1px solid var(--line);">
        <div>
          <h2 class="section-title" style="font-size:clamp(1.35rem,2.4vw,1.85rem);margin-bottom:20px;">${esc(h.scenariosSection.title)}</h2>
          <ol class="step-list">
            ${scenariosHtml}
          </ol>
        </div>
        <figure class="split-media" style="margin:0;">
          <img src="${BASE_PATH}/assets/demo/${esc(signinImg)}" alt="${esc(migrationSliceNote)}" width="1120" height="680" />
          <figcaption class="showcase-caption"><span>${esc(migrationSliceNote)}</span></figcaption>
        </figure>
      </div>
    </div>
  </section>

  <section id="comparison" class="section">
    <div class="container">
      <div class="section-head">
        <p class="section-kicker">${esc(h.comparisonSection.kicker)}</p>
        <h2 class="section-title">${esc(h.comparisonSection.title)}</h2>
        <p class="section-desc">${esc(h.comparisonSection.desc)}</p>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>${h.comparisonSection.headers.map((col) => `<th>${esc(col)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <section id="download" class="section section-alt">
    <div class="container">
      <div class="section-head">
        <p class="section-kicker">${esc(h.downloadSection.kicker)}</p>
        <h2 class="section-title">${esc(h.downloadSection.title)}</h2>
        <p class="section-desc">${esc(h.downloadSection.desc)}</p>
      </div>
      <div class="download-table-list">
        ${downloadsHtml}
      </div>
      <div class="disclosure-box">
        <strong>${esc(h.downloadSection.disclosuresTitle)}</strong>
        <ul style="margin:8px 0 0;padding-left:20px;">
          ${h.downloadSection.disclosures.map((d) => `<li>${esc(d)}</li>`).join('')}
        </ul>
      </div>
      <div class="table-wrap" style="margin-top:18px;">
        <table>
          <tbody>
            ${h.downloadSection.requirements
              .map(([k, v]) => `<tr><th style="width:180px;">${esc(k)}</th><td>${esc(v)}</td></tr>`)
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <section id="privacy" class="section">
    <div class="container editorial-split">
      <div>
        <h2 class="section-title">${esc(h.privacySection.title)}</h2>
        <p class="section-desc">${esc(h.privacySection.desc)}</p>
      </div>
      <ul class="privacy-list">
        ${h.privacySection.points.map((p) => `<li>${esc(p)}</li>`).join('')}
      </ul>
    </div>
  </section>

  <section id="faq" class="section section-alt">
    <div class="container editorial-split">
      <div>
        <h2 class="section-title">${esc(h.faqSection.title)}</h2>
      </div>
      <div class="faq-list">
        ${faqHtml}
      </div>
    </div>
  </section>

  <section id="guides" class="section">
    <div class="container">
      <div class="section-head">
        <p class="section-kicker">${esc(h.guidesPreview.kicker)}</p>
        <h2 class="section-title">${esc(h.guidesPreview.title)}</h2>
        <p class="section-desc">${esc(h.guidesPreview.desc)}</p>
      </div>
      <div class="guides-list">
        ${guidesPreviewHtml}
      </div>
      <p style="margin-top:24px;">
        <a class="btn btn-secondary" href="${esc(routePath(locale, 'guides'))}">${esc(h.guidesPreview.viewAll)} →</a>
      </p>
    </div>
  </section>

  <section id="changelog" class="section section-alt">
    <div class="container editorial-split">
      <div>
        <h2 class="section-title">${esc(h.changelogPreview.title)}</h2>
        <p style="margin-top:16px;">
          <a class="btn btn-secondary btn-sm" href="${esc(routePath(locale, 'changelog'))}">${esc(h.changelogPreview.viewAll)} →</a>
        </p>
      </div>
      <div>
        ${changelogPreviewHtml}
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container editorial-cta">
      <div>
        <h2 class="section-title">${esc(h.ctaBanner.title)}</h2>
        <p class="section-desc">${esc(h.ctaBanner.desc)}</p>
      </div>
      <div class="hero-actions" style="margin-top:0;justify-content:flex-end;">
        <a class="btn btn-primary" href="${LATEST_RELEASE_URL}" target="_blank" rel="noopener noreferrer">${esc(h.ctaBanner.btnDownload)} ↗</a>
        <a class="btn btn-secondary" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">${esc(h.ctaBanner.btnRepo)} ↗</a>
      </div>
    </div>
  </section>
  `
}
