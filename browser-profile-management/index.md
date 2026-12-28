# Browser Profiles vs. Isolated Sessions & Workspaces

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/browser-profile-management/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.11 (2026-12-28) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

Traditional Chrome Profiles force every account into a separate OS window with duplicated toolbars and clunky switching. Multi Session Browser replaces sprawling profile windows with a single sidebar of persistent sessions organized into Workspaces—while still isolating storage like separate profiles.

Once you juggle more than four test accounts, Chrome’s profile switcher turns your desktop into a maze of overlapping windows. Sessions + Workspaces keep the footprint calm and structured.

## Where Chrome Profiles fall short for active QA

Every Chrome Profile opens a full browser window with its own bookmarks bar, extension icons, and Dock/Taskbar entry. Switching between 8 roles means hunting through OS window switchers.

Cleaning up temporary test profiles also requires navigating Chrome settings or deleting numbered Profile folders manually.

## Sessions, Workspaces, and Detached Windows together

Multi Session Browser keeps all sessions inside one focused sidebar with inline notes, drag reordering, and a filterable Workspace dropdown. When you do need two accounts visible side by side, tear a tab out into a detached window and merge it back when done.

## Step-by-Step Workflow

1. Open the Workspace selector in the top-left sidebar to create project-based workspaces.
2. Create or move sessions into each workspace (sessions stay isolated across workspaces).
3. Use inline session renaming and notes to label environment + role clearly.
4. Clone sessions to spin up fresh baselines or delete temporary test sessions in one step.

## Real Capabilities Used

- Filterable Workspace switcher with keyboard navigation
- Session rename, clone, move-to-workspace, and drag-to-reorder
- Import existing Chrome Profiles cleanly into individual sessions
- Restart restoration of active workspace, selected session, tabs, and split panes

## Scope & Limitations

- Workspaces are an organizational filter—sessions inside the same workspace remain strictly isolated from each other.
- Deleting a workspace asks natively whether to delete its sessions or move them to Ungrouped.

## FAQ

### Do sessions inside the same Workspace share cookies?

No! Workspaces only organize sessions visually. Every single session still has its own persist:sess-<id> storage partition.

### Can I bring my existing Chrome profile data into a session?

Yes, via the Chrome Data Import workflow with dry-run preview.

## Source References

- `src/main/workspacePickerWindow.ts` — src/main/workspacePickerWindow.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/workspacePickerWindow.ts)
- `src/main/sessions.ts` — src/main/sessions.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/sessions.ts)
