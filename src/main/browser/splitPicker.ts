// 分栏布局选择器的原生子窗口池（承载机制契约见 shared/splitPicker.ts 头注释）：
// 每个宿主窗口（'main' 或独立窗口 id）至多一个透明无框子窗，懒创建、隐藏复用——
// 面板开合只是 show/hide，销毁只随宿主窗口生命周期（dispose，index.ts 主窗 closed
// 钩子与 windows.ts 独立窗 closed 级联调用）。照 extensions/panel.ts 模式：
// focusable:true + blur 关闭（外点含页面区即关，Chrome 菜单语义）——blur 只 hide
// 复用，并推 closed 让宿主 shell 收回开合态；应用整体失焦（无任何窗口 isFocused）
// 不误关。子窗接鼠标（pick 上报，ipc.ts 白名单校验后转发宿主 shell）、接键盘（Esc
// 经 pick dismiss 上报）、不进任务栏；parent 归属宿主使其浮于宿主（含 WebContentsView
// 原生层）之上，面板打开期间页面保持可见，原生层零触碰。
// 定高模式（契约头注分歧 2）：五项一行网格无内容量变化，子窗高度确定性常量计算
//（SPLIT_PICKER_HEIGHT，preferred-size 自适应机制无必要）。定位照原型稿
// openSplitPopover：面板右缘对齐触发钮右缘、面板顶距钮底沿 SPLIT_PICKER_GAP，水平
// 钳制在宿主窗口与工作区内（窄窗退回工作区钳制）；工作区下方放不下整面板时拒绝
// 展示（show 返回 canPresent=false，shell 收回开合态）。宿主 move/resize 以缓存锚点
// 跟随重定位（监听随 show 挂、hide/dispose 摘）。本模块不含任何 IPC handler（通道
// 装配在 ipc.ts 分栏选择器子窗域，分层同 manager/registry 惯例）。

import { BrowserWindow, screen } from 'electron'
import type { WebContents } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { installShellInputGuard } from '../inputGuard'
import { getCurrentLanguage } from '../i18n'
import { preserveWindowTransparency } from '../appearance'
import {
  SPLIT_PICKER_CHANNELS,
  SPLIT_PICKER_GAP,
  SPLIT_PICKER_HEIGHT,
  SPLIT_PICKER_SHADOW_MARGIN,
  SPLIT_PICKER_WIDTH,
  SPLIT_PICKER_WINDOW_ROLE
} from '../../shared/splitPicker'
import type {
  SplitPickerAnchorPayload,
  SplitPickerDataPayload,
  SplitPickerShowPayload
} from '../../shared/splitPicker'

export interface SplitPickerWindows {
  /**
   * 开/更新面板（幂等全量）：懒创建子窗、重定位、data 推送、显窗。返回 canPresent：
   * 工作区下方空间放不下整面板高度时拒绝展示（不建不显），false 由 ipc.ts 回传 shell
   */
  show(windowId: string, payload: SplitPickerShowPayload): boolean
  /** 收起面板：隐藏子窗（不销毁，复用）；建窗就绪前到达的 hide 撤销未决的显窗 */
  hide(windowId: string): void
  /** 销毁子窗并出池（宿主窗口 closed 级联；已不在池时 no-op） */
  dispose(windowId: string): void
  /** sender 身份判别：sender 属池内子窗时返回宿主 windowId，否则 null（ipc 白名单校验用） */
  resolveOwnerOf(sender: WebContents): string | null
  /** 阴影环带鼠标穿通切换（渲染端按光标位置驱动）：忽略态环带点击穿透回宿主页面 */
  setMousePassthrough(windowId: string, enabled: boolean): void
}

/**
 * 合成子窗屏幕位并裁定可呈现性（原型稿 openSplitPopover 定位）：面板右缘对齐触发钮
 * 右缘（idealLeft = 钮右缘 − 面板宽），水平钳制宿主窗口（±8）与工作区（±4）取交集，
 * 窗口完全放不下时退回工作区钳制；顶端距钮底沿 SPLIT_PICKER_GAP。工作区下方放不下
 * 整面板高度时 canPresent=false（选择器是窗顶按钮下的短面板，不做逐轴移位与翻转到
 * 上方——拒绝语义与扩展面板一致，shell 收回开合态）
 */
