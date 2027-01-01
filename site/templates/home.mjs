import { BASE_PATH, LATEST_RELEASE_URL, LATEST_VERSION, RELEASE_ASSETS, REPO_URL } from '../data/releases.mjs'
import { LOCALE_META, SITE_COPY } from '../data/i18n.mjs'
import { HOME_V2 } from '../data/home-copy.mjs'
import { esc, routePath } from './layout.mjs'

/* v2-type 分区字格首页（demo/v2-type/index.html 已确认版式的静态落地）。
   窗口来自 vendor/msbwin + wren（客户端渲染的装饰性组件，字格 aria-hidden，
   SEO 承载在 sr h1、GEO 直答与各区块的静态文字里）。 */
export function renderHomePage({ locale }) {
  const copy = SITE_COPY[locale]
  const v2 = HOME_V2[locale]
  const h = copy.home
  const meta = LOCALE_META[locale]
  const shotMain = `hero-preview.${meta.demoLang}.png`

  const typeGrid = `
    <div class="type-grid">
      <article class="cell cell-a" aria-hidden="true">
        <header class="cell-meta"><span class="mono">01 · persist:sess-&lt;id&gt;</span><span class="mono cell-note">${esc(v2.hero.cells.a.note)}</span></header>
        <p class="cell-word">${esc(v2.hero.cells.a.word)}</p>
      </article>
      <article class="cell cell-b cell-dark" aria-hidden="true">
        <header class="cell-meta"><span class="mono">02 · persist:sess-admin</span><span class="mono cell-state"><i class="sdot on"></i>${esc(v2.hero.cells.b.state)}</span></header>
        <p class="cell-word">${esc(v2.hero.cells.b.word)}</p>
        <div class="cell-win"><div class="msbwin-slot" data-window="main" data-session="admin" data-size="md"></div></div>
      </article>
      <article class="cell cell-c" aria-hidden="true">
        <header class="cell-meta"><span class="mono">03 · persist:sess-reviewer</span><span class="mono cell-state"><i class="sdot on"></i>${esc(v2.hero.cells.c.state)}</span></header>
        <p class="cell-word">${esc(v2.hero.cells.c.word)}</p>
        <div class="cell-win"><div class="msbwin-slot" data-window="main" data-session="reviewer" data-size="md"></div></div>
      </article>
      <article class="cell cell-d cell-dark cell-bleed" aria-hidden="true">
        <header class="cell-meta"><span class="mono">04 · persist:sess-2</span><span class="mono cell-state"><i class="sdot off"></i>${esc(v2.hero.cells.d.state)}</span></header>
        <p class="cell-word">${esc(v2.hero.cells.d.word)}</p>
        <div class="cell-win"><div class="msbwin-slot" data-window="main" data-session="new" data-size="md"></div></div>
      </article>
    </div>`

  const storyHtml = `
  <section class="story" aria-labelledby="story-title">
    <div class="story-stage">
      <div class="sec-head">
        <p class="eyebrow">${esc(v2.story.eyebrow)}</p>
        <h2 class="h2" id="story-title">
          <span class="ln"><i>${esc(v2.story.t1)}</i></span>
          <span class="ln"><i>${esc(v2.story.t2)}</i></span>
        </h2>
      </div>

      <div class="story-board">
        <div class="stw stw-a" aria-label="${esc(v2.iso.cols[0].name)} ${esc(v2.iso.cols[0].state)}">
          <div class="msbwin-slot" data-window="main" data-session="admin" data-size="lg"></div>
        </div>
        <div class="stw stw-b" aria-label="${esc(v2.iso.cols[1].name)} ${esc(v2.iso.cols[1].state)}">
          <div class="msbwin-slot" data-window="main" data-session="reviewer" data-size="lg"></div>
        </div>
        <div class="stw stw-c" aria-label="${esc(v2.iso.cols[2].name)} ${esc(v2.iso.cols[2].state)}">
          <div class="msbwin-slot" data-window="main" data-session="new" data-size="lg"></div>
        </div>
        <span class="story-tag tag-a" aria-hidden="true">persist:sess-admin</span>
        <span class="story-tag tag-b" aria-hidden="true">persist:sess-reviewer</span>
        <span class="story-tag tag-c" aria-hidden="true">persist:sess-2</span>
      </div>

      <div class="story-caps">
        ${v2.story.caps.map((capText) => `<p class="story-cap">${esc(capText)}</p>`).join('\n        ')}
      </div>

      ${v2.story.link
        ? `<div class="story-link">
        <span>${esc(v2.story.link.lead)}</span>
        <a class="btn-link" href="${esc(routePath(locale, v2.story.link.slug))}">${esc(v2.story.link.label)}</a>
      </div>`
        : ''}
    </div>
  </section>`

  const isoHtml = `
  <section class="sec sec-black iso-sec" aria-labelledby="iso-title">
    <div class="wrap">
      <div class="sec-head sec-head-left">
        <p class="eyebrow">${esc(v2.iso.eyebrow)}</p>
        <h2 class="h2" id="iso-title">
          <span class="ln"><i>${esc(v2.iso.t1)}</i></span>
          <span class="ln"><i>${esc(v2.iso.t2)}</i></span>
        </h2>
        <p class="lead lead-left">${esc(v2.iso.lead)}</p>
      </div>

      <div class="iso">
        ${v2.iso.cols
          .map(
            (col, idx) => `<article class="iso-col">
          <div class="iso-top">
            <span class="big-av av-${['a', 'r', 'n'][idx]}" aria-hidden="true">${['A', 'R', '+'][idx]}</span>
            <h3 class="iso-name">${esc(col.name)}<small>${esc(col.state)}</small></h3>
          </div>
          <span class="iso-part">${esc(col.part)}</span>
          <ul>
            ${col.rows.map(([k, val]) => `<li><span>${esc(k)}</span><code>${esc(val)}</code></li>`).join('\n            ')}
          </ul>
        </article>`
          )
          .join('\n        ')}
      </div>

      <p class="code-line"><code>session.fromPartition('persist:sess-&lt;id&gt;')</code></p>
    </div>
  </section>`

  const featHtml = `
  <section class="sec" aria-labelledby="feat-title">
    <div class="wrap">
      <div class="sec-head sec-head-left">
        <p class="eyebrow">${esc(v2.feat.eyebrow)}</p>
        <h2 class="h2" id="feat-title">
          <span class="ln"><i>${esc(v2.feat.t1)}</i></span>
          <span class="ln"><i>${esc(v2.feat.t2)}</i></span>
        </h2>
      </div>

      <ol class="cap-list">
        ${v2.feat.rows
          .map(
            (row, idx) => `<li class="cap-row">
          <span class="cap-num" aria-hidden="true">0${idx + 1}</span>
          <div class="cap-main">
            <h3>${esc(row.t)}</h3>
            <p>${esc(row.p)}</p>
          </div>
          <span class="cap-src" aria-hidden="true">${esc(row.src)}</span>
        </li>`
          )
          .join('\n        ')}
      </ol>
    </div>
  </section>`

  const demoHtml = `
  <section class="sec sec-soft" aria-labelledby="demo-title">
    <div class="wrap">
      <div class="sec-head sec-head-left">
        <p class="eyebrow">${esc(v2.demo.eyebrow)}</p>
        <h2 class="h2" id="demo-title"><span class="ln"><i>${esc(v2.demo.t1)}</i></span></h2>
      </div>

      <div class="demo-grid">
        <figure class="shot-fig" style="margin:0">
          <div class="shot"><img src="${BASE_PATH}/assets/demo/${esc(shotMain)}" alt="${esc(v2.demo.cap)}" width="1120" height="680" loading="lazy" /></div>
          <figcaption class="shot-cap">${esc(v2.demo.cap)}</figcaption>
        </figure>
        <ol class="steps">
          ${v2.demo.steps
            .map(
              (s) => `<li>
            <h3>${esc(s.t)}</h3>
            <p>${esc(s.p)}</p>
          </li>`
            )
            .join('\n          ')}
        </ol>
      </div>
    </div>
  </section>`

  const bandHtml = `
  <section class="band" aria-labelledby="band-title">
    <div class="band-inner">
      <h2 class="h2 giant" id="band-title">
        <span class="ln"><i>${esc(v2.band.t1)}</i></span>
        <span class="ln ln-bleed"><i>${esc(v2.band.t2)}</i></span>
      </h2>
      <p>${esc(v2.band.p)}</p>
    </div>
  </section>`

  const dlRowsHtml = RELEASE_ASSETS.map((asset) => {
    const iconId = asset.key === 'win-x64' ? 'i-win' : asset.key === 'sha256' ? 'i-file' : 'i-laptop'
    const fill = asset.key === 'win-x64' ? ' fill="currentColor" stroke="none"' : ''
    return `<div class="dl-row">
          <span class="os"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${fill}><use href="#${iconId}"/></svg><span>${esc(asset.platform[locale])}<small>${esc(asset.note[locale])}</small></span></span>
          <span class="meta">${esc(asset.arch)} · ${esc(asset.size)}</span>
          <a class="btn btn-sm${asset.key === 'sha256' ? ' btn-ghosty' : ''}" href="${esc(asset.url)}" rel="noopener noreferrer">${esc(asset.key === 'sha256' ? v2.dl.viewBtn : v2.dl.btn)}</a>
        </div>`
  }).join('\n        ')

  const dlHtml = `
  <section class="sec" id="download" aria-labelledby="dl-title">
    <div class="wrap">
      <div class="sec-head sec-head-left">
        <p class="eyebrow">${esc(v2.dl.eyebrow)} · v${LATEST_VERSION}</p>
        <h2 class="h2" id="dl-title">
          <span class="ln"><i>${esc(v2.dl.t1)}</i></span>
          <span class="ln"><i>${esc(v2.dl.t2)}</i></span>
        </h2>
        <p class="lead lead-left">${esc(v2.dl.lead)}</p>
      </div>

      <div class="dl-list">
        ${dlRowsHtml}
      </div>

      <div class="dl-foot">
        <h3>${esc(v2.dl.notesTitle)}</h3>
        <ul class="notes">
          ${v2.dl.notes.map((n) => `<li>${esc(n)}</li>`).join('\n          ')}
        </ul>
        <p class="req">
          ${v2.dl.req.map((r) => `<span>${esc(r)}</span>`).join('\n          ')}
        </p>
      </div>
    </div>
  </section>`

  const faqHtml = `
  <section class="sec" id="faq" aria-labelledby="faq-title">
    <div class="wrap">
      <div class="sec-head sec-head-left">
        <p class="eyebrow">${esc(h.faqSection.kicker)}</p>
        <h2 class="h2" id="faq-title">${esc(h.faqSection.title)}</h2>
      </div>
      <div class="faq-list faq-list-home">
        ${h.faqSection.items
          .map(
            (item, idx) => `<details class="faq-item"${idx === 0 ? ' open' : ''}>
          <summary>${esc(item.q)}</summary>
          <div class="faq-answer">${esc(item.a)}</div>
        </details>`
          )
          .join('\n        ')}
      </div>
    </div>
  </section>`

  const compHtml = `
  <section class="sec sec-soft" id="comparison" aria-labelledby="comp-title">
    <div class="wrap">
      <div class="sec-head sec-head-left">
        <p class="eyebrow">${esc(h.comparisonSection.kicker)}</p>
        <h2 class="h2" id="comp-title">${esc(h.comparisonSection.title)}</h2>
        <p class="lead lead-left">${esc(h.comparisonSection.desc)}</p>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>${h.comparisonSection.headers.map((col) => `<th>${esc(col)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${h.comparisonSection.rows
              .map(
                (row) => `<tr${row.highlight ? ' class="row-highlight"' : ''}>
              ${row.cells.map((cellTxt, ci) => `<td>${ci === 0 ? `<strong>${esc(cellTxt)}</strong>` : esc(cellTxt)}</td>`).join('')}
            </tr>`
              )
              .join('\n            ')}
          </tbody>
        </table>
      </div>
    </div>
  </section>`

  const ctaHtml = `
  <section class="cta" aria-labelledby="cta-title">
    <div class="cta-inner">
      <h2 class="h2 giant" id="cta-title">
        <span class="ln"><i>${esc(v2.cta.t1)}</i></span>
        <span class="ln ln-bleed"><i>${esc(v2.cta.t2)}</i></span>
      </h2>
      <p>${esc(v2.cta.p)}</p>
      <div class="hero-cta">
        <a class="btn btn-white" href="${LATEST_RELEASE_URL}" target="_blank" rel="noopener noreferrer">${esc(v2.cta.download)}</a>
        <a class="btn-link" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">
          <span>${esc(v2.cta.github)}</span>
          <svg class="ic" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-ext"/></svg>
        </a>
      </div>
    </div>
  </section>`

  return `
  <section class="hero" aria-label="${esc(v2.hero.sr)}">
    <h1 class="sr">${esc(v2.hero.sr)}</h1>

    ${typeGrid}

    <div class="hero-foot">
      <div class="hero-copy">
        <p class="hero-sub">${esc(v2.hero.sub)}</p>
        <p class="hero-meta">${esc(v2.hero.meta)}</p>
      </div>
      <div class="hero-cta">
        <a class="btn" href="#download">${esc(v2.hero.ctaPrimary)}</a>
        <a class="btn-link" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">
          <span>${esc(v2.hero.ctaSecondary)}</span>
          <svg class="ic" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-ext"/></svg>
        </a>
      </div>
    </div>
  </section>

${storyHtml}

${isoHtml}

${featHtml}

${demoHtml}

${bandHtml}

${dlHtml}

${faqHtml}

${compHtml}

${ctaHtml}
  `
}
