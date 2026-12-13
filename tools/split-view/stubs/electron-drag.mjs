/* eslint @typescript-eslint/explicit-function-return-type: off, @typescript-eslint/no-empty-function: off -- 测试桩（dragging.test.mjs 专用，不参与生产构建） */

// Electron 桩（dragging.test.mjs 专用）：screen.getCursorScreenPoint 可变光标 +
// WebContentsView 最小面（dropHighlight 的覆盖层视图经此登记，实例序 = 创建序）。
// 与 electron.mjs（manager 专用）分文件：本桩不需要 session/浏览器域桩面，manager
// 桩不含 screen——两套测试各取所需，互不污染。

function createWebContents() {
  const wc = {
    destroyed: false,
    url: '',
    on() {},
    isDestroyed() {
      return wc.destroyed
    },
    close() {
      wc.destroyed = true
    },
    loadURL(url) {
      wc.url = url
      return Promise.resolve()
    }
  }
  return wc
}

export class WebContentsView {
  static instances = []
  constructor(options = {}) {
    this.options = options
    this.bounds = { x: 0, y: 0, width: 0, height: 0 }
    this.backgroundColor = null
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
}

/** 测试驱动光标位置（dragging 的轮询与 dragStart 初值共用此读数） */
export const screen = {
  __cursor: { x: 0, y: 0 },
  getCursorScreenPoint() {
    return { ...screen.__cursor }
  }
}
