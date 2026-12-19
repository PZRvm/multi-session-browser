/* Wren —— 演示窗口里“被测的网站”（虚构的发布审批工具）
   用法：<div class="wren-slot" data-wren="admin|reviewer|guest" data-size="lg|md|sm|xs"></div>
   语言：跟随 <html lang>；宿主切换语言时改掉 lang，再派发 window 事件 msb:lang。 */
(() => {
  'use strict'

  // 素材按本脚本所在目录解析，宿主页面放在哪个目录都找得到
  const BASE = new URL('.', document.currentScript.src).href

  const ICON = {
    // 墨色圆角方块 + 白色对勾：品牌色只有这一个，系统蓝留给动作和链接
    logo:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6.5" fill="#1d1d1f"/><path d="M6.6 12.4l3.6 3.6 7.2-7.8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lock:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg>',
    info:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.2"/></svg>',
    mail:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4.5 7.5l7.5 5.5 7.5-5.5"/></svg>'
  }

  const STR = {
    en: {
      'nav.dashboard': 'Dashboard',
      'nav.approvals': 'Approvals',
      'nav.members': 'Members',
      'nav.settings': 'Settings',
      crumb: 'Acme workspace',
      title: 'Approvals',
      sub: '2 changes are waiting for sign-off.',
      'seg.pending': 'Pending 2',
      'seg.done': 'Done',
      'stats.pending': 'Pending',
      'stats.week': 'Approved this week',
      'stats.median': 'Median time to sign-off',
      'stats.medianV': '3h 12m',
      'thead.change': 'Change',
      'thead.status': 'Status',
      'thead.updated': 'Updated',
      me: 'Admin',
      'me.reviewer': 'Reviewer',
      'btn.approve': 'Approve',
      'btn.recommend': 'Recommend',
      'btn.changes': 'Request changes',
      note: 'You can recommend changes. An admin signs off before anything ships.',
      'r1.t': 'Checkout v2.4 → Production',
      'r1.s': 'Mia Chen · 2 of 3 reviews in',
      'r1.time': '2h ago',
      'r2.t': 'Search index rebuild',
      'r2.s': 'Jonas Weber · no reviews yet',
      'r2.time': '5h ago',
      'r3.t': 'Pricing page copy → Staging',
      'r3.s': 'Arjun Nair · approved by you',
      'r3.time': 'yesterday',
      'r4.t': 'Billing export fix → Staging',
      'r4.s': 'Nadia Reyes · approved by you',
      'r4.time': '2d ago',
      'r5.t': 'Rate-limit uplift → Production',
      'r5.s': 'Tomás Rivera · approved by you',
      'r5.time': '3d ago',
      'tag.risk': 'High risk',
      'tag.low': 'Low risk',
      'tag.done': 'Approved',
      'guest.title': 'Sign in to Wren',
      'guest.sub': 'Use your work email to continue.',
      'guest.ph': 'name@company.com',
      'guest.btn': 'Continue',
      'guest.or': 'or',
      'guest.sso': 'Continue with SSO',
      'guest.foot1': 'No account yet? ',
      'guest.link': 'Ask an admin for an invite',
      'guest.foot2': '.'
    },
    zh: {
      'nav.dashboard': '总览',
      'nav.approvals': '审批',
      'nav.members': '成员',
      'nav.settings': '设置',
      crumb: 'Acme 工作区',
      title: '审批',
      sub: '2 项变更等待签核。',
      'seg.pending': '待处理 2',
      'seg.done': '已完成',
      'stats.pending': '待处理',
      'stats.week': '本周已批准',
      'stats.median': '签核中位耗时',
      'stats.medianV': '3小时12分',
      'thead.change': '变更',
      'thead.status': '状态',
      'thead.updated': '更新时间',
      me: 'Admin',
      'me.reviewer': 'Reviewer',
      'btn.approve': '批准',
      'btn.recommend': '推荐',
      'btn.changes': '要求修改',
      note: '你可以推荐变更。任何变更上线前都需要管理员签核。',
      'r1.t': '结账流程 v2.4 → 生产环境',
      'r1.s': 'Mia Chen 提交 · 3 人评审已到 2 人',
      'r1.time': '2 小时前',
      'r2.t': '搜索索引重建',
      'r2.s': 'Jonas Weber 提交 · 还没有评审',
      'r2.time': '5 小时前',
      'r3.t': '定价页文案 → 预发环境',
      'r3.s': 'Arjun Nair 提交 · 你已批准',
      'r3.time': '昨天',
      'r4.t': '账单导出修复 → 预发环境',
      'r4.s': 'Nadia Reyes 提交 · 你已批准',
      'r4.time': '2 天前',
      'r5.t': '限流阈值上调 → 生产环境',
      'r5.s': 'Tomás Rivera 提交 · 你已批准',
      'r5.time': '3 天前',
      'tag.risk': '高风险',
      'tag.low': '低风险',
      'tag.done': '已批准',
      'guest.title': '登录 Wren',
      'guest.sub': '使用工作邮箱继续。',
      'guest.ph': 'name@company.com',
      'guest.btn': '继续',
      'guest.or': '或',
      'guest.sso': '使用 SSO 登录',
      'guest.foot1': '还没有账号？',
      'guest.link': '联系管理员获取邀请',
      'guest.foot2': '。'
    },
    tw: {
      'nav.dashboard': '總覽',
      'nav.approvals': '審批',
      'nav.members': '成員',
      'nav.settings': '設定',
      crumb: 'Acme 工作區',
      title: '審批',
      sub: '2 項變更等待簽核。',
      'seg.pending': '待處理 2',
      'seg.done': '已完成',
      'stats.pending': '待處理',
      'stats.week': '本週已核准',
      'stats.median': '簽核中位耗時',
      'stats.medianV': '3 小時 12 分',
      'thead.change': '變更',
      'thead.status': '狀態',
      'thead.updated': '更新時間',
      me: 'Admin',
      'me.reviewer': 'Reviewer',
      'btn.approve': '核准',
      'btn.recommend': '推薦',
      'btn.changes': '要求修改',
      note: '你可以推薦變更。任何變更上線前都需要管理員簽核。',
      'r1.t': '結帳流程 v2.4 → 生產環境',
      'r1.s': 'Mia Chen 提交 · 3 人評審已到 2 人',
      'r1.time': '2 小時前',
      'r2.t': '搜尋索引重建',
      'r2.s': 'Jonas Weber 提交 · 還沒有評審',
      'r2.time': '5 小時前',
      'r3.t': '定價頁文案 → 預備環境',
      'r3.s': 'Arjun Nair 提交 · 你已核准',
      'r3.time': '昨天',
      'r4.t': '帳單匯出修復 → 預備環境',
      'r4.s': 'Nadia Reyes 提交 · 你已核准',
      'r4.time': '2 天前',
      'r5.t': '限流閾值上調 → 生產環境',
      'r5.s': 'Tomás Rivera 提交 · 你已核准',
      'r5.time': '3 天前',
      'tag.risk': '高風險',
      'tag.low': '低風險',
      'tag.done': '已核准',
      'guest.title': '登入 Wren',
      'guest.sub': '使用工作信箱繼續。',
      'guest.ph': 'name@company.com',
      'guest.btn': '繼續',
      'guest.or': '或',
      'guest.sso': '使用 SSO 登入',
      'guest.foot1': '還沒有帳號？',
      'guest.link': '聯絡管理員取得邀請',
      'guest.foot2': '。'
    }
  }

  // 三条审批：一条高风险待批、一条低风险待批、一条已批准。
  // 头像是真人照片，放在 avatars/ 下；照片来自两套 MIT 协议模板的示例素材，人名按照片另取。
  const face = (name) => `<img src="${BASE}avatars/${name}.jpg" alt="" width="96" height="96">`
  const ROWS = [
    { img: 'mia', k: 'r1', tag: 'risk' },
    { img: 'jonas', k: 'r2', tag: 'low' },
    { img: 'arjun', k: 'r3', tag: 'done' },
    // 第 4、5 行只在很宽的窗格里出现（见样式表的容器查询），让大窗口的页面不显得空
    { img: 'nadia', k: 'r4', tag: 'done' },
    { img: 'tomas', k: 'r5', tag: 'done' }
  ]

  const logo = () => `<span class="wren-logo">${ICON.logo}<span>Wren</span></span>`

  function bar(role) {
    if (role === 'guest') return `<div class="wren-bar">${logo()}</div>`
    const reviewer = role === 'reviewer'
    return `<div class="wren-bar">
      ${logo()}
      <div class="wren-nav">
        <span data-w="nav.dashboard">Dashboard</span>
        <span class="on"><span data-w="nav.approvals">Approvals</span><span class="wren-badge">2</span></span>
        <span class="hide-narrow" data-w="nav.members">Members</span>
        <span class="${reviewer ? 'off' : 'hide-narrow'}">${reviewer ? ICON.lock : ''}<span data-w="nav.settings">Settings</span></span>
      </div>
      <div class="wren-me"><span class="avc ${reviewer ? 'avc-r' : 'avc-a'}">${face(reviewer ? 'reviewer' : 'admin')}</span><span data-w="${reviewer ? 'me.reviewer' : 'me'}">${reviewer ? 'Reviewer' : 'Admin'}</span></div>
    </div>`
  }

  function list(role) {
    const reviewer = role === 'reviewer'
    const rows = ROWS.map(
      (r) => `<div class="wren-row">
        <span class="who">${face(r.img)}</span>
        <div class="wren-row-main">
          <div class="t" data-w="${r.k}.t"></div>
          <div class="s" data-w="${r.k}.s"></div>
        </div>
        <span class="wren-tag ${r.tag}" data-w="tag.${r.tag}"></span>
        <span class="wren-time" data-w="${r.k}.time"></span>
        <div class="wren-row-act">${
          r.tag === 'done'
            ? ''
            : `<span class="wren-btn sec" data-w="btn.changes"></span><span class="wren-btn pri" data-w="${reviewer ? 'btn.recommend' : 'btn.approve'}"></span>`
        }</div>
      </div>`
    ).join('')
    return `<div class="wren-main">
      <div class="wren-crumb" data-w="crumb"></div>
      <div class="wren-h">
        <div class="wren-h-t"><h4 data-w="title"></h4><p data-w="sub"></p></div>
        <div class="wren-stats">
          <div class="wren-st"><span class="v">2</span><span class="l" data-w="stats.pending"></span></div>
          <div class="wren-st"><span class="v">14</span><span class="l" data-w="stats.week"></span></div>
          <div class="wren-st wren-st-3"><span class="v" data-w="stats.medianV">3h 12m</span><span class="l" data-w="stats.median"></span></div>
        </div>
      </div>
      ${reviewer ? `<div class="wren-note">${ICON.info}<span data-w="note"></span></div>` : ''}
      <div class="wren-segrow"><div class="wren-seg"><span class="on" data-w="seg.pending"></span><span data-w="seg.done"></span></div></div>
      <div class="wren-thead">
        <span class="h-sp"></span>
        <span class="h-main" data-w="thead.change"></span>
        <span class="h-tag" data-w="thead.status"></span>
        <span class="h-time" data-w="thead.updated"></span>
        <span class="h-act"></span>
      </div>
      <div class="wren-list">${rows}</div>
    </div>`
  }

  function guest() {
    return `<div class="wren-guest">
      <div class="wren-card">
        ${logo()}
        <h4 data-w="guest.title"></h4>
        <p data-w="guest.sub"></p>
        <div class="wren-field">${ICON.mail}<span data-w="guest.ph"></span></div>
        <div class="wren-btn pri" data-w="guest.btn"></div>
        <div class="wren-or" data-w="guest.or"></div>
        <div class="wren-btn sec" data-w="guest.sso"></div>
        <div class="wren-foot"><span data-w="guest.foot1"></span><span class="wren-link" data-w="guest.link"></span><span data-w="guest.foot2"></span></div>
      </div>
    </div>`
  }

  const TPL = {
    admin: () => `<div class="wren" aria-hidden="true">${bar('admin')}${list('admin')}</div>`,
    reviewer: () => `<div class="wren" aria-hidden="true">${bar('reviewer')}${list('reviewer')}</div>`,
    guest: () => `<div class="wren wren--guest" aria-hidden="true">${bar('guest')}${guest()}</div>`
  }

  const langOf = () => {
    const l = (document.documentElement.lang || '').toLowerCase()
    return l.startsWith('zh-tw') ? 'tw' : l.startsWith('zh') ? 'zh' : 'en'
  }

  function fill(root, lang) {
    const dict = STR[lang] || STR.en
    root.setAttribute('lang', lang === 'zh' ? 'zh-CN' : lang === 'tw' ? 'zh-TW' : 'en')
    root.querySelectorAll('[data-w]').forEach((el) => {
      const v = dict[el.dataset.w]
      // 文本没变就不写，否则会被下面的 MutationObserver 再次触发，来回不停
      if (v != null && el.textContent !== v) el.textContent = v
    })
  }

  function mount() {
    const lang = langOf()
    document.querySelectorAll('.wren-slot:not([data-mounted])').forEach((slot) => {
      const build = TPL[slot.dataset.wren]
      if (!build) return
      const box = document.createElement('div')
      box.innerHTML = build()
      const node = box.firstElementChild
      if (slot.dataset.size) node.classList.add('wren--' + slot.dataset.size)
      // 层叠放置、右侧被别的窗口压住时，让内容靠左
      if (slot.dataset.align) node.classList.add('wren--' + slot.dataset.align)
      slot.appendChild(node)
      slot.dataset.mounted = '1'
    })
    document.querySelectorAll('.wren').forEach((w) => fill(w, lang))
  }

  window.addEventListener('msb:lang', mount)
  mount()
  // 宿主重绘了插槽（例如切换语言时重建了 DOM）就再挂一次
  new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: true })
})()
