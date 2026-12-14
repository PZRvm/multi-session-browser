<a id="readme-top"></a>

<div align="center">

<img src="resources/logo-readme.png" width="200" alt="Multi Session Browser logo" />

# Multi Session Browser

**Every account in its own world · Chrome-grade browsing · <kbd>F12</kbd> straight to session-bound DevTools**

A desktop multi-account browser for QA engineers. Test the same site as an admin and a reviewer at the same time. Each session keeps its cookies and local storage separate.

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

Sign in as Admin and Reviewer on the same test site. Switch sessions in the sidebar and each account stays signed in.

![Switching between two isolated sessions that keep Admin and Reviewer signed in independently](.github/assets/session-switching.en-US.gif)

## Why you need it

A typical day of multi-role testing: sign in to account A, and account B gets kicked out. Every window shares the same cookies and localStorage, data bleeds across accounts, and the only workaround is clearing caches, stacking incognito windows, or installing several browsers.

**Multi Session Browser gives every session its own fully isolated persistent partition** — accounts stay online side by side without interference, <kbd>F12</kbd> opens the DevTools of the exact session you are looking at, and everything is restored after a restart.

| Approach                       | Parallel accounts                | Isolation             | Debugging                                             |
| :----------------------------- | :------------------------------: | :-------------------- | :---------------------------------------------------- |
| Plain browser windows          | Accounts can sign each other out | Shared                | No session concept                                    |
| Incognito windows              | Temporary                        | Window only           | No session concept                                    |
| Multiple browsers/profiles     | Supported                        | Separate environments | Open DevTools manually in each environment            |
| **Multi Session Browser** | Supported                        | Per-session partition | <kbd>F12</kbd> opens DevTools for the current session |

<p align="right"><a href="#readme-top">Back to top</a></p>

## Features

| Feature                      | What it does                                                                                                          |
| :--------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| **100% session isolation**   | Separate cookies, localStorage, cache and logins per session — accounts online together, never kicking each other out |
| **Chrome-native experience** | Back / forward / reload / omnibox, multiple tabs per session — zero habit migration                                   |
| **Session-bound DevTools**   | <kbd>F12</kbd> to open, <kbd>Esc</kbd> to close; Elements / Console / Network / Application map 1:1 to the session    |
| **Sessions & workspaces**    | Create / delete / rename / clone / drag-reorder; workspace grouping keeps the view focused, switching loses nothing   |
| **Per-session proxy**        | HTTP / SOCKS5 proxy per session with auth and one-click exit-IP check                                                 |
| **Chrome data import**       | Detect local Chrome profiles, preview with dry-run, then import history and site data into a session                  |
| **Screenshot & recording**   | Quick screenshot with a built-in editor, plus screen recording — saved straight to disk                               |
| **Chrome extensions**        | Install by store ID or CRX, run per session; manual proxy settings take priority                                      |
| **In-app updates**           | Download progress, native release notes and restart confirmation; Sparkle on Mac, electron-updater on Windows         |
| **Appearance**               | System / light / dark modes; a whole-window translucent look on macOS                                                 |
| **Three languages**          | 简体中文 / 繁體中文 / English                                                                                         |
| **Full persistence**         | Sessions, workspaces, pages and settings survive restarts                                                             |

<p align="right"><a href="#readme-top">Back to top</a></p>

## Shortcuts

| Keys                        | Action                                             |
| :-------------------------- | :------------------------------------------------- |
| <kbd>F12</kbd>              | Open DevTools of the current session               |
| <kbd>Esc</kbd>              | Close DevTools                                     |
| <kbd>⌘</kbd> + <kbd>,</kbd> | Open settings (macOS; also via the gear in the UI) |

## Quick Start

Download the Windows x64, macOS Apple Silicon, or Intel installer from [GitHub Releases](https://github.com/PZRvm/multi-session-browser/releases/latest). You can also run from source:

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

electron-release-kit drives electron-builder to package the compiled app into `dist/`. Packaging on macOS requires `clang` and the public key `SPARKLE_PUBLIC_ED_KEY`; packaging compiles and embeds the native Sparkle bridge. The private key `SPARKLE_PRIVATE_KEY` is only used by `erk mac-artifacts`, which signs the appcast.

GitHub Actions handles official releases. On macOS, Sparkle's EdDSA signing tool signs the update ZIP and the workflow generates separate appcasts for Apple Silicon and Intel. Windows updates use NSIS installers and `electron-updater`. See the [release guide](./.github/RELEASING.md).

</details>

<details>
<summary><b>Architecture</b></summary>

```
src/
├── main/        # Main process: windows, IPC, session & partition management, DevTools, import orchestration
├── preload/     # contextBridge: the renderer's single channel, window.api
├── renderer/    # UI layer: React 19 + antd 6 + zustand
└── shared/      # i18n dictionaries, theme tokens, cross-process contracts
```

Isolation is built on Electron's native `session.fromPartition('persist:sess-<id>')`: each session gets a persistent partition, so cookies, cache and logins are physically separated. DevTools attach to the session's own webContents, tightly bound to that session.

</details>

## Tech Stack

| Layer    | Stack                                            |
| :------- | :----------------------------------------------- |
| App shell | Electron 45 |
| Build and packaging | electron-vite 5 · electron-builder · electron-release-kit |
| UI       | React 19 · Ant Design 6 · Zustand 5              |
| Language | TypeScript 5.9                                   |

## More Docs

- [book/README.md](./book/README.md) — BoCode workflow, plans, and knowledge base. Source stays at the repository root; run `npm run book:index` after documentation changes.
- [Remaining work](./book/notes/task/2026-11-17-项目剩余事项.md) — current work and validation gaps, with Windows listed separately (Chinese)
- [PRODUCT.md](./PRODUCT.md) — product facts and design principles
- [AGENTS.md](./AGENTS.md) — code conventions and contribution notes
- [third_party/README.md](./third_party/README.md) — origins, copyrights and licenses for BoCode, electron-builder, Sparkle and electron-release-kit

## Contributing

Make sure `npm run typecheck` and `npm run lint` pass before committing; commit messages follow the Clean Commit spec in [AGENTS.md](./AGENTS.md).

Merge development changes into `dev` for verification, then release through a confirmed `dev → main` PR. CI checks the code; installers and Releases are published after that PR is merged with a new version. Changes limited to CI or documentation keep the existing version and skip publishing. See the [release workflow](./.github/RELEASING.md) for version updates and retries.

<br />

<div align="center">

**Did Multi Session Browser save you from logging in all over again? A star means a lot!**

[Back to top](#readme-top)

</div>
