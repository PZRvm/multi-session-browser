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
    radius: number,
    left?: Buffer,
    right?: Buffer
  ) => boolean
}

interface CornerState {
  bounds: Rectangle
  radius: number
  revision: number
  pending: boolean
  images: [Buffer, Buffer] | null
}

let bridge: CornerBridge | undefined
let warned = false
const states = new WeakMap<BrowserWindow, CornerState>()

function paint(window: BrowserWindow, state: CornerState): void {
  bridge ??= createRequire(__filename)(
    join(app.getAppPath(), 'resources/native/browser-corners.node')
  ) as CornerBridge
  const { x, y, width, height } = state.bounds
  const images = state.images
  if (state.radius > 0 && !images) return
  const args: [Buffer, number, number, number, number, number] = [
    window.getNativeWindowHandle(),
    x,
    y,
    width,
    height,
    state.radius
  ]
  const applied =
    images && state.radius > 0 ? bridge.apply(...args, ...images) : bridge.apply(...args)
  if (!applied) throw new Error('未找到可裁切的窗口合成层，或已有其他蒙版')
}

function warn(error: unknown): void {
  if (warned) return
  warned = true
  console.warn('[browser] 原生网页底角裁切失败:', error)
}

async function refresh(window: BrowserWindow, state: CornerState): Promise<void> {
  if (state.pending || !window.isVisible() || window.isMinimized()) return
  state.pending = true
  try {
    while (!window.isDestroyed() && state.radius > 0 && window.isVisible()) {
      const revision = state.revision
      // 主题 IPC 与壳层绘制完成后再取像素，底图只来自壳层 renderer，不含网页子视图。
      await window.webContents.executeJavaScript(
        'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))'
      )
      if (window.isDestroyed() || state.radius <= 0 || !window.isVisible()) return
      if (revision !== state.revision) continue
      const { x, y, width, height } = state.bounds
      const radius = state.radius
      const images = await Promise.all([
        window.webContents.capturePage(
          { x, y: y + height - radius, width: radius, height: radius },
          { stayHidden: true }
        ),
        window.webContents.capturePage(
          { x: x + width - radius, y: y + height - radius, width: radius, height: radius },
          { stayHidden: true }
        )
      ])
      if (window.isDestroyed() || state.radius <= 0) return
      if (revision !== state.revision) continue
      if (images.some((image) => image.isEmpty())) throw new Error('窗口角落底图为空')
      state.images = [images[0].toPNG(), images[1].toPNG()]
      paint(window, state)
      return
    }
  } catch (error) {
    if (!window.isDestroyed()) warn(error)
  } finally {
    state.pending = false
  }
}

/** 仅主进程使用；资源经现有 resources/** 与 asarUnpack 规则进入安装包。 */
export function applyNativeBottomCorners(
  window: BrowserWindow,
  bounds: Rectangle,
  radius: number
): void {
  if (process.platform !== 'darwin' || window.isDestroyed()) return
  let state = states.get(window)
  if (!state) {
    state = { bounds, radius, revision: 0, pending: false, images: null }
    states.set(window, state)
    const current = state
    window.on('show', () => void refresh(window, current))
    window.on('restore', () => void refresh(window, current))
    window.webContents.on('did-finish-load', () => void refresh(window, current))
    window.once('closed', () => {
      current.revision++
      current.images = null
    })
  }
  state.bounds = { ...bounds }
  state.radius = radius
  state.revision++
  try {
    paint(window, state)
  } catch (error) {
    warn(error)
  }
  void refresh(window, state)
}
