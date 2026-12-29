# Frontend Development & Multi-User Debugging Practice

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/developer-testing/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

Frontend and full-stack developers use Multi Session Browser to test localhost and staging apps with multiple simultaneous user identities, inspect per-session Network/Application panels via F12, and keep separate DevTools window layouts per session.

Debugging real-time collaboration, role-gated React routes, or OAuth token refresh races requires inspecting network and storage state for two users at the exact same moment.

## 1:1 Session-Bound DevTools workflow

Press F12 to open DevTools for the current session pane and Esc to close it. If you undock DevTools into a floating window, Multi Session Browser remembers its bounds per session and automatically hides stale floating DevTools when you switch away—restoring them when you switch back (v1.3.2).

Device emulation, Console, Network throttling, and Application storage panels work natively per session without affecting other sessions.

## Omnibox search, find-in-page, and React DevTools support

The omnibox includes inline history autocomplete per session and Tab-triggered engine selection. In-page find (floating Chrome-style card) scopes cleanly per split pane, and Chrome DevTools extensions like React Developer Tools can be installed via CRX or Web Store.

## Step-by-Step Workflow

1. Point Session 1 and Session 2 to http://localhost:3000 (or your staging URL).
2. Sign in as two distinct users or tenants.
3. Press F12 in Session 1 to monitor Network/WebSocket frames and Application storage.
4. Switch to Session 2 and press F12 to inspect the second user’s parallel state—no mixed console logs or cookies.

## Real Capabilities Used

- F12 / Esc toggle for native Chromium DevTools bound to active webContents
- Per-session floating DevTools geometry memory and auto hide/show on switch
- 1–4 pane split view for viewing app + API docs + admin view together
- Chrome Web Store & CRX extension loading (including developer extensions)

## Scope & Limitations

- Built for interactive manual debugging rather than headless Playwright/Puppeteer test execution.
- Note: custom UA override & standalone network-log export were intentionally retired because native Chromium DevTools device emulation and Network panels already cover them per session.

## FAQ

### Can I use React Developer Tools or Redux DevTools?

Yes. Multi Session Browser supports installing Chrome extensions by Web Store ID, Web Store page button, or local CRX file.

### Does DevTools stay attached if I drag a tab into an independent window?

Yes! Cross-window tab transfers move the live webContents and preserve its bound DevTools instance.

## Source References

- `src/main/browser/devtools.ts` — src/main/browser/devtools.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/devtools.ts)
- `src/main/browser/devtoolsWindowState.ts` — src/main/browser/devtoolsWindowState.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/devtoolsWindowState.ts)
- `src/main/browser/findBarWindow.ts` — src/main/browser/findBarWindow.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/findBarWindow.ts)
