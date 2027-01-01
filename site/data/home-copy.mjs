/* v2-type 分区字格版式文案（demo/v2-type 已确认版式的三语落地文案）。
   来源分级：EN 逐字来自 demo/v2-type 页面正文；zh-CN / zh-TW 来自 demo/v2-type/dict.js
   （zh/TW 逐字来自官方三语来源，已修正 opencc 转换笔误并对齐项目繁中词表）。
   hero.sub 为 GEO 直答：开头直接回答产品是什么、适合谁、如何隔离会话、怎样下载。 */
import { LATEST_VERSION } from './releases.mjs'

export const HOME_V2 = {
  en: {
    hero: {
      sr: 'Every account in its own browser.',
      sub: `Multi Session Browser is a free, open-source desktop browser for QA engineers and web developers. Every session runs in its own isolated Chromium partition — cookies, storage, proxy and DevTools — so multiple accounts stay signed in on the same site. Free installers for macOS (Apple Silicon & Intel) and Windows ship on GitHub Releases.`,
      meta: 'Free & open source · MIT · 100% local · Zero telemetry',
      ctaPrimary: 'Download for macOS & Windows',
      ctaSecondary: 'View on GitHub',
      cells: {
        a: { word: 'Every', note: 'one partition per account' },
        b: { word: 'account', state: 'signed in' },
        c: { word: 'in its own', state: 'signed in' },
        d: { word: 'browser.', state: 'signed out' }
      }
    },
    story: {
      eyebrow: 'How it works',
      t1: 'One site. Three sessions.',
      t2: 'Nobody gets kicked out.',
      caps: [
        'Admin signs in. Cookies and tokens land in one partition.',
        'Add a session. Reviewer signs in on the same URL — Admin stays signed in.',
        'Add another. It opens clean, with none of their cookies. Switch between them in one click.'
      ]
    },
    iso: {
      eyebrow: 'Isolation',
      t1: 'Isolated at the',
      t2: 'Chromium partition.',
      lead: "No injected scripts, no fragile tab wrappers. The main process binds every session to a persistent partition, so cookies, storage, proxy and DevTools stay apart at the storage layer. Standard Chromium — no fingerprint spoofing.",
      cols: [
        {
          name: 'Admin',
          state: 'Signed in',
          part: 'persist:sess-admin',
          rows: [
            ['Cookies & auth', 'Its own SQLite store'],
            ['Web storage', 'Own localStorage & IndexedDB'],
            ['Network', 'Direct, or its own HTTP / SOCKS5 proxy'],
            ['DevTools (F12)', 'Bound to this session']
          ]
        },
        {
          name: 'Reviewer',
          state: 'Signed in',
          part: 'persist:sess-reviewer',
          rows: [
            ['Cookies & auth', 'Zero overlap with Admin'],
            ['Web storage', 'Own localStorage & IndexedDB'],
            ['Network', 'Its own exit IP'],
            ['DevTools (F12)', 'Bound to this session']
          ]
        },
        {
          name: 'New session',
          state: 'Signed out',
          part: 'persist:sess-2',
          rows: [
            ['Cookies & auth', 'Starts clean, or import from Chrome'],
            ['Web storage', 'Restored after restart'],
            ['Layout', 'Up to 4 split panes'],
            ['DevTools (F12)', 'Remembers size and position']
          ]
        }
      ]
    },
    feat: {
      eyebrow: 'Built for testers',
      t1: 'Everything a multi-role',
      t2: 'test run needs.',
      rows: [
        {
          t: 'DevTools, bound to the session.',
          p: 'Press F12 to open Elements, Console, Network and Application for the session you are looking at. Esc closes it.',
          src: 'src/main/browser/devtools.ts'
        },
        {
          t: 'Split view, 1 to 4 panes.',
          p: 'Side by side, stacked, or a 2×2 grid. Drag a tab out into its own window, or merge it back.',
          src: 'src/main/browser/splitPicker.ts'
        },
        {
          t: 'A proxy for every account.',
          p: 'HTTP or SOCKS5 with authentication, configured per session, plus a built-in exit-IP check.',
          src: 'src/main/browser/proxy.ts'
        },
        {
          t: 'Import from Chrome.',
          p: 'Bring history, cookies, localStorage and IndexedDB snapshots from a local Chrome profile. Preview first, then import.',
          src: 'src/main/browser/chromeImport/'
        },
        {
          t: 'Extensions, screenshots, recordings.',
          p: 'Install once, run isolated per session. Capture evidence with the built-in screenshot editor and recorder.',
          src: 'src/main/browser/extensions/'
        },
        {
          t: 'Survives restarts.',
          p: 'Sessions, workspaces, tabs and split layouts are written atomically and restored on relaunch.',
          src: 'sessions.json · atomic write'
        }
      ]
    },
    demo: {
      eyebrow: 'Real app, real screenshots',
      t1: 'See it in the real app.',
      cap: 'Captured from the real desktop app: Admin and Reviewer stay signed in to the same site in parallel sessions.',
      steps: [
        { t: 'Sign in as Admin in session 1', p: 'Its auth cookies and localStorage go to persist:sess-1.' },
        { t: 'Add session 2, open the same URL', p: 'It shows the sign-in page. Nothing carries over from Admin.' },
        { t: 'Sign in as Reviewer, press F12', p: 'Switch any time. F12 opens DevTools bound to the visible session.' }
      ]
    },
    band: {
      t1: '100% local. No account.',
      t2: 'Zero telemetry.',
      p: 'Partitions live under your user data folder and never leave your machine. The app never asks you to register and ships no analytics SDKs.'
    },
    dl: {
      eyebrow: 'Download',
      t1: 'Free. Open source.',
      t2: 'Ready when you are.',
      lead: 'Installers come from GitHub Releases with SHA-256 checksums. Linux users can build from source.',
      btn: 'Download',
      viewBtn: 'View file',
      notesTitle: 'Worth knowing before you install',
      notes: [
        'macOS builds are ad-hoc signed and not notarized. Gatekeeper may ask you to right-click and choose Open the first time. In-app updates are signed with EdDSA via Sparkle.',
        'Windows installers are currently unsigned and update through electron-updater.',
        `No prebuilt Linux package ships with v${LATEST_VERSION}. Run npm run build:linux with Node.js >= 22.12 to build from source.`,
        'Per-session proxy credentials are stored in plain JSON on your disk, inside sessions.json.'
      ],
      req: ['macOS 12 or later (Apple Silicon & Intel)', 'Windows 10 / 11, 64-bit', 'Build from source: Node.js >= 22.12']
    },
    cta: {
      t1: 'Stop clearing cookies',
      t2: 'between test accounts.',
      p: 'Download the latest release, or read the source and star it on GitHub.',
      download: 'Get the latest release',
      github: 'Star on GitHub'
    },
    guidesPageHead: {
      eyebrow: 'Technical Guides',
      t1a: '{n} guides,',
      t1b: 'written from the source.',
      lead: 'Every guide is grounded in how Multi Session Browser actually works — partitions, proxies, DevTools — and published on the project site. Open any of them, no sign-up, nothing to install.',
      startT: 'Not sure where to start?',
      startP: 'Read What Is a Multi-Session Browser? first, then pick by your scenario.',
      startBtn: 'Start with guide 01'
    },
    downloadPageHead: {
      eyebrow: 'Download',
      t1: 'Free. Open source.',
      t2: 'Ready when you are.',
      lead: 'Installers come from GitHub Releases with SHA-256 checksums. Linux users can build from source.',
      verNote: 'See what changed',
      allName: 'All versions and older builds',
      allNote: 'GitHub Releases',
      allBtn: 'Open'
    },
    changelogPageHead: {
      eyebrow: 'Changelog',
      t1: 'What changed, release by release.',
      lead: 'Honest notes for every version — what shipped, what got fixed, and what we deliberately left alone. Every release below is synced from the repository changelogs; the full history also lives on GitHub Releases.'
    },
    footNote: 'Open source under the MIT License. Not an anti-detect browser: accounts are isolated for testing and debugging.'
  },

  'zh-CN': {
    hero: {
      sr: '每个账号，都有独立的浏览器。',
      sub: 'Multi Session Browser（多会话测试浏览器）是一款面向软件测试工程师与前端开发者的免费开源桌面浏览器。每个会话运行在独立的 Chromium 持久化分区里——Cookie、存储、代理和 DevTools 互不相通，多个账号可以在同一个网站同时保持登录。macOS（Apple Silicon 与 Intel）与 Windows 免费安装包发布在 GitHub Releases。',
      meta: '开源免费 · MIT · 完全本地 · 零遥测',
      ctaPrimary: '下载 macOS 与 Windows 版',
      ctaSecondary: '在 GitHub 查看',
      cells: {
        a: { word: '每个账号', note: '每个账号一个分区' },
        b: { word: '都有', state: '已登录' },
        c: { word: '独立的', state: '已登录' },
        d: { word: '浏览器。', state: '未登录' }
      }
    },
    story: {
      eyebrow: '工作原理',
      t1: '同一个网站，三个会话，',
      t2: '谁也不会被踢下线。',
      caps: [
        'Admin 登录。Cookie 和令牌写进自己的分区。',
        '新建会话。Reviewer 在同一个网址登录，Admin 的登录态原样保留。',
        '再建一个。它干干净净地打开，不带走前面任何 Cookie。点一下就能在它们之间切换。'
      ],
      link: {
        lead: 'Admin 与 Reviewer 并行在线，收回权限后切回即验',
        label: '查看多角色权限测试实战',
        slug: 'multi-role-testing'
      }
    },
    iso: {
      eyebrow: '隔离',
      t1: '隔离，做在',
      t2: 'Chromium 分区这一层。',
      lead: '不靠注入脚本，也不套脆弱的标签页外壳。主进程给每个会话绑定独立的持久化分区，Cookie、存储、代理和 DevTools 在存储层就分开了。标准 Chromium，不做指纹伪装。',
      cols: [
        {
          name: 'Admin',
          state: '已登录',
          part: 'persist:sess-admin',
          rows: [
            ['Cookie 与登录态', '独立的 SQLite 存储'],
            ['Web 存储', '独立的 localStorage 与 IndexedDB'],
            ['网络', '直连，或独立的 HTTP / SOCKS5 代理'],
            ['DevTools（F12）', '绑定当前会话']
          ]
        },
        {
          name: 'Reviewer',
          state: '已登录',
          part: 'persist:sess-reviewer',
          rows: [
            ['Cookie 与登录态', '与 Admin 零共享'],
            ['Web 存储', '独立的 localStorage 与 IndexedDB'],
            ['网络', '独立的出口 IP'],
            ['DevTools（F12）', '绑定当前会话']
          ]
        },
        {
          name: '新建会话',
          state: '未登录',
          part: 'persist:sess-2',
          rows: [
            ['Cookie 与登录态', '全新干净，或从 Chrome 导入'],
            ['Web 存储', '重启后恢复'],
            ['分栏', '最多 4 个窗格'],
            ['DevTools（F12）', '记住窗口大小和位置']
          ]
        }
      ]
    },
    feat: {
      eyebrow: '为测试而做',
      t1: '一次多角色测试',
      t2: '需要的，都在这里。',
      rows: [
        {
          t: 'DevTools，跟着会话走。',
          p: '按 F12 为当前会话打开 Elements、Console、Network 和 Application，按 Esc 关闭。',
          src: 'src/main/browser/devtools.ts'
        },
        {
          t: '分栏，1 到 4 个窗格。',
          p: '左右、上下或四宫格。标签可以拖成独立窗口，也可以合并回来。',
          src: 'src/main/browser/splitPicker.ts'
        },
        {
          t: '每个账号一个代理。',
          p: '每个会话单独配置带认证的 HTTP 或 SOCKS5 代理，内置出口 IP 检测。',
          src: 'src/main/browser/proxy.ts'
        },
        {
          t: '从 Chrome 导入。',
          p: '从本机 Chrome 配置文件导入历史、Cookie、localStorage 和 IndexedDB 快照。先预览，再导入。',
          src: 'src/main/browser/chromeImport/'
        },
        {
          t: '插件、截图、录屏。',
          p: '装一次，按会话隔离运行。用内置的截图编辑器和录屏留下证据。',
          src: 'src/main/browser/extensions/'
        },
        {
          t: '重启不丢。',
          p: '会话、工作区、标签页和分栏布局原子写入，重新打开时原样恢复。',
          src: 'sessions.json · 原子写入'
        }
      ]
    },
    demo: {
      eyebrow: '真实应用，真实截图',
      t1: '在真实应用里看一遍。',
      cap: '从真实桌面应用截取：Admin 和 Reviewer 在并行会话里同时登录同一个网站。',
      steps: [
        { t: '在会话 1 登录 Admin', p: '认证 Cookie 和 localStorage 写进 persist:sess-1。' },
        { t: '新建会话 2，打开同一个网址', p: '看到的是登录页，没有带上 Admin 的任何数据。' },
        { t: '登录 Reviewer，按 F12', p: '随时切换。F12 打开绑定当前会话的 DevTools。' }
      ]
    },
    band: {
      t1: '完全本地。无需账号。',
      t2: '零遥测。',
      p: '分区数据都在你的用户数据目录里，不会离开你的电脑。应用不要求注册，也不带任何统计 SDK。'
    },
    dl: {
      eyebrow: '下载',
      t1: '免费。开源。',
      t2: '拿来就能用。',
      lead: '安装包全部来自 GitHub Releases，附 SHA-256 校验。Linux 用户可以从源码构建。',
      btn: '下载',
      viewBtn: '查看文件',
      notesTitle: '安装前值得知道的',
      notes: [
        'macOS 安装包是 ad-hoc 签名，未经 Apple 公证。首次打开时 Gatekeeper 可能要求右键选择「打开」。应用内更新经 Sparkle 以 EdDSA 签名。',
        'Windows 安装包目前没有代码签名，通过 electron-updater 更新。',
        `v${LATEST_VERSION} 暂无 Linux 预编译包。请使用 22.12 或更高版本的 Node.js 运行 npm run build:linux。`,
        '每个会话的代理凭据以明文 JSON 保存在本机的 sessions.json 里。'
      ],
      req: ['macOS 12 及以上（Apple Silicon 与 Intel）', 'Windows 10 / 11，64 位', '从源码构建：Node.js >= 22.12']
    },
    cta: {
      t1: '别再为切换测试账号',
      t2: '反复清缓存了。',
      p: '下载最新版本，或者读一读源码，在 GitHub 点亮 Star。',
      download: '获取最新版本',
      github: '去 GitHub 点亮 Star'
    },
    guidesPageHead: {
      eyebrow: '技术专题',
      t1a: '{n}篇专题，',
      t1b: '全部从源码写起。',
      lead: '每篇都基于 Multi Session Browser 的真实机制——分区、代理、DevTools——发布在项目官网上。点开即读，不需要注册或安装。',
      startT: '不知道从哪篇开始？',
      startP: '先读〈什么是多会话浏览器〉，再按你的场景挑。',
      startBtn: '从第一篇开始'
    },
    downloadPageHead: {
      eyebrow: '下载安装',
      t1: '免费。开源。',
      t2: '拿来就能用。',
      lead: '安装包全部来自 GitHub Releases，附 SHA-256 校验。Linux 用户可以从源码构建。',
      verNote: '查看更新日志',
      allName: '全部版本与历史安装包',
      allNote: 'GitHub Releases',
      allBtn: '打开'
    },
    changelogPageHead: {
      eyebrow: '更新日志',
      t1: '一个版本一个版本，说清楚。',
      lead: '每个版本都有如实的发布说明：改了什么、修了什么、为什么。以下全部版本均同步自仓库官方发布记录，完整历史也保存在 GitHub Releases。'
    },
    footNote: '基于 MIT 许可开源。这不是指纹浏览器：账号隔离是为了测试和调试。'
  },

  'zh-TW': {
    hero: {
      sr: '每個帳號，都有獨立的瀏覽器。',
      sub: 'Multi Session Browser（多會話測試瀏覽器）是為軟體測試工程師與前端開發者打造的免費開源桌面瀏覽器。每個會話執行在獨立的 Chromium 持久化分區裡——Cookie、儲存、代理和 DevTools 互不相通，多個帳號可以在同一個網站同時保持登入。macOS（Apple Silicon 與 Intel）與 Windows 免費安裝檔發布於 GitHub Releases。',
      meta: '開源免費 · MIT · 完全本地 · 零遙測',
      ctaPrimary: '下載 macOS 與 Windows 版',
      ctaSecondary: '在 GitHub 檢視',
      cells: {
        a: { word: '每個帳號', note: '每個帳號一個分區' },
        b: { word: '都有', state: '已登入' },
        c: { word: '獨立的', state: '已登入' },
        d: { word: '瀏覽器。', state: '未登入' }
      }
    },
    story: {
      eyebrow: '工作原理',
      t1: '同一個網站，三個會話，',
      t2: '誰也不會被踢下線。',
      caps: [
        'Admin 登入。Cookie 和令牌寫進自己的分區。',
        '新增會話。Reviewer 在同一個網址登入，Admin 的登入態原樣保留。',
        '再建一個。它乾乾淨淨地開啟，不帶走前面任何 Cookie。點一下就能在它們之間切換。'
      ]
    },
    iso: {
      eyebrow: '隔離',
      t1: '隔離，做在',
      t2: 'Chromium 分區這一層。',
      lead: '不靠注入腳本，也不套脆弱的標籤頁外殼。主程序給每個會話綁定獨立的持久化分區，Cookie、儲存、代理和 DevTools 在儲存層就分開了。標準 Chromium，不做指紋偽裝。',
      cols: [
        {
          name: 'Admin',
          state: '已登入',
          part: 'persist:sess-admin',
          rows: [
            ['Cookie 與登入態', '獨立的 SQLite 儲存'],
            ['Web 儲存', '獨立的 localStorage 與 IndexedDB'],
            ['網路', '直連，或獨立的 HTTP / SOCKS5 代理'],
            ['DevTools（F12）', '綁定當前會話']
          ]
        },
        {
          name: 'Reviewer',
          state: '已登入',
          part: 'persist:sess-reviewer',
          rows: [
            ['Cookie 與登入態', '與 Admin 零共享'],
            ['Web 儲存', '獨立的 localStorage 與 IndexedDB'],
            ['網路', '獨立的出口 IP'],
            ['DevTools（F12）', '綁定當前會話']
          ]
        },
        {
          name: '新增會話',
          state: '未登入',
          part: 'persist:sess-2',
          rows: [
            ['Cookie 與登入態', '全新乾淨，或從 Chrome 匯入'],
            ['Web 儲存', '重啟後恢復'],
            ['分欄', '最多 4 個窗格'],
            ['DevTools（F12）', '記住視窗大小和位置']
          ]
        }
      ]
    },
    feat: {
      eyebrow: '為測試而做',
      t1: '一次多角色測試',
      t2: '需要的，都在這裡。',
      rows: [
        {
          t: 'DevTools，跟著會話走。',
          p: '按 F12 為當前會話開啟 Elements、Console、Network 和 Application，按 Esc 關閉。',
          src: 'src/main/browser/devtools.ts'
        },
        {
          t: '分欄，1 到 4 個窗格。',
          p: '左右、上下或四宮格。標籤可以拖成獨立視窗，也可以合併回來。',
          src: 'src/main/browser/splitPicker.ts'
        },
        {
          t: '每個帳號一個代理。',
          p: '每個會話單獨配置帶認證的 HTTP 或 SOCKS5 代理，內建出口 IP 檢測。',
          src: 'src/main/browser/proxy.ts'
        },
        {
          t: '從 Chrome 匯入。',
          p: '從本機 Chrome 配置檔案匯入歷史、Cookie、localStorage 和 IndexedDB 快照。先預覽，再匯入。',
          src: 'src/main/browser/chromeImport/'
        },
        {
          t: '擴充功能、截圖、錄屏。',
          p: '裝一次，按會話隔離執行。用內建的截圖編輯器和錄屏留下證據。',
          src: 'src/main/browser/extensions/'
        },
        {
          t: '重啟不丟。',
          p: '會話、工作區、標籤頁和分欄佈局原子寫入，重新開啟時原樣恢復。',
          src: 'sessions.json · 原子寫入'
        }
      ]
    },
    demo: {
      eyebrow: '真實應用，真實截圖',
      t1: '在真實應用裡看一遍。',
      cap: '從真實桌面應用擷取：Admin 和 Reviewer 在並行會話裡同時登入同一個網站。',
      steps: [
        { t: '在會話 1 登入 Admin', p: '認證 Cookie 和 localStorage 寫進 persist:sess-1。' },
        { t: '新增會話 2，開啟同一個網址', p: '看到的是登入頁，沒有帶上 Admin 的任何資料。' },
        { t: '登入 Reviewer，按 F12', p: '隨時切換。F12 開啟綁定當前會話的 DevTools。' }
      ]
    },
    band: {
      t1: '完全本地。無需帳號。',
      t2: '零遙測。',
      p: '分區資料都在你的使用者資料目錄裡，不會離開你的電腦。應用不要求註冊，也不帶任何統計 SDK。'
    },
    dl: {
      eyebrow: '下載',
      t1: '免費。開源。',
      t2: '拿來就能用。',
      lead: '安裝檔全部來自 GitHub Releases，附 SHA-256 校驗。Linux 使用者可以從原始碼建置。',
      btn: '下載',
      viewBtn: '檢視檔案',
      notesTitle: '安裝前值得知道的',
      notes: [
        'macOS 安裝檔是 ad-hoc 簽章，未經 Apple 公證。首次開啟時 Gatekeeper 可能要求右鍵選擇「開啟」。應用程式內更新經 Sparkle 以 EdDSA 簽章。',
        'Windows 安裝檔目前沒有程式碼簽章，透過 electron-updater 更新。',
        `v${LATEST_VERSION} 暫無 Linux 預編譯檔。請使用 22.12 或更高版本的 Node.js 執行 npm run build:linux。`,
        '每個會話的代理憑證以明文 JSON 儲存在本機的 sessions.json 裡。'
      ],
      req: ['macOS 12 及以上（Apple Silicon 與 Intel）', 'Windows 10 / 11，64 位元', '從原始碼建置：Node.js >= 22.12']
    },
    cta: {
      t1: '別再為切換測試帳號',
      t2: '反覆清快取了。',
      p: '下載最新版本，或者讀一讀原始碼，在 GitHub 點亮 Star。',
      download: '取得最新版本',
      github: '去 GitHub 點亮 Star'
    },
    guidesPageHead: {
      eyebrow: '技術專題',
      t1a: '{n}篇專題，',
      t1b: '全部從原始碼寫起。',
      lead: '每篇都基於 Multi Session Browser 的真實機制——分區、代理、DevTools——發布在專案官網上。點開即讀，不需要註冊或安裝。',
      startT: '不知道從哪篇開始？',
      startP: '先讀〈什麼是多會話瀏覽器〉，再按你的場景挑。',
      startBtn: '從第一篇開始'
    },
    downloadPageHead: {
      eyebrow: '下載安裝',
      t1: '免費。開源。',
      t2: '拿來就能用。',
      lead: '安裝檔全部來自 GitHub Releases，附 SHA-256 校驗。Linux 使用者可以從原始碼建置。',
      verNote: '檢視更新日誌',
      allName: '全部版本與歷史安裝檔',
      allNote: 'GitHub Releases',
      allBtn: '開啟'
    },
    changelogPageHead: {
      eyebrow: '更新日誌',
      t1: '一個版本一個版本，說清楚。',
      lead: '每個版本都有如實的發布說明：改了什麼、修了什麼、為什麼。以下全部版本均同步自倉庫官方發布記錄，完整歷史也保存在 GitHub Releases。'
    },
    footNote: '基於 MIT 許可開源。這不是指紋瀏覽器：帳號隔離是為了測試和除錯。'
  }
}
