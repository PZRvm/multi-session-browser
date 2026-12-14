import { handleUpdateMutation } from '../updatePreparation'
// 浏览器 IPC handlers：五十条通道（浏览器域 32 条（26 命令 + 6 推送，含分栏命令
// apply-split-preset / split-pane / set-split-ratio / focus-pane 与 tab 右键菜单
// popup-tab-menu——本通道为 close-pane 退役后的 1:1 置换，总数不变）+ 建议子窗域
// 7 条（原生子窗口化专项：4 命令 + 3 推送）+ 扩展面板子窗域 4 条 + 分栏选择器子窗域
// 7 条（2026-12-11 分栏 B7：3 命令 + 4 推送/承载））的装配层。
// 命令一律先经 registry.resolveSenderScope 按来源窗口解析作用域——主窗口来源
//（sender 属主窗口 webContents）→ 激活会话的 'main' 作用域（现行为）；独立窗口来源
// → windows.ts 登记的绑定会话的该窗口作用域；未知窗口/已销毁/绑定会话失效一律抛
// 中文错误拒绝（契约点 3，通道名与 payload 零变更）。
// 推送（stateChanged/focusAddress/dragHover/historyChanged）按快照/请求/悬停/条目的
// windowId 会话归属定向发对应窗口，不盲发主窗口；主窗口空态快照（emptySnapshot）恒属
// 'main'，自然只发主窗口。阶段 9：tear-off 的 IPC 通道随临时右键菜单入口退役（建窗/
// 迁移编排下沉 registry 内部接口，由拖拽控制器复用）；拖拽通道（tab-drag-start/end
// 命令 + tab-drag-hover 推送）在此接线。阶段 10：dragInsert 插入位上报命令在此接线
//（hint 尽力而为语义——结构守卫后的匹配校验不符静默返回 ok，不抛错）。地址栏历史
// 补全：historyGet 命令（作用域会话解析，renderer 不传 sessionId）+ historyChanged
// 增量推送（dragHover 同款定向集合）在此接线（契约见 shared/history.ts）。
// 页内查找（会话网页内查找开发计划 2.4）：findStart/findStop 命令作用于来源窗口作用域
// 激活 Tab 的 webContents（text 非空 ≤ FIND_TEXT_MAX 守卫；stop 后 focus 归还页面焦点）；
// findRequest 推送为 focus-address 同构定向，findResult 按 Tab 归属窗口定向。
// 通道名一律取自 shared/browser 的 BROWSER_CHANNELS 与 shared/history 的
// HISTORY_CHANNELS，禁止手写字符串。
// 入参先过运行时守卫（shared 中的 payload 类型只是编译期约定，跨 IPC 边界不可信任）。

import { BrowserWindow, dialog, ipcMain, Menu, MenuItem } from 'electron'
import type { IpcMainInvokeEvent, WebContents } from 'electron'
import {
  BROWSER_CHANNELS,
  FIND_TEXT_MAX,
  WINDOW_ID_MAIN,
  type ApplySplitPresetPayload,
  type BrowserSnapshot,
  type FocusPanePayload,
  type OkResult,
  type PanesBoundsPayload,
  type SetSplitRatioPayload,
  type SplitPaneCommandPayload,
  type TabDragOutcome,
  type TabDragPreviewPayload
} from '../../shared/browser'
import type { SplitDirection, SplitPreset } from '../../shared/splitLayout'
import { HISTORY_CHANNELS, SUGGEST_MAX_RESULTS } from '../../shared/history'
import type { HistoryEntry } from '../../shared/history'
import { OMNIBOX_SUGGEST_CHANNELS, SUGGEST_TEXT_MAX } from '../../shared/omniboxSuggest'
import type {
  OmniboxSuggestShowPayload,
  OmniboxSuggestShowResult
} from '../../shared/omniboxSuggest'
import { EXTENSIONS_PANEL_CHANNELS } from '../../shared/extensionsPanel'
import type {
  ExtensionsPanelPickedPayload,
  ExtensionsPanelPickPayload,
  ExtensionsPanelShowPayload
} from '../../shared/extensionsPanel'
import type { ExtensionsPanelWindows } from '../extensions/panel'
import { FIND_BAR_CHANNELS } from '../../shared/findBarWindow'
import type {
  FindBarActionPayload,
  FindBarDataPayload,
  FindBarInputPayload,
  FindBarShowPayload
} from '../../shared/findBarWindow'
import type { FindBarWindows } from './findBarWindow'
import { SPLIT_PICKER_CHANNELS } from '../../shared/splitPicker'
import type {
  SplitPickerPickPayload,
  SplitPickerPickedPayload,
  SplitPickerShowPayload
} from '../../shared/splitPicker'
import type { SplitPickerWindows } from './splitPicker'
import { createIpcGuards, logFailure, logFailureAsync } from '../ipc-utils'
import { t } from '../i18n'
import { dialogIconForDarwin } from '../dialogs'
import type { TabDragController } from './dragging'
import type { OmniboxSuggestWindows } from './omniboxSuggest'
import type { SenderWindowScope, SessionBrowserRegistry } from './registry'
import type { IndependentWindows } from './windows'
import { normalizeInput } from './url'

// 守卫消息构造期经 t 取词（errors 命名空间）——语言 = 装配时语言（语言切换后新建的
// 守卫消息不重译，风险口径见计划：报错语言 = 构造时语言，如实接受）
const { invalidParams, isRecord, optionalString, parseRect, requiredNumber } = createIpcGuards(
  t('errors.invalidBrowserParams')
)

/**
 * 拖拽虚影载荷（dragStart 可选携带）运行时守卫：结构垃圾按命令口径拒绝（dragStart
 * 是命令语义，与 dragEnd 收尾不抛错的口径不同）；faviconUrl 仅收字符串（协议白名单
 * 在 dragPreview 内再校验），theme 限亮暗二值
 */
function parseDragPreview(value: unknown): TabDragPreviewPayload {
  if (
    !isRecord(value) ||
    typeof value.title !== 'string' ||
    typeof value.width !== 'number' ||
    !Number.isFinite(value.width) ||
    typeof value.height !== 'number' ||
    !Number.isFinite(value.height) ||
    typeof value.grabX !== 'number' ||
    !Number.isFinite(value.grabX) ||
    typeof value.grabY !== 'number' ||
    !Number.isFinite(value.grabY) ||
    (value.theme !== 'light' && value.theme !== 'dark')
  ) {
    throw invalidParams()
  }
  return {
    width: value.width,
    height: value.height,
    grabX: value.grabX,
    grabY: value.grabY,
    title: value.title,
    faviconUrl: typeof value.faviconUrl === 'string' ? value.faviconUrl : null,
    theme: value.theme
  }
}

/**
 * 建议子窗 show 载荷运行时守卫：anchor 四有限数（x/y 非负——内容坐标系不会为负，
 * 负值属垃圾入参整单拒绝；宽高须为正）、items 非空且不超过建议上限（条目结构宽容
 * 归一——title 非 string 以空串、favicon 非 string 以 null 收口，与拖拽虚影 favicon
 * 同口径；title/query 超 SUGGEST_TEXT_MAX 截断而非拒绝——超长标题页面建议仍可用，
 * 与 dragPreview 截断先例同口径）、query string、activeIndex -1 起且不越 items。
 * 子窗定位/高度计算依赖这些字段可信（面板高度 = 行数 × SUGGEST_ROW_HEIGHT 常量）
 */
function parseSuggestShow(value: unknown): OmniboxSuggestShowPayload {
  if (!isRecord(value) || !isRecord(value.anchor) || typeof value.query !== 'string') {
    throw invalidParams()
  }
  const anchor = {
    x: requiredNumber(value.anchor.x),
    y: requiredNumber(value.anchor.y),
    width: requiredNumber(value.anchor.width),
    height: requiredNumber(value.anchor.height)
  }
  if (anchor.x < 0 || anchor.y < 0) throw invalidParams()
  if (anchor.width <= 0 || anchor.height <= 0) throw invalidParams()
  if (
    !Array.isArray(value.items) ||
    value.items.length === 0 ||
    value.items.length > SUGGEST_MAX_RESULTS
  ) {
    throw invalidParams()
  }
  const items = value.items.map((item) => {
    if (!isRecord(item) || typeof item.url !== 'string' || item.url.length === 0) {
      throw invalidParams()
    }
    return {
      url: item.url,
      title: typeof item.title === 'string' ? item.title.slice(0, SUGGEST_TEXT_MAX) : '',
      faviconUrl: typeof item.faviconUrl === 'string' ? item.faviconUrl : null
    }
  })
  if (
    typeof value.activeIndex !== 'number' ||
    !Number.isInteger(value.activeIndex) ||
    value.activeIndex < -1 ||
    value.activeIndex >= items.length
  ) {
    throw invalidParams()
  }
  return {
    anchor,
    items,
    query: value.query.slice(0, SUGGEST_TEXT_MAX),
    activeIndex: value.activeIndex
  }
}

