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
          },
          {
            q: 'Can I use it to manage multiple e-commerce or seller accounts?',
            a: 'Yes — each account gets fully isolated cookies and an optional dedicated proxy, side by side in one window. The boundary: this is session isolation, not anti-detect. It does not spoof fingerprints, and whether a marketplace allows multiple accounts is governed by that platform\'s own policies.'
          }
        ]
      },
    },
    downloadPage: {
      seoTitle: `Download Multi Session Browser v${LATEST_VERSION} — macOS & Windows Installers`,
      metaDescription: `Download Multi Session Browser v${LATEST_VERSION} for macOS (Apple Silicon & Intel) and Windows x64, verify SHA256SUMS, or build from source on Linux.`,
      h1: `Download Multi Session Browser v${LATEST_VERSION}`,
      lead: 'Free, MIT-licensed desktop multi-session browser. Choose your installer from GitHub Releases or build directly from source.',
      requirements: [
        ['macOS', 'Apple Silicon (arm64) or Intel (x64), macOS 12+ recommended'],
        ['Windows', 'Windows 10 / 11 (x64)'],
        ['Source Build', 'Node.js >= 22.12, npm, Xcode CLT on macOS (for native corner bridge)']
      ],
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
      metaDescription: '12 practical technical guides on multi-session browsers, cookie isolation, RBAC multi-role testing, SessionBox & Firefox Containers alternatives, and local-first privacy.',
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
          },
          {
            q: '能不能用来管理电商或卖家多账号？',
            a: '可以——每个账号获得完全隔离的 Cookie 与可选的独立代理，同一窗口并排常驻。边界：它是会话隔离，不是反检测；不伪装指纹，市场是否允许多账号由平台政策决定。'
          }
        ]
      },
    },
    downloadPage: {
      seoTitle: `下载多会话测试浏览器 v${LATEST_VERSION} — macOS 与 Windows 安装包`,
      metaDescription: `下载开源多会话测试浏览器 v${LATEST_VERSION} 官方安装包（macOS Apple Silicon / Intel、Windows x64），获取 SHA256SUMS 校验文件或从源码构建。`,
      h1: `下载多会话测试浏览器 v${LATEST_VERSION}`,
      lead: 'MIT 协议免费开源桌面端工具，所有安装包均来自 GitHub Releases 官方构建产物。',
      requirements: [
        ['macOS', 'Apple Silicon (arm64) 或 Intel (x64)，建议 macOS 12+'],
        ['Windows', 'Windows 10 / 11 (64 位 x64)'],
        ['源码构建', 'Node.js >= 22.12、npm；macOS 需安装 Xcode Command Line Tools']
      ],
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
      metaDescription: '12 篇深度技术专题：多会话浏览器原理、Cookie 与 localStorage 隔离、多角色测试、SessionBox 与 Firefox Containers 替代方案及本地隐私架构。',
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
          },
          {
            q: '能不能用來管理電商或賣家多帳號？',
            a: '可以——每個帳號獲得完全隔離的 Cookie 與可選的獨立代理，同一視窗並排常駐。邊界：它是會話隔離，不是反偵測；不偽裝指紋，市場是否允許多帳號由平台政策決定。'
          }
        ]
      }
    },
    downloadPage: {
      seoTitle: `下載多會話測試瀏覽器 v${LATEST_VERSION} — macOS 與 Windows 安裝檔`,
      metaDescription: `下載開源多會話測試瀏覽器 v${LATEST_VERSION} 官方安裝檔（macOS Apple Silicon / Intel、Windows x64），取得 SHA256SUMS 校驗檔案或從原始碼建置。`,
      h1: `下載多會話測試瀏覽器 v${LATEST_VERSION}`,
      lead: 'MIT 授權免費開源桌面端工具，所有安裝檔均來自 GitHub Releases 官方建置產物。',
      requirements: [
        ['macOS', 'Apple Silicon (arm64) 或 Intel (x64)，建議 macOS 12+'],
        ['Windows', 'Windows 10 / 11 (64 位元 x64)'],
        ['原始碼建置', 'Node.js >= 22.12、npm；macOS 需安裝 Xcode Command Line Tools']
      ],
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
      metaDescription: '12 篇深度技術專題：多會話瀏覽器原理、Cookie 與 localStorage 隔離、多角色測試、SessionBox 與 Firefox Containers 替代方案及本機隱私架構。',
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
