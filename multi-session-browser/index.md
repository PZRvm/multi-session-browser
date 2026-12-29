# What Is a Multi-Session Browser?

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/multi-session-browser/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

A multi-session browser (多会话浏览器) is a desktop browser that gives each session its own isolated cookie jar, localStorage, IndexedDB, cache, and optional network proxy—allowing multiple accounts on the same website to stay signed in simultaneously inside one application.

Instead of juggling incognito windows or opening separate browser binaries, Multi Session Browser binds every sidebar session to a dedicated Chromium storage partition (persist:sess-<id>) and pairs it with F12 session-bound DevTools.

## Why standard browsers break multi-account workflows

Standard browsers store cookies and web storage in one shared profile directory. Signing into Account B on the same domain overwrites the session cookie of Account A, immediately kicking Account A out or mixing state across tabs.

Incognito mode only creates one temporary shared jar that evaporates when closed, while Chrome Profiles split every account into heavy separate OS windows.

## How Multi Session Browser solves this cleanly

Multi Session Browser (PZRvm/multi-session-browser) is an MIT-licensed Electron 45 desktop app. Its main process allocates a unique Chromium partition string per session via session.fromPartition("persist:sess-<id>"), ensuring zero storage overlap on disk.

Each session supports multiple tabs, 1–4 pane split view, optional HTTP/SOCKS5 proxies, Chrome data import, and native F12 DevTools bound 1:1 to the active page.

## Step-by-Step Workflow

1. Download and launch Multi Session Browser on macOS or Windows.
2. Sign into your first account (for example, Admin) in Session 1.
3. Click "+ New session" in the left sidebar and double-click to rename it (for example, Reviewer).
4. Open the same URL in Session 2 and sign into the second account—both sessions stay online independently.
5. Press F12 anytime to inspect Network, Cookies, and Application storage for the currently active session.

## Real Capabilities Used

- Per-session Chromium partition isolation (persist:sess-<id>)
- Workspace grouping and drag-to-reorder session sidebar
- Automatic session, tab, and split-pane restoration across restarts
- 100% local persistence with zero cloud dependency or telemetry

## Scope & Limitations

- Not an anti-detect browser: does not spoof Canvas, WebGL, fonts, or hardware fingerprints.
- Prebuilt binaries target macOS (arm64/x64) and Windows (x64); Linux requires building from source.

## FAQ

### Does a multi-session browser require separate browser installations?

No. Every session shares the same Chromium runtime inside one Electron application while keeping each session storage directory physically separate under Partitions/sess-<id>.

### Who benefits most from Multi Session Browser?

QA engineers testing multi-role permissions, frontend developers debugging auth/WebSockets, and operators who need multiple accounts open cleanly on the same site.

## Source References

- `src/main/browser/registry.ts` — src/main/browser/registry.ts (partition allocation) (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/registry.ts)
- `src/main/store.ts` — src/main/store.ts (atomic sessions.json persistence) (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/store.ts)
- `PRODUCT.md` — PRODUCT.md (product principles & scope) (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
