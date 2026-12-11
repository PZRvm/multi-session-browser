import { app } from 'electron'
import type { BrowserWindow, Rectangle } from 'electron'
import { createRequire } from 'node:module'
import { join } from 'node:path'

interface CornerBridge {
  apply: (
    handle: Buffer,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
  ) => boolean
}

let bridge: CornerBridge | undefined
let warned = false

/** 仅主进程使用；资源经现有 resources/** 与 asarUnpack 规则进入安装包。 */
export function applyNativeBottomCorners(
  window: BrowserWindow,
  bounds: Rectangle,
  radius: number
): void {
  if (process.platform !== 'darwin' || window.isDestroyed()) return
  try {
    bridge ??= createRequire(__filename)(
      join(app.getAppPath(), 'resources/native/browser-corners.node')
    ) as CornerBridge
    const { x, y, width, height } = bounds
    if (!bridge.apply(window.getNativeWindowHandle(), x, y, width, height, radius)) {
      throw new Error('未找到可裁切的窗口合成层，或已有其他蒙版')
    }
  } catch (error) {
    if (!warned) {
      warned = true
      console.warn('[browser] 原生网页底角裁切失败:', error)
    }
  }
}
