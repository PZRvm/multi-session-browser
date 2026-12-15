# Hacker News — Show HN Draft

## Title
Show HN: Multi Session Browser – Open-source Chromium QA browser with isolated partitions

## URL
https://pzrvm.github.io/multi-session-browser/

## First Comment (Post immediately after submitting)
Hi HN, I built Multi Session Browser (`PZRvm/multi-session-browser`, MIT) to solve a daily annoyance in QA testing and multi-role web development: keeping Admin, Reviewer, and Customer accounts logged into the same site at the same time without juggling incognito windows or dozens of separate Chrome profile windows.

How it works under the hood (Electron 45 + React 19 + TypeScript):
- **Partition isolation**: Instead of rewriting `document.cookie` in JS, `src/main/browser/registry.ts` assigns every session its own persistent Chromium partition via `session.fromPartition('persist:sess-<id>')` and mounts tabs in `WebContentsView` panes (not deprecated `BrowserView` or iframes). HttpOnly cookies, localStorage, IndexedDB, Cache, and Service Workers stay physically separated on disk under `<userData>/Partitions/sess-<id>`.
- **Session-bound DevTools**: Pressing `F12` opens native Chromium DevTools bound 1:1 to the active session pane (`Esc` closes). Undocked floating DevTools windows save geometry per session and auto-hide/restore when switching sessions so you don't inspect stale network requests.
- **Split View & Detached Windows**: Up to 4 panes inside a session (`src/main/browser/splitPicker.ts`), plus dragging any tab out into an independent window that preserves its partition and DevTools instance.
- **QA utilities**: Per-session HTTP/SOCKS5 proxies with exit-IP check, local Chrome profile dry-run import (history, cookies, localStorage, IndexedDB snapshots), CRX / Web Store extensions, and a built-in screenshot editor / screen recorder.

What it explicitly does NOT do:
- **Not an anti-detect browser**: It does not spoof Canvas, WebGL, or hardware fingerprints. It behaves like standard Chromium on purpose.
- **No accounts, cloud sync, or telemetry**: Everything is stored locally (`sessions.json` atomic writes). Note that per-session proxy credentials are currently saved in plaintext JSON inside `sessions.json`.
- **Signing / platforms**: Prebuilt binaries are on GitHub Releases for macOS (arm64/x64, ad-hoc signed with Sparkle EdDSA updates) and Windows x64 (unsigned NSIS). Linux builds from source via `npm run build:linux`.

Repo: https://github.com/PZRvm/multi-session-browser
Technical architecture docs: https://pzrvm.github.io/multi-session-browser/session-isolation/

Happy to answer questions about Electron 45 `WebContentsView`, `electron-chrome-extensions`, or multi-pane focus management!
