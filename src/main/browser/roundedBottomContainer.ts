import { View } from 'electron'
import type { BrowserWindow, Rectangle } from 'electron'
import { applyNativeBottomCorners } from './nativeBottomCorners'

/**
 * 底部双角圆角布局容器（顶部两角保持直角）：
 * Electron `View.setBorderRadius(r)` 仅支持四角统一半径。两层 `View` 为支持子视图
 * 裁切的平台提供底角布局；macOS 的原生网页另经窗口合成层裁切：
 * - `outer` 挂入宿主窗口 `contentView`，按目标矩形定位、不设圆角（充当矩形裁切口）；
 * - `inner` 作为 `outer` 唯一子视图，当 `r > 0` 时向上伸出 `r`（`y = -r, height = h + r`）
 *   并设置 `inner.setBorderRadius(r)`，使顶部两角被 `outer` 上缘自然裁成直角、底部两角
 *   保留 `r` 圆角；内容子视图在 `inner` 内向下补偿 `r`（`y + r`），且自身圆角归 0。
 */
export interface BottomRoundedContainer {
  attachTo: (win: BrowserWindow) => void
  detach: () => void
  isAttachedTo: (win: BrowserWindow) => boolean
  addChild: (child: View, index?: number) => void
  removeChild: (child: View) => void
  setLayout: (rect: Rectangle, radius: number) => void
  setChildBounds: (child: View, localRect: Rectangle) => void
}

export function createBottomRoundedContainer(): BottomRoundedContainer {
  const outer = new View()
  const inner = new View()
  outer.addChildView(inner)

  let owner: BrowserWindow | null = null
  let currentRadius = 0
  let canRoundCorners = true
  let currentRect: Rectangle = { x: 0, y: 0, width: 0, height: 0 }
  let refresh: ReturnType<typeof setImmediate> | null = null

  function refreshNativeCorners(): void {
    if (refresh) return
    refresh = setImmediate(() => {
      refresh = null
      if (owner && !owner.isDestroyed()) {
        applyNativeBottomCorners(owner, currentRect, currentRadius)
      }
    })
  }

  function attachTo(win: BrowserWindow): void {
    if (win.isDestroyed()) return
    if (owner && owner !== win) detach()
    owner = win
    if (!win.contentView.children.includes(outer)) {
      win.contentView.addChildView(outer)
    }
    refreshNativeCorners()
  }

  function detach(): void {
    if (refresh) clearImmediate(refresh)
    refresh = null
    if (owner && !owner.isDestroyed()) applyNativeBottomCorners(owner, currentRect, 0)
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

    // 高度不足或隐藏态（width/height <= 0）时退化直角，避免负偏移裁切异常
    const requestedRadius =
      width > 0 && height > 0 && radius > 0
        ? Math.min(Math.round(radius), Math.floor(height / 2))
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
    refreshNativeCorners()
  }

  function setChildBounds(child: View, localRect: Rectangle): void {
    child.setBounds({
      x: Math.round(localRect.x),
      y: Math.round(localRect.y) + currentRadius,
      width: Math.round(localRect.width),
      height: Math.round(localRect.height)
    })
    refreshNativeCorners()
  }

  return {
    attachTo,
    detach,
    isAttachedTo,
    addChild,
    removeChild,
    setLayout,
    setChildBounds
  }
}
