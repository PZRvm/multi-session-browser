---
description: Multi Session Browser 1.3.3 fixes docked DevTools resize dragging on all four dock sides
---

## DevTools

- Docked DevTools could not be resized: dragging the divider only moved one step and then stopped. The root cause was in the app's own layout code — every resize step re-attached the DevTools view, which stole focus mid-drag and made the drag end immediately. Right, left, bottom and undock round-trips are verified on macOS; dragging now works continuously.

## Notes

- The repository restores `README.en-US.md` as a redirect stub so the historical English README link resolves again.
- This release contains no other app changes; the official website received SEO updates (sitemap, IndexNow submission) that do not affect the app.