function computeBounds(
  owner: BrowserWindow,
  anchor: SplitPickerAnchorPayload
): { bounds: Electron.Rectangle; canPresent: boolean } {
  const content = owner.getContentBounds()
  const m = SPLIT_PICKER_SHADOW_MARGIN
  const width = SPLIT_PICKER_WIDTH + m * 2
  const height = SPLIT_PICKER_HEIGHT + m * 2
  const anchorRight = content.x + anchor.x + anchor.width
  const top = Math.round(content.y + anchor.y + anchor.height + SPLIT_PICKER_GAP)
  const area = screen.getDisplayMatching({
    x: Math.round(anchorRight),
    y: top,
    width: 1,
    height: 1
  }).workArea

  const areaMinX = area.x + 4
  const areaMaxX = area.x + area.width - SPLIT_PICKER_WIDTH - 4
  const winMinX = content.x + 8
  const winMaxX = content.x + content.width - SPLIT_PICKER_WIDTH - 8
  const minLeft = Math.max(areaMinX, winMinX)
  const maxLeft = Math.min(areaMaxX, winMaxX)
  const idealLeft = Math.round(anchorRight - SPLIT_PICKER_WIDTH)
  const panelLeft =
    minLeft <= maxLeft
      ? Math.max(minLeft, Math.min(idealLeft, maxLeft))
      : Math.max(areaMinX, Math.min(idealLeft, areaMaxX))
  const x = panelLeft - m
  const y = top - m
  const canPresent = area.y + area.height - top >= SPLIT_PICKER_HEIGHT
  return { bounds: { x, y, width, height: canPresent ? height : 0 }, canPresent }
}

