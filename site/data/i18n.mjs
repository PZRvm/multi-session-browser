import { LATEST_VERSION } from './releases.mjs'

export const LOCALES = ['en', 'zh-CN', 'zh-TW']

export const LOCALE_PREFIX = {
  en: '',
  'zh-CN': '/zh-CN',
  'zh-TW': '/zh-TW'
}

export const LOCALE_META = {
  en: {
    htmlLang: 'en',
    ogLocale: 'en_US',
    label: 'English',
    short: 'EN',
    ogImage: 'social-preview-en.png',
    demoLang: 'en-US'
  },
  'zh-CN': {
    htmlLang: 'zh-CN',
    ogLocale: 'zh_CN',
    label: '简体中文',
    short: '简中',
    ogImage: 'social-preview-zh-CN.png',
    demoLang: 'zh-CN'
  },
  'zh-TW': {
    htmlLang: 'zh-TW',
    ogLocale: 'zh_TW',
    label: '繁體中文',
    short: '繁中',
    ogImage: 'social-preview-zh-TW.png',
    demoLang: 'zh-TW'
  }
}

export const SITE_COPY = {
  en: {
    brandName: 'Multi Session Browser',
    brandAlt: '多会话浏览器',
    skipToContent: 'Skip to content',
    themeToggleLabel: 'Toggle light or dark theme',
    menuToggleLabel: 'Open navigation menu',
    nav: [
      { key: 'home', label: 'Overview', slug: '' },
      { key: 'guides', label: 'Technical Guides', slug: 'guides' },
      { key: 'download', label: 'Download', slug: 'download' },
      { key: 'changelog', label: 'Changelog', slug: 'changelog' }
    ],
    home: {
      seoTitle: 'Multi Session Browser — Open-Source Multi-Account & Session Isolation Browser for QA',
      metaDescription:
        'Open-source Electron & Chromium multi-session browser (多会话浏览器) for QA testing & developers. Isolated cookies, localStorage, proxies, split panes, and F12 session-bound DevTools.',
      heroTitlePre: 'Every account in its ',
      heroTitleAccent: 'own world',
      heroTitlePost: '.',
      heroSubtitle:
        'Give every test account its own isolated Chromium storage partition. Keep Admin, Reviewer, and Customer signed in on the same site—with F12 bound 1:1 to the active session.',
      ctaPrimary: `Download v${LATEST_VERSION}`,
      ctaSecondary: 'Star on GitHub',
      heroMeta: [
        'MIT Open Source',
        'Electron 45 · Chromium',
        'macOS & Windows',
        '100% Local Storage'
      ],
      showcase: {
        statusPrefix: 'Active partition:',
        tabs: [
          {
            id: 'reviewer',
            label: 'Reviewer Signed In',
            partition: 'persist:sess-reviewer · isolated cookies & localStorage',
            img: 'reviewer-session.en-US.webp',
            alt: 'Multi Session Browser with Admin and Reviewer sessions in the left sidebar and Reviewer signed in',
            captionTitle: 'Reviewer stays signed in independently',
            captionText: 'Switching back to Admin keeps both accounts active with zero cookie bleed.'
          },
          {
            id: 'admin',
            label: 'Admin Signed In',
            partition: 'persist:sess-admin · isolated cookies & localStorage',
            img: 'admin-session.en-US.webp',
            alt: 'Multi Session Browser showing Admin signed in on QA Sandbox while Reviewer session remains separate',
            captionTitle: 'Admin stays authenticated in its own partition',
            captionText: 'Each session maps to its own Partitions/sess-<id> directory on disk.'
          },
          {
            id: 'signin',
            label: 'Clean Second Session',
            partition: 'persist:sess-2 · zero inherited cookies',
            img: 'signin-session.en-US.webp',
            alt: 'Second session opening the same URL and seeing a fresh login screen instead of inheriting Admin cookies',
            captionTitle: 'Same URL, clean unauthenticated state',
            captionText: 'Opening the test site in a new session never leaks cookies from Session 1.'
          },
          {
            id: 'animated',
            label: 'Full Switching Demo',
            partition: 'Live workflow · Admin ↔ Reviewer session switching',
            img: 'session-switching.en-US.webp',
            alt: 'Animated demonstration of creating a new session, logging in as Reviewer, and switching between Admin and Reviewer',
            captionTitle: 'End-to-end session switching recording',
            captionText: 'Captured from the real desktop app running against a local QA sandbox.'
          }
        ]
      },
      demoSection: {
        kicker: 'Real Product Recording',
        title: 'See Admin and Reviewer stay signed in on the same site',
        desc: 'No incognito juggling, no clearing site data, and no second browser binary. Create a session in the sidebar, sign in, and switch back with one click.',
        gifAlt: 'Real screen recording of Multi Session Browser switching between Admin and Reviewer sessions',
        steps: [
          {
            title: '1. Sign in as Admin in Session 1',
            body: 'Session 1 writes its auth cookies and localStorage into persist:sess-1.'
          },
          {
            title: '2. Add Session 2 and open the same URL',
            body: 'Session 2 sees the fresh login page—nothing bleeds across from Admin.'
          },
          {
            title: '3. Sign in as Reviewer and press F12',
            body: 'Switch between Admin and Reviewer anytime. F12 opens DevTools bound strictly to the visible session.'
          }
        ]
      },
      isolationSection: {
        kicker: 'Architecture · session.fromPartition',
        title: 'How per-session isolation actually works',
        desc: 'Instead of injecting fragile tab JavaScript wrappers, the main process binds every session to a dedicated Electron persistent partition and renders pages inside WebContentsView panes.',
        lanes: [
          {
            id: 'persist:sess-admin',
            role: 'Session: Admin',
            items: [
              ['Cookies & Auth', 'Isolated SQLite store'],
              ['Web Storage', 'Separate localStorage & IndexedDB'],
              ['Network Proxy', 'Direct or dedicated SOCKS5/HTTP'],
              ['DevTools (F12)', 'Bound to Admin webContents']
            ]
          },
          {
            id: 'persist:sess-reviewer',
            role: 'Session: Reviewer',
            items: [
              ['Cookies & Auth', 'Zero overlap with Admin'],
              ['Web Storage', 'Separate localStorage & IndexedDB'],
              ['Network Proxy', 'Independent exit IP rule'],
              ['DevTools (F12)', 'Bound to Reviewer webContents']
            ]
          },
          {
            id: 'persist:sess-staging',
            role: 'Session: Staging / Customer',
            items: [
              ['Cookies & Auth', 'Imported Chrome profile or clean'],
              ['Web Storage', 'Persisted across restarts'],
              ['Split View', 'Up to 4 panes per window'],
              ['DevTools (F12)', 'Remembers floating window bounds']
            ]
          }
        ],
        archNote:
          'Source truth: src/main/browser/registry.ts enforces persist:sess-<id> via session.fromPartition(), while src/main/store.ts atomically persists sessions, workspaces, tabs, and split layouts to sessions.json.'
      },
      capabilitiesSection: {
        kicker: 'Core Capabilities',
        title: 'Built around QA testing and multi-role debugging',
        desc: 'Every capability below maps directly to verified modules in the repository—no exaggerated claims.',
        items: [
          {
            label: '01 · Isolation',
            title: 'Physical Partition Isolation per Session',
            body: 'Cookies, localStorage, sessionStorage, IndexedDB, cache, and service workers are isolated at the Chromium partition boundary. Sessions can be created, renamed inline, cloned, dragged to reorder, and grouped by Workspace.',
            meta: 'src/main/browser/registry.ts · src/main/sessions.ts'
          },
          {
            label: '02 · Debugging',
            title: 'F12 Session-Bound Native DevTools',
            body: 'Press F12 to inspect Elements, Console, Network, and Application storage for the active session pane, and Esc to close. Floating DevTools hide when switching away and restore cleanly when returning, preserving window bounds per session.',
            meta: 'src/main/browser/devtools.ts · src/main/browser/devtoolsWindowState.ts'
          },
          {
            label: '03 · Split View',
            title: '1–4 Pane In-Session Split View & Detached Windows',
            body: 'Split the browsing area horizontally, vertically, or into a 2×2 quad grid inside any session, drag tabs into pane drop zones, or tear tabs into independent windows and merge them back.',
            meta: 'src/main/browser/splitPicker.ts · src/main/browser/dragging.ts'
          },
          {
            label: '04 · Network',
            title: 'Per-Session HTTP / SOCKS5 Proxy & Exit-IP Check',
            body: 'Assign distinct HTTP or SOCKS5 proxies with username/password authentication per session, verify the real exit IP inside that partition, and override extension proxy conflicts safely.',
            meta: 'src/main/browser/proxy.ts · src/main/browser/extensionProxyConfig.ts'
          },
          {
            label: '05 · Migration & Evidence',
            title: 'Chrome Profile Import, Extensions & Capture Tools',
            body: 'Scan local Chrome profiles, dry-run preview before importing history, cookies, localStorage, or IndexedDB snapshots, install CRX/Web Store extensions globally with per-session runtime isolation, and take quick annotated screenshots or recordings.',
            meta: 'src/main/browser/chromeImport/ · src/main/extensions/ · src/main/browser/capture.ts'
          }
        ]
      },
      scenariosSection: {
        kicker: 'Real-World Workflows',
        title: 'Where QA engineers and developers save hours every week',
        items: [
          {
            label: 'RBAC & Workflow QA',
            title: 'Test Admin, Reviewer, and Standard User simultaneously',
            body: 'Submit an approval request as User A, inspect the review queue as Reviewer B, and audit permission logs as Admin C without ever logging out or spawning separate Chrome user-data directories.'
          },
          {
            label: 'Frontend & Auth Dev',
            title: 'Debug OAuth, CSRF, WebSockets, and multi-tenant APIs',
            body: 'Keep staging, local localhost, and role-specific cookies separated while firing real-time requests in parallel panes and inspecting isolated Network/Application panels via F12.'
          },
          {
            label: 'Bug Reproduction',
            title: 'Compare side-by-side states and capture clean evidence',
            body: 'Use 2-pane or 4-pane split view to watch real-time sync between two accounts, then trigger the built-in screenshot editor or screen recorder to save evidence straight to disk.'
          }
        ]
      },
      comparisonSection: {
        kicker: 'Factual Comparison',
        title: 'How Multi Session Browser compares to alternatives',
        desc: 'Every cell reflects verified technical architecture and publicly documented pricing/capabilities. Multi Session Browser is NOT an anti-detect fingerprint browser.',
        headers: [
          'Tool',
          'Multi-Account Isolation',
          'DevTools Binding',
          'Fingerprint Spoofing',
          'Pricing & License',
          'Best Fit'
        ],
        rows: [
          {
            highlight: true,
            cells: [
              'Multi Session Browser (PZRvm)',
              'Chromium persist:sess-<id> partitions + 1–4 pane split view',
              'F12 bound 1:1 to active session',
              'No (honest standard Chromium)',
              '100% Free · MIT Open Source',
              'QA testing, multi-role workflows, frontend debugging'
            ]
          },
          {
            cells: [
              'Plain Browser / Incognito',
              'Shared across tabs; incognito loses state on close',
              'Window-level only',
              'No',
              'Free (built-in)',
              'Single-account quick checks'
            ]
          },
          {
            cells: [
              'Chrome Multiple Profiles',
              'Separate OS windows per profile; heavy switching',
              'Open manually per window',
              'No',
              'Free (built-in)',
              'Separated personal vs. work environments'
            ]
          },
          {
            cells: [
              'Firefox Multi-Account Containers',
              'Per-container cookie jars inside Firefox',
              'Standard Firefox DevTools',
              'No',
              'Free · Open Source (Mozilla)',
              'Casual multi-login inside Firefox'
            ]
          },
          {
            cells: [
              'SessionBox (One)',
              'Tab/app session containers & proxy routing',
              'Host browser DevTools',
              'Limited / basic',
              'Freemium · Paid ~$12–$60+/mo',
              'Extension-centric commercial multi-login'
            ]
          },
          {
            cells: [
              'GoLogin / Multilogin',
              'Cloud/local profiles with custom browser cores',
              'Standard / automation APIs',
              'Yes (Canvas, WebGL, hardware spoofing)',
              'Commercial · ~$9–$200+/mo',
              'Ad accounts, scraping & anti-detect evasion'
            ]
          }
        ]
      },
      downloadSection: {
        kicker: `Release v${LATEST_VERSION}`,
        title: 'Download & Platform Requirements',
        desc: 'Official prebuilt installers are published via GitHub Releases with SHA-256 checksums. Linux users can build directly from source.',
        recommendedBadge: 'Recommended for your OS',
        downloadBtn: 'Download',
        disclosuresTitle: 'Honest Platform & Signing Notes',
        disclosures: [
          'macOS builds (Apple Silicon & Intel) use ad-hoc signing and are not Apple-notarized; Gatekeeper may require right-click Open or System Settings approval on first launch. In-app updates via Sparkle are signed with EdDSA.',
          'Windows x64 NSIS installers are currently unsigned and update via electron-updater.',
          `Linux builds are not included as prebuilt assets in v${LATEST_VERSION}; run npm run build:linux with Node.js >= 22.12 from source.`
        ],
        requirements: [
          ['macOS', 'Apple Silicon (arm64) or Intel (x64), macOS 12+ recommended'],
          ['Windows', 'Windows 10 / 11 (x64)'],
          ['Source Build', 'Node.js >= 22.12, npm, Xcode CLT on macOS (for native corner bridge)']
        ]
      },
      privacySection: {
        kicker: 'Privacy & Data Storage',
        title: 'Local-first storage with zero telemetry',
        desc: 'Multi Session Browser runs 100% locally on your machine. It never requires user registration, never syncs cookies to third-party servers, and includes no analytics SDKs.',
        points: [
          'Session partitions live in Electron userData under Partitions/sess-<id>.',
          'Session metadata, workspaces, tab lists, and split layouts are saved atomically in sessions.json.',
          'Transparency note: per-session HTTP/SOCKS5 proxy credentials are stored locally in plain JSON inside sessions.json (documented in PRODUCT.md), and Chrome cookie decryption on macOS requires Keychain authorization.'
        ]
      },
      faqSection: {
        kicker: 'FAQ',
        title: 'Frequently asked questions',
        items: [
          {
            q: 'Is Multi Session Browser an anti-detect or fingerprint spoofing browser?',
            a: 'No. Multi Session Browser isolates cookies, localStorage, IndexedDB, cache, and optional per-session proxies for QA testing and development. It does not spoof Canvas, WebGL, fonts, or hardware fingerprints.'
          },
          {
            q: 'How is it different from Incognito or Chrome Profiles?',
            a: 'Incognito windows share one incognito jar and wipe everything on close. Chrome Profiles force separate full browser windows with heavy switching. Multi Session Browser keeps every persistent session in a single focused sidebar with instant switching, 1–4 pane split view, and session-bound F12 DevTools.'
          },
          {
            q: 'Are logins preserved after restarting the app?',
            a: 'Yes. Each session uses a persistent Chromium partition (persist:sess-<id>), and open tabs, active sessions, workspaces, and split layouts are restored automatically on relaunch.'
          },
          {
            q: 'Can I assign a different proxy to each test account?',
            a: 'Yes. Each session supports its own HTTP or SOCKS5 proxy (with optional username/password auth) and a built-in one-click exit-IP verification check.'
          },
          {
            q: 'Is it completely free and open source?',
            a: 'Yes. Licensed under the MIT License with full source code on GitHub (PZRvm/multi-session-browser). No account limits, no paywalls, and no subscription tiers.'
          }
        ]
      },
      guidesPreview: {
        kicker: 'Technical Guides & GEO Knowledge Base',
        title: 'Deep-dive guides for QA teams and developers',
        desc: 'Every technical topic includes step-by-step workflows, source architecture references, and a clean Markdown mirror.',
        viewAll: 'Browse all 11 technical guides'
      },
      changelogPreview: {
        kicker: 'Release History',
        title: 'Recent updates',
        viewAll: 'View full changelog'
      },
      ctaBanner: {
        title: 'Ready to stop clearing cookies between test accounts?',
        desc: 'Download the latest release, explore the MIT source code, or star the repository on GitHub.',
        btnDownload: `Download v${LATEST_VERSION}`,
        btnRepo: 'Open GitHub Repository'
      }
    },
    downloadPage: {
      seoTitle: `Download Multi Session Browser v${LATEST_VERSION} — macOS & Windows Installers`,
      metaDescription: `Download Multi Session Browser v${LATEST_VERSION} for macOS (Apple Silicon & Intel) and Windows x64, verify SHA256SUMS, or build from source on Linux.`,
      h1: `Download Multi Session Browser v${LATEST_VERSION}`,
      lead: 'Free, MIT-licensed desktop multi-session browser. Choose your installer from GitHub Releases or build directly from source.',
      sourceTitle: 'Run or build from source (macOS / Windows / Linux)',
      sourceNote: 'Requires Node.js >= 22.12 and npm. On macOS, Xcode Command Line Tools are required to compile the native bottom-corner bridge.'
    },
    changelogPage: {
      seoTitle: 'Changelog — Multi Session Browser Release History',
      metaDescription: `Verified release notes for Multi Session Browser (v${LATEST_VERSION} and earlier releases back to v1.0.0) synced directly from repository changelogs.`,
      h1: 'Release Changelog',
      lead: 'Synced from the official repository release notes. Every installer and checksum is published on GitHub Releases.',
      viewOnGithub: 'View release on GitHub'
    },
    guidesPage: {
      seoTitle: 'Technical Guides — Session Isolation, Multi-Account QA & DevTools',
      metaDescription: '11 practical technical guides on multi-session browsers, cookie isolation, RBAC multi-role testing, SessionBox & Firefox Containers alternatives, and local-first privacy.',
      h1: 'Technical Guides & Architecture',
      lead: 'Practical engineering guides for QA engineers, web developers, and multi-account testers. Every page also ships a raw Markdown version (index.md).'
    },
    guideUi: {
      homeCrumb: 'Home',
      guidesCrumb: 'Technical Guides',
      updatedLabel: 'Updated',
      sourceLabel: 'Open source on GitHub',
      markdownLabel: 'Read raw Markdown',
      stepsTitle: 'Step-by-step workflow',
      capsTitle: 'Real capabilities used',
      limitsTitle: 'Scope & honest limitations',
      refsTitle: 'Source code & documentation references',
      faqTitle: 'Frequently asked questions',
      relatedTitle: 'Related technical guides',
      ctaTitle: 'Try this workflow locally',
      ctaDesc: `Download Multi Session Browser v${LATEST_VERSION} (MIT open source) for macOS or Windows.`
    },
    notFound: {
      seoTitle: 'Page Not Found (404) — Multi Session Browser',
      h1: 'Page not found',
      lead: 'The page you requested could not be found. Choose your language or jump directly to downloads and technical guides.'
    },
    footer: {
      about: 'Open-source multi-session isolation browser built with Electron 45, Chromium WebContentsView, React 19, and TypeScript. Local-first, zero telemetry, MIT licensed.',
      colProduct: 'Product',
      colGuides: 'Key Guides',
      colResources: 'AI & Developer Links',
      llmsTxt: 'llms.txt (AI Index)',
      llmsFullTxt: 'llms-full.txt (Full Corpus)',
      sitemapXml: 'sitemap.xml',
      releasesLink: 'GitHub Releases',
      licenseNote: 'MIT License · Source-backed documentation · Built without tracking'
    }
  },
  'zh-CN': {
    brandName: '多会话测试浏览器',
    brandAlt: 'Multi Session Browser',
    skipToContent: '跳到正文',
    themeToggleLabel: '切换浅色或深色模式',
    menuToggleLabel: '打开导航菜单',
    nav: [
      { key: 'home', label: '概览', slug: '' },
      { key: 'guides', label: '技术专题', slug: 'guides' },
      { key: 'download', label: '下载安装', slug: 'download' },
      { key: 'changelog', label: '更新日志', slug: 'changelog' }
    ],
    home: {
      seoTitle: '多会话浏览器 (Multi Session Browser) — 开源免费多账号隔离测试浏览器',
      metaDescription:
        '开源免费的桌面多会话测试浏览器（multi-session-browser），面向软件测试与前端调试。每会话物理隔离 Cookie、localStorage 与代理，F12 一键直达会话专属 DevTools。',
      heroTitlePre: '每个账号一个',
      heroTitleAccent: '独立世界',
      heroTitlePost: '。',
      heroSubtitle:
        '为每个测试账号分配独立 Chromium 持久化分区。同一网站同时登录 Admin、Reviewer 与普通用户互不踢号，F12 直达当前会话原生 DevTools。',
      ctaPrimary: `下载 v${LATEST_VERSION}`,
      ctaSecondary: 'GitHub 点亮 Star',
      heroMeta: [
        'MIT 开源免费',
        'Electron 45 · Chromium',
        'macOS & Windows',
        '100% 本地持久化'
      ],
      showcase: {
        statusPrefix: '当前分区：',
        tabs: [
          {
            id: 'reviewer',
            label: 'Reviewer 已登录',
            partition: 'persist:sess-reviewer · 独立 Cookie 与 localStorage',
            img: 'reviewer-session.zh-CN.webp',
            alt: '多会话测试浏览器左侧栏包含 Admin 与 Reviewer 会话，右侧当前显示 Reviewer 已登录状态',
            captionTitle: 'Reviewer 保持独立在线状态',
            captionText: '在左侧点击切回 Admin，两边登录态均完整保留，不会互相挤掉线。'
          },
          {
            id: 'admin',
            label: 'Admin 已登录',
            partition: 'persist:sess-admin · 独立 Cookie 与 localStorage',
            img: 'admin-session.zh-CN.webp',
            alt: '多会话测试浏览器当前选中 Admin 会话并保持后台管理员登录状态',
            captionTitle: 'Admin 停留在自己的持久化分区',
            captionText: '每个会话数据对应磁盘独立的 Partitions/sess-<id> 目录。'
          },
          {
            id: 'signin',
            label: '新建隔离会话',
            partition: 'persist:sess-2 · 零继承历史 Cookie',
            img: 'signin-session.zh-CN.webp',
            alt: '第二个独立会话打开同一测试网址时显示全新的登录界面，未继承 Admin Cookie',
            captionTitle: '同一网址，全新未登录环境',
            captionText: '新建会话打开相同测试地址，不会携带会话 1 的任何 Cookie 或本地存储。'
          },
          {
            id: 'animated',
            label: '完整切换录屏',
            partition: '真实录屏 · Admin ↔ Reviewer 自由切换',
            img: 'session-switching.zh-CN.webp',
            alt: '多会话测试浏览器在真实应用内新建会话、登录 Reviewer 并在 Admin 与 Reviewer 间切换的动态演示',
            captionTitle: '端到端多会话切换真实录屏',
            captionText: '由本项目自动化演示脚本驱动真实桌面应用在本地测试站点录制。'
          }
        ]
      },
      demoSection: {
        kicker: '真实应用录屏',
        title: '同一测试站点下，Admin 与 Reviewer 同时在线互不冲突',
        desc: '不再频繁清缓存、堆叠无痕窗口或安装多套浏览器。在侧栏新建会话即可登录第二套账号，一键来回切换。',
        gifAlt: '多会话测试浏览器真实操作演示：同时登录 Admin 与 Reviewer 并自由切换',
        steps: [
          {
            title: '1. 在会话 1 登录 Admin',
            body: '认证 Cookie 与 localStorage 仅写入 persist:sess-1 独立目录。'
          },
          {
            title: '2. 新建会话 2 并访问相同地址',
            body: '会话 2 默认处于干净的未登录态，与会话 1 零数据串号。'
          },
          {
            title: '3. 登录 Reviewer 并随时按 F12',
            body: '单机切换两个角色验证权限，F12 唤起当前激活会话的专属 DevTools。'
          }
        ]
      },
      isolationSection: {
        kicker: '隔离架构 · session.fromPartition',
        title: '浏览器会话隔离是如何落地的',
        desc: '不依赖易失效的网页 JS 注入拦截，主进程直接通过 Electron 持久化分区与 WebContentsView 承载网页，在内核存储层实现物理级分离。',
        lanes: [
          {
            id: 'persist:sess-admin',
            role: '会话：Admin 管理员',
            items: [
              ['Cookie 与登录态', '独立分区 SQLite 存储'],
              ['Web 存储', '独立 localStorage / IndexedDB'],
              ['网络代理', '直连或独立 SOCKS5 / HTTP'],
              ['DevTools (F12)', '绑定 Admin webContents']
            ]
          },
          {
            id: 'persist:sess-reviewer',
            role: '会话：Reviewer 审核员',
            items: [
              ['Cookie 与登录态', '与 Admin 零共享'],
              ['Web 存储', '独立 localStorage / IndexedDB'],
              ['网络代理', '独立出口 IP 与鉴权'],
              ['DevTools (F12)', '绑定 Reviewer webContents']
            ]
          },
          {
            id: 'persist:sess-staging',
            role: '会话：预发 / 客户视角',
            items: [
              ['Cookie 与登录态', '支持从本机 Chrome 导入快照'],
              ['状态恢复', '关闭重启后自动还原'],
              ['窗格分栏', '单窗支持 1–4 窗格分栏'],
              ['DevTools (F12)', '按会话记忆浮动窗口尺寸']
            ]
          }
        ],
        archNote:
          '源码实证：src/main/browser/registry.ts 通过 session.fromPartition("persist:sess-<id>") 强制分配隔离分区，src/main/store.ts 以原子写入方式将工作区、会话、标签与分栏结构持久化至 sessions.json。'
      },
      capabilitiesSection: {
        kicker: '核心能力',
        title: '围绕软件测试与多角色调试高频路径设计',
        desc: '以下每项能力均对应代码仓库真实模块，不夸大、不虚构未实现功能。',
        items: [
          {
            label: '01 · 物理隔离',
            title: '会话级 100% 存储与登录态隔离',
            body: '每个会话拥有独立的 Cookie、localStorage、sessionStorage、IndexedDB、Cache 与 Service Worker。支持新建、行内双击重命名、克隆、拖拽排序及工作区分组过滤。',
            meta: 'src/main/browser/registry.ts · src/main/sessions.ts'
          },
          {
            label: '02 · 原生调试',
            title: 'F12 一键直达会话专属 DevTools',
            body: '按 F12 唤起、按 Esc 关闭，Elements / Console / Network / Application 严格映射当前会话页面；切换会话时浮动调试窗自动跟随显隐并记忆位置大小。',
            meta: 'src/main/browser/devtools.ts · src/main/browser/devtoolsWindowState.ts'
          },
          {
            label: '03 · 分栏与多窗',
            title: '1–4 窗格会话内分栏与独立窗口',
            body: '支持左右、上下、四宫格分栏，拖拽标签至窗格四向落区即可拆分对比多个页面；也可将标签拖出为独立浏览器窗口或一键合并回主窗口。',
            meta: 'src/main/browser/splitPicker.ts · src/main/browser/dragging.ts'
          },
          {
            label: '04 · 独立代理',
            title: '每会话独立 HTTP / SOCKS5 代理与出口 IP 检测',
            body: '可为不同测试会话分别配置 HTTP 或 SOCKS5 代理及账号密码认证，提供单会话出口 IP 检测，且内置手动代理优先于扩展代理避免冲突。',
            meta: 'src/main/browser/proxy.ts · src/main/browser/extensionProxyConfig.ts'
          },
          {
            label: '05 · 迁移与取证',
            title: 'Chrome 数据导入、扩展支持与截图录屏',
            body: '自动探测本机 Chrome Profile，支持 dry-run 预览后导入历史、Cookie、localStorage 与 IndexedDB 站点快照；支持 CRX/商店插件按会话隔离运行，内置截图编辑器与录屏。',
            meta: 'src/main/browser/chromeImport/ · src/main/extensions/ · src/main/browser/capture.ts'
          }
        ]
      },
      scenariosSection: {
        kicker: '典型使用场景',
        title: '解决测试与开发团队每天遇到的多账号痛点',
        items: [
          {
            label: '多角色权限测试',
            title: '同时验证管理员、审核员与普通用户界面',
            body: '无需退出登录或反复切换环境：在普通用户会话提交审批，切到审核员会话即时审批，再在管理员会话核对权限审计日志。'
          },
          {
            label: '前端与联调开发',
            title: '并行调试 OAuth、SSO、WebSocket 与多租户接口',
            body: '本地 localhost 与预发环境保持独立 Cookie，在同一窗口用 F12 分别抓取不同角色的网络请求与存储变更。'
          },
          {
            label: '缺陷复现与取证',
            title: '分栏同屏对比与一键截屏录屏留证',
            body: '利用 2–4 窗格分栏同时观察两个账号的实时联动，遇到问题直接调用内置截图编辑器标注或录屏输出本地文件。'
          }
        ]
      },
      comparisonSection: {
        kicker: '实证对比',
        title: '与传统方案及同类产品的真实对比',
        desc: '所有条目均基于真实技术架构与公开文档整理。请留意：本项目不是指纹/防关联反检测浏览器。',
        headers: ['方案 / 产品', '多账号隔离机制', 'DevTools 绑定', '指纹伪装 / 反检测', '授权与价格', '适用场景'],
        rows: [
          {
            highlight: true,
            cells: [
              '多会话测试浏览器 (PZRvm)',
              'Chromium persist:sess-<id> 分区 + 1–4 窗格分栏',
              'F12 与当前会话 1:1 绑定',
              '无（标准 Chromium 内核）',
              '完全免费 · MIT 开源',
              '软件测试、多角色并发验证、前端联调'
            ]
          },
          {
            cells: [
              '普通浏览器 / 无痕模式',
              '标签间 Cookie 互通；无痕模式关闭即销毁',
              '仅窗口级',
              '无',
              '免费（浏览器内置）',
              '单账号临时排查'
            ]
          },
          {
            cells: [
              'Chrome 多用户 Profile',
              '需开多个独立浏览器窗口，切换分散',
              '需在各窗口分别手动打开',
              '无',
              '免费（浏览器内置）',
              '工作/个人环境长期隔离'
            ]
          },
          {
            cells: [
              'Firefox Multi-Account Containers',
              'Firefox 标签页级容器隔离 Cookie',
              '使用 Firefox 标准调试工具',
              '无',
              '免费开源（Mozilla）',
              'Firefox 日常轻量多账号切换'
            ]
          },
          {
            cells: [
              'SessionBox (One)',
              '扩展/桌面端容器隔离与代理路由',
              '依赖宿主浏览器调试工具',
              '基础 / 有限',
              '商业订阅（免费层受限，付费约 $12–$60+/月）',
              '偏好扩展形态的轻量商业多开'
            ]
          },
          {
            cells: [
              'GoLogin / Multilogin',
              '独立 Profile 配定制内核与云同步',
              '常规调试 / 自动化 API',
              '强（Canvas / WebGL / 硬件指纹伪装）',
              '商业订阅（约 $9–$200+/月）',
              '社媒矩阵、爬虫与防关联反检测场景'
            ]
          }
        ]
      },
      downloadSection: {
        kicker: `最新版本 v${LATEST_VERSION}`,
        title: '下载安装与平台要求',
        desc: '所有官方安装包均通过 GitHub Releases 发布并附带 SHA-256 校验文件；Linux 用户可直接从源码构建。',
        recommendedBadge: '推荐当前系统版本',
        downloadBtn: '立即下载',
        disclosuresTitle: '签名与平台说明（如实告知）',
        disclosures: [
          'macOS 安装包（Apple Silicon 与 Intel）采用 ad-hoc 签名且未经过 Apple 公证，首次打开可能触发 Gatekeeper 提示（右键打开或在系统设置允许即可）；应用内更新由 Sparkle + EdDSA 验签。',
          'Windows x64 NSIS 安装包目前未购买商业代码签名证书，通过 electron-updater 推送更新。',
          `v${LATEST_VERSION} 暂未提供 Linux 预编译安装包，Linux 用户可在 Node.js >= 22.12 环境下运行 npm run build:linux 构建。`
        ],
        requirements: [
          ['macOS', 'Apple Silicon (arm64) 或 Intel (x64)，建议 macOS 12+'],
          ['Windows', 'Windows 10 / 11 (64 位 x64)'],
          ['源码构建', 'Node.js >= 22.12、npm；macOS 需安装 Xcode Command Line Tools']
        ]
      },
      privacySection: {
        kicker: '隐私与数据安全',
        title: '纯本地运行，零遥测与零账号绑定',
        desc: '多会话测试浏览器完全运行在你的本机，不需要注册任何账号，也不会将 Cookie、历史记录或业务页面上传到云端服务器。',
        points: [
          '各会话分区存储于 Electron userData 下的 Partitions/sess-<id> 目录。',
          '会话列表、工作区归属、标签页与分栏布局以原子写方式落盘于 sessions.json。',
          '透明边界说明：单会话配置的 HTTP/SOCKS5 代理凭据在本地以明文 JSON 存于 sessions.json（已在 PRODUCT.md 声明）；macOS 导入本机 Chrome Cookie 需用户经系统钥匙串授权。'
        ]
      },
      faqSection: {
        kicker: '常见问题',
        title: 'FAQ',
        items: [
          {
            q: '多会话测试浏览器是反检测或指纹浏览器吗？',
            a: '不是。本项目专注于软件测试与多账号并行调试，提供 Cookie、localStorage、IndexedDB、缓存与单会话代理隔离，不修改 Canvas、WebGL 或硬件指纹参数。'
          },
          {
            q: '它和无痕模式、Chrome 多 Profile 有什么区别？',
            a: '无痕窗口之间仍可能共享同一份无痕存储且关闭即清；Chrome 多 Profile 需要反复切换多个独立窗口。本项目在一个安静侧栏内集中管理所有持久化会话，支持瞬间切换、1–4 窗格分栏与 F12 会话绑定 DevTools。'
          },
          {
            q: '重启软件后登录态和打开的页面还在吗？',
            a: '在的。每个会话绑定持久化分区 persist:sess-<id>，会话、工作区、标签页和分栏布局会在重启后完整恢复。'
          },
          {
            q: '能给不同会话配置不同的代理 IP 吗？',
            a: '可以。每个会话可单独配置 HTTP 或 SOCKS5 代理（支持账号密码认证），并内置一键出口 IP 探测验证。'
          },
          {
            q: '软件免费吗？有没有账号数量限制？',
            a: '完全免费开源（MIT 许可证），源码托管于 GitHub（PZRvm/multi-session-browser），无会话数量限制，无订阅付费墙。'
          }
        ]
      },
      guidesPreview: {
        kicker: '技术专题与知识库',
        title: '面向 QA 与开发者的深度实践专题',
        desc: '每篇专题均包含真实操作步骤、适用边界、源码路径引用与可直接提取的 Markdown 原文。',
        viewAll: '查看全部 11 篇技术专题'
      },
      changelogPreview: {
        kicker: '版本演进',
        title: '近期更新记录',
        viewAll: '查看完整更新日志'
      },
      ctaBanner: {
        title: '告别测试账号互踢与反复清缓存',
        desc: '立即下载最新版本，或前往 GitHub 查看源码与架构文档。',
        btnDownload: `下载 v${LATEST_VERSION}`,
        btnRepo: '访问 GitHub 仓库'
      }
    },
    downloadPage: {
      seoTitle: `下载多会话测试浏览器 v${LATEST_VERSION} — macOS 与 Windows 安装包`,
      metaDescription: `下载开源多会话测试浏览器 v${LATEST_VERSION} 官方安装包（macOS Apple Silicon / Intel、Windows x64），获取 SHA256SUMS 校验文件或从源码构建。`,
      h1: `下载多会话测试浏览器 v${LATEST_VERSION}`,
      lead: 'MIT 协议免费开源桌面端工具，所有安装包均来自 GitHub Releases 官方构建产物。',
      sourceTitle: '从源码运行或打包（macOS / Windows / Linux）',
      sourceNote: '要求 Node.js >= 22.12 与 npm。macOS 构建阶段需本机具备 Xcode Command Line Tools 以编译原生底角桥接模块。'
    },
    changelogPage: {
      seoTitle: '更新日志 — 多会话测试浏览器版本发布记录',
      metaDescription: `查看多会话测试浏览器（Multi Session Browser）v${LATEST_VERSION} 及更早版本（最早至 v1.0.0）的真实更新日志与 Release 链接。`,
      h1: '版本更新日志',
      lead: '直接同步自仓库正式版本发布记录（book/changelogs/），与 GitHub Releases 产物保持一致。',
      viewOnGithub: '在 GitHub Releases 查看'
    },
    guidesPage: {
      seoTitle: '技术专题 — 多会话浏览器、Cookie 隔离与多角色软件测试实践',
      metaDescription: '11 篇深度技术专题：多会话浏览器原理、Cookie 与 localStorage 隔离、多角色测试、SessionBox 与 Firefox Containers 替代方案及本地隐私架构。',
      h1: '技术专题与使用指南',
      lead: '聚焦多账号隔离、软件测试工作流与前端调试实战。每篇专题均提供静态 HTML 与对应 Markdown 原文（index.md）。'
    },
    guideUi: {
      homeCrumb: '首页',
      guidesCrumb: '技术专题',
      updatedLabel: '更新于',
      sourceLabel: 'GitHub 开源仓库',
      markdownLabel: '阅读 Markdown 原文',
      stepsTitle: '实际操作步骤',
      capsTitle: '涉及的真实产品能力',
      limitsTitle: '适用条件与客观限制',
      refsTitle: '源码与工程文档引用',
      faqTitle: '相关常见问题',
      relatedTitle: '延伸阅读推荐',
      ctaTitle: '在本地立即体验该工作流',
      ctaDesc: `下载 Multi Session Browser v${LATEST_VERSION}（MIT 免费开源），支持 macOS 与 Windows。`
    },
    notFound: {
      seoTitle: '页面未找到 (404) — 多会话测试浏览器',
      h1: '找不到该页面 (404)',
      lead: '你访问的地址可能已移动或不存在。请切换语言或前往首页、下载页与技术专题。'
    },
    footer: {
      about: '基于 Electron 45、Chromium WebContentsView、React 19 与 TypeScript 构建的开源多会话隔离浏览器。纯本地运行，MIT 开源协议。',
      colProduct: '产品入口',
      colGuides: '核心专题',
      colResources: 'AI 与开发者索引',
      llmsTxt: 'llms.txt (AI 阅读索引)',
      llmsFullTxt: 'llms-full.txt (完整技术语料)',
      sitemapXml: 'sitemap.xml',
      releasesLink: 'GitHub Releases',
      licenseNote: 'MIT 开源协议 · 文档事实源自仓库源码 · 无跟踪统计'
    }
  },
  'zh-TW': {
    brandName: '多會話測試瀏覽器',
    brandAlt: 'Multi Session Browser',
    skipToContent: '跳至正文',
    themeToggleLabel: '切換淺色或深色模式',
    menuToggleLabel: '開啟導覽選單',
    nav: [
      { key: 'home', label: '概覽', slug: '' },
      { key: 'guides', label: '技術專題', slug: 'guides' },
      { key: 'download', label: '下載安裝', slug: 'download' },
      { key: 'changelog', label: '更新日誌', slug: 'changelog' }
    ],
    home: {
      seoTitle: '多會話瀏覽器 (Multi Session Browser) — 開源免費多帳號隔離測試瀏覽器',
      metaDescription:
        '開源免費的桌面多會話測試瀏覽器（multi-session-browser），專為軟體測試與前端除錯打造。每會話實體隔離 Cookie、localStorage 與代理，F12 直達會話專屬 DevTools。',
      heroTitlePre: '每個帳號一個',
      heroTitleAccent: '獨立世界',
      heroTitlePost: '。',
      heroSubtitle:
        '為每個測試帳號配置獨立 Chromium 持久化分區。同一網站同時登入 Admin、Reviewer 與一般使用者互不踢號，F12 直達目前會話原生 DevTools。',
      ctaPrimary: `下載 v${LATEST_VERSION}`,
      ctaSecondary: 'GitHub 給予 Star',
      heroMeta: [
        'MIT 開源免費',
        'Electron 45 · Chromium',
        'macOS & Windows',
        '100% 本機持久化'
      ],
      showcase: {
        statusPrefix: '目前分區：',
        tabs: [
          {
            id: 'reviewer',
            label: 'Reviewer 已登入',
            partition: 'persist:sess-reviewer · 獨立 Cookie 與 localStorage',
            img: 'reviewer-session.zh-TW.webp',
            alt: '多會話測試瀏覽器左側欄包含 Admin 與 Reviewer 會話，右側顯示 Reviewer 已登入狀態',
            captionTitle: 'Reviewer 保持獨立在線狀態',
            captionText: '在左側點擊切回 Admin，兩邊登入狀態皆完整保留，不會互相擠下線。'
          },
          {
            id: 'admin',
            label: 'Admin 已登入',
            partition: 'persist:sess-admin · 獨立 Cookie 與 localStorage',
            img: 'admin-session.zh-TW.webp',
            alt: '多會話測試瀏覽器目前選取 Admin 會話並維持後台管理員登入狀態',
            captionTitle: 'Admin 停留在自己的持久化分區',
            captionText: '每個會話資料對應磁碟獨立的 Partitions/sess-<id> 目錄。'
          },
          {
            id: 'signin',
            label: '新建隔離會話',
            partition: 'persist:sess-2 · 零繼承歷史 Cookie',
            img: 'signin-session.zh-TW.webp',
            alt: '第二個獨立會話開啟同一測試網址時顯示全新的登入畫面，未繼承 Admin Cookie',
            captionTitle: '同一網址，全新未登入環境',
            captionText: '新建會話開啟相同測試網址，不會攜帶會話 1 的任何 Cookie 或本機儲存。'
          },
          {
            id: 'animated',
            label: '完整切換錄影',
            partition: '真實錄影 · Admin ↔ Reviewer 自由切換',
            img: 'session-switching.zh-TW.webp',
            alt: '多會話測試瀏覽器於真實應用程式內新建會話、登入 Reviewer 並在 Admin 與 Reviewer 間切換的動態示範',
            captionTitle: '端對端多會話切換真實錄影',
            captionText: '由本專案自動化示範腳本驅動真實桌面應用程式於本機測試網站錄製。'
          }
        ]
      },
      demoSection: {
        kicker: '真實應用錄影',
        title: '同一測試網站下，Admin 與 Reviewer 同時在線互不衝突',
        desc: '不再頻繁清除快取、堆疊無痕視窗或安裝多套瀏覽器。在側欄新建會話即可登入第二組帳號，一鍵來回切換。',
        gifAlt: '多會話測試瀏覽器真實操作示範：同時登入 Admin 與 Reviewer 並自由切換',
        steps: [
          {
            title: '1. 在會話 1 登入 Admin',
            body: '認證 Cookie 與 localStorage 僅寫入 persist:sess-1 獨立目錄。'
          },
          {
            title: '2. 新建會話 2 並造訪相同網址',
            body: '會話 2 預設處於乾淨的未登入狀態，與會話 1 零資料串號。'
          },
          {
            title: '3. 登入 Reviewer 並隨時按 F12',
            body: '單擊切換兩個角色驗證權限，F12 喚起目前啟用會話的專屬 DevTools。'
          }
        ]
      },
      isolationSection: {
        kicker: '隔離架構 · session.fromPartition',
        title: '瀏覽器會話隔離是如何實現的',
        desc: '不依賴易失效的網頁 JS 注入攔截，主處理程序直接透過 Electron 持久化分區與 WebContentsView 承載網頁，在核心儲存層達成實體級分離。',
        lanes: [
          {
            id: 'persist:sess-admin',
            role: '會話：Admin 管理員',
            items: [
              ['Cookie 與登入態', '獨立分區 SQLite 儲存'],
              ['Web 儲存', '獨立 localStorage / IndexedDB'],
              ['網路代理', '直連或獨立 SOCKS5 / HTTP'],
              ['DevTools (F12)', '綁定 Admin webContents']
            ]
          },
          {
            id: 'persist:sess-reviewer',
            role: '會話：Reviewer 審核員',
            items: [
              ['Cookie 與登入態', '與 Admin 零共享'],
              ['Web 儲存', '獨立 localStorage / IndexedDB'],
              ['網路代理', '獨立出口 IP 與驗證'],
              ['DevTools (F12)', '綁定 Reviewer webContents']
            ]
          },
          {
            id: 'persist:sess-staging',
            role: '會話：預發 / 客戶視角',
            items: [
              ['Cookie 與登入態', '支援從本機 Chrome 匯入快照'],
              ['狀態恢復', '關閉重新啟動後自動還原'],
              ['窗格分欄', '單視窗支援 1–4 窗格分欄'],
              ['DevTools (F12)', '依會話記憶浮動視窗尺寸']
            ]
          }
        ],
        archNote:
          '原始碼實證：src/main/browser/registry.ts 透過 session.fromPartition("persist:sess-<id>") 強制分配隔離分區，src/main/store.ts 以原子寫入方式將工作區、會話、分頁與分欄結構持久化至 sessions.json。'
      },
      capabilitiesSection: {
        kicker: '核心能力',
        title: '圍繞軟體測試與多角色除錯高頻路徑設計',
        desc: '以下每項能力均對應程式碼倉庫真實模組，不誇大、不虛構未實現功能。',
        items: [
          {
            label: '01 · 實體隔離',
            title: '會話級 100% 儲存與登入態隔離',
            body: '每個會話擁有獨立的 Cookie、localStorage、sessionStorage、IndexedDB、快取與 Service Worker。支援新建、行內雙擊重新命名、克隆、拖曳排序及工作區分組過濾。',
            meta: 'src/main/browser/registry.ts · src/main/sessions.ts'
          },
          {
            label: '02 · 原生除錯',
            title: 'F12 一鍵直達會話專屬 DevTools',
            body: '按 F12 喚起、按 Esc 關閉，Elements / Console / Network / Application 嚴格對應目前會話頁面；切換會話時浮動除錯視窗自動跟隨顯隱並記憶位置大小。',
            meta: 'src/main/browser/devtools.ts · src/main/browser/devtoolsWindowState.ts'
          },
          {
            label: '03 · 分欄與多窗',
            title: '1–4 窗格會話內分欄與獨立視窗',
            body: '支援左右、上下、四宮格分欄，拖曳分頁至窗格四向落區即可拆分對比多個頁面；亦可將分頁拖出為獨立瀏覽器視窗或一鍵合併回主視窗。',
            meta: 'src/main/browser/splitPicker.ts · src/main/browser/dragging.ts'
          },
          {
            label: '04 · 獨立代理',
            title: '每會話獨立 HTTP / SOCKS5 代理與出口 IP 偵測',
            body: '可為不同測試會話分別設定 HTTP 或 SOCKS5 代理及帳號密碼驗證，提供單會話出口 IP 偵測，且內建手動代理優先於擴充功能代理避免衝突。',
            meta: 'src/main/browser/proxy.ts · src/main/browser/extensionProxyConfig.ts'
          },
          {
            label: '05 · 遷移與取證',
            title: 'Chrome 資料匯入、擴充功能支援與截圖錄屏',
            body: '自動偵測本機 Chrome Profile，支援 dry-run 預覽後匯入歷史、Cookie、localStorage 與 IndexedDB 站點快照；支援 CRX/商店外掛依會話隔離執行，內建截圖編輯器與錄屏。',
            meta: 'src/main/browser/chromeImport/ · src/main/extensions/ · src/main/browser/capture.ts'
          }
        ]
      },
      scenariosSection: {
        kicker: '典型使用場景',
        title: '解決測試與開發團隊每天遇到的多帳號痛點',
        items: [
          {
            label: '多角色權限測試',
            title: '同時驗證管理員、審核員與一般使用者介面',
            body: '無須登出或反覆切換環境：在一般使用者會話送出審批，切到審核員會話即時審核，再於管理員會話核對權限稽核日誌。'
          },
          {
            label: '前端與串接開發',
            title: '平行除錯 OAuth、SSO、WebSocket 與多租戶 API',
            body: '本機 localhost 與預發環境保持獨立 Cookie，在同一視窗用 F12 分別擷取不同角色的網路請求與儲存變更。'
          },
          {
            label: '缺陷重現與取證',
            title: '分欄同屏對比與一鍵截圖錄屏留證',
            body: '利用 2–4 窗格分欄同時觀察兩個帳號的即時連動，遇到問題直接呼叫內建截圖編輯器標註或錄屏輸出本機檔案。'
          }
        ]
      },
      comparisonSection: {
        kicker: '實證對比',
        title: '與傳統方案及同類產品的真實對比',
        desc: '所有條目均基於真實技術架構與公開文件整理。請留意：本專案不是指紋／防關聯反偵測瀏覽器。',
        headers: ['方案 / 產品', '多帳號隔離機制', 'DevTools 綁定', '指紋偽裝 / 反偵測', '授權與價格', '適用場景'],
        rows: [
          {
            highlight: true,
            cells: [
              '多會話測試瀏覽器 (PZRvm)',
              'Chromium persist:sess-<id> 分區 + 1–4 窗格分欄',
              'F12 與目前會話 1:1 綁定',
              '無（標準 Chromium 核心）',
              '完全免費 · MIT 開源',
              '軟體測試、多角色併發驗證、前端除錯'
            ]
          },
          {
            cells: [
              '普通瀏覽器 / 無痕模式',
              '分頁間 Cookie 互通；無痕模式關閉即清除',
              '僅視窗級',
              '無',
              '免費（瀏覽器內建）',
              '單帳號臨時排查'
            ]
          },
          {
            cells: [
              'Chrome 多使用者 Profile',
              '需開啟多個獨立瀏覽器視窗，切換分散',
              '需在各視窗分別手動開啟',
              '無',
              '免費（瀏覽器內建）',
              '工作/個人環境長期隔離'
            ]
          },
          {
            cells: [
              'Firefox Multi-Account Containers',
              'Firefox 分頁級容器隔離 Cookie',
              '使用 Firefox 標準除錯工具',
              '無',
              '免費開源（Mozilla）',
              'Firefox 日常輕量多帳號切換'
            ]
          },
          {
            cells: [
              'SessionBox (One)',
              '擴充功能/桌面端容器隔離與代理路由',
              '依賴宿主瀏覽器除錯工具',
              '基礎 / 有限',
              '商業訂閱（免費層受限，付費約 $12–$60+/月）',
              '偏好擴充形態的輕量商業多開'
            ]
          },
          {
            cells: [
              'GoLogin / Multilogin',
              '獨立 Profile 配客製核心與雲端同步',
              '常規除錯 / 自動化 API',
              '強（Canvas / WebGL / 硬體指紋偽裝）',
              '商業訂閱（約 $9–$200+/月）',
              '社群矩陣、爬蟲與防關聯反偵測場景'
            ]
          }
        ]
      },
      downloadSection: {
        kicker: `最新版本 v${LATEST_VERSION}`,
        title: '下載安裝與平台需求',
        desc: '所有官方安裝檔均透過 GitHub Releases 發布並附帶 SHA-256 校驗檔案；Linux 使用者可直接從原始碼建置。',
        recommendedBadge: '推薦目前系統版本',
        downloadBtn: '立即下載',
        disclosuresTitle: '簽章與平台說明（如實告知）',
        disclosures: [
          'macOS 安裝檔（Apple Silicon 與 Intel）採用 ad-hoc 簽章且未經 Apple 公證，首次開啟可能觸發 Gatekeeper 提示（右鍵開啟或在系統設定允許即可）；應用程式內更新由 Sparkle + EdDSA 驗簽。',
          'Windows x64 NSIS 安裝檔目前未購買商業程式碼簽章憑證，透過 electron-updater 推送更新。',
          `v${LATEST_VERSION} 暫未提供 Linux 預編譯安裝檔，Linux 使用者可在 Node.js >= 22.12 環境下執行 npm run build:linux 建置。`
        ],
        requirements: [
          ['macOS', 'Apple Silicon (arm64) 或 Intel (x64)，建議 macOS 12+'],
          ['Windows', 'Windows 10 / 11 (64 位元 x64)'],
          ['原始碼建置', 'Node.js >= 22.12、npm；macOS 需安裝 Xcode Command Line Tools']
        ]
      },
      privacySection: {
        kicker: '隱私與資料安全',
        title: '純本機執行，零遙測與零帳號綁定',
        desc: '多會話測試瀏覽器完全執行於你的本機，不需要註冊任何帳號，也不會將 Cookie、歷史記錄或業務頁面上傳至雲端伺服器。',
        points: [
          '各會話分區儲存於 Electron userData 下的 Partitions/sess-<id> 目錄。',
          '會話清單、工作區歸屬、分頁與分欄佈局以原子寫入方式落盤於 sessions.json。',
          '透明邊界說明：單會話設定的 HTTP/SOCKS5 代理憑據在本機以明文 JSON 存於 sessions.json（已於 PRODUCT.md 聲明）；macOS 匯入本機 Chrome Cookie 需使用者經系統鑰匙圈授權。'
        ]
      },
      faqSection: {
        kicker: '常見問題',
        title: 'FAQ',
        items: [
          {
            q: '多會話測試瀏覽器是反偵測或指紋瀏覽器嗎？',
            a: '不是。本專案專注於軟體測試與多帳號平行除錯，提供 Cookie、localStorage、IndexedDB、快取與單會話代理隔離，不修改 Canvas、WebGL 或硬體指紋參數。'
          },
          {
            q: '它和無痕模式、Chrome 多 Profile 有什麼區別？',
            a: '無痕視窗之間仍可能共用同一份無痕儲存且關閉即清除；Chrome 多 Profile 需要反覆切換多個獨立視窗。本專案在一個安靜側欄內集中管理所有持久化會話，支援瞬間切換、1–4 窗格分欄與 F12 會話綁定 DevTools。'
          },
          {
            q: '重新啟動軟體後登入態與開啟的頁面還在嗎？',
            a: '在的。每個會話綁定持久化分區 persist:sess-<id>，會話、工作區、分頁與分欄佈局會在重啟後完整恢復。'
          },
          {
            q: '能給不同會話設定不同的代理 IP 嗎？',
            a: '可以。每個會話可單獨設定 HTTP 或 SOCKS5 代理（支援帳號密碼驗證），並內建一鍵出口 IP 探測驗證。'
          },
          {
            q: '軟體免費嗎？有沒有帳號數量限制？',
            a: '完全免費開源（MIT 授權條款），原始碼託管於 GitHub（PZRvm/multi-session-browser），無會話數量限制，無訂閱付費牆。'
          }
        ]
      },
      guidesPreview: {
        kicker: '技術專題與知識庫',
        title: '面向 QA 與開發者的深度實踐專題',
        desc: '每篇專題均包含真實操作步驟、適用邊界、原始碼路徑引用與可直接擷取的 Markdown 原文。',
        viewAll: '查看全部 11 篇技術專題'
      },
      changelogPreview: {
        kicker: '版本演進',
        title: '近期更新記錄',
        viewAll: '查看完整更新日誌'
      },
      ctaBanner: {
        title: '告別測試帳號互踢與反覆清快取',
        desc: '立即下載最新版本，或前往 GitHub 查看原始碼與架構文件。',
        btnDownload: `下載 v${LATEST_VERSION}`,
        btnRepo: '造訪 GitHub 倉庫'
      }
    },
    downloadPage: {
      seoTitle: `下載多會話測試瀏覽器 v${LATEST_VERSION} — macOS 與 Windows 安裝檔`,
      metaDescription: `下載開源多會話測試瀏覽器 v${LATEST_VERSION} 官方安裝檔（macOS Apple Silicon / Intel、Windows x64），取得 SHA256SUMS 校驗檔案或從原始碼建置。`,
      h1: `下載多會話測試瀏覽器 v${LATEST_VERSION}`,
      lead: 'MIT 授權免費開源桌面端工具，所有安裝檔均來自 GitHub Releases 官方建置產物。',
      sourceTitle: '從原始碼執行或打包（macOS / Windows / Linux）',
      sourceNote: '要求 Node.js >= 22.12 與 npm。macOS 建置階段需本機具備 Xcode Command Line Tools 以編譯原生底角橋接模組。'
    },
    changelogPage: {
      seoTitle: '更新日誌 — 多會話測試瀏覽器版本發布記錄',
      metaDescription: `查看多會話測試瀏覽器（Multi Session Browser）v${LATEST_VERSION} 及更早版本（最早至 v1.0.0）的真實更新日誌與 Release 連結。`,
      h1: '版本更新日誌',
      lead: '直接同步自倉庫正式版本發布記錄（book/changelogs/），與 GitHub Releases 產物保持一致。',
      viewOnGithub: '於 GitHub Releases 查看'
    },
    guidesPage: {
      seoTitle: '技術專題 — 多會話瀏覽器、Cookie 隔離與多角色軟體測試實踐',
      metaDescription: '11 篇深度技術專題：多會話瀏覽器原理、Cookie 與 localStorage 隔離、多角色測試、SessionBox 與 Firefox Containers 替代方案及本機隱私架構。',
      h1: '技術專題與使用指南',
      lead: '聚焦多帳號隔離、軟體測試工作流與前端除錯實戰。每篇專題均提供靜態 HTML 與對應 Markdown 原文（index.md）。'
    },
    guideUi: {
      homeCrumb: '首頁',
      guidesCrumb: '技術專題',
      updatedLabel: '更新於',
      sourceLabel: 'GitHub 開源倉庫',
      markdownLabel: '閱讀 Markdown 原文',
      stepsTitle: '實際操作步驟',
      capsTitle: '涉及的真實產品能力',
      limitsTitle: '適用條件與客觀限制',
      refsTitle: '原始碼與工程文件引用',
      faqTitle: '相關常見問題',
      relatedTitle: '延伸閱讀推薦',
      ctaTitle: '在本機立即體驗此工作流',
      ctaDesc: `下載 Multi Session Browser v${LATEST_VERSION}（MIT 免費開源），支援 macOS 與 Windows。`
    },
    notFound: {
      seoTitle: '找不到頁面 (404) — 多會話測試瀏覽器',
      h1: '找不到該頁面 (404)',
      lead: '你造訪的網址可能已移動或不存在。請切換語言或前往首頁、下載頁與技術專題。'
    },
    footer: {
      about: '基於 Electron 45、Chromium WebContentsView、React 19 與 TypeScript 建置的開源多會話隔離瀏覽器。純本機執行，MIT 開源授權。',
      colProduct: '產品入口',
      colGuides: '核心專題',
      colResources: 'AI 與開發者索引',
      llmsTxt: 'llms.txt (AI 閱讀索引)',
      llmsFullTxt: 'llms-full.txt (完整技術語料)',
      sitemapXml: 'sitemap.xml',
      releasesLink: 'GitHub Releases',
      licenseNote: 'MIT 開源授權 · 文件事實源自倉庫原始碼 · 無追蹤統計'
    }
  }
}
