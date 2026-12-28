---
description: Multi Session Browser 1.3.10 redesigns the Chrome import dialog with progress and cancel, extends the split divider to the bottom edge, and fixes the update button
---

## Chrome import dialog redesign

- The import dialog is wider with the icon, title and controls centered, using the app logo.
- Checking and importing now show a progress bar with per-stage status.
- Both stages can be cancelled. Cancelling during import stops the remaining writes and rolls back what was already written, and the result dialog reports each content type truthfully.
- The window height now follows its content automatically, with no scrollbar.

## Split view

- The divider between split panes now extends all the way to the bottom edge of the window.

## Update check

- The update button in the title bar stays visible during a check with step-by-step feedback, and no longer flashes during the automatic check on startup.
