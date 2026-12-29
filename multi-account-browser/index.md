# How to Log Into Multiple Accounts on the Same Website Simultaneously

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/multi-account-browser/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

To stay signed into multiple accounts on the same website simultaneously, run each login inside a separate storage partition rather than standard browser tabs. Multi Session Browser lets you open as many isolated sessions as needed in one sidebar and switch or split-view them without signing out.

Whether you manage multiple SaaS tenants, test multiple user logins on one portal, or compare two dashboards side by side, each session holds its own independent authentication tokens.

## Why opening a second tab signs out your first account

Websites identify your login via HTTP cookies (such as session_id or JWT cookies) and browser localStorage/IndexedDB. Standard tabs on the same origin read and write the exact same cookie jar.

When you authenticate as a second user, the Set-Cookie header overwrites the first token. Multi Session Browser stops this at the Chromium partition layer.

## Importing an existing Chrome login into a session

If one of your accounts is already signed in inside Google Chrome, you can use the built-in Chrome Import flow (dry-run preview first) to copy cookies, localStorage, history, or IndexedDB snapshots from a chosen Chrome profile into a target session.

## Step-by-Step Workflow

1. Open Multi Session Browser and create one session per account (e.g., Account A, Account B, Account C).
2. Optionally clone an existing session or import cookies/localStorage from a local Chrome profile.
3. Navigate to the same target URL in each session and sign in with distinct credentials.
4. Use the sidebar to switch instantly—or tear a tab out into a detached window / split view to watch multiple accounts live.

## Real Capabilities Used

- Unlimited local sessions with instant sidebar switching
- Clone session metadata and optional per-session HTTP/SOCKS5 proxies
- Chrome profile dry-run & selective import (history, cookies, localStorage, IndexedDB)
- 1–4 pane split view within a session or detached multi-window layouts

## Scope & Limitations

- If a website enforces strict IP-based or server-side single-session limits by user ID, assign per-session proxies; client-side cookie isolation cannot override server-side single-device kick rules for the same account.
- No browser fingerprint spoofing; platforms using aggressive Canvas/WebGL anti-bot checks will still see the same host hardware.

## FAQ

### Can I open the same site in two panes side by side?

Yes for pages within a session via 1–4 pane split view, and across different accounts you can tear any session tab into a detached independent window and arrange them side by side.

### What happens if I import Chrome cookies into Session 1?

You see a dry-run preview first and explicitly choose how to resolve site conflicts (keep Chrome data vs. keep current session data). On macOS, Keychain authorization is requested to decrypt Chrome cookies.

## Source References

- `src/main/sessions.ts` — src/main/sessions.ts (session lifecycle & clone) (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/sessions.ts)
- `src/main/browser/chromeImport` — src/main/browser/chromeImport/ (Chrome profile import) (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/chromeImport)