/**
 * 扩展面板子窗 show 载荷运行时守卫（parseSuggestShow 同口径）：anchor 四有限数
 *（x/y 非负、宽高为正）；items 可空（零插件时仍展示空态文案）且上限 64 条，条目
 * 结构宽容归一——icon 非 string 以 undefined 收口，子窗渲染端有占位图标兜底
 */
function parseExtensionsPanelShow(value: unknown): ExtensionsPanelShowPayload {
  if (!isRecord(value) || !isRecord(value.anchor) || !Array.isArray(value.items)) {
    throw invalidParams()
  }
  if (value.items.length > 64) throw invalidParams()
  const anchor = {
    x: requiredNumber(value.anchor.x),
    y: requiredNumber(value.anchor.y),
    width: requiredNumber(value.anchor.width),
    height: requiredNumber(value.anchor.height)
  }
  if (anchor.x < 0 || anchor.y < 0) throw invalidParams()
  if (anchor.width <= 0 || anchor.height <= 0) throw invalidParams()
  const items = value.items.map((item) => {
    if (!isRecord(item) || typeof item.id !== 'string' || item.id.length === 0) {
      throw invalidParams()
    }
    const text = (v: unknown, fallback: string): string =>
      typeof v === 'string' ? v.slice(0, 256) : fallback
    return {
      id: item.id,
      name: text(item.name, item.id),
      version: text(item.version, ''),
      source: text(item.source, ''),
      icon: typeof item.icon === 'string' ? item.icon : undefined,
      hasAction: item.hasAction === true,
      // 钉态（2026-11-13 插件固定增量）：白名单漏此字段会让面板子窗永远收不到
      // 钉态——钉钮只能置顶不能取消、样式不变（实测根因）
      pinned: item.pinned === true,
      loadedPartitions:
        typeof item.loadedPartitions === 'number' && Number.isFinite(item.loadedPartitions)
          ? item.loadedPartitions
          : 0,
      totalPartitions:
        typeof item.totalPartitions === 'number' && Number.isFinite(item.totalPartitions)
          ? item.totalPartitions
          : 0
    }
  })
  return { anchor, items }
}

/** 扩展面板子窗 pick 载荷运行时守卫：三语义枚举；open 时 id 必为 32 位扩展 ID
 *（togglePin 已随 2026-12-10 固定功能退役删除，2026-12-14 通道清理） */
function parseExtensionsPanelPick(value: unknown): ExtensionsPanelPickPayload {
  if (!isRecord(value)) throw invalidParams()
  if (value.kind === 'manage' || value.kind === 'close') return { kind: value.kind }
  if (value.kind === 'open' && typeof value.id === 'string' && /^[a-p]{32}$/.test(value.id)) {
    return { kind: 'open', id: value.id }
  }
  throw invalidParams()
}

