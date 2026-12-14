// 页内查找悬浮卡原生子窗口池（承载机制契约见 shared/findBarWindow.ts 头注释）：
// 每个宿主窗口（'main' 或独立窗口 id）至多一个透明无框子窗，懒创建、隐藏复用——
// 查找卡开合是 show/hide，销毁只随宿主窗口生命周期（dispose 级联）。
// 与扩展面板池（extensions/panel.ts）的三处刻意分歧：
// 1. 无 blur 关闭——Chrome 查找条失焦不关闭（点网页保留查找态）；
// 2. 固定尺寸胶囊卡（无 preferred-size 探测），锚定焦点窗格内容区右上角内侧；
// 3. 双向数据流：宿主 shell → data 推送子窗；子窗 input/action → 转发回宿主 shell。
// 本模块不含任何 IPC handler（通道装配在 browser/ipc.ts 查找条子窗域，分层同
// registry/manager 惯例）。

import { BrowserWindow } from 'electron'
import type { WebContents } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { installShellInputGuard } from '../inputGuard'
import { getCurrentLanguage } from '../i18n'
import { preserveWindowTransparency } from '../appearance'
import {
  FIND_BAR_CARD_HEIGHT,
  FIND_BAR_CARD_WIDTH,
  FIND_BAR_CHANNELS,
  FIND_BAR_INSET,
  FIND_BAR_SHADOW_MARGIN,
  FIND_BAR_WINDOW_ROLE
} from '../../shared/findBarWindow'
import type { FindBarDataPayload, FindBarShowPayload } from '../../shared/findBarWindow'

export interface FindBarWindows {
  /**
   * 开/更新查找卡（幂等全量）：懒创建子窗、重定位、data 推送、显窗。返回 canPresent：
   * 焦点窗格内容区放不下卡片时拒绝展示（不建不显），false 由 ipc.ts 回传 shell 收回开合态
   */
  show(windowId: string, payload: FindBarShowPayload): boolean
  /** 收起查找卡：隐藏子窗（不销毁，复用） */
  hide(windowId: string): void
  /** 销毁子窗并出池（宿主窗口 closed 级联；已不在池时 no-op） */
  dispose(windowId: string): void
  /** sender 身份判别：sender 属池内子窗时返回宿主 windowId，否则 null（ipc 白名单校验用） */
  resolveOwnerOf(sender: WebContents): string | null
  /** data 转发（ipc.ts 收宿主 shell 推送后调）：定向送子窗 */
  pushData(windowId: string, data: FindBarDataPayload): void
  /** 阴影环带鼠标穿通切换（issue 2026-12-14 环带吞点击修复；扩展面板同款，forward:true
   * 让穿通态下 mousemove 仍达渲染端，光标回到卡片实域可切回接收态） */
  setMousePassthrough(windowId: string, enabled: boolean): void
}

/** 合成子窗屏幕位并裁定可呈现性：卡片右下锚定焦点窗格内容区右上角内侧（右缘/上缘
 *  各缩 FIND_BAR_INSET），水平钳制不出宿主内容区。窗格窄于卡片即拒绝展示。 */
function computeBounds(
  owner: BrowserWindow,
  anchor: FindBarShowPayload['anchor']
): { bounds: Electron.Rectangle; canPresent: boolean } {
  const content = owner.getContentBounds()
  const m = FIND_BAR_SHADOW_MARGIN
  const width = FIND_BAR_CARD_WIDTH + m * 2
  const height = FIND_BAR_CARD_HEIGHT + m * 2
  if (
    anchor.width < FIND_BAR_CARD_WIDTH + FIND_BAR_INSET * 2 ||
    anchor.height < FIND_BAR_CARD_HEIGHT + FIND_BAR_INSET * 2
  ) {
    return { bounds: { x: 0, y: 0, width: 0, height: 0 }, canPresent: false }
  }
  // 卡片在窗格内容区坐标系下的位置（钳制不出窗格右缘）
  const cardLeftInPane = Math.max(0, anchor.width - FIND_BAR_CARD_WIDTH - FIND_BAR_INSET)
  const x = Math.round(content.x + anchor.x + cardLeftInPane - m)
  const y = Math.round(content.y + anchor.y + FIND_BAR_INSET - m)
  return { bounds: { x, y, width, height }, canPresent: true }
}

