/* eslint @typescript-eslint/explicit-function-return-type: off, @typescript-eslint/no-empty-function: off -- 测试桩（manager.test.mjs 专用，不参与生产构建） */

// BottomRoundedContainer 桩（manager.test.mjs 专用）：记录型 stub——挂载状态、布局
// 矩形序列与子视图边界全部记录在 __state 供断言（applyWindowLayout 逐窗格矩形的
// 原生视图层验证面）。containers 按创建序登记（与 tab 创建序一一对应）。

export const containers = []

export function createBottomRoundedContainer() {
  const state = {
    attachedTo: null,
    layout: null, // { rect, radius } 最近一次 setLayout
    children: [],
    childBounds: new Map() // child → 最近一次 localRect
  }
  const host = {
    __state: state,
    attachTo(win) {
      state.attachedTo = win
    },
    detach() {
      state.attachedTo = null
    },
    isAttachedTo(win) {
      return state.attachedTo === win
    },
    addChild(child) {
      if (!state.children.includes(child)) state.children.push(child)
    },
    removeChild(child) {
      state.children = state.children.filter((item) => item !== child)
    },
    setLayout(rect, radius) {
      state.layout = {
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        radius
      }
    },
    setChildBounds(child, localRect) {
      state.childBounds.set(child, {
        x: localRect.x,
        y: localRect.y,
        width: localRect.width,
        height: localRect.height
      })
    },
    // 2026-12-12 验收修复：容器不再自行调原生底角桥，改由 manager 按窗口聚合——
    // getLayout 供聚合读取「矩形 + 实际生效半径」
    getLayout() {
      return state.layout
        ? { rect: { ...state.layout.rect }, radius: state.layout.radius }
        : { rect: { x: 0, y: 0, width: 0, height: 0 }, radius: 0 }
    },
    getOwner() {
      return state.attachedTo
    }
  }
  containers.push(host)
  return host
}