export function registerBrowserIpc(
  manager: SessionBrowserRegistry,
  deps: {
    getMainWindow: () => BrowserWindow | null
    windows: IndependentWindows
    dragController: TabDragController
    /** 建议子窗池（原生子窗口化专项）：show/hide 编排 + 子窗 sender 身份判别 */
    suggestWindows: OmniboxSuggestWindows
    /** 扩展面板子窗池（原生子窗口化，白屏根除专项）：同建议子窗池形态 */
    extensionsPanelWindows: ExtensionsPanelWindows
    /** 分栏布局选择器子窗池（分栏 B7）：同扩展面板子窗池形态 */
    splitPickerWindows: SplitPickerWindows
    /** 页内查找悬浮卡子窗池（2026-12-14 真悬浮专项）：同扩展面板子窗池形态 */
    findBarWindows: FindBarWindows
  }
): void {
  const {
    getMainWindow,
    windows,
    dragController,
    suggestWindows,
    extensionsPanelWindows,
    splitPickerWindows,
    findBarWindows
  } = deps

  /** 推送目标窗口：'main' → 主窗口显式引用；独立窗口 → 登记表现取（销毁即跳过；主窗口 macOS 关窗期间为 null，均静默跳过） */
  function windowForId(windowId: string): BrowserWindow | null {
    const win = windowId === WINDOW_ID_MAIN ? getMainWindow() : windows.getWindowById(windowId)
    return win && !win.isDestroyed() ? win : null
  }

  /**
   * 焦点归还式定向推送（focusAddress / findRequest 两桥共用，审查 L1 抽出）：send 前
   * 先把宿主窗口键盘焦点交还 shell——页面 webContents 持焦时 renderer 的
   * input.focus() 无法跨 webContents 抢回（Chromium 焦点控制约束，实测表现「全选但
   * 不聚焦」），主进程 focus() 是唯一通路
   */
  function focusShellAndSend(windowId: string, channel: string): void {
    const win = windowForId(windowId)
    if (!win) return
    win.webContents.focus()
    win.webContents.send(channel)
  }

  /**
   * 查找引擎当前作用的页面（findStart 记录、findStop 清除，键 = 窗口作用域 id）：查找
   * 状态机在 renderer，主进程不记录就无从知道哪一页在查找。窗格焦点切走时据它对旧
   * 窗格页面停查清高亮（2026-12-14：网页区点击切焦点在主进程落地，不经 renderer 的
   * closeFind，旧窗格高亮会残留）——不无条件对旧窗格停查：stopFindInPage 的
   * clearSelection 会连带清掉页面已有的文本选区
   */
  const findTargetByWindow = new Map<string, WebContents>()
  /** 各窗口上次快照的焦点窗格：与快照现值不同即焦点窗格切换 */
  const lastFocusedPane = new Map<string, string | null>()

  // 快照变化定向推送：主进程是唯一事实源，renderer 只做镜像；按快照 windowId 发对应
  // 窗口（作用域快照防双窗串台），未登记/已销毁窗口静默跳过
  manager.onSnapshotChanged((snapshot) => {
    const active = manager.getActiveWebContents(snapshot.windowId)
    if (
      lastFocusedPane.has(snapshot.windowId) &&
      lastFocusedPane.get(snapshot.windowId) !== snapshot.focusedPaneId
    ) {
      // 焦点窗格切走：对查找在跑的旧窗格页面停查清高亮（无记录 = 该窗无查找在跑，
      // 不触碰旧窗格页面）。renderer 同步收查找卡（findPatchFor），双方各自收口
      const target = findTargetByWindow.get(snapshot.windowId)
      findTargetByWindow.delete(snapshot.windowId)
      if (target && !target.isDestroyed() && target !== active) {
        target.stopFindInPage('clearSelection')
      }
    }
    // 记录有效性收敛：记录页已不是激活页（切 Tab / 关页 / 会话重挂）即作废——这些
    // 路径的停查已由 manager 摘 view 处承担，记录留着只会在之后的焦点切换时误清
    // 该页的文本选区
    if (
      findTargetByWindow.get(snapshot.windowId) &&
      findTargetByWindow.get(snapshot.windowId) !== active
    ) {
      findTargetByWindow.delete(snapshot.windowId)
    }
    lastFocusedPane.set(snapshot.windowId, snapshot.focusedPaneId)
    windowForId(snapshot.windowId)?.webContents.send(BROWSER_CHANNELS.stateChanged, snapshot)
  })

  // focus-address 桥接：manager 的页面侧请求点（Cmd/Ctrl+L、页面侧快捷键新建空 Tab）
  // 经此按来源窗口定向转发（焦点归还语义见 focusShellAndSend）。分栏 2026-12-11：
  // 推送载荷增 paneId（焦点窗格标识）推迟到 B3 渲染层接线时同步落，本步只发窗口定向
  manager.onFocusAddressRequest((windowId) => {
    focusShellAndSend(windowId, BROWSER_CHANNELS.focusAddress)
  })

  // 拖拽悬停桥接：控制器只在悬停变化时回调（含 dragStart 初始态与收尾/过期的 null
  // 终态）。广播目标 = 被拖 Tab 同会话的窗口全集——主窗口（仅当其激活会话 = 拖拽会话，
  // 各窗口与自身 windowId 比对画高亮）+ 该会话全部独立窗口（含源窗口：源窗需据
  // payload.tabId 渲染半透明并在 null 终态时清场）；异会话窗口零触达（计划 2.3）
  dragController.onHoverChanged((payload) => {
    if (manager.getActiveSessionId() === payload.sessionId) {
      windowForId(WINDOW_ID_MAIN)?.webContents.send(BROWSER_CHANNELS.dragHover, payload)
    }
    for (const entry of windows.listForSession(payload.sessionId)) {
      windowForId(entry.windowId)?.webContents.send(BROWSER_CHANNELS.dragHover, payload)
    }
  })

  // 历史变化桥接（地址栏补全）：history 模块内存合并后即回调（镜像即时语义），
  // 定向集合与 dragHover 同款——主窗口仅当激活会话 = 条目归属会话时发 + 该会话全部
  // 独立窗发；异会话窗口零触达（会话隔离硬边界）
  manager.history.onEntryChanged((payload) => {
    if (manager.getActiveSessionId() === payload.sessionId) {
      windowForId(WINDOW_ID_MAIN)?.webContents.send(HISTORY_CHANNELS.changed, payload)
    }
    for (const entry of windows.listForSession(payload.sessionId)) {
      windowForId(entry.windowId)?.webContents.send(HISTORY_CHANNELS.changed, payload)
    }
  })

  // find-request 桥接：页面聚焦态 Cmd/Ctrl+F 请求唤起来源窗口 shell 查找栏
  //（registry 接线已含会话归属守卫，此处定向 + 焦点归还见 focusShellAndSend）。
  // 分栏 2026-12-11：推送载荷增 paneId 推迟到 B3 渲染层接线时同步落，本步只发窗口定向
  manager.onFindRequest((windowId) => {
    focusShellAndSend(windowId, BROWSER_CHANNELS.findRequest)
  })

  // find-result 桥接：found-in-page 计数按发生查找的 Tab 归属窗口定向推送
  manager.onFindResult((windowId, result) => {
    windowForId(windowId)?.webContents.send(BROWSER_CHANNELS.findResult, result)
  })

  /** 来源窗口作用域解析（未知来源抛中文错误）；空会话不在此拦——getState/setBounds 对空态合法 */
  function resolveScope(event: IpcMainInvokeEvent): SenderWindowScope {
    return manager.resolveSenderScope(event.sender)
  }

  /** 命令作用域守卫：解析来源 + 主窗口零会话拒绝（「未选择会话」仅对主窗口来源；独立
   * 窗口来源的会话存活性已在解析内校验）。返回类型收窄 sessionId 为非空——函数对
   * null 已抛错，守卫后的调用方（如 dragStart 的会话参数）无需再判空 */
  function requireScope(event: IpcMainInvokeEvent): SenderWindowScope & { sessionId: string } {
    const { windowId, sessionId } = manager.resolveSenderScope(event.sender)
    if (sessionId === null) throw new Error(t('errors.noSessionSelected'))
    return { windowId, sessionId }
  }

  /** id 存在性校验（按来源窗口作用域）：不存在抛错（manager 对不存在 id 是静默 no-op，必须在 handler 层拦截） */
  function requireTabId(windowId: string, id: string): void {
    if (!manager.getSnapshot(windowId).tabs.some((tab) => tab.id === id)) {
      throw new Error(t('errors.tabNotFound'))
    }
  }

  // getState：返回来源窗口作用域的全量快照，只读（主窗口零会话空态合法，返回空态快照）
  ipcMain.handle(BROWSER_CHANNELS.getState, (event): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.getState, undefined, () => {
      const scope = resolveScope(event)
      return manager.getSnapshot(scope.windowId)
    })
  )

  // newTab：url 可选——缺省为用户语义新标签页（主页非空加载主页，PRD 3.8.2 修订）
  // 并推送 focus-address（发起窗口聚焦地址栏，Chrome ⌘T 惯例）；携带 url 时先规范化，
  // 失败抛「无效的网址」
  handleUpdateMutation(BROWSER_CHANNELS.newTab, (event, payload: unknown): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.newTab, payload, () => {
      const scope = requireScope(event)
      const raw = isRecord(payload) ? payload : {}
      const url = optionalString(raw.url)
      if (url === undefined) {
        const snapshot = manager.newUserTab(scope.windowId)
        windowForId(scope.windowId)?.webContents.send(BROWSER_CHANNELS.focusAddress)
        return snapshot
      }
      const normalized = normalizeInput(url)
      if (!normalized) throw new Error(t('errors.invalidUrl'))
      return manager.newTab(normalized, scope.windowId)
    })
  )

  // closeTab：id 必须属来源作用域；主窗口「最后留一」由 manager 静默 no-op，独立窗口
  // 最后一个 Tab 关闭后由 registry 快照监听收口关窗（manager 不直接关窗）
  handleUpdateMutation(BROWSER_CHANNELS.closeTab, (event, payload: unknown): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.closeTab, payload, () => {
      const scope = requireScope(event)
      if (!isRecord(payload) || typeof payload.id !== 'string') throw invalidParams()
      requireTabId(scope.windowId, payload.id)
      return manager.closeTab(payload.id, scope.windowId)
    })
  )

  // switchTab：id 必须属来源作用域；已激活时 manager 静默 no-op
  handleUpdateMutation(BROWSER_CHANNELS.switchTab, (event, payload: unknown): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.switchTab, payload, () => {
      const scope = requireScope(event)
      if (!isRecord(payload) || typeof payload.id !== 'string') throw invalidParams()
      requireTabId(scope.windowId, payload.id)
      return manager.switchTab(payload.id, scope.windowId)
    })
  )

  // reorderTabs：同窗格 Tab 重排（栏内拖拽排序，2026-12-11 收窄到窗格）。结构守卫
  //（paneId string + ids 非空数组、每项 string、量级按该窗快照防御封顶）后委托
  // manager 全序整单校验（不匹配抛中文错误，对齐 sessions reorder 整单拒绝口径），
  // 成功返回该窗作用域新快照
  handleUpdateMutation(BROWSER_CHANNELS.reorderTabs, (event, payload: unknown): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.reorderTabs, payload, () => {
      const scope = requireScope(event)
      if (
        !isRecord(payload) ||
        typeof payload.paneId !== 'string' ||
        !Array.isArray(payload.ids) ||
        payload.ids.length === 0 ||
        payload.ids.some((id) => typeof id !== 'string')
      ) {
        throw invalidParams()
      }
      const tabCount = manager.getSnapshot(scope.windowId).tabs.length
      if (payload.ids.length > Math.max(tabCount, 1) * 2) throw invalidParams()
      return manager.reorderTabs(payload.paneId, payload.ids, scope.windowId)
    })
  )

  // 一次合并只接收来源窗口身份，不接收 renderer 自报的会话或 Tab 集合。
  const mergingWindows = new Set<string>()
  handleUpdateMutation(BROWSER_CHANNELS.mergeToMain, (event): Promise<OkResult> =>
    logFailureAsync(BROWSER_CHANNELS.mergeToMain, undefined, async () => {
      const scope = requireScope(event)
      if (scope.windowId === WINDOW_ID_MAIN) throw new Error(t('errors.unknownCommandSource'))
      if (mergingWindows.has(scope.windowId)) return { ok: true }
      mergingWindows.add(scope.windowId)
      try {
        await manager.mergeWindowToMain(scope.windowId)
        return { ok: true }
      } catch (error) {
        const owner = windows.getWindowById(scope.windowId) ?? getMainWindow()
        const options = {
          type: 'info' as const,
          title: t('browser.toolbar.mergeToMain'),
          message: t('browser.toolbar.mergeFailed'),
          buttons: [t('common.confirm')],
          defaultId: 0,
          cancelId: 0,
          noLink: true,
          icon: dialogIconForDarwin()
        }
        const shown =
          owner && !owner.isDestroyed()
            ? dialog.showMessageBox(owner, options)
            : dialog.showMessageBox(options)
        await shown.catch((dialogError: unknown) => {
          console.warn('[browser] 合并失败提示框显示失败:', dialogError)
        })
        throw error
      } finally {
        mergingWindows.delete(scope.windowId)
      }
    })
  )

  // navigate：作用于来源窗口作用域的激活 Tab；规范化失败抛「无效的网址」；导航失败由
  // Chromium 内建错误页如实呈现，日志由 manager 的 did-fail-load 单点承担（ERR_ABORTED 静默）
  handleUpdateMutation(BROWSER_CHANNELS.navigate, (event, payload: unknown): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.navigate, payload, () => {
      const scope = requireScope(event)
      if (!isRecord(payload) || typeof payload.url !== 'string') throw invalidParams()
      const normalized = normalizeInput(payload.url)
      if (!normalized) throw new Error(t('errors.invalidUrl'))
      const wc = manager.getActiveWebContents(scope.windowId)
      if (wc) void wc.loadURL(normalized).catch(() => {})
      return manager.getSnapshot(scope.windowId)
    })
  )

  // back/forward/reload/stop：无 payload（入参忽略），作用于来源窗口作用域的激活 Tab；
  // 动作引发的快照变化经事件重算推送，handler 返回动作发起时的快照
  handleUpdateMutation(BROWSER_CHANNELS.back, (event): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.back, undefined, () => {
      const scope = requireScope(event)
      const wc = manager.getActiveWebContents(scope.windowId)
      if (wc && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack()
      return manager.getSnapshot(scope.windowId)
    })
  )

  handleUpdateMutation(BROWSER_CHANNELS.forward, (event): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.forward, undefined, () => {
      const scope = requireScope(event)
      const wc = manager.getActiveWebContents(scope.windowId)
      if (wc && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward()
      return manager.getSnapshot(scope.windowId)
    })
  )

  handleUpdateMutation(BROWSER_CHANNELS.reload, (event): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.reload, undefined, () => {
      const scope = requireScope(event)
      manager.getActiveWebContents(scope.windowId)?.reload()
      return manager.getSnapshot(scope.windowId)
    })
  )

  handleUpdateMutation(BROWSER_CHANNELS.stop, (event): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.stop, undefined, () => {
      const scope = requireScope(event)
      manager.getActiveWebContents(scope.windowId)?.stop()
      return manager.getSnapshot(scope.windowId)
    })
  )

  // setBounds：分栏载荷（2026-12-11）——container 四字段有限非负数（零合法——renderer
  // 以零容器作收起信号），panes 为窗格矩形列表（可为缺省/空数组——零容器收起时无需
  // 逐窗格列出；每项 paneId string + rect 同构 parseRect）；windowId 由 sender 推导
  //（payload 不加字段，契约点 3）；空态合法，不设会话守卫
  ipcMain.handle(BROWSER_CHANNELS.setBounds, (event, payload: unknown): OkResult =>
    logFailure(BROWSER_CHANNELS.setBounds, payload, () => {
      const scope = resolveScope(event)
      if (!isRecord(payload) || !isRecord(payload.container)) throw invalidParams()
      const container = parseRect(payload.container)
      const rawPanes = Array.isArray(payload.panes) ? payload.panes : []
      const panes: PanesBoundsPayload['panes'] = rawPanes.map((item) => {
        if (!isRecord(item) || typeof item.paneId !== 'string') throw invalidParams()
        return { paneId: item.paneId, rect: parseRect(item.rect) }
      })
      manager.setBounds({ container, panes }, scope.windowId)
      return { ok: true }
    })
  )

  // —— 分栏命令域（2026-12-11；2026-12-12 规则收窄，契约见 shared/browser.ts 头注）——
  // 五条命令均 requireScope（paneId/nodeId 归属校验在 manager 内完成），
  // handleUpdateMutation 包裹（更新准备期拦截），载荷结构垃圾按命令口径拒绝

  /** 分栏预设闭集（shared/splitLayout 的 SplitPreset 三枚举，2026-12-12 收窄：single 与 three 已移除，跨 IPC 边界显式校验） */
  const SPLIT_PRESETS: readonly SplitPreset[] = ['two-columns', 'two-rows', 'quad']

  /** 拆分方向闭集（split-pane 命令载荷守卫用） */
  const SPLIT_DIRECTIONS: readonly SplitDirection[] = ['horizontal', 'vertical']

  /**
   * 分栏布局选择器子窗 show 载荷运行时守卫（parseExtensionsPanelShow 同口径）：anchor
   * 四有限数（x/y 非负——内容坐标系不会为负，负值属垃圾入参整单拒绝；宽高须为正）、
   * options 非空且 ≤3（2026-12-12 规则收窄：单叶三预设 / 深度 1 单方向选项），条目
   * key/label 非空字符串（label 截断防超长）、preset ∈ SPLIT_PRESETS、direction ∈
   * 闭集（与 apply-split-preset / split-pane 命令同闭集单源）
   */
  function parseSplitPickerShow(value: unknown): SplitPickerShowPayload {
    if (!isRecord(value) || !isRecord(value.anchor)) throw invalidParams()
    const anchor = {
      x: requiredNumber(value.anchor.x),
      y: requiredNumber(value.anchor.y),
      width: requiredNumber(value.anchor.width),
      height: requiredNumber(value.anchor.height)
    }
    if (anchor.x < 0 || anchor.y < 0) throw invalidParams()
    if (anchor.width <= 0 || anchor.height <= 0) throw invalidParams()
    if (!Array.isArray(value.options) || value.options.length === 0 || value.options.length > 3) {
      throw invalidParams()
    }
    const options: SplitPickerShowPayload['options'] = value.options.map((item) => {
      if (!isRecord(item) || typeof item.key !== 'string' || item.key.length === 0) {
        throw invalidParams()
      }
      const option: SplitPickerShowPayload['options'][number] = {
        key: item.key,
        label: typeof item.label === 'string' ? item.label.slice(0, 64) : item.key
      }
      if (item.preset !== undefined) {
        if (!SPLIT_PRESETS.includes(item.preset as SplitPreset)) throw invalidParams()
        option.preset = item.preset as SplitPreset
      }
      if (item.direction !== undefined) {
        if (!SPLIT_DIRECTIONS.includes(item.direction as SplitDirection)) throw invalidParams()
        option.direction = item.direction as SplitDirection
      }
      return option
    })
    return { anchor, options }
  }

  /** 分栏布局选择器子窗 pick 载荷运行时守卫（parseExtensionsPanelPick 同口径双语义）：pick 时 key 为非空字符串（语义对账在宿主侧），dismiss 无附加字段 */
  function parseSplitPickerPick(value: unknown): SplitPickerPickPayload {
    if (!isRecord(value)) throw invalidParams()
    if (value.kind === 'dismiss') return { kind: 'dismiss' }
    if (value.kind === 'pick' && typeof value.key === 'string' && value.key.length > 0) {
      return { kind: 'pick', key: value.key }
    }
    throw invalidParams()
  }

  // applySplitPreset：分栏预设布局切换
  handleUpdateMutation(
    BROWSER_CHANNELS.applySplitPreset,
    (event, payload: unknown): BrowserSnapshot =>
      logFailure(BROWSER_CHANNELS.applySplitPreset, payload, () => {
        const scope = requireScope(event)
        if (!isRecord(payload) || !SPLIT_PRESETS.includes(payload.preset as SplitPreset)) {
          throw invalidParams()
        }
        const request: ApplySplitPresetPayload = { preset: payload.preset as SplitPreset }
        return manager.applySplitPreset(scope.windowId, request.preset)
      })
  )

  // splitPane：已分栏窗格按方向拆分（2026-12-12 规则收窄）。direction 闭集守卫；
  // paneId 归属与可拆性（叶满 4 / 深度 ≥2 / 方向须垂直于父分叉）由 manager 按
  // allowedSplitDirections 裁决，不允许 no-op 返回快照
  handleUpdateMutation(BROWSER_CHANNELS.splitPane, (event, payload: unknown): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.splitPane, payload, () => {
      const scope = requireScope(event)
      if (
        !isRecord(payload) ||
        typeof payload.paneId !== 'string' ||
        !SPLIT_DIRECTIONS.includes(payload.direction as SplitDirection)
      ) {
        throw invalidParams()
      }
      const request: SplitPaneCommandPayload = {
        paneId: payload.paneId,
        direction: payload.direction as SplitDirection
      }
      return manager.splitPaneAt(scope.windowId, request.paneId, request.direction)
    })
  )

  // setSplitRatio：分界线比例提交（ratio 有限数字守卫，钳制在 manager）
  handleUpdateMutation(BROWSER_CHANNELS.setSplitRatio, (event, payload: unknown): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.setSplitRatio, payload, () => {
      const scope = requireScope(event)
      if (
        !isRecord(payload) ||
        typeof payload.nodeId !== 'string' ||
        typeof payload.ratio !== 'number' ||
        !Number.isFinite(payload.ratio)
      ) {
        throw invalidParams()
      }
      const request: SetSplitRatioPayload = { nodeId: payload.nodeId, ratio: payload.ratio }
      return manager.setSplitRatio(scope.windowId, request.nodeId, request.ratio)
    })
  )

  // focusPane：焦点窗格切换（渲染层先发本命令再发具体命令，同源有序）
  handleUpdateMutation(BROWSER_CHANNELS.focusPane, (event, payload: unknown): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.focusPane, payload, () => {
      const scope = requireScope(event)
      if (!isRecord(payload) || typeof payload.paneId !== 'string') throw invalidParams()
      const request: FocusPanePayload = { paneId: payload.paneId }
      return manager.focusPane(scope.windowId, request.paneId)
    })
  )

  // closePane 关闭窗格命令已随 2026-12-14 窗格关闭钮下线退役删除（窗格生命周期由
  // 标签是否全部关闭驱动）

  // popupTabMenu：tab 原生右键菜单（2026-12-14 交互调整，on 单向，照 popup-row-menu
  // 先例）：renderer 传 tabId + 视口坐标，主进程守卫后组装 Menu.popup（OS 级绘制盖
  // 过页面原生层，点任意位置关闭）。菜单点击直接在主进程执行 closeTab /
  // closePaneTabs / closeTabsToRight——快照经 emitChange 广播闭环，不经 row-menu 的
  // 回推编排（本菜单动作无渲染层编排面）。菜单项 enabled = tabMenuState 单源（呈现
  // 态），真值守卫在原语内部（id 定位 no-op + 主窗最后留一守卫），呈现与守卫天然
  // 一致。守卫失败 warn 后静默返回（on 单向通道惯例）
  ipcMain.on(BROWSER_CHANNELS.popupTabMenu, (event, payload: unknown): void => {
    const fail = (reason: string): void => {
      console.warn(`[browser] tab 右键菜单请求被拒绝（${reason}）`)
    }
    let windowId: string
    try {
      windowId = manager.resolveSenderScope(event.sender).windowId
    } catch (error) {
      return fail(`来源窗口解析失败：${error instanceof Error ? error.message : String(error)}`)
    }
    if (!isRecord(payload)) return fail('载荷非法')
    const tabId = typeof payload.tabId === 'string' ? payload.tabId : ''
    const x = payload.x
    const y = payload.y
    if (tabId === '') return fail('tabId 非法')
    if (
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 ||
      y < 0
    ) {
      return fail('坐标非法')
    }
    const state = manager.tabMenuState(windowId, tabId)
    if (!state) return fail('标签不存在或不属来源窗口')
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || win.isDestroyed()) return fail('发起窗口缺失')
    // 坐标 clamp（popup-row-menu 先例）：越界锚点交给窗口内容尺寸收口，防原生菜单
    // 定位到屏幕外不可见
    const [contentW, contentH] = win.getContentSize()
    const cx = Math.min(Math.max(Math.round(x), 0), Math.max(contentW - 1, 0))
    const cy = Math.min(Math.max(Math.round(y), 0), Math.max(contentH - 1, 0))
    const menu = new Menu()
    menu.append(
      new MenuItem({
        label: t('browser.tabs.menu.close'),
        enabled: state.closeCurrent,
        click: () => {
          manager.closeTab(tabId, windowId)
        }
      })
    )
    menu.append(
      new MenuItem({
        label: t('browser.tabs.menu.closeAll'),
        enabled: state.closeAll,
        click: () => {
          manager.closePaneTabs(windowId, tabId)
        }
      })
    )
    menu.append(
      new MenuItem({
        label: t('browser.tabs.menu.closeRight'),
        enabled: state.closeRight,
        click: () => {
          manager.closeTabsToRight(windowId, tabId)
        }
      })
    )
    menu.popup({ window: win, x: cx, y: cy })
  })

  // toggleDevTools：无 payload，作用于来源窗口作用域的激活 Tab；无激活 Tab 时 manager 静默 no-op
  ipcMain.handle(BROWSER_CHANNELS.toggleDevTools, (event): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.toggleDevTools, undefined, () => {
      const scope = requireScope(event)
      return manager.toggleDevTools(scope.windowId)
    })
  )

  // closeDevTools：无 payload，只关不开（未开启时主进程原子 no-op）——renderer 的
  // close 语义直连本通道，消除「读镜像态守卫 + toggle」的毫秒级 TOCTOU 误重开窗口
  ipcMain.handle(BROWSER_CHANNELS.closeDevTools, (event): BrowserSnapshot =>
    logFailure(BROWSER_CHANNELS.closeDevTools, undefined, () => {
      const scope = requireScope(event)
      return manager.closeDevTools(scope.windowId)
    })
  )

  // dragStart：拖拽开始。命令语义守卫（来源作用域 + Tab 存在性 + payload 结构），
  // 通过后交控制器开启拖拽会话与光标轮询；返回 OkResult——裁决结果在 dragEnd 取回。
  // 分栏 B8：随行解析被拖 Tab 的源窗格 id（快照现查；requireTabId 已保证存在）——
  // 源窗格标签栏/源窗格网页区 center 的 stayed 判定依据
  handleUpdateMutation(BROWSER_CHANNELS.dragStart, (event, payload: unknown): OkResult =>
    logFailure(BROWSER_CHANNELS.dragStart, payload, () => {
      const scope = requireScope(event)
      if (!isRecord(payload) || typeof payload.id !== 'string') throw invalidParams()
      requireTabId(scope.windowId, payload.id)
      const sourcePaneId =
        manager.getSnapshot(scope.windowId).tabs.find((tab) => tab.id === payload.id)?.paneId ??
        null
      // 虚影描述可选携带（缺省 = 无虚影拖拽，功能不受影响）
      const preview = payload.preview === undefined ? undefined : parseDragPreview(payload.preview)
      dragController.dragStart({
        sessionId: scope.sessionId,
        tabId: payload.id,
        sourceWindowId: scope.windowId,
        sourcePaneId,
        preview
      })
      return { ok: true }
    })
  )

  // dragEnd：拖拽收尾上报落点坐标，取回四态裁决（TabDragOutcome）。与命令通道的关键
  // 差异——收尾语义不是命令语义：陈旧/失效拖拽一律返回 'stayed' 不抛错（dragStart
  // 守卫后的状态漂移在控制器全量重验消化），仅 payload 结构垃圾仍按命令口径拒绝。
  // 异步（空白裁决建窗读盘），失败日志走 logFailureAsync
  handleUpdateMutation(
    BROWSER_CHANNELS.dragEnd,
    (event, payload: unknown): Promise<TabDragOutcome> =>
      logFailureAsync(BROWSER_CHANNELS.dragEnd, payload, async () => {
        if (!isRecord(payload) || typeof payload.id !== 'string') throw invalidParams()
        const screenX = requiredNumber(payload.screenX)
        const screenY = requiredNumber(payload.screenY)
        // 来源解析失败（拖拽窗口期窗口销毁等极端时序）按 stayed 收场——收尾不抛错
        let scope: SenderWindowScope
        try {
          scope = resolveScope(event)
        } catch {
          return 'stayed'
        }
        return dragController.dragEnd({
          tabId: payload.id,
          sourceWindowId: scope.windowId,
          scopeSessionId: scope.sessionId,
          screenX,
          screenY,
          canceled: payload.canceled === true ? true : undefined
        })
      })
  )

  // dragInsert：目标窗插入位上报（阶段 10）。结构垃圾按命令口径拒绝（tabId string +
  // paneId string + index 有限非负整数）；通过结构守卫后按「hint 口径」处理——sender
  // 解析出的 windowId 须等于当前活动拖拽会话的悬停窗且 tabId 匹配才存储，不符静默
  // 返回 ok（hint 是尽力而为通道，陈旧属设计内常态：悬停已切走 / 会话已收尾 / 异窗
  // 上报都不是错误）。分栏 B8：paneId 透传 hint（dragEnd 标签栏裁决按窗格双匹配消费，
  // 渲染层指示器已按窗格自守卫上报本窗格 paneId）
  handleUpdateMutation(BROWSER_CHANNELS.dragInsert, (event, payload: unknown): OkResult =>
    logFailure(BROWSER_CHANNELS.dragInsert, payload, () => {
      const scope = resolveScope(event)
      if (
        !isRecord(payload) ||
        typeof payload.tabId !== 'string' ||
        typeof payload.paneId !== 'string' ||
        typeof payload.index !== 'number' ||
        !Number.isInteger(payload.index) ||
        payload.index < 0
      ) {
        throw invalidParams()
      }
      const hover = dragController.getDragHoverState()
      if (hover && hover.hoverWindowId === scope.windowId && hover.tabId === payload.tabId) {
        dragController.setInsertHint({
          windowId: scope.windowId,
          paneId: payload.paneId,
          index: payload.index
        })
      }
      return { ok: true }
    })
  )

  // reportTabstripRect：Tab 栏矩形上报（2026-09-25 拖出裁决阈值修订）。尽力而为
  // 布局通道（同 dragInsert 口径）：结构垃圾按命令口径拒绝（paneId string + 四有限
  // number，零/负尺寸 = TabStrip 卸载清条目），通过后按 sender 归属窗口、按 paneId
  // 分条存入控制器缓存（分栏 B8：每窗每窗格一条，裁决按窗格命中）——丢失/陈旧上报
  // 的后果是该窗格 Tab 栏不被命中（释放走建窗），TabStrip 重挂载/resize 即自愈。
  // 作用域解析用 resolveScope（不要求激活会话）：主窗零会话空态 Tab 栏仍在，矩形
  // 须可上报
  ipcMain.handle(BROWSER_CHANNELS.reportTabstripRect, (event, payload: unknown): OkResult =>
    logFailure(BROWSER_CHANNELS.reportTabstripRect, payload, () => {
      const scope = resolveScope(event)
      if (
        !isRecord(payload) ||
        typeof payload.paneId !== 'string' ||
        typeof payload.x !== 'number' ||
        typeof payload.y !== 'number' ||
        typeof payload.width !== 'number' ||
        typeof payload.height !== 'number' ||
        !Number.isFinite(payload.x) ||
        !Number.isFinite(payload.y) ||
        !Number.isFinite(payload.width) ||
        !Number.isFinite(payload.height)
      ) {
        throw invalidParams()
      }
      dragController.setTabstripRect(
        scope.windowId,
        payload.paneId,
        payload.width <= 0 || payload.height <= 0
          ? null
          : {
              x: payload.x,
              y: payload.y,
              width: payload.width,
              height: payload.height
            }
      )
      return { ok: true }
    })
  )

  // findStart：页内查找发起/步进，作用于来源窗口作用域激活 Tab 的 webContents。
  // text 非空且 ≤ FIND_TEXT_MAX（结构守卫，命令口径拒绝）；forward/findNext 布尔归一
  // （初搜 findNext=true 自顶部起新会话，Enter/Shift+Enter 步进 findNext=false 换向）
  ipcMain.handle(BROWSER_CHANNELS.findStart, (event, payload: unknown): OkResult =>
    logFailure(BROWSER_CHANNELS.findStart, payload, () => {
      const scope = requireScope(event)
      if (!isRecord(payload) || typeof payload.text !== 'string') throw invalidParams()
      if (payload.text.length === 0 || payload.text.length > FIND_TEXT_MAX) throw invalidParams()
      const forward = payload.forward === true
      const findNext = payload.findNext === true
      const wc = manager.getActiveWebContents(scope.windowId)
      if (wc) {
        findTargetByWindow.set(scope.windowId, wc)
        wc.findInPage(payload.text, { forward, findNext })
      }
      return { ok: true }
    })
  )

  // findStop：结束页内查找（action 仅认两枚举值，缺省 clearSelection 清除高亮），
  // 停止后对目标 webContents.focus()——关栏焦点归还页面（Chrome 对齐）
  ipcMain.handle(BROWSER_CHANNELS.findStop, (event, payload: unknown): OkResult =>
    logFailure(BROWSER_CHANNELS.findStop, payload, () => {
      const scope = requireScope(event)
      const action =
        isRecord(payload) && payload.action === 'keepSelection' ? 'keepSelection' : 'clearSelection'
      const wc = manager.getActiveWebContents(scope.windowId)
      findTargetByWindow.delete(scope.windowId)
      if (wc) {
        wc.stopFindInPage(action)
        // refocus 缺省 true（关栏归还页面）；查找卡清空关键词路径传 false——
        // 焦点留查找卡继续输入（Chrome 同款，2026-12-14 用户反馈）
        if (isRecord(payload) && payload.refocus === false) return { ok: true }
        wc.focus()
      }
      return { ok: true }
    })
  )

  // historyGet：拉取来源窗口作用域会话（主窗→激活会话，独立窗→绑定会话）的全量历史
  // 镜像。无 payload——renderer 不传 sessionId，作用域由 sender 解析（防越权读他窗
  // 会话历史）；主窗口零会话拒绝（「未选择会话」，与命令通道同规）。异步（首触懒
  // 加载读盘），失败日志走 logFailureAsync
  ipcMain.handle(HISTORY_CHANNELS.get, (event): Promise<HistoryEntry[]> =>
    logFailureAsync(HISTORY_CHANNELS.get, undefined, async () => {
      const scope = requireScope(event)
      return manager.history.getEntries(scope.sessionId)
    })
  )

  // —— 建议子窗域（原生子窗口化专项，契约见 shared/omniboxSuggest.ts）——

  /** show/hide 的宿主身份解析：sender 所属窗口须为主窗口或登记独立窗口（建议面板是
   * 窗口级 UI，不做会话守卫——零会话时地址栏禁用，面板开合本就不可达） */
  function requireOwnerWindow(event: IpcMainInvokeEvent): string {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || win.isDestroyed()) throw new Error(t('errors.unknownCommandSource'))
    if (win === getMainWindow()) return WINDOW_ID_MAIN
    for (const entry of windows.listAll()) {
      if (entry.win === win) return entry.windowId
    }
    throw new Error(t('errors.unknownCommandSource'))
  }

  /** hover/pick 的子窗身份解析：sender 须属池内子窗，返回宿主 windowId 供定向转发 */
  function requireChildOwner(event: IpcMainInvokeEvent): string {
    const windowId = suggestWindows.resolveOwnerOf(event.sender)
    if (windowId === null) throw new Error(t('errors.unknownCommandSource'))
    return windowId
  }

  /** 扩展面板子窗身份解析：sender 须属扩展面板子窗池（与建议子窗池是两个独立池，
   * 不可混用——反馈轮首版误复用 requireChildOwner 查错池，面板 pick/passthrough
   * 全部被拒：无法关面板、点插件行无反应） */
  function requirePanelChildOwner(event: IpcMainInvokeEvent): string {
    const windowId = extensionsPanelWindows.resolveOwnerOf(event.sender)
    if (windowId === null) throw new Error(t('errors.unknownCommandSource'))
    return windowId
  }

  // suggest-show：开/更新面板（幂等全量）。宿主解析 → 守卫 → 子窗池承载；返回
  // canPresent（2026-10-28 融合契约：主进程按锚点与工作区空间裁定可否呈现——空间
  // 不足拒绝展示时 shell 收回融合态并恢复输入框独立形态）
  ipcMain.handle(
    OMNIBOX_SUGGEST_CHANNELS.show,
    (event, payload: unknown): OmniboxSuggestShowResult =>
      logFailure(OMNIBOX_SUGGEST_CHANNELS.show, payload, () => {
        const windowId = requireOwnerWindow(event)
        const scope = requireScope(event)
        const parsed = parseSuggestShow(payload)
        // URL 和 favicon 都来自主进程历史，禁止把 renderer 的图标字段变成任意网络请求。
        let entries: Promise<HistoryEntry[]> | null = null
        const stillCurrent = (): boolean => {
          if (event.sender.isDestroyed()) return false
          try {
            return requireScope(event).sessionId === scope.sessionId
          } catch {
            return false
          }
        }
        const canPresent = suggestWindows.show(windowId, parsed, {
          scope: scope.sessionId,
          async resolve(url) {
            entries ??= manager.history.getEntries(scope.sessionId)
            const entry = (await entries).find((item) => item.url === url)
            if (!entry || !stillCurrent()) return null
            const icon = await manager.resolveHistoryIcon(scope.sessionId, entry)
            return stillCurrent() ? icon : null
          }
        })
        return { ok: true, canPresent }
      })
  )

  // suggest-hide：收起面板（无 payload，隐藏不销毁）
  ipcMain.handle(OMNIBOX_SUGGEST_CHANNELS.hide, (event): OkResult =>
    logFailure(OMNIBOX_SUGGEST_CHANNELS.hide, undefined, () => {
      suggestWindows.hide(requireOwnerWindow(event))
      return { ok: true }
    })
  )

  // suggest-hover：子窗悬停行上报 → 转发宿主 shell（消费回 setSuggestIndex，
  // 越界由 shell 渲染期钳制兜底，此处守卫整数与上限）
  ipcMain.handle(OMNIBOX_SUGGEST_CHANNELS.hover, (event, payload: unknown): OkResult =>
    logFailure(OMNIBOX_SUGGEST_CHANNELS.hover, payload, () => {
      const windowId = requireChildOwner(event)
      if (
        !isRecord(payload) ||
        typeof payload.index !== 'number' ||
        !Number.isInteger(payload.index) ||
        payload.index < -1 ||
        payload.index >= SUGGEST_MAX_RESULTS
      ) {
        throw invalidParams()
      }
      windowForId(windowId)?.webContents.send(OMNIBOX_SUGGEST_CHANNELS.hovered, {
        index: payload.index
      })
      return { ok: true }
    })
  )

  // suggest-set-mouse-passthrough（阴影环带 2026-10-29 终态）：子窗渲染端按光标位置
  // 切换环带点击穿透——sender 必须是池内子窗本人（requireChildOwner 白名单）
  ipcMain.handle(
    OMNIBOX_SUGGEST_CHANNELS.setMousePassthrough,
    (event, payload: unknown): OkResult =>
      logFailure(OMNIBOX_SUGGEST_CHANNELS.setMousePassthrough, payload, () => {
        const windowId = requireChildOwner(event)
        if (!isRecord(payload) || typeof payload.enabled !== 'boolean') throw invalidParams()
        suggestWindows.setMousePassthrough(windowId, payload.enabled)
        return { ok: true }
      })
  )

  // suggest-pick：子窗点选行上报 → 转发宿主 shell（导航与失败提示走 shell 既有链）
  ipcMain.handle(OMNIBOX_SUGGEST_CHANNELS.pick, (event, payload: unknown): OkResult =>
    logFailure(OMNIBOX_SUGGEST_CHANNELS.pick, payload, () => {
      const windowId = requireChildOwner(event)
      if (!isRecord(payload) || typeof payload.url !== 'string' || payload.url.length === 0) {
        throw invalidParams()
      }
      windowForId(windowId)?.webContents.send(OMNIBOX_SUGGEST_CHANNELS.picked, {
        url: payload.url
      })
      return { ok: true }
    })
  )

  // —— 扩展面板子窗域（原生子窗口化，白屏根除专项，契约见 shared/extensionsPanel.ts）——
  // 身份解析：show/hide 复用建议子窗域的 requireOwnerWindow（宿主 shell 专属）；
  // pick/passthrough 用 requirePanelChildOwner（扩展面板子窗池专属——两池独立，
  // 反馈轮教训：混用即全拒）

  // panel-show：开/更新面板（幂等全量）。返回 canPresent：工作区下方空间放不下
  // MIN 高度时主进程拒绝展示（不建不显），shell 据此不翻转开合态
  ipcMain.handle(
    EXTENSIONS_PANEL_CHANNELS.show,
    (event, payload: unknown): { ok: boolean; canPresent: boolean } =>
      logFailure(EXTENSIONS_PANEL_CHANNELS.show, payload, () => {
        const windowId = requireOwnerWindow(event)
        const canPresent = extensionsPanelWindows.show(windowId, parseExtensionsPanelShow(payload))
        return { ok: true, canPresent }
      })
  )

  // panel-hide：收起面板（无 payload，隐藏复用不销毁；blur 关闭由主进程推送 closed）
  ipcMain.handle(EXTENSIONS_PANEL_CHANNELS.hide, (event): OkResult =>
    logFailure(EXTENSIONS_PANEL_CHANNELS.hide, undefined, () => {
      extensionsPanelWindows.hide(requireOwnerWindow(event))
      return { ok: true }
    })
  )

  // panel-pick：子窗行点击/管理入口/Esc/关闭钮上报 → 转发宿主 shell（open/manage/
  // close 三语义状态机唯一在宿主 shell：open → extensions.openPopup、
  // manage → extensions.manage、close → hide；togglePin 分支已随 2026-12-10 固定
  // 功能退役删除，2026-12-14 通道清理）
  ipcMain.handle(EXTENSIONS_PANEL_CHANNELS.pick, (event, payload: unknown): OkResult =>
    logFailure(EXTENSIONS_PANEL_CHANNELS.pick, payload, () => {
      const windowId = requirePanelChildOwner(event)
      const pick = parseExtensionsPanelPick(payload)
      const owner = windowForId(windowId)
      if (!owner) return { ok: true }
      const forward: ExtensionsPanelPickedPayload =
        pick.kind === 'open' ? { kind: 'open', id: pick.id } : { kind: pick.kind }
      // open/manage/close 均须在转发前同步隐藏面板子窗，避免 macOS 上子窗延迟 hide 抢回宿主焦点
      // 导致随后弹出的扩展 action popup 立刻触发 blur 自毁
      if (pick.kind === 'open' || pick.kind === 'manage' || pick.kind === 'close') {
        extensionsPanelWindows.hide(windowId)
      }
      owner.webContents.send(EXTENSIONS_PANEL_CHANNELS.picked, forward)
      return { ok: true }
    })
  )

  // panel-set-mouse-passthrough：子窗渲染端按光标位置切换阴影环带点击穿透——sender
  // 必须是池内面板子窗本人（requirePanelChildOwner 白名单）
  ipcMain.handle(
    EXTENSIONS_PANEL_CHANNELS.setMousePassthrough,
    (event, payload: unknown): OkResult =>
      logFailure(EXTENSIONS_PANEL_CHANNELS.setMousePassthrough, payload, () => {
        const windowId = requirePanelChildOwner(event)
        if (!isRecord(payload) || typeof payload.enabled !== 'boolean') throw invalidParams()
        extensionsPanelWindows.setMousePassthrough(windowId, payload.enabled)
        return { ok: true }
      })
  )

  // —— 页内查找悬浮卡子窗域（2026-12-14 真悬浮专项，契约见 shared/findBarWindow.ts）——
  // 身份解析：show/hide/data 复用 requireOwnerWindow（宿主 shell 专属）；
  // input/action 用 requireFindBarChildOwner（本池专属——各子窗池白名单独立，混查即全拒）

  /** 查找条子窗身份解析：sender 须属查找条子窗池，返回宿主 windowId 供定向转发 */
  function requireFindBarChildOwner(event: IpcMainInvokeEvent): string {
    const windowId = findBarWindows.resolveOwnerOf(event.sender)
    if (windowId === null) throw new Error(t('errors.unknownCommandSource'))
    return windowId
  }

  function parseFindBarAnchor(value: unknown): FindBarShowPayload['anchor'] {
    if (
      !isRecord(value) ||
      !['x', 'y', 'width', 'height'].every(
        (key) => typeof value[key] === 'number' && Number.isFinite(value[key])
      )
    ) {
      throw invalidParams()
    }
    return value as unknown as FindBarShowPayload['anchor']
  }

  function parseFindBarShow(payload: unknown): FindBarShowPayload {
    if (
      !isRecord(payload) ||
      typeof payload.data !== 'object' ||
      payload.data === null ||
      typeof (payload.data as Record<string, unknown>).query !== 'string' ||
      !(
        typeof (payload.data as Record<string, unknown>).ordinal === 'number' &&
        Number.isFinite((payload.data as Record<string, unknown>).ordinal)
      ) ||
      !(
        typeof (payload.data as Record<string, unknown>).matches === 'number' &&
        Number.isFinite((payload.data as Record<string, unknown>).matches)
      ) ||
      typeof (payload.data as Record<string, unknown>).resolved !== 'boolean'
    ) {
      throw invalidParams()
    }
    return { anchor: parseFindBarAnchor(payload.anchor), data: payload.data as FindBarDataPayload }
  }

  function parseFindBarInput(payload: unknown): FindBarInputPayload {
    if (!isRecord(payload) || typeof payload.text !== 'string' || payload.text.length > 256) {
      throw invalidParams()
    }
    return { text: payload.text }
  }

  function parseFindBarAction(payload: unknown): FindBarActionPayload {
    if (
      !isRecord(payload) ||
      (payload.kind !== 'next' && payload.kind !== 'prev' && payload.kind !== 'close')
    ) {
      throw invalidParams()
    }
    return { kind: payload.kind }
  }

  // findbar-show：开/更新查找卡（幂等全量）。返回 canPresent：焦点窗格内容区放不下
  // 卡片时主进程拒绝展示（不建不显），shell 据此不翻转开合态
  ipcMain.handle(
    FIND_BAR_CHANNELS.show,
    (event, payload: unknown): { ok: boolean; canPresent: boolean } =>
      logFailure(FIND_BAR_CHANNELS.show, payload, () => {
        const windowId = requireOwnerWindow(event)
        const canPresent = findBarWindows.show(windowId, parseFindBarShow(payload))
        return { ok: true, canPresent }
      })
  )

  // findbar-hide：收起查找卡（无 payload，隐藏复用不销毁）
  ipcMain.handle(FIND_BAR_CHANNELS.hide, (event): OkResult =>
    logFailure(FIND_BAR_CHANNELS.hide, undefined, () => {
      findBarWindows.hide(requireOwnerWindow(event))
      return { ok: true }
    })
  )

  function parseFindBarData(payload: unknown): FindBarDataPayload {
    if (
      !isRecord(payload) ||
      typeof payload.query !== 'string' ||
      payload.query.length > 256 ||
      !(typeof payload.ordinal === 'number' && Number.isFinite(payload.ordinal)) ||
      !(typeof payload.matches === 'number' && Number.isFinite(payload.matches)) ||
      typeof payload.resolved !== 'boolean'
    ) {
      throw invalidParams()
    }
    return payload as unknown as FindBarDataPayload
  }

  // findbar-data：宿主 shell 查找瞬态推送（查询词/计数）→ 定向转发子窗
  ipcMain.handle(FIND_BAR_CHANNELS.data, (event, payload: unknown): OkResult =>
    logFailure(FIND_BAR_CHANNELS.data, payload, () => {
      findBarWindows.pushData(requireOwnerWindow(event), parseFindBarData(payload))
      return { ok: true }
    })
  )

  // findbar-input：子窗输入上报 → 转发宿主 shell 调 searchFind（状态机唯一在 shell）
  ipcMain.handle(FIND_BAR_CHANNELS.input, (event, payload: unknown): OkResult =>
    logFailure(FIND_BAR_CHANNELS.input, payload, () => {
      const windowId = requireFindBarChildOwner(event)
      const input = parseFindBarInput(payload)
      windowForId(windowId)?.webContents.send(FIND_BAR_CHANNELS.input, input)
      return { ok: true }
    })
  )

  // findbar-action：子窗动作上报（Enter 下一处/Shift+Enter 上一处/ESC 与关闭钮关闭）
  // → 转发宿主 shell 调 findNextStep / closeFind；close 须在转发前同步隐藏子窗
  //（macOS 子窗延迟 hide 会抢回宿主焦点，扩展面板 pick 同款处置）
  ipcMain.handle(FIND_BAR_CHANNELS.action, (event, payload: unknown): OkResult =>
    logFailure(FIND_BAR_CHANNELS.action, payload, () => {
      const windowId = requireFindBarChildOwner(event)
      const action = parseFindBarAction(payload)
      if (action.kind === 'close') findBarWindows.hide(windowId)
      windowForId(windowId)?.webContents.send(FIND_BAR_CHANNELS.action, action)
      return { ok: true }
    })
  )

  // findbar-set-mouse-passthrough：子窗渲染端按光标位置切换阴影环带点击穿透（issue
  // 2026-12-14 环带吞点击修复）——sender 必须是池内查找卡子窗本人（requireFindBarChildOwner）
  ipcMain.handle(FIND_BAR_CHANNELS.setMousePassthrough, (event, payload: unknown): OkResult =>
    logFailure(FIND_BAR_CHANNELS.setMousePassthrough, payload, () => {
      const windowId = requireFindBarChildOwner(event)
      if (!isRecord(payload) || typeof payload.enabled !== 'boolean') throw invalidParams()
      findBarWindows.setMousePassthrough(windowId, payload.enabled)
      return { ok: true }
    })
  )

  // —— 分栏布局选择器子窗域（2026-12-11 分栏 B7，契约见 shared/splitPicker.ts）——
  // 身份解析：show/hide 复用建议子窗域的 requireOwnerWindow（宿主 shell 专属）；
  // pick/passthrough 用 requireSplitPickerChildOwner（本池专属——建议/扩展面板/本池
  // 三个子窗池各自独立，learn 反馈轮教训：身份白名单混查邻近池即全拒，且
  // typecheck/lint/build 查不出）

  /** 分栏选择器子窗身份解析：sender 须属分栏选择器子窗池，返回宿主 windowId 供定向转发 */
  function requireSplitPickerChildOwner(event: IpcMainInvokeEvent): string {
    const windowId = splitPickerWindows.resolveOwnerOf(event.sender)
    if (windowId === null) throw new Error(t('errors.unknownCommandSource'))
    return windowId
  }

  // split-picker-show：开/更新面板（幂等全量）。返回 canPresent：工作区下方空间放不下
  // 整面板高度时主进程拒绝展示（不建不显），shell 据此不翻转开合态
  ipcMain.handle(
    SPLIT_PICKER_CHANNELS.show,
    (event, payload: unknown): { ok: boolean; canPresent: boolean } =>
      logFailure(SPLIT_PICKER_CHANNELS.show, payload, () => {
        const windowId = requireOwnerWindow(event)
        const canPresent = splitPickerWindows.show(windowId, parseSplitPickerShow(payload))
        return { ok: true, canPresent }
      })
  )

  // split-picker-hide：收起面板（无 payload，隐藏复用不销毁；blur 关闭由主进程推送 closed）
  ipcMain.handle(SPLIT_PICKER_CHANNELS.hide, (event): OkResult =>
    logFailure(SPLIT_PICKER_CHANNELS.hide, undefined, () => {
      splitPickerWindows.hide(requireOwnerWindow(event))
      return { ok: true }
    })
  )

  // split-picker-pick：子窗点选布局项 / Esc 关闭上报 → 转发宿主 shell（双语义状态机
  // 唯一在宿主 shell：pick → store.applySplitPreset，dismiss → 仅收面板。转发前同步
  // 隐藏面板子窗，避免 macOS 上子窗延迟 hide 抢回宿主焦点——panel-pick 同款先例）
  ipcMain.handle(SPLIT_PICKER_CHANNELS.pick, (event, payload: unknown): OkResult =>
    logFailure(SPLIT_PICKER_CHANNELS.pick, payload, () => {
      const windowId = requireSplitPickerChildOwner(event)
      const pick = parseSplitPickerPick(payload)
      splitPickerWindows.hide(windowId)
      const owner = windowForId(windowId)
      if (!owner) return { ok: true }
      const forward: SplitPickerPickedPayload = pick
      owner.webContents.send(SPLIT_PICKER_CHANNELS.picked, forward)
      return { ok: true }
    })
  )

  // split-picker-set-mouse-passthrough：子窗渲染端按光标位置切换阴影环带点击穿透——
  // sender 必须是池内选择器子窗本人（requireSplitPickerChildOwner 白名单）
  ipcMain.handle(SPLIT_PICKER_CHANNELS.setMousePassthrough, (event, payload: unknown): OkResult =>
    logFailure(SPLIT_PICKER_CHANNELS.setMousePassthrough, payload, () => {
      const windowId = requireSplitPickerChildOwner(event)
      if (!isRecord(payload) || typeof payload.enabled !== 'boolean') throw invalidParams()
      splitPickerWindows.setMousePassthrough(windowId, payload.enabled)
      return { ok: true }
    })
  )

  console.log(
    '[browser] IPC handlers 已注册（50 条通道：浏览器域 32 + 建议子窗域 7 + 扩展面板子窗域 4 + 分栏选择器子窗域 7，含历史补全与页内查找各 2 条、分栏命令 5 条）'
  )
}
