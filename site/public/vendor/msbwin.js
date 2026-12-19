/* msbwin —— 「多会话测试浏览器」真实应用窗口的静态还原（脚本部分）
   用法：<div class="msbwin-slot" data-window="main|independent" data-session="admin|reviewer|new" data-size="lg|md|sm"></div>
   页面需先引入 Wren 样式与脚本（wren.js 自带 MutationObserver，会自动挂载本组件创建的 wren-slot）。
   语言跟随 <html lang>；切换时改 lang 并在 window 上派发 msb:lang，本组件整体重绘。 */
(() => {
  'use strict'

  /* ── 线性图标（照应用 icons.tsx 语言：24 栅格、1.75 描边、圆头，全线性无实心） ── */
  const S = (inner, box = '0 0 24 24') =>
    `<svg viewBox="${box}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`

  const ICON = {
    back: S('<path d="M14.5 5.5L8 12l6.5 6.5"/>'),
    fwd: S('<path d="M9.5 5.5L16 12l-6.5 6.5"/>'),
    reload: S('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.7 3.6v3.6h-3.6"/>'),
    camera: S('<path d="M9 6.8l1.1-1.9h3.8L15 6.8h3.5A1.5 1.5 0 0 1 20 8.3v8.7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17V8.3a1.5 1.5 0 0 1 1.5-1.5H9z"/><circle cx="12" cy="12.3" r="3"/>'),
    video: S('<rect x="3.5" y="6.8" width="12" height="10.4" rx="2"/><path d="M15.5 11.2l5-2.9v7.4l-5-2.9"/>'),
    ext: S('<path d="M4 8.7h7.6M17.4 8.7H20M4 15.3h2.6M11.4 15.3H20"/><circle cx="14.5" cy="8.7" r="2.6"/><circle cx="9.5" cy="15.3" r="2.6"/>'),
    devtools: S('<path d="M8.2 7L3.5 12l4.7 5"/><path d="M15.8 7l4.7 5-4.7 5"/>'),
    merge: S('<path d="M6.5 17.5l11-11"/><path d="M9.5 6.5h8v8"/>'),
    sun: S('<circle cx="12" cy="12" r="4"/><path d="M12 3.2v2.2M12 18.6v2.2M3.2 12h2.2M18.6 12h2.2M5.8 5.8l1.5 1.5M16.7 16.7l1.5 1.5M18.2 5.8l-1.5 1.5M7.3 16.7l-1.5 1.5"/>'),
    gear: S('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M4.9 4.9l1.9 1.9M17.2 17.2l1.9 1.9M2.8 12h2.6M18.6 12h2.6M4.9 19.1l1.9-1.9M17.2 6.8l1.9-1.9"/>'),
    plus: S('<path d="M12 5.5v13M5.5 12h13"/>'),
    split: S('<rect x="4.5" y="5" width="15" height="14" rx="2"/><path d="M12 5v14"/>'),
    layers: S('<path d="M12 3.8l8.2 4.4L12 12.6 3.8 8.2z"/><path d="M3.8 13.4l8.2 4.4 8.2-4.4"/>'),
    caret: S('<path d="M8.4 9.8L12 6.2l3.6 3.6M8.4 14.2l3.6 3.6 3.6-3.6"/>'),
    search: S('<circle cx="11" cy="11" r="6.2"/><path d="M15.6 15.6L20 20"/>'),
    x: S('<path d="M6 6l12 12M18 6L6 18"/>'),
    dots: S('<circle cx="12" cy="5.4" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="18.6" r="1.4" fill="currentColor" stroke="none"/>'),
    circPlus: S('<circle cx="12" cy="12" r="8.6"/><path d="M12 8.2v7.6M8.2 12h7.6"/>'),
    // Wren 品牌图标（favicon）：墨色圆角方块 + 白色对勾，与 wren.js 同源
    wren: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6.5" fill="#1d1d1f"/><path d="M6.6 12.4l3.6 3.6 7.2-7.8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  }

  /* ── 文案（zh 为源语言，en 对齐应用内 en-US 词典） ── */
  const T = {
    zh: {
      allSessions: '全部会话',
      newSession: '新建会话',
      noPage: '未打开页面',
      addressPh: '输入网址或搜索',
      back: '后退', fwd: '前进', reload: '刷新',
      capture: '截图', record: '录屏',
      ext: '扩展程序', devtools: '开发者工具', merge: '合并回主窗口',
      newtab: '新建标签页', split: '分栏', appearance: '外观模式', settings: '设置',
      menu: '会话操作',
      tabApprovals: 'Wren — 审批', tabSignin: '登录 — Wren',
      sessionNew: '新会话', url: 'wren.app/approvals'
    },
    en: {
      allSessions: 'All sessions',
      newSession: 'New session',
      noPage: 'No page open',
      addressPh: 'Enter URL or search',
      back: 'Back', fwd: 'Forward', reload: 'Reload',
      capture: 'Capture', record: 'Record',
      ext: 'Extensions', devtools: 'Developer Tools', merge: 'Merge into main window',
      newtab: 'New tab', split: 'Split', appearance: 'Appearance', settings: 'Settings',
      menu: 'Session actions',
      tabApprovals: 'Wren — Approvals', tabSignin: 'Sign in — Wren',
      sessionNew: 'New session', url: 'wren.app/approvals'
    },
    tw: {
      allSessions: '全部會話',
      newSession: '新增會話',
      noPage: '未開啟頁面',
      addressPh: '輸入網址或搜尋',
      back: '後退', fwd: '前進', reload: '重新整理',
      capture: '截圖', record: '錄屏',
      ext: '擴充功能', devtools: '開發人員工具', merge: '合併回主視窗',
      newtab: '新增標籤頁', split: '分欄', appearance: '外觀模式', settings: '設定',
      menu: '會話操作',
      tabApprovals: 'Wren — 審批', tabSignin: 'Wren — 登入',
      sessionNew: '新會話', url: 'wren.app/approvals'
    }
  }

  const langOf = () => {
    const l = (document.documentElement.lang || '').toLowerCase()
    return l.startsWith('zh-tw') ? 'tw' : l.startsWith('zh') ? 'zh' : 'en'
  }

  /* data-session → 侧栏会话行与网页角色（行 = 会话名 + 一行页面标题） */
  const PLAN = {
    admin: {
      rows: [{ name: 'Admin', on: true, note: 'approvals' }],
      tab: 'approvals', wren: 'admin', url: 'url', ph: false,
      nav: ['on', 'off']
    },
    reviewer: {
      rows: [{ name: 'Admin', on: false, note: 'approvals' }, { name: 'Reviewer', on: true, note: 'approvals' }],
      tab: 'approvals', wren: 'reviewer', url: 'url', ph: false,
      nav: ['on', 'off']
    },
    new: {
      rows: [{ name: 'Admin', on: false, note: 'approvals' }, { name: 'Reviewer', on: false, note: 'approvals' }, { name: 'new', on: true, note: null }],
      tab: 'signin', wren: 'guest', url: null, ph: true,
      nav: ['off', 'off']
    }
  }

  const btn = (cls, label, icon, extra = '') =>
    `<button type="button" class="${cls}" aria-label="${label}" title="${label}">${icon}${extra}</button>`

  function build(kind, sessionKey, size) {
    const lang = langOf()
    const t = T[lang]
    const plan = PLAN[sessionKey] || PLAN.admin
    const tabTitle = plan.tab === 'signin' ? t.tabSignin : t.tabApprovals

    const rows = plan.rows
      .map((row) => {
        const name = row.name === 'new' ? t.sessionNew : row.name
        // 第二行：优先页面标题；未打开页面时以次级色显示「未打开页面」
        const note = row.name === 'new' || row.note === null ? t.noPage : t.tabApprovals
        return `<div class="mw-row${row.on ? ' mw-row-on' : ''}">
          <div class="mw-row-name">${name}</div>
          <div class="mw-row-sub"><span class="mw-row-note">${note}</span>${row.on ? `<span class="mw-row-menu" aria-label="${t.menu}" title="${t.menu}">${ICON.dots}</span>` : ''}</div>
        </div>`
      })
      .join('')

    const navBtn = (state, label, icon) =>
      btn(`mw-sb-btn${state === 'off' ? ' mw-is-off' : ''}`, label, icon)

    /* 侧栏（仅主窗口） */
    const sidebar = kind === 'main'
      ? `<aside class="mw-sidebar">
          <div class="mw-sb-top">
            <div class="mw-sb-actions">
              ${navBtn(plan.nav[0], t.back, ICON.back)}
              ${navBtn(plan.nav[1], t.fwd, ICON.fwd)}
              ${btn('mw-sb-btn mw-ext-btn', t.ext, ICON.ext)}
            </div>
          </div>
          <div class="mw-sb-head">
            <button type="button" class="mw-ws" aria-label="${t.allSessions}">
              ${ICON.layers}<span class="mw-ws-label">${t.allSessions}</span><span class="mw-ws-caret">${ICON.caret}</span>
            </button>
          </div>
          <div class="mw-sb-list">${rows}</div>
          <div class="mw-sb-foot">
            ${btn('mw-foot-new', t.newSession, ICON.circPlus, `<span>${t.newSession}</span>`)}
            <span class="mw-grow"></span>
            ${btn('mw-sb-btn', t.appearance, ICON.sun)}
            ${btn('mw-sb-btn', t.settings, ICON.gear)}
          </div>
        </aside>`
      : ''

    /* 工具栏左侧：主窗只有刷新；独立窗为后退 / 前进 / 刷新 */
    const nav = kind === 'main'
      ? btn('mw-tb-btn', t.reload, ICON.reload)
      : `${btn(`mw-tb-btn${plan.nav[0] === 'off' ? ' mw-is-off' : ''}`, t.back, ICON.back)}
         ${btn(`mw-tb-btn${plan.nav[1] === 'off' ? ' mw-is-off' : ''}`, t.fwd, ICON.fwd)}
         ${btn('mw-tb-btn', t.reload, ICON.reload)}`

    /* 工具栏右侧：截图 / 录屏 两窗都有；扩展 / 开发者工具 / 合并回主窗口仅独立窗 */
    const tools = kind === 'main'
      ? `${btn('mw-tb-btn', t.capture, ICON.camera)}
         ${btn('mw-tb-btn', t.record, ICON.video)}
         ${btn('mw-tb-btn', t.devtools, ICON.devtools)}`
      : `${btn('mw-tb-btn', t.capture, ICON.camera)}
         ${btn('mw-tb-btn', t.record, ICON.video)}
         ${btn('mw-tb-btn', t.ext, ICON.ext)}
         ${btn('mw-tb-btn', t.devtools, ICON.devtools)}
         ${btn('mw-tb-btn', t.merge, ICON.merge)}`

    const omni = plan.ph
      ? `<input class="mw-omni-text mw-is-ph" type="text" disabled placeholder="${t.addressPh}" aria-label="${t.addressPh}" />`
      : `<span class="mw-omni-text">${t.url}</span>`

    return `<div class="mw-chrome">
      <span class="mw-lights" aria-hidden="true"><i></i><i></i><i></i></span>
      ${sidebar}
      <div class="mw-frame">
        <div class="mw-tabbar">
          <div class="mw-tabs">
            <div class="mw-tab mw-tab-on">
              <span class="mw-fav">${ICON.wren}</span>
              <span class="mw-tab-title">${tabTitle}</span>
              <span class="mw-tab-x" aria-label="close" title="close">${ICON.x}</span>
            </div>
          </div>
          ${btn('mw-tab-act', t.newtab, ICON.plus)}
          ${btn('mw-tab-act mw-split-act', t.split, ICON.split)}
        </div>
        <div class="mw-panel">
          <div class="mw-toolbar">
            <div class="mw-nav">${nav}</div>
            <div class="mw-omni">${ICON.search}${omni}</div>
            <div class="mw-tools">${tools}</div>
          </div>
          <div class="mw-web">
            <div class="wren-slot" data-wren="${plan.wren}" data-size="${size}"></div>
          </div>
        </div>
      </div>
    </div>`
  }

  function mount() {
    document.querySelectorAll('.msbwin-slot:not([data-msbwin-mounted])').forEach((slot) => {
      const kind = slot.dataset.window === 'independent' ? 'independent' : 'main'
      const sessionKey = ['admin', 'reviewer', 'new'].includes(slot.dataset.session) ? slot.dataset.session : 'admin'
      const size = ['lg', 'md', 'sm'].includes(slot.dataset.size) ? slot.dataset.size : 'lg'
      const win = document.createElement('div')
      win.className = `msbwin msbwin--${kind}`
      win.setAttribute('data-size', size)
      win.setAttribute('data-session', sessionKey)
      win.setAttribute('data-window', kind)
      win.innerHTML = build(kind, sessionKey, size)
      slot.appendChild(win)
      slot.dataset.msbwinMounted = '1'
    })
  }

  function remountAll() {
    // 语言切换：整体重绘（新的 wren-slot 交给 Wren 的观察器重新挂载）
    document.querySelectorAll('.msbwin-slot[data-msbwin-mounted]').forEach((slot) => {
      slot.removeAttribute('data-msbwin-mounted')
      slot.textContent = ''
    })
    mount()
  }

  window.addEventListener('msb:lang', remountAll)

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount)
  } else {
    mount()
  }

  // 宿主重建了插槽（例如页面自身重绘）就再挂一次
  new MutationObserver((muts) => {
    if (muts.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && n.classList?.contains('msbwin-slot')))) mount()
  }).observe(document.documentElement, { childList: true, subtree: true })
})()
