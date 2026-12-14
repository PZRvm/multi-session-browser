---
description: Multi Session Browser 1.3.2 adds "don't ask again" confirmations, streamlines factory reset, and restores reload/stop controls
---

## Confirmations

- The delete-session and uninstall-extension confirmation dialogs now include a "Don't ask again" checkbox. Tick it once and the same action proceeds without asking from then on. No settings row is added for this on purpose; a factory reset restores the confirmation prompts.
- Cancelling the uninstall dialog no longer reports "uninstall failed".

## Factory reset

- The entry is now a "Factory Reset…" action button pinned to the bottom-left of the settings sidebar; clicking it opens the native confirmation dialog directly. The standalone danger pane is gone.
- If a reset fails midway, a native dialog now reports it honestly instead of an inline line in a pane that no longer exists.

## Browser toolbar

- The main window gets a reload button at the right end of the address bar, turning into stop while the page loads. (Detached windows already had one in the navigation group.)

## DevTools

- A floating DevTools window now hides automatically when its bound session or tab switches away, and reappears when you switch back — a stale debug page is no longer mistaken for the current one.

## Find in page

- The find card's shadow band no longer swallows mouse clicks on the page around it.
