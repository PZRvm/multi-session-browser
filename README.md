<a id="readme-top"></a>

<div align="center">

<img src="resources/logo-readme.png" width="180" alt="Multi Session Browser logo" />

# Multi Session Browser

**Every account in its own world · Chrome-grade browsing · <kbd>F12</kbd> straight to session-bound DevTools**

An open-source, local-first desktop multi-session browser (`multi-session-browser` / 多会话浏览器) for QA engineers and web developers. Test Admin, Reviewer, and Customer accounts on the same site simultaneously—each session isolates its own cookies, localStorage, IndexedDB, cache, and proxy.

[Official Website](https://pzrvm.github.io/multi-session-browser/) · [Technical Guides](https://pzrvm.github.io/multi-session-browser/guides/) · [Download v1.3.13](https://github.com/PZRvm/multi-session-browser/releases/latest) · [Changelog](https://pzrvm.github.io/multi-session-browser/changelog/)

![platform](.github/assets/badges/platform.svg)
![Electron](.github/assets/badges/electron.svg)
![React](.github/assets/badges/react.svg)
![TypeScript](.github/assets/badges/typescript.svg)
![Ant Design](.github/assets/badges/ant-design.svg)
![Zustand](.github/assets/badges/zustand.svg)
[![License: MIT](.github/assets/badges/license.svg)](./LICENSE)

[简体中文](README.zh-CN.md) ｜ [繁體中文](README.zh-TW.md) ｜ **English**

</div>

---

## Demo

Sign in as Admin and Reviewer on the same test site. Switch sessions in the sidebar and each account stays signed in independently.

![Switching between two isolated sessions that keep Admin and Reviewer signed in independently](.github/assets/session-switching.en-US.gif)

## Direct Downloads (v1.3.13)

| Platform | Architecture & Format | Direct Download | Notes |
| :--- | :--- | :--- | :--- |
| **macOS (Apple Silicon)** | arm64 `.dmg` | [multi-session-browser-1.3.13-mac-arm64.dmg](https://github.com/PZRvm/multi-session-browser/releases/download/v1.3.13/multi-session-browser-1.3.13-mac-arm64.dmg) | Ad-hoc signed; Sparkle EdDSA updates |
| **macOS (Intel)** | x64 `.dmg` | [multi-session-browser-1.3.13-mac-x64.dmg](https://github.com/PZRvm/multi-session-browser/releases/download/v1.3.13/multi-session-browser-1.3.13-mac-x64.dmg) | Ad-hoc signed; Sparkle EdDSA updates |
| **Windows** | x64 NSIS `.exe` | [multi-session-browser-1.3.13-win-x64-setup.exe](https://github.com/PZRvm/multi-session-browser/releases/download/v1.3.13/multi-session-browser-1.3.13-win-x64-setup.exe) | Unsigned installer; `electron-updater` |
| **Checksums** | SHA-256 | [SHA256SUMS.txt](https://github.com/PZRvm/multi-session-browser/releases/download/v1.3.13/SHA256SUMS.txt) | Verify download integrity |

> **Linux users**: Prebuilt Linux installers are not included in v1.3.13; run `npm run build:linux` from source with Node.js >= 22.12.
> **macOS Gatekeeper note**: Builds are ad-hoc signed without Apple notarization, so first launch may require right-click Open or System Settings approval.

## Why you need it

A typical day of multi-role testing: sign in to account A, and account B gets kicked out. Standard tabs share cookies and `localStorage`, incognito windows wipe state on close, and multiple Chrome Profiles sprawl across separate OS windows.

**Multi Session Browser gives every session its own fully isolated persistent Chromium partition** (`persist:sess-<id>`) — accounts stay online side by side without interference, <kbd>F12</kbd> opens DevTools bound 1:1 to the active session, and workspaces, tabs, and split layouts restore across restarts.

| Approach | Parallel Accounts | Isolation Mechanism | Debugging | Fingerprint Spoofing | Cost & License |
| :--- | :---: | :--- | :--- | :--- | :--- |
| Plain browser windows | Sign each other out | Shared cookie jar | Window-level only | No | Free (built-in) |
| Incognito windows | Temporary | Lost on close | Window-level only | No | Free (built-in) |
| Chrome Multiple Profiles | Separate OS windows | Per-profile window | Open DevTools manually per window | No | Free (built-in) |
| Firefox Multi-Account Containers | Supported (Firefox) | Per-container cookie jar | Standard Firefox DevTools | No | Free · Open Source |
| SessionBox (One) | Supported | Extension / desktop containers | Host browser DevTools | Basic / limited | Freemium (~$12–$60+/mo) |
| GoLogin / Multilogin | Supported | Custom anti-detect cores | Standard / API | Yes (Canvas/WebGL/HW) | Commercial (~$9–$200+/mo) |
| **Multi Session Browser** | **Unlimited local** | **Chromium `persist:sess-<id>` + Split View** | **<kbd>F12</kbd> bound 1:1 to active session** | **No (standard Chromium)** | **100% Free · MIT** |

> **Honest Scope**: Multi Session Browser is built for **QA testing, multi-role verification, and frontend debugging**. It is **NOT** an anti-detect or fingerprint-spoofing browser and does not alter Canvas, WebGL, or hardware fingerprints.

<p align="right"><a href="#readme-top">Back to top</a></p>

## Features

| Feature | What it does |
| :--- | :--- |
| **100% session isolation** | Separate cookies, `localStorage`, `sessionStorage`, `IndexedDB`, cache, and logins per session — accounts online together, never kicking each other out |
| **Session-bound DevTools** | <kbd>F12</kbd> to open, <kbd>Esc</kbd> to close; Elements / Console / Network / Application map 1:1 to the active session; floating DevTools remember bounds and auto-hide when switching away |
| **1–4 pane Split View** | Divide any session horizontally, vertically, or into a 2×2 quad grid; drag tabs into pane drop zones or tear tabs out into detached windows and merge back |
| **Chrome-native browsing** | Back / forward / reload / stop / omnibox inline history autocomplete with 9 search engines / Chrome-style floating find bar |
| **Sessions & workspaces** | Create / delete / inline rename / clone / drag-reorder; filterable workspace switcher keeps large test matrices calm |
| **Per-session proxy** | HTTP / SOCKS5 proxy per session with username/password auth and one-click exit-IP check (note: credentials stored locally in plain JSON) |
| **Chrome data import** | Detect local Chrome profiles, preview with dry-run, then import history, cookies, `localStorage`, and `IndexedDB` snapshots |
| **Screenshot & recording** | Quick screenshot with built-in Konva annotation editor, plus screen recording — saved straight to disk |
| **Chrome extensions** | Install by Web Store page/ID or local CRX, run isolated per session; manual per-session proxy takes priority over proxy extensions |
| **In-app updates** | Download progress, localized native release notes, and restart confirmation; Sparkle + EdDSA on macOS, `electron-updater` on Windows |
| **Appearance & languages** | System / light / dark modes (macOS translucent spatial UI); 简体中文 / 繁體中文 / English |
| **Local-first persistence** | Zero user accounts, zero cloud sync, zero telemetry; sessions, workspaces, pages, and split layouts restore on restart |

<p align="right"><a href="#readme-top">Back to top</a></p>

## Real-World Use Cases

- **RBAC & Approval Workflow QA**: Keep Admin, Reviewer, and Standard User signed into the same staging portal—submit a request in Session 3, approve in Session 2, and audit logs in Session 1 without logging out.
- **Multi-User Frontend & API Debugging**: Debug OAuth, CSRF, WebSockets, and multi-tenant APIs against `localhost` with separate <kbd>F12</kbd> Network/Application panels per session.
- **Side-by-Side Comparison**: Tear a second session's tab into a detached window or divide a session into 2–4 split panes to watch real-time updates across views.

## Technical Guides (Website)

- [What Is a Multi-Session Browser?](https://pzrvm.github.io/multi-session-browser/multi-session-browser/)
- [How to Log Into Multiple Accounts on the Same Website](https://pzrvm.github.io/multi-session-browser/multi-account-browser/)
- [How Browser Session Isolation Works (`persist:sess-<id>`)](https://pzrvm.github.io/multi-session-browser/session-isolation/)
- [Isolate Cookies, localStorage, and IndexedDB](https://pzrvm.github.io/multi-session-browser/cookie-isolation/)
- [Multi-Account QA Testing Workflow](https://pzrvm.github.io/multi-session-browser/qa-testing-browser/)
- [Test Admin, Reviewer, and User Roles Side by Side](https://pzrvm.github.io/multi-session-browser/multi-role-testing/)
- [Free, Open-Source SessionBox Alternative](https://pzrvm.github.io/multi-session-browser/sessionbox-alternative/)
- [Chromium Alternative to Firefox Multi-Account Containers](https://pzrvm.github.io/multi-session-browser/firefox-containers-alternative/)
- [Local-First Privacy & Data Storage Boundaries](https://pzrvm.github.io/multi-session-browser/privacy-and-data-isolation/)
[E-Commerce Multi-Account Browser — Session Isolation, Not Anti-Detect](https://pzrvm.github.io/multi-session-browser/ecommerce-multi-account-browser/)

## Shortcuts

| Keys | Action |
| :--- | :--- |
| <kbd>F12</kbd> | Open DevTools of the current session |
| <kbd>Esc</kbd> | Close DevTools |
| <kbd>⌘</kbd> + <kbd>,</kbd> | Open settings (macOS; also via the gear icon in the sidebar) |

## Quick Start

Download the macOS (Apple Silicon / Intel) or Windows x64 installer from [GitHub Releases](https://github.com/PZRvm/multi-session-browser/releases/latest), or run from source:

```bash
git clone https://github.com/PZRvm/multi-session-browser.git
cd multi-session-browser
npm install   # Node.js >=22.12; npm only
npm run dev
```

<details>
<summary><b>Building and packaging from source</b></summary>

```bash
npm run build         # Type-check and compile to out/ with electron-vite
npm run build:win     # Windows x64 NSIS installer
npm run build:mac     # macOS DMG and ZIP
npm run build:linux   # Linux
npm run build:unpack  # unpacked build, for quick packaging checks
```

`electron-release-kit` drives `electron-builder` to package the compiled app into `dist/`. Packaging on macOS requires `clang` and the public key `SPARKLE_PUBLIC_ED_KEY`; packaging compiles and embeds the native Sparkle bridge. See the [release guide](./.github/RELEASING.md).

</details>

<details>
<summary><b>Architecture</b></summary>

```text
src/
├── main/        # Main process: windows, IPC, session & partition management, DevTools, import orchestration
├── preload/     # contextBridge: the renderer's single channel, window.api
├── renderer/    # UI layer: React 19 + antd 6 + zustand
└── shared/      # i18n dictionaries, theme tokens, cross-process contracts
```

Isolation is built on Electron's native `session.fromPartition('persist:sess-<id>')` in `src/main/browser/registry.ts`: each session gets a persistent partition under `<userData>/Partitions/sess-<id>`, so cookies, cache, and logins are physically separated. Web pages mount in `WebContentsView` instances, and DevTools bind 1:1 to each session's `webContents`.

</details>

## FAQ

<details>
<summary><b>How do I switch between test roles without logging out? What are the options?</b></summary>
There are four practical routes: native browser profiles/containers, session-switching extensions, dedicated multi-session browsers, and automation or backend impersonation. Profiles are free but give each account its own window, and most extensions only swap cookies while missing tokens stored in <code>localStorage</code>/<code>IndexedDB</code>. For the full comparison and when to pick which, see the guide: <a href="https://pzrvm.github.io/multi-session-browser/switch-accounts-without-logging-out/">Test Multiple Roles on One Site Without Logging Out: 4 Approaches Compared</a>.
</details>

<details>
<summary><b>Is Multi Session Browser an anti-detect / fingerprint browser?</b></summary>
No. It isolates cookies, storage, and optional per-session proxies for QA testing and development, and intentionally leaves browser/hardware fingerprints unmodified.
</details>

<details>
<summary><b>Can I use it to manage multiple e-commerce or seller accounts?</b></summary>
Yes — fully isolated cookies plus an optional dedicated proxy per account, side by side in one window. It is session isolation, not anti-detect: no fingerprint spoofing, and marketplace multi-account rules follow each platform's own policies.
</details>

<details>
<summary><b>Are logins saved when I close and reopen the browser?</b></summary>
Yes. Each session writes to a persistent Chromium partition, and workspaces, open tabs, and split-pane layouts are restored automatically on restart.
</details>

<details>
<summary><b>Where is my data stored? Is anything synced to the cloud?</b></summary>
Everything stays 100% locally inside Electron's <code>userData</code> folder (<code>Partitions/sess-&lt;id&gt;</code> and <code>sessions.json</code>). There are no user accounts, cloud sync servers, or usage telemetry.
</details>

## Tech Stack

| Layer | Stack |
| :--- | :--- |
| App shell | Electron 45 (Chromium `WebContentsView`) |
| Build and packaging | electron-vite 5 · electron-builder · electron-release-kit |
| UI | React 19 · Ant Design 6 · Zustand 5 |
| Language | TypeScript 5.9 |

## More Docs

- [Official Website](https://pzrvm.github.io/multi-session-browser/) · [llms.txt](https://pzrvm.github.io/multi-session-browser/llms.txt)
- [简体中文 README](README.zh-CN.md) — [方案对比](README.zh-CN.md#方案对比) (comparison table) · [常见问题](README.zh-CN.md#常见问题) (FAQ direct answers)
- [book/README.md](./book/README.md) — BoCode workflow, plans, and knowledge base
- [PRODUCT.md](./PRODUCT.md) — product facts and design principles
- [AGENTS.md](./AGENTS.md) — code conventions and contribution notes
- [third_party/README.md](./third_party/README.md) — origins, copyrights, and licenses

## Contributing

Make sure `npm run typecheck` and `npm run lint` pass before committing; commit messages follow the Clean Commit spec in [AGENTS.md](./AGENTS.md). Merge development changes into `dev` for verification, then release through a confirmed `dev → main` PR.

<br />

<div align="center">

**Did Multi Session Browser save you from logging in all over again? A star means a lot!**

[Back to top](#readme-top)

</div>
