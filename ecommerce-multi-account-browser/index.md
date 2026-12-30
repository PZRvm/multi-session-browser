# E-Commerce Multi-Account Browser for Store & Seller Workflows

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/ecommerce-multi-account-browser/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.13 (2026-12-30) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

Yes — Multi Session Browser can run many e-commerce accounts side by side: every storefront login gets its own isolated cookies, localStorage, and optional per-account HTTP/SOCKS5 proxy, all inside one window. The honest boundary: it is session isolation only — it does not spoof Canvas, WebGL, fonts, or hardware fingerprints, so it is built for legitimate store management, order checking, and customer-service logins, not for evading platform anti-bot systems.

Sellers, dropshippers, and agency operators who run several storefront or marketplace accounts can keep them all signed in at once — each account in its own Chromium partition with its own exit IP if needed.

## What e-commerce multi-account work actually needs

Selling on multiple marketplaces (or running brand and regional stores) means constant context switching: store dashboards, seller centers, ad consoles, and customer-service inboxes, each with its own login. Standard tabs overwrite each other's cookies, so accounts kick each other out all day.

Session isolation solves the real operational pain: every account stays signed in permanently, with 1–4 pane split view to watch a dashboard and its order queue at the same time, and per-session proxies to match each store to the right network exit.

## The honest boundary: isolation is not anti-detect

Multi Session Browser runs standard Chromium and never modifies fingerprints. Platforms that only use cookies to identify a device will see clean, separate logins. Platforms with aggressive Canvas/WebGL/device anti-bot scoring will still see the same host hardware behind every account.

If your workflow requires fingerprint spoofing, that is a different product category (anti-detect browsers), and Multi Session Browser is not it — by design. Use it for legitimate operations where you control the accounts.

## Step-by-Step Workflow

1. Create one session per store account and rename it after the store or region (double-click the sidebar entry).
2. If an account needs its own network identity, assign that session its own HTTP/SOCKS5 proxy and run the built-in exit-IP check.
3. Sign in to each store account in its own session; logins persist across restarts.
4. Use split view or detach tabs into windows to monitor dashboard, orders, and customer-service inboxes at the same time.
5. Import an existing Chrome login into a session first if your seller accounts already live in a desktop Chrome profile.

## Real Capabilities Used

- Unlimited isolated sessions for storefront, seller-center, and ad-console logins
- Per-session HTTP/SOCKS5 proxy with authentication and one-click exit-IP verification
- 1–4 pane split view and detached windows for parallel store monitoring
- Logins, tabs, and layouts restored after restart; 100% local, zero telemetry

## Scope & Limitations

- Not an anti-detect browser: no Canvas, WebGL, font, or hardware fingerprint spoofing. Platforms with aggressive device scoring will see identical hardware across accounts.
- Assign per-session proxies when a platform enforces IP-based device rules; cookie isolation alone cannot change your exit IP.
- Only use accounts you are authorized to operate; session isolation is for legitimate operations, not for evading platform anti-abuse systems.

## FAQ

### Can I run multiple seller accounts on the same marketplace safely?

Technically yes — each account gets a fully separate cookie jar and an optional dedicated proxy. Whether a marketplace permits multiple seller accounts is governed by that platform's own policies; Multi Session Browser does not help you circumvent them.

### Will the marketplace detect that my accounts share one computer?

If it scores browser fingerprints, yes — all sessions run the same Chromium on the same hardware. Multi Session Browser is not an anti-detect browser and intentionally does not hide that.

## Source References

- `src/main/browser/proxy.ts` — src/main/browser/proxy.ts (per-session proxy) (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/proxy.ts)
- `src/main/browser/registry.ts` — src/main/browser/registry.ts (partition allocation) (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/registry.ts)
- `PRODUCT.md` — PRODUCT.md (product principles & scope) (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
