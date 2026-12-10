import type { ExtensionsPanelDataPayload } from '../../../../shared/extensionsPanel'

let latest: ExtensionsPanelDataPayload | null = null
let unsubscribe: (() => void) | null = null
const listeners = new Set<() => void>()

// 在子窗入口中订阅，避免首次数据推送早于懒加载组件求值。
export function attachExtensionsPanelData(): void {
  if (unsubscribe) return
  unsubscribe = window.api.extensionsPanel.onData((payload) => {
    latest = payload
    for (const notify of listeners) notify()
  })
  import.meta.hot?.dispose(() => {
    unsubscribe?.()
    unsubscribe = null
    listeners.clear()
  })
}

export function getLatestExtensionsPanelData(): ExtensionsPanelDataPayload | null {
  return latest
}

export function subscribeExtensionsPanelData(notify: () => void): () => void {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
  }
}
