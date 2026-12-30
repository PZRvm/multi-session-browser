# Test Admin, Reviewer, and User Roles Side by Side

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/multi-role-testing/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.13 (2026-12-30) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

To test Admin, Reviewer, and standard User roles simultaneously, open each role in its own isolated session in Multi Session Browser. You can switch roles in one click, tear out a session tab into a detached window for side-by-side comparison, or use 1–4 pane split view within a session.

Permission bugs happen in the gap between roles: what an Admin revokes, what a Reviewer still sees cached, and what a standard User can still trigger via stale API calls.

## Testing approval & revocation flows end to end

Keep Session 1 signed in as Admin, Session 2 as Reviewer, and Session 3 as Standard User. Trigger an action in Session 3, immediately inspect the queue in Session 2, and verify permission enforcement or audit logs in Session 1.

Need to watch two windows side by side? Drag any session’s tab out into a detached window—it keeps its own partition and can be merged back into the main window anytime.

## Comparing multiple views inside one session with Split View

Introduced in v1.2.0 and refined in v1.3.1, in-session Split View lets you divide the browser canvas into 2, 3, or 4 panes (horizontal, vertical, or 2×2 quad) to monitor multiple dashboards, logs, and routes simultaneously under the same authenticated role.

## Step-by-Step Workflow

1. Create three named sessions: Admin, Reviewer, and Member.
2. Sign into the same application in each session with its respective role account.
3. Optionally drag Reviewer’s tab out into a detached window to view Admin and Reviewer side by side.
4. Within Admin’s session, click the Split View button to open Settings and Audit Log panes side by side.
5. Use F12 on any role to verify 401/403 status codes and isolated token claims.

## Real Capabilities Used

- Instant switching across role sessions with zero reload
- Detached independent windows that preserve session partition & F12 DevTools
- In-session 1–4 pane Split View with drag-to-split targets & resizable dividers
- In-page Chrome-style floating find bar (Ctrl/Cmd+F) scoped per pane

## Scope & Limitations

- Split panes inside a single session share that session’s partition (ideal for viewing 2–4 pages as the same role); to view two different accounts side by side on screen at once, detach one session tab into an independent window.

## FAQ

### Can I view two DIFFERENT accounts side by side on screen at the same time?

Yes! Drag a tab from Session 2 out into an independent window and place it next to the main window running Session 1. Both windows stay bound to their own isolated partitions.

### What happens to my split layout when I restart the app?

Split layouts (up to 4 panes, divider ratios clamped between 25% and 75%, and open tabs) are persisted per session and restored on restart.

## Source References

- `src/main/browser/splitPicker.ts` — src/main/browser/splitPicker.ts (1–4 pane split view) (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/splitPicker.ts)
- `src/main/browser/windows.ts` — src/main/browser/windows.ts (detached windows) (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/windows.ts)
- `book/changelogs/2026-12/release-notes-v1.2.0.md` — book/changelogs/2026-12/release-notes-v1.2.0.md (https://github.com/PZRvm/multi-session-browser/blob/main/book/changelogs/2026-12/release-notes-v1.2.0.md)
