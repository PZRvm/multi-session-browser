# Local-First Data Storage, Privacy & Security Boundaries

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/privacy-and-data-isolation/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.11 (2026-12-28) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

Multi Session Browser stores all session partitions, browsing history, workspaces, and settings locally on your machine with zero cloud sync, zero user accounts, and zero telemetry. Removing a session deletes its partition directory from disk.

When handling internal staging credentials and test cookies, knowing exactly where data sits on disk—and what the security boundaries are—matters more than marketing slogans.

## Exact local disk layout

Session metadata, workspaces, tab URLs, split layouts, and proxy configs are stored atomically in <userData>/sessions.json via src/main/store.ts and fs-utils.ts.

Each session’s Chromium storage lives in <userData>/Partitions/sess-<id>, and per-session omnibox history lives under <userData>/history/.

## Transparent security & update disclosures

Per-session proxy credentials (username/password) are stored locally in plain JSON in sessions.json—this is explicitly documented in PRODUCT.md so security-conscious teams can make informed choices.

Extension preloads are hardened and registered exclusively by the host main process (ADR-006), IPC senders are validated, and Sparkle updates on macOS verify signatures via EdDSA.

## Step-by-Step Workflow

1. Open Settings → About to view the exact userData directory path on your machine.
2. Delete individual sessions to clear their partition directories cleanly.
3. Use Factory Reset (bottom-left of Settings) with native confirmation to wipe all app data back to a clean slate.

## Real Capabilities Used

- 100% local persistence with zero analytics, crash telemetry, or cloud sync
- Atomic file writes for sessions.json with schema migration & downgrade guard
- Clean session retirement & partition wipe on delete; one-click Factory Reset
- Host-hardened Chrome extension preloads and EdDSA-verified macOS updates

## Scope & Limitations

- Per-session proxy credentials are saved in plaintext JSON inside local sessions.json (protect your OS user account via FileVault/BitLocker).
- Not an anti-detect privacy browser—does not mask hardware/network fingerprints against server-side tracking.

## FAQ

### Does Multi Session Browser phone home or send usage analytics?

No. Aside from checking GitHub Releases/appcast when checking for application updates (which can be disabled at build time), no usage telemetry or session data leaves your device.

### How do I completely wipe all sessions and imported data?

Open Settings and click "Factory Reset…" at the bottom-left of the sidebar to delete sessions, partitions, and settings after native confirmation.

## Source References

- `src/main/factoryReset.ts` — src/main/store.ts & src/main/factoryReset.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/factoryReset.ts)
- `book/docs/decisions/ADR-006-host-owned-extension-preloads.md` — book/docs/decisions/ADR-006-host-owned-extension-preloads.md (https://github.com/PZRvm/multi-session-browser/blob/main/book/docs/decisions/ADR-006-host-owned-extension-preloads.md)
- `PRODUCT.md` — PRODUCT.md (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
