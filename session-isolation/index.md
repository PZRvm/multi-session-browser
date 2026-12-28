# How Browser Session Isolation Works

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/session-isolation/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.11 (2026-12-28) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

Browser session isolation works by giving every session a separate Chromium storage partition (persist:sess-<id>) in the Electron main process, rather than patching document.cookie in JavaScript. Each partition maintains independent SQLite cookie stores, caches, service workers, and network proxy stacks.

JavaScript-level tab isolation can leak through SharedWorkers, Service Workers, IndexedDB, or HttpOnly cookies. Native Chromium partitions isolate everything below the renderer layer.

## Why partition-level isolation beats JS cookie wrappers

Browser extensions that emulate multi-login by rewriting document.cookie cannot cleanly intercept HttpOnly cookies without fragile header mutation, and often share IndexedDB, BroadcastChannel, or Service Worker scopes across tabs.

In Multi Session Browser, registry.ts maps each validated session ID to session.fromPartition("persist:sess-" + id). Chromium itself isolates the entire storage tree under <userData>/Partitions/sess-<id>.

## Process boundaries: Main, Preload, Renderer, and WebContentsView

The React 19 UI renders only the chrome (sidebar, workspace picker, tab strip, omnibox) and communicates through a strict contextBridge (src/preload/). Web pages never run inside the renderer DOM—they mount in main-process-managed WebContentsView instances.

When you permanently delete a session, the main process closes views, retires extension sessions, clears registry references, and wipes the partition directory so no stale data lingers.

## Step-by-Step Workflow

1. Main process validates session IDs and derives partition string persist:sess-<id>.
2. TabManager lazily creates WebContentsView panes bound to that partition.
3. SessionProxyEngine applies session-specific proxyRules (prioritizing manual proxy over extensions).
4. store.mutateSnapshot atomically writes sessions, tabs, workspaces, and split trees to sessions.json.

## Real Capabilities Used

- True Chromium partition isolation for HttpOnly cookies, Cache, IndexedDB, and Workers
- Strict renderer isolation (no Node/Electron access in UI or web pages)
- Clean session teardown and partition directory cleanup on deletion
- Resilient schema migration (v1 through v6) with downgrade protection

## Scope & Limitations

- Session isolation separates storage and network proxy configuration, not OS hardware metrics or GPU/Canvas rendering.
- Extension runtime state is isolated per session partition, while installed extension packages are managed globally.

## FAQ

### Why does Multi Session Browser use WebContentsView instead of BrowserView or iframe?

BrowserView is deprecated in modern Electron, and iframes suffer from X-Frame-Options/CSP blocks and shared session jars. WebContentsView is Electron 45’s native multi-pane view primitive.

### Can two sessions accidentally share a Service Worker?

No. Service Workers are scoped inside each Electron Session partition, so Session A’s Service Worker never intercepts requests from Session B.

## Source References

- `src/main/browser/registry.ts` — src/main/browser/registry.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/registry.ts)
- `src/main/browser/manager.ts` — src/main/browser/manager.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/manager.ts)
- `book/guidelines/architecture.md` — book/guidelines/architecture.md (https://github.com/PZRvm/multi-session-browser/blob/main/book/guidelines/architecture.md)
