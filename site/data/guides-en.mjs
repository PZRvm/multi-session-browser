export const GUIDES_EN = [
  {
    slug: 'multi-session-browser',
    title: 'What Is a Multi-Session Browser?',
    seoTitle: 'What Is a Multi-Session Browser? Architecture & QA Guide',
    metaDescription:
      'Learn what a multi-session browser is, how Electron persistent partitions isolate cookies and storage per session, and how QA engineers test parallel accounts.',
    directAnswer:
      'A multi-session browser (多会话浏览器) is a desktop browser that gives each session its own isolated cookie jar, localStorage, IndexedDB, cache, and optional network proxy—allowing multiple accounts on the same website to stay signed in simultaneously inside one application.',
    heroSummary:
      'Instead of juggling incognito windows or opening separate browser binaries, Multi Session Browser binds every sidebar session to a dedicated Chromium storage partition (persist:sess-<id>) and pairs it with F12 session-bound DevTools.',
    screenshot: {
      file: 'reviewer-session.en-US.webp',
      alt: 'Multi Session Browser running Admin and Reviewer sessions in separate isolated partitions',
      caption: 'Admin and Reviewer stay signed in concurrently on the same test site inside one window.'
    },
    sections: [
      {
        heading: 'Why standard browsers break multi-account workflows',
        paragraphs: [
          'Standard browsers store cookies and web storage in one shared profile directory. Signing into Account B on the same domain overwrites the session cookie of Account A, immediately kicking Account A out or mixing state across tabs.',
          'Incognito mode only creates one temporary shared jar that evaporates when closed, while Chrome Profiles split every account into heavy separate OS windows.'
        ]
      },
      {
        heading: 'How Multi Session Browser solves this cleanly',
        paragraphs: [
          'Multi Session Browser (PZRvm/multi-session-browser) is an MIT-licensed Electron 45 desktop app. Its main process allocates a unique Chromium partition string per session via session.fromPartition("persist:sess-<id>"), ensuring zero storage overlap on disk.',
          'Each session supports multiple tabs, 1–4 pane split view, optional HTTP/SOCKS5 proxies, Chrome data import, and native F12 DevTools bound 1:1 to the active page.'
        ]
      }
    ],
    steps: [
      'Download and launch Multi Session Browser on macOS or Windows.',
      'Sign into your first account (for example, Admin) in Session 1.',
      'Click "+ New session" in the left sidebar and double-click to rename it (for example, Reviewer).',
      'Open the same URL in Session 2 and sign into the second account—both sessions stay online independently.',
      'Press F12 anytime to inspect Network, Cookies, and Application storage for the currently active session.'
    ],
    capabilities: [
      'Per-session Chromium partition isolation (persist:sess-<id>)',
      'Workspace grouping and drag-to-reorder session sidebar',
      'Automatic session, tab, and split-pane restoration across restarts',
      '100% local persistence with zero cloud dependency or telemetry'
    ],
    limitations: [
      'Not an anti-detect browser: does not spoof Canvas, WebGL, fonts, or hardware fingerprints.',
      'Prebuilt binaries target macOS (arm64/x64) and Windows (x64); Linux requires building from source.'
    ],
    sourceRefs: [
      { label: 'src/main/browser/registry.ts (partition allocation)', path: 'src/main/browser/registry.ts' },
      { label: 'src/main/store.ts (atomic sessions.json persistence)', path: 'src/main/store.ts' },
      { label: 'PRODUCT.md (product principles & scope)', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: 'Does a multi-session browser require separate browser installations?',
        a: 'No. Every session shares the same Chromium runtime inside one Electron application while keeping each session storage directory physically separate under Partitions/sess-<id>.'
      },
      {
        q: 'Who benefits most from Multi Session Browser?',
        a: 'QA engineers testing multi-role permissions, frontend developers debugging auth/WebSockets, and operators who need multiple accounts open cleanly on the same site.'
      }
    ],
    relatedSlugs: ['session-isolation', 'multi-account-browser', 'qa-testing-browser']
  },
  {
    slug: 'multi-account-browser',
    title: 'How to Log Into Multiple Accounts on the Same Website Simultaneously',
    seoTitle: 'Log Into Multiple Accounts on the Same Website Simultaneously',
    metaDescription:
      'Step-by-step guide to staying signed into multiple accounts on the same website at the same time without kicking accounts out or clearing cookies.',
    directAnswer:
      'To stay signed into multiple accounts on the same website simultaneously, run each login inside a separate storage partition rather than standard browser tabs. Multi Session Browser lets you open as many isolated sessions as needed in one sidebar and switch or split-view them without signing out.',
    heroSummary:
      'Whether you manage multiple SaaS tenants, test multiple user logins on one portal, or compare two dashboards side by side, each session holds its own independent authentication tokens.',
    screenshot: {
      file: 'session-switching.en-US.webp',
      alt: 'Switching between two signed-in accounts on the same site in Multi Session Browser',
      caption: 'Real recording showing Admin and Reviewer both logged into the same test site.'
    },
    sections: [
      {
        heading: 'Why opening a second tab signs out your first account',
        paragraphs: [
          'Websites identify your login via HTTP cookies (such as session_id or JWT cookies) and browser localStorage/IndexedDB. Standard tabs on the same origin read and write the exact same cookie jar.',
          'When you authenticate as a second user, the Set-Cookie header overwrites the first token. Multi Session Browser stops this at the Chromium partition layer.'
        ]
      },
      {
        heading: 'Importing an existing Chrome login into a session',
        paragraphs: [
          'If one of your accounts is already signed in inside Google Chrome, you can use the built-in Chrome Import flow (dry-run preview first) to copy cookies, localStorage, history, or IndexedDB snapshots from a chosen Chrome profile into a target session.'
        ]
      }
    ],
    steps: [
      'Open Multi Session Browser and create one session per account (e.g., Account A, Account B, Account C).',
      'Optionally clone an existing session or import cookies/localStorage from a local Chrome profile.',
      'Navigate to the same target URL in each session and sign in with distinct credentials.',
      'Use the sidebar to switch instantly—or tear a tab out into a detached window / split view to watch multiple accounts live.'
    ],
    capabilities: [
      'Unlimited local sessions with instant sidebar switching',
      'Clone session metadata and optional per-session HTTP/SOCKS5 proxies',
      'Chrome profile dry-run & selective import (history, cookies, localStorage, IndexedDB)',
      '1–4 pane split view within a session or detached multi-window layouts'
    ],
    limitations: [
      'If a website enforces strict IP-based or server-side single-session limits by user ID, assign per-session proxies; client-side cookie isolation cannot override server-side single-device kick rules for the same account.',
      'No browser fingerprint spoofing; platforms using aggressive Canvas/WebGL anti-bot checks will still see the same host hardware.'
    ],
    sourceRefs: [
      { label: 'src/main/sessions.ts (session lifecycle & clone)', path: 'src/main/sessions.ts' },
      { label: 'src/main/browser/chromeImport/ (Chrome profile import)', path: 'src/main/browser/chromeImport' }
    ],
    faq: [
      {
        q: 'Can I open the same site in two panes side by side?',
        a: 'Yes for pages within a session via 1–4 pane split view, and across different accounts you can tear any session tab into a detached independent window and arrange them side by side.'
      },
      {
        q: 'What happens if I import Chrome cookies into Session 1?',
        a: 'You see a dry-run preview first and explicitly choose how to resolve site conflicts (keep Chrome data vs. keep current session data). On macOS, Keychain authorization is requested to decrypt Chrome cookies.'
      }
    ],
    relatedSlugs: ['cookie-isolation', 'multi-session-browser', 'sessionbox-alternative']
  },
  {
    slug: 'session-isolation',
    title: 'How Browser Session Isolation Works',
    seoTitle: 'How Browser Session Isolation Works — Electron Partitions & WebContentsView',
    metaDescription:
      'Technical deep dive into Chromium partition isolation using Electron session.fromPartition, WebContentsView, per-session proxies, and atomic state persistence.',
    directAnswer:
      'Browser session isolation works by giving every session a separate Chromium storage partition (persist:sess-<id>) in the Electron main process, rather than patching document.cookie in JavaScript. Each partition maintains independent SQLite cookie stores, caches, service workers, and network proxy stacks.',
    heroSummary:
      'JavaScript-level tab isolation can leak through SharedWorkers, Service Workers, IndexedDB, or HttpOnly cookies. Native Chromium partitions isolate everything below the renderer layer.',
    screenshot: {
      file: 'admin-session.en-US.webp',
      alt: 'Admin session active in isolated Chromium partition persist:sess-1',
      caption: 'Each session row in the sidebar binds directly to a separate WebContentsView and partition.'
    },
    sections: [
      {
        heading: 'Why partition-level isolation beats JS cookie wrappers',
        paragraphs: [
          'Browser extensions that emulate multi-login by rewriting document.cookie cannot cleanly intercept HttpOnly cookies without fragile header mutation, and often share IndexedDB, BroadcastChannel, or Service Worker scopes across tabs.',
          'In Multi Session Browser, registry.ts maps each validated session ID to session.fromPartition("persist:sess-" + id). Chromium itself isolates the entire storage tree under <userData>/Partitions/sess-<id>.'
        ]
      },
      {
        heading: 'Process boundaries: Main, Preload, Renderer, and WebContentsView',
        paragraphs: [
          'The React 19 UI renders only the chrome (sidebar, workspace picker, tab strip, omnibox) and communicates through a strict contextBridge (src/preload/). Web pages never run inside the renderer DOM—they mount in main-process-managed WebContentsView instances.',
          'When you permanently delete a session, the main process closes views, retires extension sessions, clears registry references, and wipes the partition directory so no stale data lingers.'
        ]
      }
    ],
    steps: [
      'Main process validates session IDs and derives partition string persist:sess-<id>.',
      'TabManager lazily creates WebContentsView panes bound to that partition.',
      'SessionProxyEngine applies session-specific proxyRules (prioritizing manual proxy over extensions).',
      'store.mutateSnapshot atomically writes sessions, tabs, workspaces, and split trees to sessions.json.'
    ],
    capabilities: [
      'True Chromium partition isolation for HttpOnly cookies, Cache, IndexedDB, and Workers',
      'Strict renderer isolation (no Node/Electron access in UI or web pages)',
      'Clean session teardown and partition directory cleanup on deletion',
      'Resilient schema migration (v1 through v6) with downgrade protection'
    ],
    limitations: [
      'Session isolation separates storage and network proxy configuration, not OS hardware metrics or GPU/Canvas rendering.',
      'Extension runtime state is isolated per session partition, while installed extension packages are managed globally.'
    ],
    sourceRefs: [
      { label: 'src/main/browser/registry.ts', path: 'src/main/browser/registry.ts' },
      { label: 'src/main/browser/manager.ts', path: 'src/main/browser/manager.ts' },
      { label: 'book/guidelines/architecture.md', path: 'book/guidelines/architecture.md' }
    ],
    faq: [
      {
        q: 'Why does Multi Session Browser use WebContentsView instead of BrowserView or iframe?',
        a: 'BrowserView is deprecated in modern Electron, and iframes suffer from X-Frame-Options/CSP blocks and shared session jars. WebContentsView is Electron 45’s native multi-pane view primitive.'
      },
      {
        q: 'Can two sessions accidentally share a Service Worker?',
        a: 'No. Service Workers are scoped inside each Electron Session partition, so Session A’s Service Worker never intercepts requests from Session B.'
      }
    ],
    relatedSlugs: ['cookie-isolation', 'privacy-and-data-isolation', 'developer-testing']
  },
  {
    slug: 'cookie-isolation',
    title: 'How to Isolate Cookies, localStorage, and IndexedDB Across Accounts',
    seoTitle: 'Isolate Cookies, localStorage & IndexedDB Across Browser Accounts',
    metaDescription:
      'Prevent cross-account cookie overwrite and localStorage pollution during web testing by isolating HttpOnly cookies, tokens, and IndexedDB per session.',
    directAnswer:
      'To isolate cookies, localStorage, and IndexedDB across accounts reliably, every account must run inside a separate Chromium storage partition. Multi Session Browser automatically stores HttpOnly cookies, JWTs in localStorage, and IndexedDB databases in isolated per-session directories.',
    heroSummary:
      'Modern SPAs rarely rely on cookies alone—they mix HttpOnly refresh cookies, access tokens in localStorage, and offline state in IndexedDB. Partial isolation breaks apps; partition isolation handles all three.',
    screenshot: {
      file: 'signin-session.en-US.webp',
      alt: 'Second session showing clean login state with zero inherited cookies or localStorage',
      caption: 'Opening the exact same URL in Session 2 starts with an empty cookie jar and empty localStorage.'
    },
    sections: [
      {
        heading: 'Where modern auth state hides (and why clearing cookies isn’t enough)',
        paragraphs: [
          'Clearing only document.cookie leaves behind HttpOnly cookies, localStorage keys, sessionStorage flags, and IndexedDB auth caches (used heavily by Firebase, MSAL, and modern OAuth SDKs).',
          'Because Multi Session Browser assigns each session its own Partitions/sess-<id> root, Chromium stores Cookies SQLite files, Local Storage LevelDB, and IndexedDB directories completely separately.'
        ]
      },
      {
        heading: 'Inspecting each account’s storage with F12',
        paragraphs: [
          'Press F12 inside any session to open the Application tab of Chrome DevTools for that exact session. You can inspect, edit, or wipe Cookies and localStorage for Account B without touching Account A.'
        ]
      }
    ],
    steps: [
      'Create distinct sessions for each test identity.',
      'Open the target web app in Session 1 and authenticate.',
      'Press F12 → Application → Cookies / Local Storage to confirm tokens belong only to Session 1.',
      'Switch to Session 2 and load the same URL—Application storage is completely empty until you sign in as Account 2.'
    ],
    capabilities: [
      'Full isolation of HttpOnly & JS cookies, localStorage, sessionStorage, and IndexedDB',
      '1:1 session-bound DevTools Application panel via F12',
      'Chrome Profile import supporting Cookies, localStorage, and IndexedDB site snapshots',
      'Clean deletion of partition storage when a session is removed'
    ],
    limitations: [
      'Importing IndexedDB snapshots from Chrome checks schema compatibility and replaces site-level data atomically rather than merging individual keys.',
      'On Windows, Chrome App-Bound Encrypted cookie records are not supported during Chrome import (honestly skipped and counted).'
    ],
    sourceRefs: [
      { label: 'src/main/browser/chromeImport/ (cookie & IndexedDB import)', path: 'src/main/browser/chromeImport' },
      { label: 'src/main/browser/devtools.ts (F12 session DevTools)', path: 'src/main/browser/devtools.ts' }
    ],
    faq: [
      {
        q: 'Does clearing cache in one session affect my other sessions?',
        a: 'No. DevTools actions and site data changes inside Session A only affect Session A’s partition.'
      },
      {
        q: 'Are HttpOnly and SameSite cookies isolated too?',
        a: 'Yes. Because isolation operates at the Chromium network & cookie-store layer, HttpOnly, Secure, and SameSite attributes work identically to standard Chrome.'
      }
    ],
    relatedSlugs: ['session-isolation', 'multi-account-browser', 'developer-testing']
  },
  {
    slug: 'qa-testing-browser',
    title: 'Multi-Account QA Testing Workflow & Bug Evidence Capture',
    seoTitle: 'QA Testing Browser for Multi-Account Workflows & Bug Evidence',
    metaDescription:
      'How QA engineers use Multi Session Browser for exploratory testing, concurrent role checks, per-session proxy routing, and instant screenshot/recording evidence.',
    directAnswer:
      'QA engineers use Multi Session Browser to keep multiple test personas logged in inside a single workspace sidebar, inspect failing API requests per account with F12, and capture annotated screenshots or screen recordings directly to disk.',
    heroSummary:
      'Manual and exploratory QA shouldn’t require three different browsers and a folder full of incognito windows. Keep your entire test matrix organized in workspaces.',
    screenshot: {
      file: 'reviewer-session.en-US.webp',
      alt: 'QA workspace in Multi Session Browser showing organized test sessions and toolbar capture buttons',
      caption: 'Toolbar provides one-click Screenshot Editor, Screen Recorder, and F12 DevTools for every session.'
    },
    sections: [
      {
        heading: 'Organizing test matrices with Workspaces',
        paragraphs: [
          'Group sessions by project, sprint, or environment (for example, "Staging RBAC", "Prod Smoke", "Tenant B") using the top-left Workspace switcher with instant text filtering.',
          'Each session shows a two-line row: the session name and an editable account note (or live page title), making it easy to identify "Admin - tenant1" vs "Auditor - tenant2" at a glance.'
        ]
      },
      {
        heading: 'Built-in evidence capture & regional proxy checks',
        paragraphs: [
          'When a multi-user bug appears, trigger the built-in Screenshot button (copies PNG to clipboard and opens a quick Konva annotation editor) or Screen Recorder.',
          'For geo-routing or IP allowlist QA, configure an HTTP or SOCKS5 proxy per session and click the built-in exit-IP verifier before running your test case.'
        ]
      }
    ],
    steps: [
      'Create a Workspace for your test cycle (e.g., "Release 1.4 Regression").',
      'Create sessions for each test persona and add clear account notes.',
      'Assign per-session HTTP/SOCKS5 proxies if testing IP allowlists or regional endpoints.',
      'Run multi-account flows, press F12 to capture Network payloads, and use built-in screenshot/recording tools for Jira/GitHub bug tickets.'
    ],
    capabilities: [
      'Workspace filtering, drag-reordering, inline session notes, and cloning',
      'Built-in screenshot capture + annotation editor and screen recording',
      'Per-session HTTP/SOCKS5 proxy with auth and one-click exit-IP test',
      'Chrome extension compatibility (including SwitchyOmega & custom CRX tools)'
    ],
    limitations: [
      'Does not include a built-in test runner or record-and-replay scripting engine (use Playwright/Cypress for CI automation; use Multi Session Browser for manual/exploratory QA).',
      'Windows and macOS desktop releases only; Linux requires building from source.'
    ],
    sourceRefs: [
      { label: 'src/main/browser/capture.ts (screenshot & recording)', path: 'src/main/browser/capture.ts' },
      { label: 'src/main/browser/proxy.ts (per-session proxy & IP check)', path: 'src/main/browser/proxy.ts' },
      { label: 'PRODUCT.md (QA design principles)', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: 'Can I clone a pre-configured session for a second test case?',
        a: 'Yes. Session cloning duplicates the session setup cleanly (preserving proxy configuration), letting you spin up parallel test variants quickly.'
      },
      {
        q: 'Where are screenshots and recordings saved?',
        a: 'Screenshots copy to your clipboard with an optional download/edit toolbar popover, and recordings/exports save directly to local disk.'
      }
    ],
    relatedSlugs: ['multi-role-testing', 'developer-testing', 'browser-profile-management']
  },
  {
    slug: 'multi-role-testing',
    title: 'Test Admin, Reviewer, and User Roles Side by Side',
    seoTitle: 'Multi-Role RBAC Testing — Test Admin & User Roles Simultaneously',
    metaDescription:
      'Test role-based access control (RBAC), approval workflows, and live multi-user interactions simultaneously using isolated sessions, detached windows, and split view.',
    directAnswer:
      'To test Admin, Reviewer, and standard User roles simultaneously, open each role in its own isolated session in Multi Session Browser. You can switch roles in one click, tear out a session tab into a detached window for side-by-side comparison, or use 1–4 pane split view within a session.',
    heroSummary:
      'Permission bugs happen in the gap between roles: what an Admin revokes, what a Reviewer still sees cached, and what a standard User can still trigger via stale API calls.',
    screenshot: {
      file: 'session-switching.en-US.webp',
      alt: 'Admin and Reviewer sessions running concurrently on the same QA test site',
      caption: 'Switch between Admin and Reviewer without re-authenticating or losing open routes.'
    },
    sections: [
      {
        heading: 'Testing approval & revocation flows end to end',
        paragraphs: [
          'Keep Session 1 signed in as Admin, Session 2 as Reviewer, and Session 3 as Standard User. Trigger an action in Session 3, immediately inspect the queue in Session 2, and verify permission enforcement or audit logs in Session 1.',
          'Need to watch two windows side by side? Drag any session’s tab out into a detached window—it keeps its own partition and can be merged back into the main window anytime.'
        ]
      },
      {
        heading: 'Comparing multiple views inside one session with Split View',
        paragraphs: [
          'Introduced in v1.2.0 and refined in v1.3.1, in-session Split View lets you divide the browser canvas into 2, 3, or 4 panes (horizontal, vertical, or 2×2 quad) to monitor multiple dashboards, logs, and routes simultaneously under the same authenticated role.'
        ]
      }
    ],
    steps: [
      'Create three named sessions: Admin, Reviewer, and Member.',
      'Sign into the same application in each session with its respective role account.',
      'Optionally drag Reviewer’s tab out into a detached window to view Admin and Reviewer side by side.',
      'Within Admin’s session, click the Split View button to open Settings and Audit Log panes side by side.',
      'Use F12 on any role to verify 401/403 status codes and isolated token claims.'
    ],
    capabilities: [
      'Instant switching across role sessions with zero reload',
      'Detached independent windows that preserve session partition & F12 DevTools',
      'In-session 1–4 pane Split View with drag-to-split targets & resizable dividers',
      'In-page Chrome-style floating find bar (Ctrl/Cmd+F) scoped per pane'
    ],
    limitations: [
      'Split panes inside a single session share that session’s partition (ideal for viewing 2–4 pages as the same role); to view two different accounts side by side on screen at once, detach one session tab into an independent window.'
    ],
    sourceRefs: [
      { label: 'src/main/browser/splitPicker.ts (1–4 pane split view)', path: 'src/main/browser/splitPicker.ts' },
      { label: 'src/main/browser/windows.ts (detached windows)', path: 'src/main/browser/windows.ts' },
      { label: 'book/changelogs/2026-12/release-notes-v1.2.0.md', path: 'book/changelogs/2026-12/release-notes-v1.2.0.md' }
    ],
    faq: [
      {
        q: 'Can I view two DIFFERENT accounts side by side on screen at the same time?',
        a: 'Yes! Drag a tab from Session 2 out into an independent window and place it next to the main window running Session 1. Both windows stay bound to their own isolated partitions.'
      },
      {
        q: 'What happens to my split layout when I restart the app?',
        a: 'Split layouts (up to 4 panes, divider ratios clamped between 25% and 75%, and open tabs) are persisted per session and restored on restart.'
      }
    ],
    relatedSlugs: ['qa-testing-browser', 'multi-account-browser', 'developer-testing']
  },
  {
    slug: 'sessionbox-alternative',
    title: 'Multi Session Browser: A Free, Open-Source Alternative to SessionBox',
    seoTitle: 'Best Free Open-Source SessionBox Alternative (2026)',
    metaDescription:
      'Compare Multi Session Browser vs SessionBox (One): MIT open source, unlimited local sessions, no monthly subscription, Chromium partition isolation, and F12 DevTools.',
    directAnswer:
      'Multi Session Browser is a free, MIT-licensed open-source desktop alternative to SessionBox for software testers, developers, and multi-account users who want unlimited isolated Chromium sessions, local persistence, per-session proxies, and native F12 DevTools without a paid subscription.',
    heroSummary:
      'SessionBox popularized tab-level multi-login, but commercial tiers, session caps, and cloud-account friction push many QA engineers toward open-source local alternatives.',
    screenshot: {
      file: 'reviewer-session.en-US.webp',
      alt: 'Multi Session Browser desktop workspace as a free open-source alternative to SessionBox',
      caption: 'Native desktop Chromium shell with no account sign-in, no cloud sync fees, and no session limits.'
    },
    sections: [
      {
        heading: 'Where SessionBox and Multi Session Browser differ',
        paragraphs: [
          'SessionBox (One) offers a browser extension and commercial desktop wrapper with free-tier limits and paid plans roughly in the $12–$60+/month range depending on seats and API features.',
          'Multi Session Browser is 100% free and open source under the MIT License. It runs purely locally on macOS and Windows with no user account required, unlimited local sessions, and native Electron Chromium partitions.'
        ]
      },
      {
        heading: 'When to choose each tool',
        paragraphs: [
          'Choose Multi Session Browser if you want an auditable, local-first desktop QA browser with F12 session-bound DevTools, 1–4 pane split view, Chrome data import, and zero subscription cost.',
          'Choose commercial tools like GoLogin or Multilogin instead if your primary requirement is browser fingerprint spoofing (Canvas/WebGL/hardware masking) or cloud team profile sharing—Multi Session Browser intentionally does not spoof fingerprints.'
        ]
      }
    ],
    steps: [
      'Download Multi Session Browser from GitHub Releases (no account sign-up).',
      'Optionally import existing cookies and localStorage from your local Chrome profile.',
      'Create unlimited sessions in the sidebar and organize them into Workspaces.',
      'Configure optional per-session HTTP/SOCKS5 proxies and debug any session with F12.'
    ],
    capabilities: [
      'Unlimited isolated sessions with zero subscription or cloud account',
      'True Chromium partition storage isolation (Cookies, localStorage, IndexedDB)',
      'Per-session HTTP/SOCKS5 proxies + exit-IP check + Chrome extension support',
      '1–4 pane split view, detached windows, and built-in screenshot/recording tools'
    ],
    limitations: [
      'Desktop application (macOS & Windows) rather than an inline extension inside your existing Chrome window.',
      'No cloud sync across devices and no fingerprint/anti-detect spoofing.'
    ],
    sourceRefs: [
      { label: 'GitHub Repository (MIT License)', path: 'LICENSE' },
      { label: 'src/main/browser/registry.ts', path: 'src/main/browser/registry.ts' },
      { label: 'PRODUCT.md', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: 'Is Multi Session Browser really free with no session cap?',
        a: 'Yes. Everything runs locally on your computer under the MIT license—there are no paid tiers or session quotas.'
      },
      {
        q: 'Can it replace SessionBox for QA and frontend debugging?',
        a: 'Yes, and for QA teams it adds session-bound F12 DevTools, 1–4 pane split view, and local Chrome profile dry-run import.'
      }
    ],
    relatedSlugs: ['firefox-containers-alternative', 'multi-account-browser', 'privacy-and-data-isolation']
  },
  {
    slug: 'firefox-containers-alternative',
    title: 'A Chromium Desktop Alternative to Firefox Multi-Account Containers',
    seoTitle: 'Chromium Alternative to Firefox Multi-Account Containers',
    metaDescription:
      'Need Firefox Multi-Account Containers functionality on a Chromium engine? Discover Multi Session Browser with persistent partitions, workspaces, proxies, and F12 DevTools.',
    directAnswer:
      'Multi Session Browser brings Firefox Multi-Account Containers’ isolated-session workflow to a dedicated Chromium 140+ (Electron 45) desktop browser—adding workspace filtering, per-session HTTP/SOCKS5 proxies, 1–4 pane split view, and session-bound F12 DevTools.',
    heroSummary:
      'Firefox Multi-Account Containers is beloved for free open-source cookie isolation, but QA teams often have to verify apps in Chromium/Blink and need better multi-window/proxy/DevTools workflows.',
    screenshot: {
      file: 'admin-session.en-US.webp',
      alt: 'Multi Session Browser sidebar managing isolated Chromium sessions cleanly',
      caption: 'Dedicated sidebar & workspace model built on Chromium WebContentsView.'
    },
    sections: [
      {
        heading: 'Why QA engineers look beyond Firefox Containers',
        paragraphs: [
          'Most enterprise web applications target Chrome/Chromium as their primary browser matrix, making Blink rendering, Chromium DevTools, and Chrome extension testing essential during QA.',
          'In addition, Firefox Containers mix containers together inside one tab bar where it is easy to accidentally open a link in the wrong container, whereas Multi Session Browser groups tabs strictly inside the selected session.'
        ]
      },
      {
        heading: 'What Multi Session Browser adds on top of isolation',
        paragraphs: [
          'Beyond per-session cookies and storage, Multi Session Browser provides Workspaces (filter sessions by project), Chrome Profile import (bring existing Chrome cookies/localStorage right in), 1–4 pane split view, detached windows, and per-session proxy rules.'
        ]
      }
    ],
    steps: [
      'Install Multi Session Browser alongside Firefox or Chrome.',
      'Import an existing Chrome profile or start clean with one session per account.',
      'Group related accounts into Workspaces (for example, "Client A", "QA Staging").',
      'Test Chromium-specific rendering and press F12 for full Chrome DevTools per session.'
    ],
    capabilities: [
      'Chromium rendering engine (Electron 45) matching Chrome behavior',
      'Strict session-scoped tab bar (no accidental cross-container tab mixing)',
      'Per-session HTTP/SOCKS5 proxies with auth',
      'Chrome Web Store & CRX extension support'
    ],
    limitations: [
      'Like Firefox Multi-Account Containers, Multi Session Browser does not spoof browser fingerprints.',
      'Runs as its own desktop app rather than modifying your existing Google Chrome installation.'
    ],
    sourceRefs: [
      { label: 'package.json (Electron 45 / Chromium)', path: 'package.json' },
      { label: 'src/main/extensions/ (Chrome extension host)', path: 'src/main/extensions' }
    ],
    faq: [
      {
        q: 'Can I still use Chrome extensions inside isolated sessions?',
        a: 'Yes. Multi Session Browser uses electron-chrome-extensions and electron-chrome-web-store to install CRX or Chrome Web Store extensions globally and isolate their runtime per session.'
      },
      {
        q: 'Is it open source like Firefox Multi-Account Containers?',
        a: 'Yes, published under the MIT License on GitHub.'
      }
    ],
    relatedSlugs: ['sessionbox-alternative', 'browser-profile-management', 'qa-testing-browser']
  },
  {
    slug: 'browser-profile-management',
    title: 'Browser Profiles vs. Isolated Sessions & Workspaces',
    seoTitle: 'Browser Profile Manager vs Isolated Sessions & Workspaces',
    metaDescription:
      'Compare traditional Chrome multiple profiles against Multi Session Browser workspaces and persistent partitions for managing dozens of test environments.',
    directAnswer:
      'Traditional Chrome Profiles force every account into a separate OS window with duplicated toolbars and clunky switching. Multi Session Browser replaces sprawling profile windows with a single sidebar of persistent sessions organized into Workspaces—while still isolating storage like separate profiles.',
    heroSummary:
      'Once you juggle more than four test accounts, Chrome’s profile switcher turns your desktop into a maze of overlapping windows. Sessions + Workspaces keep the footprint calm and structured.',
    screenshot: {
      file: 'reviewer-session.en-US.webp',
      alt: 'Workspace selector and quiet session sidebar inside Multi Session Browser',
      caption: 'Top-left workspace selector filters your session list without losing background logins.'
    },
    sections: [
      {
        heading: 'Where Chrome Profiles fall short for active QA',
        paragraphs: [
          'Every Chrome Profile opens a full browser window with its own bookmarks bar, extension icons, and Dock/Taskbar entry. Switching between 8 roles means hunting through OS window switchers.',
          'Cleaning up temporary test profiles also requires navigating Chrome settings or deleting numbered Profile folders manually.'
        ]
      },
      {
        heading: 'Sessions, Workspaces, and Detached Windows together',
        paragraphs: [
          'Multi Session Browser keeps all sessions inside one focused sidebar with inline notes, drag reordering, and a filterable Workspace dropdown. When you do need two accounts visible side by side, tear a tab out into a detached window and merge it back when done.'
        ]
      }
    ],
    steps: [
      'Open the Workspace selector in the top-left sidebar to create project-based workspaces.',
      'Create or move sessions into each workspace (sessions stay isolated across workspaces).',
      'Use inline session renaming and notes to label environment + role clearly.',
      'Clone sessions to spin up fresh baselines or delete temporary test sessions in one step.'
    ],
    capabilities: [
      'Filterable Workspace switcher with keyboard navigation',
      'Session rename, clone, move-to-workspace, and drag-to-reorder',
      'Import existing Chrome Profiles cleanly into individual sessions',
      'Restart restoration of active workspace, selected session, tabs, and split panes'
    ],
    limitations: [
      'Workspaces are an organizational filter—sessions inside the same workspace remain strictly isolated from each other.',
      'Deleting a workspace asks natively whether to delete its sessions or move them to Ungrouped.'
    ],
    sourceRefs: [
      { label: 'src/main/workspacePickerWindow.ts', path: 'src/main/workspacePickerWindow.ts' },
      { label: 'src/main/sessions.ts', path: 'src/main/sessions.ts' }
    ],
    faq: [
      {
        q: 'Do sessions inside the same Workspace share cookies?',
        a: 'No! Workspaces only organize sessions visually. Every single session still has its own persist:sess-<id> storage partition.'
      },
      {
        q: 'Can I bring my existing Chrome profile data into a session?',
        a: 'Yes, via the Chrome Data Import workflow with dry-run preview.'
      }
    ],
    relatedSlugs: ['multi-session-browser', 'qa-testing-browser', 'privacy-and-data-isolation']
  },
  {
    slug: 'developer-testing',
    title: 'Frontend Development & Multi-User Debugging Practice',
    seoTitle: 'Frontend Dev & Multi-User Debugging with Session-Bound F12 DevTools',
    metaDescription:
      'Debug OAuth, CSRF, WebSockets, localStorage, and multi-tenant APIs across concurrent users with F12 session-bound DevTools and 1–4 pane split view.',
    directAnswer:
      'Frontend and full-stack developers use Multi Session Browser to test localhost and staging apps with multiple simultaneous user identities, inspect per-session Network/Application panels via F12, and keep separate DevTools window layouts per session.',
    heroSummary:
      'Debugging real-time collaboration, role-gated React routes, or OAuth token refresh races requires inspecting network and storage state for two users at the exact same moment.',
    screenshot: {
      file: 'admin-session.en-US.webp',
      alt: 'Multi Session Browser developer toolbar with F12 DevTools trigger on the right',
      caption: 'F12 (or the </> toolbar button) opens native Chromium DevTools bound strictly to the current session.'
    },
    sections: [
      {
        heading: '1:1 Session-Bound DevTools workflow',
        paragraphs: [
          'Press F12 to open DevTools for the current session pane and Esc to close it. If you undock DevTools into a floating window, Multi Session Browser remembers its bounds per session and automatically hides stale floating DevTools when you switch away—restoring them when you switch back (v1.3.2).',
          'Device emulation, Console, Network throttling, and Application storage panels work natively per session without affecting other sessions.'
        ]
      },
      {
        heading: 'Omnibox search, find-in-page, and React DevTools support',
        paragraphs: [
          'The omnibox includes inline history autocomplete per session and Tab-triggered engine selection. In-page find (floating Chrome-style card) scopes cleanly per split pane, and Chrome DevTools extensions like React Developer Tools can be installed via CRX or Web Store.'
        ]
      }
    ],
    steps: [
      'Point Session 1 and Session 2 to http://localhost:3000 (or your staging URL).',
      'Sign in as two distinct users or tenants.',
      'Press F12 in Session 1 to monitor Network/WebSocket frames and Application storage.',
      'Switch to Session 2 and press F12 to inspect the second user’s parallel state—no mixed console logs or cookies.'
    ],
    capabilities: [
      'F12 / Esc toggle for native Chromium DevTools bound to active webContents',
      'Per-session floating DevTools geometry memory and auto hide/show on switch',
      '1–4 pane split view for viewing app + API docs + admin view together',
      'Chrome Web Store & CRX extension loading (including developer extensions)'
    ],
    limitations: [
      'Built for interactive manual debugging rather than headless Playwright/Puppeteer test execution.',
      'Note: custom UA override & standalone network-log export were intentionally retired because native Chromium DevTools device emulation and Network panels already cover them per session.'
    ],
    sourceRefs: [
      { label: 'src/main/browser/devtools.ts', path: 'src/main/browser/devtools.ts' },
      { label: 'src/main/browser/devtoolsWindowState.ts', path: 'src/main/browser/devtoolsWindowState.ts' },
      { label: 'src/main/browser/findBarWindow.ts', path: 'src/main/browser/findBarWindow.ts' }
    ],
    faq: [
      {
        q: 'Can I use React Developer Tools or Redux DevTools?',
        a: 'Yes. Multi Session Browser supports installing Chrome extensions by Web Store ID, Web Store page button, or local CRX file.'
      },
      {
        q: 'Does DevTools stay attached if I drag a tab into an independent window?',
        a: 'Yes! Cross-window tab transfers move the live webContents and preserve its bound DevTools instance.'
      }
    ],
    relatedSlugs: ['session-isolation', 'multi-role-testing', 'cookie-isolation']
  },
  {
    slug: 'privacy-and-data-isolation',
    title: 'Local-First Data Storage, Privacy & Security Boundaries',
    seoTitle: 'Privacy & Local-First Data Storage in Multi Session Browser',
    metaDescription:
      'Transparent breakdown of how Multi Session Browser stores sessions, cookies, proxies, and history locally on disk—with zero telemetry and clear security boundaries.',
    directAnswer:
      'Multi Session Browser stores all session partitions, browsing history, workspaces, and settings locally on your machine with zero cloud sync, zero user accounts, and zero telemetry. Removing a session deletes its partition directory from disk.',
    heroSummary:
      'When handling internal staging credentials and test cookies, knowing exactly where data sits on disk—and what the security boundaries are—matters more than marketing slogans.',
    screenshot: {
      file: 'signin-session.en-US.webp',
      alt: 'Clean isolated session state with no cloud login or external sync',
      caption: 'Zero sign-up required: all state stays inside your local Electron userData directory.'
    },
    sections: [
      {
        heading: 'Exact local disk layout',
        paragraphs: [
          'Session metadata, workspaces, tab URLs, split layouts, and proxy configs are stored atomically in <userData>/sessions.json via src/main/store.ts and fs-utils.ts.',
          'Each session’s Chromium storage lives in <userData>/Partitions/sess-<id>, and per-session omnibox history lives under <userData>/history/.'
        ]
      },
      {
        heading: 'Transparent security & update disclosures',
        paragraphs: [
          'Per-session proxy credentials (username/password) are stored locally in plain JSON in sessions.json—this is explicitly documented in PRODUCT.md so security-conscious teams can make informed choices.',
          'Extension preloads are hardened and registered exclusively by the host main process (ADR-006), IPC senders are validated, and Sparkle updates on macOS verify signatures via EdDSA.'
        ]
      }
    ],
    steps: [
      'Open Settings → About to view the exact userData directory path on your machine.',
      'Delete individual sessions to clear their partition directories cleanly.',
      'Use Factory Reset (bottom-left of Settings) with native confirmation to wipe all app data back to a clean slate.'
    ],
    capabilities: [
      '100% local persistence with zero analytics, crash telemetry, or cloud sync',
      'Atomic file writes for sessions.json with schema migration & downgrade guard',
      'Clean session retirement & partition wipe on delete; one-click Factory Reset',
      'Host-hardened Chrome extension preloads and EdDSA-verified macOS updates'
    ],
    limitations: [
      'Per-session proxy credentials are saved in plaintext JSON inside local sessions.json (protect your OS user account via FileVault/BitLocker).',
      'Not an anti-detect privacy browser—does not mask hardware/network fingerprints against server-side tracking.'
    ],
    sourceRefs: [
      { label: 'src/main/store.ts & src/main/factoryReset.ts', path: 'src/main/factoryReset.ts' },
      { label: 'book/docs/decisions/ADR-006-host-owned-extension-preloads.md', path: 'book/docs/decisions/ADR-006-host-owned-extension-preloads.md' },
      { label: 'PRODUCT.md', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: 'Does Multi Session Browser phone home or send usage analytics?',
        a: 'No. Aside from checking GitHub Releases/appcast when checking for application updates (which can be disabled at build time), no usage telemetry or session data leaves your device.'
      },
      {
        q: 'How do I completely wipe all sessions and imported data?',
        a: 'Open Settings and click "Factory Reset…" at the bottom-left of the sidebar to delete sessions, partitions, and settings after native confirmation.'
      }
    ],
    relatedSlugs: ['session-isolation', 'cookie-isolation', 'browser-profile-management']
  },
  {
    slug: 'ecommerce-multi-account-browser',
    title: 'E-Commerce Multi-Account Browser for Store & Seller Workflows',
    seoTitle: 'E-Commerce Multi-Account Browser — Isolated Sessions, Not Anti-Detect',
    metaDescription:
      'Run multiple marketplace or store accounts side by side with fully isolated cookies and per-account proxies. Honest scope: session isolation only, no fingerprint spoofing.',
    directAnswer:
      'Yes — Multi Session Browser can run many e-commerce accounts side by side: every storefront login gets its own isolated cookies, localStorage, and optional per-account HTTP/SOCKS5 proxy, all inside one window. The honest boundary: it is session isolation only — it does not spoof Canvas, WebGL, fonts, or hardware fingerprints, so it is built for legitimate store management, order checking, and customer-service logins, not for evading platform anti-bot systems.',
    heroSummary:
      'Sellers, dropshippers, and agency operators who run several storefront or marketplace accounts can keep them all signed in at once — each account in its own Chromium partition with its own exit IP if needed.',
    screenshot: {
      file: 'reviewer-session.en-US.webp',
      alt: 'Multiple isolated store-account sessions running side by side in Multi Session Browser',
      caption: 'Each marketplace account lives in its own partition — logins never overwrite each other.'
    },
    sections: [
      {
        heading: 'What e-commerce multi-account work actually needs',
        paragraphs: [
          'Selling on multiple marketplaces (or running brand and regional stores) means constant context switching: store dashboards, seller centers, ad consoles, and customer-service inboxes, each with its own login. Standard tabs overwrite each other\'s cookies, so accounts kick each other out all day.',
          'Session isolation solves the real operational pain: every account stays signed in permanently, with 1–4 pane split view to watch a dashboard and its order queue at the same time, and per-session proxies to match each store to the right network exit.'
        ]
      },
      {
        heading: 'The honest boundary: isolation is not anti-detect',
        paragraphs: [
          'Multi Session Browser runs standard Chromium and never modifies fingerprints. Platforms that only use cookies to identify a device will see clean, separate logins. Platforms with aggressive Canvas/WebGL/device anti-bot scoring will still see the same host hardware behind every account.',
          'If your workflow requires fingerprint spoofing, that is a different product category (anti-detect browsers), and Multi Session Browser is not it — by design. Use it for legitimate operations where you control the accounts.'
        ]
      }
    ],
    steps: [
      'Create one session per store account and rename it after the store or region (double-click the sidebar entry).',
      'If an account needs its own network identity, assign that session its own HTTP/SOCKS5 proxy and run the built-in exit-IP check.',
      'Sign in to each store account in its own session; logins persist across restarts.',
      'Use split view or detach tabs into windows to monitor dashboard, orders, and customer-service inboxes at the same time.',
      'Import an existing Chrome login into a session first if your seller accounts already live in a desktop Chrome profile.'
    ],
    capabilities: [
      'Unlimited isolated sessions for storefront, seller-center, and ad-console logins',
      'Per-session HTTP/SOCKS5 proxy with authentication and one-click exit-IP verification',
      '1–4 pane split view and detached windows for parallel store monitoring',
      'Logins, tabs, and layouts restored after restart; 100% local, zero telemetry'
    ],
    limitations: [
      'Not an anti-detect browser: no Canvas, WebGL, font, or hardware fingerprint spoofing. Platforms with aggressive device scoring will see identical hardware across accounts.',
      'Assign per-session proxies when a platform enforces IP-based device rules; cookie isolation alone cannot change your exit IP.',
      'Only use accounts you are authorized to operate; session isolation is for legitimate operations, not for evading platform anti-abuse systems.'
    ],
    sourceRefs: [
      { label: 'src/main/browser/proxy.ts (per-session proxy)', path: 'src/main/browser/proxy.ts' },
      { label: 'src/main/browser/registry.ts (partition allocation)', path: 'src/main/browser/registry.ts' },
      { label: 'PRODUCT.md (product principles & scope)', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: 'Can I run multiple seller accounts on the same marketplace safely?',
        a: 'Technically yes — each account gets a fully separate cookie jar and an optional dedicated proxy. Whether a marketplace permits multiple seller accounts is governed by that platform\'s own policies; Multi Session Browser does not help you circumvent them.'
      },
      {
        q: 'Will the marketplace detect that my accounts share one computer?',
        a: 'If it scores browser fingerprints, yes — all sessions run the same Chromium on the same hardware. Multi Session Browser is not an anti-detect browser and intentionally does not hide that.'
      }
    ],
    relatedSlugs: ['multi-account-browser', 'sessionbox-alternative', 'privacy-and-data-isolation']
  },
  {
    slug: 'switch-accounts-without-logging-out',
    title: 'Test Multiple Roles on One Site Without Logging Out: 4 Approaches Compared',
    seoTitle: 'How to Test Multiple Roles on One Site Without Logging Out — 4 Approaches Compared',
    metaDescription:
      'Compare four ways to test Admin, Reviewer, and Customer roles on one site without logging out — browser profiles/containers, session-switching extensions, dedicated multi-session browsers, and automation/backend impersonation — by isolation depth, persistence, DevTools, and cost.',
    directAnswer:
      'To test multiple roles on one site without logging each account out, there are four practical routes: native browser profiles/containers (Chrome Profiles, Firefox Containers), session-switching extensions, dedicated multi-session browsers, and automation or backend impersonation. The first three keep several accounts online at once: browser profiles are free but give every account its own OS window and turn into window chaos as roles grow, Firefox containers are bound to the Firefox engine, and most extensions only swap cookies while missing tokens stored in localStorage/IndexedDB. A dedicated multi-session browser such as the open-source Multi Session Browser gives each session a disk-level Chromium partition with F12 DevTools bound 1:1 to it, while Playwright and backend impersonation fit regression suites and teams that can change server code.',
    heroSummary:
      'Each route has a boundary: the free options get clumsy at scale (window sprawl, engine lock-in), and the handy ones often isolate shallowly (cookie-only swaps). One table lines up parallel sign-in, isolation depth, persistence, DevTools, and cost — then each section says when to pick which.',
    screenshot: {
      file: 'session-switching.en-US.webp',
      alt: 'Admin and Reviewer sessions kept signed in side by side on the same test site',
      caption: 'Role sessions stay signed in for the long run; switching is one sidebar click with no logout.'
    },
    sections: [
      {
        heading: 'The four routes at a glance',
        paragraphs: [
          'The table lines up all four routes on parallel sign-in, isolation depth, persistence, DevTools, and cost. The dedicated multi-session browser row states what this project actually ships (MIT-licensed and free).'
        ],
        table: {
          headers: ['Route', 'Parallel sign-in', 'Isolation level', 'Persistence', 'DevTools', 'Cost'],
          rows: [
            [
              'Native browser: Chrome/Edge Profiles, Firefox Containers, incognito',
              'Profiles can coexist; incognito is temporary',
              'Profile- or container-level cookie isolation (Firefox containers bound to Firefox)',
              'Profiles persist; incognito wipes on close',
              'Opened manually per window, no session binding',
              'Free (built in)'
            ],
            [
              'Session-switching extensions: SessionBox, Multisession, cookie-snapshot tools',
              'Some coexist in one window; others replace the current tab',
              'Mostly JS-layer cookie swaps; localStorage/IndexedDB often missed',
              'Depends on the extension; some sync via cloud',
              'Host browser DevTools only, no per-account view',
              'Freemium + subscription (SessionBox One from about $12–60+/mo)'
            ],
            [
              'Dedicated multi-session browser: Multi Session Browser',
              'Unlimited sessions, one sidebar click to switch',
              'Chromium persist:sess-<id> partitions: cookies/localStorage/sessionStorage/IndexedDB/cache separated on disk',
              'Logins and layouts fully restored after restart',
              'F12 bound 1:1 to the active session',
              'Free · MIT open source'
            ],
            [
              'Automation and backend: Playwright/Cypress contexts, backend Impersonate',
              'Scripted contexts run in parallel',
              'Browser context level or server-side session level',
              'In-memory by default; disk needs extra setup',
              'No regular F12; use Playwright Inspector/trace',
              'Free and open source; backend route needs dev time'
            ]
          ]
        }
      },
      {
        heading: 'Route 1: native browser profiles and containers — what works and what does not',
        paragraphs: [
          'What works: Chrome/Edge Profiles give each role a separate user-data directory, so cookies and localStorage are naturally split and logins persist — completely free. Firefox Multi-Account Containers isolate several cookie jars in one window via colored tabs, which is pleasant for side-by-side checks.',
          'What does not: every Chrome Profile is a full separate OS window, so a five-role matrix buries you in window switching; Firefox containers are bound to the Firefox engine and cannot help when the product must be verified as Chromium/Chrome; incognito windows only fit throwaway roles and wipe on close.'
        ]
      },
      {
        heading: 'Route 2: session-switching extensions — what works and what does not',
        paragraphs: [
          'What works: SessionBox, Multisession, and Account Switcher keep multiple saved sessions inside one window with one-click switching; cookie-snapshot tools such as CookieVault save and restore cookies. Onboarding is fast and you never leave your usual browser.',
          'What does not: most extensions work at the JS layer and mainly swap cookies, while modern single-page apps keep access tokens in localStorage, sessionStorage, or IndexedDB — swap only the cookie and the page still renders the old identity or mixes data. Manifest V3 limits have also weakened older extensions. Commercial options (such as SessionBox One) gate features behind subscriptions; DevTools remain the single host-browser instance, with no per-account storage or network view.'
        ]
      },
      {
        heading: 'Route 3: dedicated multi-session browsers — what works and what does not',
        paragraphs: [
          'What works: Ghost Browser, uTools Shadow Browser, and Multi Session Browser make multi-session the product itself. The open-source Multi Session Browser (MIT, free, fully local) targets software testing: every session gets a Chromium persistent partition (persist:sess-<id>) so cookies, localStorage, sessionStorage, IndexedDB, and cache are separated on disk and survive restarts; F12 opens DevTools bound 1:1 to the active session; 1–4 pane split view, session cloning, workspace grouping, per-session HTTP/SOCKS5 proxies (credentials stored locally in plain JSON), Chrome data import, and per-session extension isolation are built in.',
          'What does not: anti-detect browsers (AdsPower, Multilogin) isolate strongly and support proxies but are priced as fingerprint-spoofing tools — overkill for ordinary permission testing, and this project deliberately does no fingerprint spoofing. The boundaries of Multi Session Browser itself: the macOS build is ad-hoc signed without notarization, the Windows installer is unsigned, there is no official Linux package (build from source), and there is no automation API for scripted replay.'
        ]
      },
      {
        heading: 'Route 4: automation and backend impersonation — what works and what does not',
        paragraphs: [
          'What works: Playwright/Cypress give each role an isolated browser context, the standard approach for automated regression; a backend Impersonate (sign in as user) capability is the most efficient route inside a company — testers act as the target role directly, with no reliance on browser isolation.',
          'What does not: Playwright is an automation framework, not an everyday browsing tool — no regular F12 and a poor fit for manual exploratory testing; backend Impersonate needs development time, and it is simply unavailable when testing third-party sites or doing acceptance work.'
        ]
      },
      {
        heading: 'When to pick Multi Session Browser',
        paragraphs: [
          'Your work is manual multi-role testing or frontend debugging: role matrices must stay signed in for days, you need per-session network and storage inspection, you compare role screens side by side, and you want a free, open-source, fully local tool. It does not replace automation frameworks — it removes the logout-login churn from manual testing.'
        ],
        links: [
          { label: 'Multi-role testing side by side (split view and detached windows)', slug: 'multi-role-testing' },
          { label: 'How session isolation works (persist:sess-<id> partitions)', slug: 'session-isolation' },
          { label: 'Isolate cookies, localStorage, and IndexedDB', slug: 'cookie-isolation' },
          { label: 'Log into multiple accounts on one site', slug: 'multi-account-browser' }
        ]
      },
      {
        heading: 'When to pick something else',
        paragraphs: [
          'Automated regression first → Playwright contexts; you can change backend code → ask for Impersonate and be done with it; verification only in Firefox → Multi-Account Containers; a quick glance at another role → an incognito window is enough; you need to spoof browser fingerprints to evade platform risk control → that is the anti-detect category, which this project deliberately does not do — and respect the target platform rules.'
        ]
      }
    ],
    steps: [
      'Create one session per role and rename sidebar entries to Admin, Reviewer, Customer, and so on.',
      'Open the same test URL in each session and sign in separately; import existing Chrome logins first if you have them.',
      'For side-by-side checks, split a session into 1–4 panes or drag another session tab out as a detached window.',
      'Press F12 to open the active session DevTools and verify API permissions and storage isolation in Network and Application.',
      'Close the app when done: logins, tabs, and split layouts restore on the next launch with no re-login.'
    ],
    capabilities: [
      'One isolated session per role: Chromium persist:sess-<id> partitions separate cookies, localStorage, sessionStorage, IndexedDB, and cache on disk',
      'F12 DevTools bound 1:1 to the active session for per-account Network and Application inspection',
      '1–4 pane split view and detached windows to compare role screens side by side',
      'Workspace grouping, session cloning, per-session HTTP/SOCKS5 proxies (credentials in plain local JSON), and Chrome data import'
    ],
    limitations: [
      'Built for manual exploratory testing and frontend debugging: no automation API or script replay — pair with Playwright or similar for CI regression.',
      'No fingerprint spoofing or anti-detect; the macOS build is ad-hoc signed without notarization, the Windows installer is unsigned, and there is no official Linux package (build from source).'
    ],
    sourceRefs: [
      { label: 'src/main/browser/registry.ts (single source of session partition allocation)', path: 'src/main/browser/registry.ts' },
      { label: 'src/main/browser/devtools.ts (session-bound DevTools)', path: 'src/main/browser/devtools.ts' },
      { label: 'PRODUCT.md (product facts and boundaries)', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: 'Why does the page still show the old identity after a cookie-swapping extension switches accounts?',
        a: 'Single-page apps commonly keep access tokens in localStorage, sessionStorage, or IndexedDB. An extension that only swaps cookies leaves those keys untouched, so the frontend initializes with the old identity again. A complete switch needs the whole storage class isolated — separate partitions or browser contexts.'
      },
      {
        q: 'I already use Playwright contexts — do I still need a multi-session browser?',
        a: 'They complement each other. Playwright contexts fit scriptable regression suites; manual exploratory testing, cross-role interaction debugging, and per-session evidence capture are faster in a desktop multi-session browser. Many teams use both.'
      }
    ],
    relatedSlugs: ['multi-role-testing', 'multi-account-browser', 'sessionbox-alternative']
  }
]
