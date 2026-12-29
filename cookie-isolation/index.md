# How to Isolate Cookies, localStorage, and IndexedDB Across Accounts

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/cookie-isolation/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

To isolate cookies, localStorage, and IndexedDB across accounts reliably, every account must run inside a separate Chromium storage partition. Multi Session Browser automatically stores HttpOnly cookies, JWTs in localStorage, and IndexedDB databases in isolated per-session directories.

Modern SPAs rarely rely on cookies alone—they mix HttpOnly refresh cookies, access tokens in localStorage, and offline state in IndexedDB. Partial isolation breaks apps; partition isolation handles all three.

## Where modern auth state hides (and why clearing cookies isn’t enough)

Clearing only document.cookie leaves behind HttpOnly cookies, localStorage keys, sessionStorage flags, and IndexedDB auth caches (used heavily by Firebase, MSAL, and modern OAuth SDKs).

Because Multi Session Browser assigns each session its own Partitions/sess-<id> root, Chromium stores Cookies SQLite files, Local Storage LevelDB, and IndexedDB directories completely separately.

## Inspecting each account’s storage with F12

Press F12 inside any session to open the Application tab of Chrome DevTools for that exact session. You can inspect, edit, or wipe Cookies and localStorage for Account B without touching Account A.

## Step-by-Step Workflow

1. Create distinct sessions for each test identity.
2. Open the target web app in Session 1 and authenticate.
3. Press F12 → Application → Cookies / Local Storage to confirm tokens belong only to Session 1.
4. Switch to Session 2 and load the same URL—Application storage is completely empty until you sign in as Account 2.

## Real Capabilities Used

- Full isolation of HttpOnly & JS cookies, localStorage, sessionStorage, and IndexedDB
- 1:1 session-bound DevTools Application panel via F12
- Chrome Profile import supporting Cookies, localStorage, and IndexedDB site snapshots
- Clean deletion of partition storage when a session is removed

## Scope & Limitations

- Importing IndexedDB snapshots from Chrome checks schema compatibility and replaces site-level data atomically rather than merging individual keys.
- On Windows, Chrome App-Bound Encrypted cookie records are not supported during Chrome import (honestly skipped and counted).

## FAQ

### Does clearing cache in one session affect my other sessions?

No. DevTools actions and site data changes inside Session A only affect Session A’s partition.

### Are HttpOnly and SameSite cookies isolated too?

Yes. Because isolation operates at the Chromium network & cookie-store layer, HttpOnly, Secure, and SameSite attributes work identically to standard Chrome.

## Source References

- `src/main/browser/chromeImport` — src/main/browser/chromeImport/ (cookie & IndexedDB import) (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/chromeImport)
- `src/main/browser/devtools.ts` — src/main/browser/devtools.ts (F12 session DevTools) (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/devtools.ts)
