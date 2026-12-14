import { View } from 'electron'
import type { BrowserWindow, Rectangle } from 'electron'

/**
 * 底部双角圆角布局容器（顶部两角保持直角）：
 * Electron `View.setBorderRadius(r)` 仅支持四角统一半径。两层 `View` 为支持子视图
 * 裁切的平台提供底角布局：
 * - `outer` 挂入宿主窗口 `contentView`，按目标矩形定位、不设圆角（充当矩形裁切口）；
 * - `inner` 作为 `outer` 唯一子视图，当 `r > 0` 时向上伸出 `r`（`y = -r, height = h + r`）
 *   并设置 `inner.setBorderRadius(r)`，使顶部两角被 `outer` 上缘自然裁成直角、底部两角
 *   保留 `r` 圆角；内容子视图在 `inner` 内向下补偿 `r`（`y + r`），且自身圆角归 0。
 *
 * macOS 的原生网页另经窗口合成层裁切，但本容器**不再自行调用**原生底角桥
 * （2026-12-12 验收修复）：蒙版状态按窗口存一份，分栏后同窗口有多个容器同时挂入，
 * 各自调用会互相覆盖（后到者清掉先到者的蒙版），四宫格下只剩最后一个窗格有圆弧。
 * 合成层裁切改由 manager 按窗口聚合全部挂入容器的矩形后一次写入
 * （applyNativeBottomCornersList，见 manager.applyNativeCornersFor）；本容器只负责
 * 两层 View 布局并经 getLayout 暴露「矩形 + 实际生效半径」供聚合。
 */
export interface BottomRoundedContainer {
  attachTo: (win: BrowserWindow) => void
  detach: () => void
  isAttachedTo: (win: BrowserWindow) => boolean
  addChild: (child: View, index?: number) => void
  removeChild: (child: View) => void
  setLayout: (rect: Rectangle, radius: number) => void
  setChildBounds: (child: View, localRect: Rectangle) => void
  /** 当前矩形与实际生效的圆角半径（聚合合成层裁切用；退化直角时 radius 为 0） */
  getLayout: () => { rect: Rectangle; radius: number }
  /** 当前挂入的宿主窗口（未挂入为 null） */
  getOwner: () => BrowserWindow | null
}

export function createBottomRoundedContainer(): BottomRoundedContainer {
  const outer = new View()
  const inner = new View()
  outer.addChildView(inner)

  let owner: BrowserWindow | null = null
  let currentRadius = 0
  let canRoundCorners = true
  let currentRect: Rectangle = { x: 0, y: 0, width: 0, height: 0 }

  function attachTo(win: BrowserWindow): void {
    if (win.isDestroyed()) return
    if (owner && owner !== win) detach()
    owner = win
    if (!win.contentView.children.includes(outer)) {
      win.contentView.addChildView(outer)
    }
  }

  function detach(): void {
    if (owner && !owner.isDestroyed() && owner.contentView.children.includes(outer)) {
      owner.contentView.removeChildView(outer)
    }
    owner = null
  }

  function isAttachedTo(win: BrowserWindow): boolean {
    if (win.isDestroyed()) return false
    return owner === win && win.contentView.children.includes(outer)
  }

  function addChild(child: View, index?: number): void {
    if (!inner.children.includes(child)) {
      inner.addChildView(child, index)
    }
  }

  function removeChild(child: View): void {
    if (inner.children.includes(child)) {
      inner.removeChildView(child)
    }
  }

  function setLayout(rect: Rectangle, radius: number): void {
    const width = Math.max(0, Math.round(rect.width))
    const height = Math.max(0, Math.round(rect.height))
    const x = Math.round(rect.x)
    const y = Math.round(rect.y)
    currentRect = { x, y, width, height }

    outer.setBounds({ x, y, width, height })

    // 高度不足或隐藏态（width/height <= 0）时退化直角，避免负偏移裁切异常；
    // 半径同时按宽/高一半钳制（issue 2026-12-10 可维护性项 4 的对称防御：窗口
    // minWidth=1080 使该路径日常不可达，但两层 View 负偏移在窄矩形同样需要钳制）
    const requestedRadius =
      width > 0 && height > 0 && radius > 0
        ? Math.min(Math.round(radius), Math.floor(height / 2), Math.floor(width / 2))
        : 0

    let appliedRadius = 0
    if (canRoundCorners && requestedRadius > 0) {
      try {
        inner.setBorderRadius(requestedRadius)
        appliedRadius = requestedRadius
      } catch {
        canRoundCorners = false
      }
    } else if (canRoundCorners) {
      try {
        inner.setBorderRadius(0)
      } catch {
        canRoundCorners = false
      }
    }

    currentRadius = appliedRadius
    inner.setBounds({
      x: 0,
      y: -appliedRadius,
      width,
      height: height + appliedRadius
    })
  }

  function setChildBounds(child: View, localRect: Rectangle): void {
    child.setBounds({
      x: Math.round(localRect.x),
      y: Math.round(localRect.y) + currentRadius,
      width: Math.round(localRect.width),
      height: Math.round(localRect.height)
    })
  }

  return {
    attachTo,
    detach,
    isAttachedTo,
    addChild,
    removeChild,
    setLayout,
    setChildBounds,
    getLayout: () => ({ rect: { ...currentRect }, radius: currentRadius }),
    getOwner: () => owner
  }
}