export function createSplitPickerWindows(deps: {
  /** 宿主窗口解析：'main' → 主窗口显式引用，独立窗口 → 登记表现取（index.ts 注入） */
  getWindow: (windowId: string) => BrowserWindow | null
}): SplitPickerWindows {
  interface ChildEntry {
    win: BrowserWindow
    /** 页面脚本就绪（dom-ready，模块求值期 data 订阅已挂载）：就绪前 show 的数据缓存待 flush */
    ready: boolean
    /** 窗口首帧绘制就绪（ready-to-show） */
    winReady: boolean
    /** 面板是否应可见（hide/blur 可先于首帧就绪到达，就绪时据此决定是否显窗） */
    visible: boolean
    /** 缓存锚点与当前预设：宿主 move/resize 跟随重定位的数据源 */
    anchor: SplitPickerAnchorPayload
    currentPreset: SplitPickerShowPayload['currentPreset']
    /** 就绪前最后一条 show 的数据（仅保留最新），就绪即 flush */
    pendingData: SplitPickerDataPayload | null
    /** 宿主 move/resize 跟随监听挂摘（show 挂、hide/dispose 摘，防泄漏） */
    detachFollow: () => void
    /** 鼠标穿通态镜像（去重用） */
    passthrough: boolean
  }

  const children = new Map<string, ChildEntry>()

  /** hide 复用式收起（不销毁，不推 closed——收合驱动源是宿主 shell 本侧状态机） */
  function hideEntry(entry: ChildEntry): void {
    entry.visible = false
    entry.pendingData = null
    entry.passthrough = false
    if (!entry.win.isDestroyed()) {
      entry.win.setIgnoreMouseEvents(false)
      if (entry.win.isVisible()) entry.win.hide()
    }
  }

  /** 宿主移动或缩放时按缓存锚点重定位（定高无空间收窄路径，放不下只隐藏不移位） */
  function reposition(owner: BrowserWindow, entry: ChildEntry): void {
    const win = entry.win
    if (win.isDestroyed() || owner.isDestroyed()) return
    const { bounds, canPresent } = computeBounds(owner, entry.anchor)
    if (!canPresent) {
      hideEntry(entry)
      return
    }
    win.setBounds(bounds)
    if (entry.winReady && entry.ready && entry.visible && !win.isVisible()) win.show()
  }

  function destroy(windowId: string): void {
    const entry = children.get(windowId)
    if (!entry) return
    children.delete(windowId)
    entry.detachFollow()
    if (!entry.win.isDestroyed()) entry.win.destroy()
    console.log(`[split-picker] 子窗已销毁（宿主 ${windowId}）`)
  }

  function show(windowId: string, payload: SplitPickerShowPayload): boolean {
    const owner = deps.getWindow(windowId)
    if (!owner || owner.isDestroyed()) return false
    const existing = children.get(windowId)
    if (existing) {
      existing.anchor = payload.anchor
      existing.currentPreset = payload.currentPreset
      existing.visible = true
      // 复显重置穿通态：隐藏期若停在忽略态，复显后鼠标落面板实域无接管路径
      if (existing.passthrough) {
        existing.passthrough = false
        if (!existing.win.isDestroyed()) existing.win.setIgnoreMouseEvents(false)
      }
      const { bounds, canPresent } = computeBounds(owner, existing.anchor)
      if (!canPresent) {
        hideEntry(existing)
        return false
      }
      existing.win.setBounds(bounds)
      const data: SplitPickerDataPayload = { currentPreset: payload.currentPreset }
      if (!existing.win.isDestroyed()) {
        if (existing.ready) {
          existing.win.webContents.send(SPLIT_PICKER_CHANNELS.data, data)
          if (existing.winReady && existing.visible && !existing.win.isVisible())
            existing.win.show()
        } else {
          existing.pendingData = data
        }
      }
      return true
    }

    // 懒创建：隐藏建窗，data flush 就绪后显窗（面板取焦供 blur 关闭语义）
    const initial = computeBounds(owner, payload.anchor)
    if (!initial.canPresent) return false
    const data: SplitPickerDataPayload = { currentPreset: payload.currentPreset }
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
      // focusable:true（扩展面板分歧 1 同款）：面板收键盘（Esc dismiss）且外点含页面
      // 区即 blur 关闭（Chrome 菜单语义；建议子窗键盘恒在宿主地址栏故 focusable:false）
      focusable: true,
      skipTaskbar: true,
      show: false,
      roundedCorners: false,
      hasShadow: false, // 阴影由子窗 CSS box-shadow 承担（透明角落三角不透原生方角投影）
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
      winReady: false,
      visible: true,
      anchor: payload.anchor,
      currentPreset: payload.currentPreset,
      pendingData: data,
      passthrough: false,
      detachFollow: () => undefined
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

    // blur 关闭（扩展面板守卫同款——应用整体失焦不误关；DevTools 打开不销毁正在
    // 初始化的面板）。blur 只 hide 复用，closed 推送宿主 shell 收开合态
    win.on('blur', () => {
      if (!entry.visible) return
      if (win.webContents.isDevToolsOpened()) return
      if (!BrowserWindow.getAllWindows().some((window) => window.isFocused())) return
      if (!children.get(windowId)) return
      hideEntry(entry)
      deps.getWindow(windowId)?.webContents.send(SPLIT_PICKER_CHANNELS.closed, {})
      console.log(`[split-picker] 面板失焦关闭（宿主 ${windowId}）`)
    })

    // dom-ready 后模块求值期的 data 订阅已挂接（SplitPickerWindow 模块级订阅先于
    // React 挂载），此时 flush pendingData 不会早于监听器注册而丢首帧
    win.webContents.once('dom-ready', () => {
      if (win.isDestroyed()) return
      entry.ready = true
      if (entry.pendingData) {
        win.webContents.send(SPLIT_PICKER_CHANNELS.data, entry.pendingData)
        entry.pendingData = null
      }
      if (entry.winReady && entry.visible && !win.isVisible()) win.show()
    })

    win.once('ready-to-show', () => {
      if (win.isDestroyed()) return
      entry.winReady = true
      if (entry.ready && entry.visible && !win.isVisible()) win.show()
    })

    // 同 renderer 入口 + query 子窗角色（建议子窗同款双路径）；catch 静默 dispose
    // 销毁期在途加载的 ERR_ABORTED。语言 = 建窗时刻（懒建池已存活子窗的语言更新走
    // settings:changed 推送）
    const query = { role: SPLIT_PICKER_WINDOW_ROLE, lang: getCurrentLanguage() }
    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      const qs = new URLSearchParams(query)
      win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}?${qs.toString()}`).catch(() => undefined)
    } else {
      win.loadFile(join(__dirname, '../renderer/index.html'), { query }).catch(() => undefined)
    }
    console.log(`[split-picker] 子窗已创建（宿主 ${windowId}）`)
    return true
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

  function setMousePassthrough(windowId: string, enabled: boolean): void {
    const entry = children.get(windowId)
    if (!entry || entry.win.isDestroyed()) return
    if (entry.passthrough === enabled) return
    entry.passthrough = enabled
    // forward: 忽略态下 mousemove 仍达渲染端，光标回到面板实域可切回接收态
    entry.win.setIgnoreMouseEvents(enabled, { forward: true })
  }

  return { show, hide, dispose: destroy, resolveOwnerOf, setMousePassthrough }
}
