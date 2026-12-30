# Multi-Account QA Testing Workflow & Bug Evidence Capture

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/qa-testing-browser/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.13 (2026-12-30) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

QA engineers use Multi Session Browser to keep multiple test personas logged in inside a single workspace sidebar, inspect failing API requests per account with F12, and capture annotated screenshots or screen recordings directly to disk.

Manual and exploratory QA shouldn’t require three different browsers and a folder full of incognito windows. Keep your entire test matrix organized in workspaces.

## Organizing test matrices with Workspaces

Group sessions by project, sprint, or environment (for example, "Staging RBAC", "Prod Smoke", "Tenant B") using the top-left Workspace switcher with instant text filtering.

Each session shows a two-line row: the session name and an editable account note (or live page title), making it easy to identify "Admin - tenant1" vs "Auditor - tenant2" at a glance.

## Built-in evidence capture & regional proxy checks

When a multi-user bug appears, trigger the built-in Screenshot button (copies PNG to clipboard and opens a quick Konva annotation editor) or Screen Recorder.

For geo-routing or IP allowlist QA, configure an HTTP or SOCKS5 proxy per session and click the built-in exit-IP verifier before running your test case.

## Step-by-Step Workflow

1. Create a Workspace for your test cycle (e.g., "Release 1.4 Regression").
2. Create sessions for each test persona and add clear account notes.
3. Assign per-session HTTP/SOCKS5 proxies if testing IP allowlists or regional endpoints.
4. Run multi-account flows, press F12 to capture Network payloads, and use built-in screenshot/recording tools for Jira/GitHub bug tickets.

## Real Capabilities Used

- Workspace filtering, drag-reordering, inline session notes, and cloning
- Built-in screenshot capture + annotation editor and screen recording
- Per-session HTTP/SOCKS5 proxy with auth and one-click exit-IP test
- Chrome extension compatibility (including SwitchyOmega & custom CRX tools)

## Scope & Limitations

- Does not include a built-in test runner or record-and-replay scripting engine (use Playwright/Cypress for CI automation; use Multi Session Browser for manual/exploratory QA).
- Windows and macOS desktop releases only; Linux requires building from source.

## FAQ

### Can I clone a pre-configured session for a second test case?

Yes. Session cloning duplicates the session setup cleanly (preserving proxy configuration), letting you spin up parallel test variants quickly.

### Where are screenshots and recordings saved?

Screenshots copy to your clipboard with an optional download/edit toolbar popover, and recordings/exports save directly to local disk.

## Source References

- `src/main/browser/capture.ts` — src/main/browser/capture.ts (screenshot & recording) (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/capture.ts)
- `src/main/browser/proxy.ts` — src/main/browser/proxy.ts (per-session proxy & IP check) (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/proxy.ts)
- `PRODUCT.md` — PRODUCT.md (QA design principles) (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
