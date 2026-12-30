# Reddit Post Drafts (Non-Spammy, Engineering-First)

> Target subreddits: `r/QualityAssurance`, `r/webdev`, `r/opensource`
> Never cross-post identical text simultaneously; pick the variant matching the subreddit's rules.

---

## Variant 1: r/QualityAssurance

**Title:** I built a free, MIT open-source Chromium multi-session browser for QA engineers tired of incognito juggling & SessionBox limits

**Body:**
During RBAC and approval-flow testing, keeping Admin, Reviewer, and Standard User signed into the same staging URL usually means either:
- Incognito windows (wiped on close, still shares state across incognito tabs),
- Multiple Chrome Profiles (dozens of overlapping OS windows), or
- Paid multi-login extensions / anti-detect suites loaded with features QA engineers don't need.

I built **Multi Session Browser** (MIT license, Electron 45 + Chromium `WebContentsView` + React 19) to solve this locally without subscriptions or cloud accounts:

- **True partition isolation**: Every session in the sidebar uses `session.fromPartition('persist:sess-<id>')` — separate HttpOnly cookies, localStorage, IndexedDB, cache, and service workers. Everything persists across restarts.
- **Session-bound `F12` DevTools**: Pressing `F12` opens native Chromium DevTools strictly for the active session pane (`Esc` to close). Floating DevTools auto-hide when you switch away and restore when you switch back.
- **1–4 Pane Split View & Detached Windows**: Compare views inside a session or tear a second account's tab into an independent window side by side.
- **Per-session HTTP / SOCKS5 proxy + exit-IP check**: Handy for regional or IP-allowlist verification.
- **Chrome Profile import & built-in capture**: Dry-run preview before importing cookies/localStorage/history from Chrome, plus a quick screenshot editor and screen recorder.

**Honest limitations:**
- **Not an anti-detect browser**: It does NOT spoof Canvas, WebGL, or hardware fingerprints. It's built strictly for legitimate QA and dev testing.
- **Prebuilt binaries**: macOS (arm64 / x64, ad-hoc signed so Gatekeeper prompts on first launch) and Windows x64 (unsigned NSIS). Linux works via `npm run build:linux` from source.
- **100% local**: No telemetry, no user accounts, no cloud sync.

Links:
- Website & Technical Guides: https://pzrvm.github.io/multi-session-browser/
- GitHub Repo & Source: https://github.com/PZRvm/multi-session-browser
- Latest Release (v1.3.13): https://github.com/PZRvm/multi-session-browser/releases/latest

Would love feedback from fellow QA engineers on what multi-account debugging workflows are still painful!

---

## Variant 2: r/webdev & r/opensource

**Title:** Multi Session Browser — Open-source Electron/Chromium desktop browser with isolated partitions, split panes, and session-bound F12 DevTools

**Body:**
Sharing a local-first tool I built for multi-tenant and RBAC web debugging: **Multi Session Browser** (`PZRvm/multi-session-browser`, MIT License).

Instead of wrapping `document.cookie` in JavaScript, each session in the sidebar binds to an isolated Electron `session.fromPartition('persist:sess-<id>')` and renders in `WebContentsView` panes.

Key engineering features:
- Separate cookies, localStorage, IndexedDB, and optional HTTP/SOCKS5 proxy per session
- 1–4 pane in-session Split View + drag-out independent windows
- `F12` mapped 1:1 to the active session's Chromium DevTools (with per-session floating bounds memory)
- Dry-run Chrome profile importer (history, cookies, localStorage, IndexedDB snapshots)
- Chrome Web Store & local CRX extension support

Honest boundaries: no fingerprint spoofing, no cloud sync, no telemetry. Prebuilt installers for macOS & Windows; Linux from source.

Website: https://pzrvm.github.io/multi-session-browser/
GitHub: https://github.com/PZRvm/multi-session-browser
