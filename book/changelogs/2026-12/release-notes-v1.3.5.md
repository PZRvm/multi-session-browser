---
description: Multi Session Browser 1.3.5 fixes the broken layout of the Chrome import dialogs while an import is running
---

## Chrome import

- While an import was running, the progress text (for example "Checking sites 126/1500") was squeezed into a narrow strip at the left of the button row. It wrapped to one or two characters per line, pushed the buttons down, and collapsed the icon, title and summary of the conflict dialog into a thin strip. The selection dialog broke the same way at the bottom. The progress text now has its own row between the options and the buttons and stays on one line. Both dialogs are 23 px taller to make room for it.
- The fix was checked against a real import of 1,500 sites before and after the change. CI now checks the layout of both dialogs in their loading state.

## Notes

- No other app changes.
