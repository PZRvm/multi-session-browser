# Dev.to Technical Article Draft

---
title: Building a Local-First Multi-Session QA Browser with Electron 45 WebContentsView
published: false
tags: electron, webdev, testing, opensource
canonical_url: https://pzrvm.github.io/multi-session-browser/session-isolation/
---

Every web developer and QA engineer knows the multi-account dance: log into Account A, open another tab to check Account B, watch Account A get kicked out because both tabs share the same cookie jar and `localStorage`.

While building **Multi Session Browser** ([GitHub](https://github.com/PZRvm/multi-session-browser) · [Website](https://pzrvm.github.io/multi-session-browser/)), I wanted an open-source, local-first desktop browser purpose-built for multi-role QA and debugging—without subscriptions, cloud sync, or anti-detect fingerprint bloat.

## Why JavaScript Cookie Wrapping Breaks Down

Many tab-isolation extensions try to rewrite `document.cookie` from content scripts. That leaves leaks in:
- `HttpOnly` and `SameSite` cookies handled strictly in the network stack
- `localStorage`, `sessionStorage`, and `IndexedDB` tokens
- Shared `ServiceWorker` or `BroadcastChannel` contexts

Instead, Chromium's storage partition boundary handles all of them uniformly.

## Partition-per-Session Architecture in Electron 45

In `src/main/browser/registry.ts`, every session ID is validated and mapped to a persistent Electron partition:

```ts
return `persist:sess-${sessionId}`
```

Each session owns:
- Its own `TabManager` (`src/main/browser/manager.ts`) managing `WebContentsView` instances
- An isolated disk tree at `<userData>/Partitions/sess-<id>`
- Independent proxy rules via `SessionProxyEngine` (`src/main/browser/proxy.ts`), where manual per-session proxies safely take priority over proxy extensions
- Atomic metadata persistence (`src/main/store.ts`) saving workspaces, tabs, and 1–4 pane split layouts to `sessions.json`

## Solving the Stale DevTools Trap

When testing two roles rapidly, nothing wastes more time than looking at a floating DevTools window that is still attached to the previous account.

Multi Session Browser binds `F12` directly to the active pane's `webContents`. In `v1.3.2`, floating DevTools windows automatically hide when you switch to another session or tab and reappear when you return—while remembering window bounds per session (`src/main/browser/devtoolsWindowState.ts`).

## What It Is—and Isn't

- **Free & MIT open source**: Zero session limits, zero telemetry.
- **Honest scope**: It does NOT spoof Canvas, WebGL, or hardware fingerprints (unlike commercial anti-detect tools such as GoLogin or Multilogin).
- **Platforms**: Prebuilt releases for macOS (Apple Silicon & Intel) and Windows x64; Linux builds cleanly from source (`npm run build:linux`).

Try the latest release (`v1.3.13`) or read the full technical guides:
- Website: https://pzrvm.github.io/multi-session-browser/
- Session Isolation Architecture: https://pzrvm.github.io/multi-session-browser/session-isolation/
- Source Code: https://github.com/PZRvm/multi-session-browser