export function createFindBarWindows(deps: {
  /** 宿主窗口解析：'main' → 主窗口显式引用，独立窗口 → 登记表现取（index.ts 注入） */
  getWindow: (windowId: string) => BrowserWindow | null
}): FindBarWindows {
  interface ChildEntry {
    win: BrowserWindow
    /** 页面脚本就绪（dom-ready，module script 监听已挂载）：就绪前 show 的数据缓存待 flush */
    ready: boolean
    /** 缓存锚点：宿主 move/resize 跟随重定位的数据源 */
    anchor: FindBarShowPayload['anchor']
    /** 就绪前最后一条 data（仅保留最新），就绪即 flush */
    pendingData: FindBarDataPayload | null
    /** 宿主 move/resize 跟随监听挂摘（show 挂、hide/dispose 摘，防泄漏） */
    detachFollow: () => void
    /** 当前穿通态（幂等去重，防 setIgnoreMouseEvents 抖动） */
    passthrough: boolean
  }

  const children = new Map<string, ChildEntry>()

  function hideEntry(entry: ChildEntry): void {
    if (!entry.win.isDestroyed() && entry.win.isVisible()) entry.win.hide()
  }

  /** 宿主移动或缩放时，按缓存锚点重定位（数据不变不重推） */
  function reposition(owner: BrowserWindow, entry: ChildEntry): void {
    const win = entry.win
    if (win.isDestroyed() || owner.isDestroyed()) return
    const { bounds, canPresent } = computeBounds(owner, entry.anchor)
    if (!canPresent) {
      // 窗格缩到放不下只隐藏不移位；复活由 shell 的下一次 show 接受驱动
      hideEntry(entry)
      return
    }
    win.setBounds(bounds)
  }

  function destroy(windowId: string): void {
    const entry = children.get(windowId)
    if (!entry) return
    children.delete(windowId)
    entry.detachFollow()
    if (!entry.win.isDestroyed()) entry.win.destroy()
  }

  function show(windowId: string, payload: FindBarShowPayload): boolean {
    const owner = deps.getWindow(windowId)
    if (!owner || owner.isDestroyed()) return false
    const existing = children.get(windowId)
    if (existing) {
      existing.anchor = payload.anchor
      const { bounds, canPresent } = computeBounds(owner, payload.anchor)
      if (!canPresent) {
        hideEntry(existing)
        return false
      }
      existing.win.setBounds(bounds)
      pushDataTo(existing, payload.data)
      if (!existing.win.isVisible()) existing.win.show()
      return true
    }

    // 懒创建：隐藏建窗，dom-ready flush 数据后显窗
    const initial = computeBounds(owner, payload.anchor)
    if (!initial.canPresent) return false
    const win = new BrowserWindow({
      x: initial.bounds.x,
      y: initial.bounds.y,
      width: initial.bounds.width,
      height: initial.bounds.height,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      // Chrome 查找条失焦不关闭：focusable:true 但不挂 blur-dismiss（面板刻意分歧 1）
      focusable: true,
      skipTaskbar: true,
      show: false,
      roundedCorners: false,
      hasShadow: false, // 阴影由子窗 CSS box-shadow 承担（透明角落不透原生方角投影）
      parent: owner,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        sandbox: false
      }
    })
    installShellInputGuard(win.webContents)
    // 透明窗防护（toolbarTooltip 同款先例）：外观控制器全窗 setBackgroundColor 循环
    // 会破坏透明合成——跳过循环
    preserveWindowTransparency(win)
    const entry: ChildEntry = {
      win,
      ready: false,
      anchor: payload.anchor,
      pendingData: payload.data,
      detachFollow: () => undefined,
      passthrough: false
    }
    children.set(windowId, entry)

    // 宿主 move/resize 跟随：缓存锚点 + 现取内容区原点重算（show 挂、hide/dispose 摘）
    const follow = (): void => reposition(owner, entry)
    owner.on('move', follow)
    owner.on('resize', follow)
    entry.detachFollow = () => {
      owner.removeListener('move', follow)
      owner.removeListener('resize', follow)
    }

    // 池一致性兜底：任何路径导致子窗关闭都清池摘监听（closed 事件也覆盖 destroy）
    win.once('closed', () => {
      const current = children.get(windowId)
      if (current?.win === win) {
        children.delete(windowId)
        current.detachFollow()
      }
    })
    // 渲染进程崩溃兜底：销毁出池，不留空白透明窗悬于页面上方
    win.webContents.on('render-process-gone', () => destroy(windowId))

    // dom-ready 后 <script type="module"> 入口的 data 订阅已挂接，flush 不丢首帧
    win.webContents.once('dom-ready', () => {
      if (win.isDestroyed()) return
      entry.ready = true
      if (entry.pendingData) {
        win.webContents.send(FIND_BAR_CHANNELS.data, entry.pendingData)
        entry.pendingData = null
      }
      if (!win.isVisible()) win.show()
    })

    // 同 renderer 入口 + query 子窗角色（扩展面板同款双路径）
    const query = { role: FIND_BAR_WINDOW_ROLE, lang: getCurrentLanguage() }
    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      const qs = new URLSearchParams(query)
      win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}?${qs.toString()}`).catch(() => undefined)
    } else {
      win.loadFile(join(__dirname, '../renderer/index.html'), { query }).catch(() => undefined)
    }
    return true
  }

  function pushDataTo(entry: ChildEntry, data: FindBarDataPayload): void {
    if (entry.win.isDestroyed()) return
    if (entry.ready) entry.win.webContents.send(FIND_BAR_CHANNELS.data, data)
    else entry.pendingData = data
  }

  function hide(windowId: string): void {
    const entry = children.get(windowId)
    if (!entry || entry.win.isDestroyed()) return
    hideEntry(entry)
  }

  function resolveOwnerOf(sender: WebContents): string | null {
    for (const [windowId, entry] of children) {
      if (!entry.win.isDestroyed() && entry.win.webContents === sender) return windowId
    }
    return null
  }

  function pushData(windowId: string, data: FindBarDataPayload): void {
    const entry = children.get(windowId)
    if (!entry) return
    pushDataTo(entry, data)
  }

  function setMousePassthrough(windowId: string, enabled: boolean): void {
    const entry = children.get(windowId)
    if (!entry || entry.win.isDestroyed()) return
    if (entry.passthrough === enabled) return
    entry.passthrough = enabled
    // forward:true（扩展面板同款）：穿通态下 mousemove 仍达渲染端，可切回接收态
    entry.win.setIgnoreMouseEvents(enabled, { forward: true })
  }

  return { show, hide, dispose: destroy, resolveOwnerOf, pushData, setMousePassthrough }
}
