import { app } from 'electron'
import type { BrowserWindow, Rectangle } from 'electron'
import { createRequire } from 'node:module'
import { join } from 'node:path'

export interface CornerRect {
  x: number
  y: number
  width: number
  height: number
  radius: number
}

interface CornerBridge {
  applyMulti: (handle: Buffer, rectsFlat: number[], images: Buffer[]) => boolean
  enableInstantZoom: (handle: Buffer) => boolean
}

interface CornerState {
  rects: CornerRect[]
  revision: number
  pending: boolean
  // 每个半径>0 矩形两张（左、右底角），按矩形顺序平铺
  images: Buffer[] | null
}

let bridge: CornerBridge | undefined
// 瞬时类失败（底图为空、采样期窗口销毁等）只告警一次，防止 resize 循环刷屏
let warned = false
// 持久类失败（桥加载失败/合成层缺失/蒙版冲突）按 30 秒冷却重复告警：一次性旗标会把
// Electron 升级后合成层类名变更这类持久失败吞成永久静默（2026-12-11 审查项）
const PAINT_WARN_COOLDOWN_MS = 30_000
let lastPaintWarnAt = 0
const states = new WeakMap<BrowserWindow, CornerState>()

function logCornerFailure(error: unknown): void {
  console.warn('[browser] 原生网页底角裁切失败:', error)
}

function hasRoundedRect(state: CornerState): boolean {
  return state.rects.some((rect) => rect.radius > 0)
}

function getBridge(): CornerBridge {
  return (bridge ??= createRequire(__filename)(
    join(app.getAppPath(), 'resources/native/browser-corners.node')
  ) as CornerBridge)
}

export function enableInstantNativeZoom(window: BrowserWindow): void {
  if (process.platform !== 'darwin' || window.isDestroyed()) return
  try {
    if (!getBridge().enableInstantZoom(window.getNativeWindowHandle()))
      throw new Error('原生窗口不支持调整 Zoom 动画')
  } catch (error) {
    console.warn('[browser] 窗口沿用系统 Zoom 动画:', error)
  }
}

function paint(window: BrowserWindow, state: CornerState): void {
  const rectsFlat: number[] = []
  let roundedCount = 0
  for (const rect of state.rects) {
    rectsFlat.push(rect.x, rect.y, rect.width, rect.height, rect.radius)
    if (rect.radius > 0) roundedCount++
  }
  // 底图数不符时传空数组：仅全 0 半径（无圆角）布局合法（0 === 0×2 过桥校验，兼作旧
  // 蒙版清理）；圆角>0 时桥必抛「缺少界面底图」——调用方须保证底图就绪或交给 refresh
  // 采样补画，不要带空图直涂（2026-12-13 用户报告的启动刷错根因）。
  const images = state.images && state.images.length === roundedCount * 2 ? state.images : []
  if (!getBridge().applyMulti(window.getNativeWindowHandle(), rectsFlat, images))
    throw new Error('未找到可裁切的窗口合成层，或已有其他蒙版')
}

function warn(error: unknown): void {
  if (warned) return
  warned = true
  logCornerFailure(error)
}

/** 持久类失败：每次冷却窗口到期即重告，升级后类名变更等持久故障不静默 */
function warnPaint(error: unknown): void {
  const now = Date.now()
  if (now - lastPaintWarnAt < PAINT_WARN_COOLDOWN_MS) return
  lastPaintWarnAt = now
  logCornerFailure(error)
}

async function refresh(window: BrowserWindow, state: CornerState): Promise<void> {
  if (state.pending || !window.isVisible() || window.isMinimized()) return
  state.pending = true
  try {
    while (!window.isDestroyed() && hasRoundedRect(state) && window.isVisible()) {
      const revision = state.revision
      // 主题 IPC 与壳层绘制完成后再取像素，底图只来自壳层 renderer，不含网页子视图。
      await window.webContents.executeJavaScript(
        'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))'
      )
      if (window.isDestroyed() || !hasRoundedRect(state) || !window.isVisible()) return
      if (revision !== state.revision) continue
      const rounded = state.rects.filter((rect) => rect.radius > 0)
      // 每个圆角矩形采左右两张 r×r 角图，顺序与 applyMulti 的 images 一致。
      const images = await Promise.all(
        rounded.flatMap((rect) => [
          window.webContents.capturePage(
            {
              x: rect.x,
              y: rect.y + rect.height - rect.radius,
              width: rect.radius,
              height: rect.radius
            },
            { stayHidden: true }
          ),
          window.webContents.capturePage(
            {
              x: rect.x + rect.width - rect.radius,
              y: rect.y + rect.height - rect.radius,
              width: rect.radius,
              height: rect.radius
            },
            { stayHidden: true }
          )
        ])
      )
      if (window.isDestroyed() || !hasRoundedRect(state)) return
      if (revision !== state.revision) continue
      if (images.some((image) => image.isEmpty())) throw new Error('窗口角落底图为空')
      state.images = images.map((image) => image.toPNG())
      try {
        paint(window, state)
      } catch (error) {
        warnPaint(error)
      }
      return
    }
  } catch (error) {
    if (!window.isDestroyed()) warn(error)
  } finally {
    state.pending = false
  }
}

function ensureState(window: BrowserWindow): CornerState {
  let state = states.get(window)
  if (!state) {
    state = { rects: [], revision: 0, pending: false, images: null }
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
  return state
}

/** 多矩形入口：一次写入全部窗格矩形并应用底角；半径 0 的矩形只参与布局，不裁切。 */
export function applyNativeBottomCornersList(window: BrowserWindow, rects: CornerRect[]): void {
  if (process.platform !== 'darwin' || window.isDestroyed()) return
  const state = ensureState(window)
  state.rects = rects.map((rect) => ({ ...rect }))
  state.revision++
  const roundedCount = state.rects.filter((rect) => rect.radius > 0).length
  // 底图未就绪（首次绘制/圆角数变化后）时跳过直涂——桥硬性校验底图数 = 圆角矩形×2，
  // 带空图调桥必抛「缺少界面底图」（从不成功的死路），实际生效的补画一直在 refresh。
  // 仅全 0 半径（无圆角）布局例外：空图合法，涂一层无裁切蒙版兼作旧蒙版清理。
  if (roundedCount === 0 || (state.images !== null && state.images.length === roundedCount * 2)) {
    try {
      paint(window, state)
    } catch (error) {
      warnPaint(error)
    }
  }
  void refresh(window, state)
}

/** 兼容旧单矩形入口：签名与行为不变，内部委托列表入口（单元素列表）。 */
export function applyNativeBottomCorners(
  window: BrowserWindow,
  bounds: Rectangle,
  radius: number
): void {
  applyNativeBottomCornersList(window, [
    { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, radius }
  ])
}
