/* eslint @typescript-eslint/explicit-function-return-type: off, @typescript-eslint/no-empty-function: off -- 测试桩（manager.test.mjs 专用，不参与生产构建） */

// Electron 桩（manager.test.mjs 专用）：WebContentsView / session / BrowserWindow 最小面。
// webContents 桩可手动 emit 事件（__emit）驱动 manager 的事件路径；实例登记在
// WebContentsView.instances（创建序 = tab 序），测试按 tab-<n> 序号取用。

function createWebContents() {
  const listeners = new Map()
  const wc = {
    destroyed: false,
    url: '',
    __listeners: listeners,
    /** 测试驱动事件路径（enter-html-full-screen 等）：同步派发给已注册监听 */
    __emit(event, ...args) {
      const cbs = listeners.get(event)
      if (!cbs) return
      for (const cb of [...cbs]) cb(...args)
    },
    on(event, cb) {
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event).add(cb)
    },
    isDestroyed() {
      return wc.destroyed
    },
    close() {
      wc.destroyed = true
    },
    loadURL(url) {
      wc.url = url
      return Promise.resolve()
    },
    executeJavaScript() {
      return Promise.resolve(undefined)
    },
    setWindowOpenHandler(handler) {
      wc.windowOpenHandler = handler
    },
    stopFindInPage() {},
    findInPage() {},
    reload() {},
    stop() {},
    focus() {},
    closeDevTools() {},
    navigationHistory: {
      canGoBack: () => false,
      canGoForward: () => false,
      goBack() {},
      goForward() {}
    },
    devToolsWebContents: null
  }
  return wc
}

export class WebContentsView {
  static instances = []
  constructor(options = {}) {
    this.options = options
    this.bounds = { x: 0, y: 0, width: 0, height: 0 }
    this.backgroundColor = null
    this.borderRadius = null
    this.webContents = createWebContents()
    WebContentsView.instances.push(this)
  }
  setBounds(rect) {
    this.bounds = { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
  }
  getBounds() {
    return { ...this.bounds }
  }
  setBackgroundColor(color) {
    this.backgroundColor = color
  }
  setBorderRadius(radius) {
    this.borderRadius = radius
  }
}

export const session = {
  fromPartition() {
    return {}
  }
}

export class BrowserWindow {}
