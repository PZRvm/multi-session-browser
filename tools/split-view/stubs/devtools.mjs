/* eslint @typescript-eslint/explicit-function-return-type: off, @typescript-eslint/no-empty-function: off -- 测试桩（manager.test.mjs 专用，不参与生产构建） */

// DevToolsHost 桩（manager.test.mjs 专用）：记录 attach/detach/bounds/radius 的最小面。

export function createDevToolsHost(page, onClose) {
  const host = {
    page,
    onClose,
    clipHost: null,
    attachedTo: null,
    bounds: null,
    radius: null,
    opened: false,
    closed: false,
    open() {
      host.opened = true
    },
    attach(win, bounds, clipHost) {
      host.attachedTo = win
      host.clipHost = clipHost
      host.bounds = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }
    },
    detach() {
      host.attachedTo = null
    },
    setBounds(bounds) {
      host.bounds = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }
    },
    setRadius(radius) {
      host.radius = radius
    },
    close() {
      host.closed = true
      host.opened = false
      host.attachedTo = null
    }
  }
  return host
}
