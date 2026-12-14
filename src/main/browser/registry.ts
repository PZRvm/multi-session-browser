import { isUpdatePreparing, trackUpdateWork } from '../updatePreparation'
// 会话浏览器注册表：每会话一个独立分区的 TabManager（分区字符串 persist:sess-<id>
// 只在此处拼装，manager 只接收现成值），对外暴露 TabManager 兼容命令面（命令按来源
// 窗口作用域路由：主窗口 → 激活会话的 'main' 作用域，独立窗口 → 其绑定会话的该窗口
// 作用域，见 resolveSenderScope）+ tear-off 建窗编排 + 会话级生命周期（switchSession /
// destroySession / init）。本模块不含任何 IPC（命令通道与状态推送由 ipc.ts / index.ts
// 装配，分层同 manager.ts）；持久化上报与恢复集由 browser/persistence.ts 承担（L7
// 定案），落盘读写经 store.ts；独立窗口登记表经 deps 注入（windows.ts 的回调反向触达
// 也经 index.ts 晚绑定注入，模块间无 import 环）。独立代理应用接线（独立代理专项
// 步骤 2，PRD 4.14）同经 deps 注入引擎（browser/proxy.ts）：激活链 await 应用完成
// 再挂视图/导航、ensureManager 异步幂等兜底、克隆产物分区预应用、destroySession 清登记。

import { app, BrowserWindow, session, webContents, WebContentsView } from 'electron'
import type { Session, View, WebContents } from 'electron'
import { cp, rm, stat } from 'fs/promises'
import { basename, join } from 'path'
import {
  WINDOW_ID_MAIN,
  type BrowserSnapshot,
  type PanesBoundsPayload,
  type SetBoundsPayload
} from '../../shared/browser'
import {
  allowedDropZones,
  leavesInOrder,
  type DropZone,
  type SplitDirection,
  type SplitPreset
} from '../../shared/splitLayout'
import {
  SESSION_ID_RE,
  WORKSPACE_VIEW_ALL,
  WORKSPACE_VIEW_UNGROUPED,
  type SessionAnchorUpdate,
  type SessionsSnapshot,
  type StoredSession
} from '../../shared/sessions'
import { loadSnapshot, mutateSnapshot } from '../store'
import { t } from '../i18n'
import {
  BLANK_URL,
  createTabManager,
  type FindRequestListener,
  type FindResultListener,
  type FocusAddressListener,
  type SnapshotListener,
  type TabManager,
  type TearOffTabManager
} from './manager'
import { createCameraPermissionBroker } from './permissions'
import { createSessionPersistence, type RestoreSet } from './persistence'
import { createBrowserHistory, type BrowserHistory } from './history'
import { createHistoryIcons } from './historyIcons'
import { createHistoryIconTools } from './historyIconTools'
import { flushDevToolsWindowStates, retireDevToolsWindowState } from './devtoolsWindowState'
import type { SessionProxyEngine } from './proxy'
import type { IndependentWindows } from './windows'

/**
 * 浏览器生命周期通知种类（录屏线五路自动停止的信号面）：
 * - 'tab-closed' 关闭 Tab（tabId = 被关 Tab）
 * - 'tab-moved' 拖出独立窗口 / 跨窗转移（tabId = 迁移 Tab）
 * - 'tab-switched' 窗口内切换 Tab（tabId = 新激活 Tab）
 * - 'session-switched' 激活会话变化（sessionId = 新激活位）
 * - 'session-gone' 会话销毁或关闭（sessionId = 目标会话）
 */
type BrowserLifecycleKind =
  'tab-closed' | 'tab-moved' | 'tab-switched' | 'session-switched' | 'session-gone'

/** 生命周期监听器：tabId/windowId 仅 Tab 级事件携带（windowId = 事件发生的作用域窗，
 *  审查中-9：切 Tab 判定需按窗收窄防他窗误停）；sessionId 为 null 仅 'session-switched'（切到空态） */
export type BrowserLifecycleListener = (
  kind: BrowserLifecycleKind,
  sessionId: string | null,
  tabId?: string,
  windowId?: string
) => void

/**
 * 会话分区名（AGENTS.md 领域规则：persist:sess-<id>，一会话一分区禁止共享）。
 * 读入口拦截（F5 定案）：id 先过 SESSION_ID_RE 单源校验——被篡改的落盘 id 在拼分区串
 * 之前拒绝，否则非法分区串会被用于 WebContentsView/fromPartition 创建 session
 */
export function partitionFor(sessionId: string): string {
  if (!SESSION_ID_RE.test(sessionId)) {
    throw new Error(t('errors.partitionAssemblyBlocked', { id: sessionId }))
  }
  return `persist:sess-${sessionId}`
}

/** 分区落盘目录：userData/Partitions/<去掉 persist: 前缀>（阶段4步骤1 冒烟定案路径）。
 *  目录名 = sess-<id>，与 SESSION_ID_RE 同构（partitionFor 已在入口拦截，此处为
 *  删除路径的第二道防线——rm 的边界校验不依赖上游调用序） */
function partitionDir(partition: string): string {
  const name = partition.replace(/^persist:/, '')
  if (!SESSION_ID_RE.test(name)) {
    throw new Error(t('errors.partitionNameTampered', { name }))
  }
  return join(app.getPath('userData'), 'Partitions', name)
}

/** wc.close() 后等待自然销毁的宽限；超时（unload 卡住等极端场景）跳过 beforeunload 强制销毁 */
const DESTROY_GRACE_MS = 3000
/** 销毁重扫轮数上限：unload 期间页面仍可能经 window.open 在同分区补生 webContents */
const DESTROY_RESCAN_ROUNDS = 3
/**
 * 克隆复制时排除的缓存类目录（按 basename 匹配，任意层级）：Chromium 分区内可再生的
 * 纯缓存目录全集（Cache / GPUCache / Code Cache / DawnGraphiteCache / DawnWebGPUCache）；
 * 登录态与站点数据（Cookies / Local Storage / IndexedDB 等）不在此列，全量保真复制
 */
const CLONE_EXCLUDED_DIR_BASENAMES = new Set([
  'Cache',
  'GPUCache',
  'Code Cache',
  'DawnGraphiteCache',
  'DawnWebGPUCache'
])

/** fs 错误是否为 ENOENT（路径不存在）：clonePartition 判断源分区目录是否存在的唯一依据 */
function isENOENT(error: unknown): boolean {
  return error instanceof Error && (error as { code?: string }).code === 'ENOENT'
}

/** sender 作用域（ipc 装配的命令入口守卫用）：windowId + 该作用域当前会话 */
export interface SenderWindowScope {
  windowId: string
  /** 主窗口来源无激活会话时为 null（由 ipc 层按「未选择会话」拒绝命令） */
  sessionId: string | null
}

export interface SessionBrowserRegistry extends TabManager {
  /**
   * tear-off：把 windowId 作用域的 Tab 移出为新建独立窗口（读会话名 → windows.ts 建窗
   * → manager 迁移 + 双侧快照），返回发起窗口作用域快照。异步（读盘取会话名）——
   * browser 域唯一异步编排。at 为可选建窗落点（拖出释放位置，屏幕坐标 DIP），透传
   * windows.createWindow 定位（工作区 clamp，失败回退默认位置）。阶段 9 起为主进程
   * 内部接口（拖拽控制器空白裁决复用），IPC 面已随临时右键菜单退役
   */
  tearOffTab(
    id: string,
    windowId?: string,
    at?: { x?: number; y?: number }
  ): Promise<BrowserSnapshot>
  /**
   * 并入既有窗口（阶段 9 拖拽 'moved-window' 裁决的迁移编排；分栏 B8 增目标窗格
   * 定向）：Tab 从 source 作用域移入 target 窗口（activate 收尾防双 view 叠加，见
   * manager.moveTabToWindow）。强校验不留宽容路径：Tab 须属 source 作用域、target
   * 须与 source 同会话——target 为 'main' 时要求当前激活会话相符，独立窗口要求其
   * 绑定会话相符，异会话抛中文错误（拒绝判定在拖拽控制器按命中集预判，本接口兜底
   * 防竞态）。targetPaneId（分栏 B8，可缺省）：给定且为 target 布局树中的叶 → 迁入
   * 该窗格，insertIndex 按该窗格自身标签序列计（manager 侧语义）；缺省 = 现行为
   * （焦点窗格、窗作用域序列计）。targetWindowId === sourceWindowId 仅在带
   * targetPaneId 时放行（同窗跨窗格移入，拖拽控制器已滤源窗格 stayed，此处放行是
   * 分栏 B8 矩阵 b 的「本窗口其他窗格」路径；无窗格定向的同窗调用维持既有拒绝）。
   * 双侧作用域快照经 emitChange 自动分发，无返回值
   */
  moveTabToWindow(
    id: string,
    sourceWindowId: string,
    targetWindowId: string,
    insertIndex?: number,
    targetPaneId?: string
  ): void
  /**
   * 拆分迁移（分栏 B8 拖拽 'split' 裁决的编排）：在 target 窗口的 targetPaneId 叶位
   * 置按 zone 拆出新窗格并迁入被拖 Tab（manager.splitTabToPane）。会话强校验同
   * moveTabToWindow（target 须与 source 同会话；同窗拆分天然放行——targetWindowId
   * 即 source 的场景是四向落区的主路径）。满 4 叶/center 由 manager 的 splitPane
   * 抛错（拖拽控制器已按窗格矩形数预判退化移入），此处不重复校验
   */
  splitTabToPane(
    id: string,
    sourceWindowId: string,
    targetWindowId: string,
    targetPaneId: string,
    zone: DropZone,
    newPaneId?: string
  ): void
  /**
   * 各窗格内容矩形只读快照（分栏 B8 拖拽落点命中的布局事实源）：转发该窗口作用域
   * manager 的 getPaneRects（悬挂空集、全屏单叶整窗、零尺寸窗格不列入）并逐项补
   * zones = allowedDropZones（2026-12-12 规则收窄：不可拆窗格为空集，拖拽裁决把四向
   * 一律按 center 移入处理）；无作用域 manager 返回空集
   */
  getPaneRects(
    windowId: string
  ): Array<{ paneId: string; rect: SetBoundsPayload; zones: DropZone[] }>
  /** 将本独立窗全部 Tab 合回主窗；保存激活偏好后同步迁移，失败不关闭源窗。 */
  mergeWindowToMain(windowId: string): Promise<void>
  /** 当前激活会话 id（拖拽命中主窗口的判据：主窗激活会话 = 拖拽会话，PRD 3.6.2） */
  getActiveSessionId(): string | null
  /**
   * 该会话恢复集缓存（persistence 直通只读，阶段 10 克隆接线）：closeSession 冲刷前置
   * 后该缓存即「关闭发起时刻的完整归并集」，克隆元数据复制取此值不重读盘
   */
  getRestoreSet(id: string): RestoreSet | undefined
  /**
   * sender 作用域解析（15 条命令通道的统一入口守卫，ipc 装配用）：主窗口来源 →
   * 激活会话的 'main' 作用域；独立窗口来源 → windows.ts 登记的绑定会话的该窗口作用域；
   * 未知窗口/已销毁/绑定会话已不在注册表一律抛中文错误（契约点 3）
   */
  resolveSenderScope(sender: WebContents): SenderWindowScope
  /**
   * 浏览器生命周期订阅（录屏线五路自动停止的挂载面）：closeTab/switchTab/
   * moveTabToWindow/tearOffTab/switchSession/destroySession/closeSession 的副作用
   * 完成点通知；sessionId 为 null 仅 'session-switched'（切到零会话空态）；
   * tabId/windowId 仅 Tab 级事件携带（windowId = 事件发生的作用域窗）
   */
  onBrowserLifecycle(cb: BrowserLifecycleListener): () => void
  /** 独立窗口就绪（ready-to-show 防白屏时点）：挂入该窗口作用域激活 Tab 的 view */
  onIndependentWindowReady(sessionId: string, windowId: string): void
  /** 独立窗口已销毁：销毁该窗口作用域全部 Tab（含 webContents）并清槽位 */
  onIndependentWindowClosed(sessionId: string, windowId: string): void
  /** 切换激活会话：旧 manager 激活 view 摘除但 webContents 全部保活，新 manager 即时挂入；null = 摘除全部 */
  switchSession(id: string | null): void
  /** 销毁该会话全部 webContents 并彻底清分区数据（销毁 → clearStorageData → 删分区目录，顺序不可颠倒） */
  destroySession(id: string): Promise<void>
  /**
   * 关闭该会话：销毁全部 webContents 但保留分区数据与元数据（与 destroySession 的语义分叉，
   * 克隆前收尾活库用）；关后 manager 从注册表摘除，下次激活懒创建按 lastUrl 重载
   */
  closeSession(id: string): Promise<void>
  /** 克隆分区目录（先 closeSession 源，再排除缓存目录递归复制）；源目录不存在时跳过复制（空白环境） */
  clonePartition(srcId: string, dstId: string): Promise<void>
  /**
   * 导入静默窗口（Chrome 导入专项，计划 20260930133553 第 3 节契约点 4）：会话计入
   * importingIds（窗口期 switchSession/批量打开/销毁/克隆一律拒绝——同 cloningIds 先例）
   * 并 closeSession 收尾活库，task 在静默分区上执行；完成后释放守卫，进入窗口时是激活
   * 会话的（closeSession 已摘 view 置空激活标记）重建恢复画面（clonePartition 失败恢复
   * 的 switchSession 先例同款）。克隆窗口期/并发重复导入一律拒绝
   */
  runImportQuiesced<T>(
    id: string,
    task: () => Promise<T>
  ): Promise<{ result: T; restoreFailed: boolean }>
  /** 分区落盘目录解析（chromeImport 编排写 LS 用）：partitionDir 单源与读入口守卫不旁路 */
  getPartitionDir(id: string): string
  /** 启动恢复：读盘缓存各会话 lastUrl，恢复上次激活会话并重载其上次打开页 */
  init(activeId: string | null): void
  /** 退出前冲刷全部待写的上报去抖并封笔（此后 recordSnapshot/recordVisit no-op；index.ts 的 before-quit 钩子调用）；返回在途写盘的汇合 promise——before-quit 等它落定再放行（阶段 10 修复：异步写未落定即退进程会丢去抖窗口内的最后改动） */
  flushPendingReports(): Promise<void>
  prepareUpdate(): Promise<void>
  resumeUpdate(): void
  /**
   * WebContentsView 页面首帧前兜底底色随主题（2026-09-25）：迭代注册表内全部会话
   * manager 透传（含后台/零视图会话，空 Map no-op）；index.ts 经 appearance
   * onResolvedThemeChanged 回调驱动，建视图侧现取走 deps.getFallbackBackground
   */
  applyFallbackBackground(color: string): void
  /**
   * 会话浏览历史模块（地址栏补全的数据层）：ipc 装配层经此取 getEntries 与
   * onEntryChanged（推送桥接）；recordVisit/dropHistory/cloneHistory 的编排接线
   * 在本注册表内完成（ensureManager 采集、destroySession 清史、clonePartition 携带）
   */
  readonly history: BrowserHistory
  /** 历史建议按可信会话获取图片数据，关闭/删除期间不发起请求 */
  resolveHistoryIcon(
    id: string,
    entry: { url: string; faviconUrl: string | null }
  ): Promise<string | null>
}

export function createSessionBrowserRegistry(deps: {
  /**
   * 按宿主窗口 id 解析 BrowserWindow：'main' → 主窗口显式引用（index.ts 模块级引用，
   * macOS 关窗期间为 null），独立窗口 id → windows.ts 登记表现取。窗口引用一律现取
   * 不缓存（macOS 关窗重建场景）
   */
  getWindow: (windowId: string) => BrowserWindow | null
  /** 独立窗口登记表（index.ts 注入）：tear-off 建窗、空窗收口与作用域解析经此触达 */
  windows: IndependentWindows
  /** 首个网页创建前加载该分区插件；每次激活可补偿上次挂载失败。 */
  prepareExtensions?: (partition: string, target: Electron.Session) => Promise<unknown>
  /** 克隆/导入临时静默；卸载实例但不永久退休。 */
  suspendExtensions?: (partition: string, target: Electron.Session) => Promise<void>
  /** 永久删除屏障；普通关闭不调用。 */
  terminateExtensions?: (partition: string, target: Electron.Session) => Promise<void>
  /** 主窗缺席时重建，返回存活实例；不新建 registry 或会话 manager。 */
  ensureMainWindow: () => BrowserWindow
  /** 合并激活元数据保存后，通知主窗口会话列表镜像。 */
  onMergeSessionsChanged: (snapshot: SessionsSnapshot) => void
  /**
   * 落盘锚点推送出口（index.ts 注入，send sessions:anchor-changed 定向主窗）：
   * persistence flushReport 写盘成功后回调——会话行副标题（pageTitle 显示面）的
   * 即时刷新链，与全量 changed 推送互补；可选，缺省静默
   */
  onSessionAnchorMutated?: (update: SessionAnchorUpdate) => void
  /** 当前主页（空串 = 未设置）现取：index.ts 注入 settings 域同步缓存——newUserTab 的默认地址源（PRD 3.8.2 修订） */
  getHomepageUrl: () => string
  /** WebContentsView 兜底底色现取（chrome surface 族随亮暗，单源 shared/browser.ts）：index.ts 注入外观快照派生——ensureManager 透传 createTabManager */
  getFallbackBackground: () => string
  /** 当前解析主题（'light' | 'dark'）现取：index.ts 注入外观快照——ensureManager 透传 createTabManager（错误卡配色派生，2026-10-20 交互修复专项） */
  getResolvedTheme: () => 'light' | 'dark'
  /**
   * 会话独立代理引擎（独立代理专项步骤 2，browser/proxy.ts 单源）：激活链/兜底/克隆
   * 预应用经其 applySessionProxy 落地，destroySession 经 dropSession 清凭据与登记；
   * 分区串仍由本文件的 partitionFor 单源（引擎侧经其 deps 注入同一实现）
   */
  proxy: SessionProxyEngine
  /** 录制中锚定窗现取（录屏线 F''）：ensureManager 透传 createTabManager——弹层收起按录制态分派应用矩形 */
  getRecordingWindowId?: () => string | null
}): SessionBrowserRegistry {
  const { getWindow, windows, getHomepageUrl, getFallbackBackground, getResolvedTheme, proxy } =
    deps

  const managers = new Map<string, TearOffTabManager>()
  let activeSessionId: string | null = null

  /**
   * 摄像头站点授权随 Electron Session（即会话分区）安装，运行期决定仍由 broker 按
   * sessionId + origin 隔离。WebContentsView 不是 BrowserWindow.webContents，故原生
   * 对话框宿主需在窗口 contentView 子视图中反查；后台已摘 view 时返回 null 走应用级弹窗。
   */
  const cameraPermissions = createCameraPermissionBroker({
    resolveSessionName: async (id) =>
      (await loadSnapshot()).sessions.find((item) => item.id === id)?.name ?? null,
    resolveHostWindow: (requester) => {
      const candidates = [getWindow(WINDOW_ID_MAIN), ...windows.listAll().map((entry) => entry.win)]
      for (const win of candidates) {
        if (!win || win.isDestroyed()) continue
        if (containsWebContents(win.contentView, requester)) return win
      }
      return null
    }
  })

  function containsWebContents(root: View, target: WebContents): boolean {
    for (const child of root.children) {
      if (child instanceof WebContentsView && child.webContents === target) return true
      if (child.children.length > 0 && containsWebContents(child, target)) return true
    }
    return false
  }
  /**
   * 最近一次非零**单窗格形态**的主窗容器矩形：新建 manager 的 initialBounds（无窗口
   * 先建 manager 时的挂入兜底）。只缓存 panes.length === 1 的上报——多窗格容器的
   * 坐标系以 .pane-grid 为基准（顶栏带在窗格内部，y≈0），喂给新建的单窗格 manager
   * 会把原生视图铺到整个浏览区盖住顶栏（2026-12-12 顶栏闪失 bug 实证）；多窗格
   * 容器的坐标系各 manager 自持（广播按形状过滤，见 setBounds），不做全局缓存
   */
  let globalBounds: SetBoundsPayload | null = null
  /**
   * 会话浏览历史（地址栏补全数据层）：每会话独立文件 userData/history/<id>.json，
   * 模块内自持懒加载/去抖落盘/封笔（对称 cameraPermissions 的注册表内自持先例，
   * index.ts 无需注入）；退出冲刷经 flushPendingReports 聚合
   */
  const history = createBrowserHistory({
    historyDir: () => join(app.getPath('userData'), 'history')
  })
  const historyIconTools = createHistoryIconTools()
  const historyIcons = createHistoryIcons({
    validate: historyIconTools.validate,
    findIcons: historyIconTools.findIcons,
    cacheDir: (id) => join(partitionDir(partitionFor(id)), 'History Favicons'),
    fetch: (id, url, signal) =>
      session.fromPartition(partitionFor(id)).fetch(url, {
        signal,
        credentials: 'include',
        bypassCustomProtocolHandlers: true
      })
  })
  /**
   * 持久化上报与恢复集（阶段 6 自本文件抽出为 browser/persistence.ts，复审 L7 定案）：
   * 写侧去抖落盘与读侧恢复集缓存的唯一事实源，本文件只做生命周期编排。阶段 10 起落盘
   * 为归并口径，经 listSessionSnapshots 枚举该会话全部作用域快照（主窗在先 + 独立窗
   * 创建序）交 persistence 组合
   */
  const persistence = createSessionPersistence({
    hasManager: (id) => managers.has(id),
    onAnchorMutated: (update) => deps.onSessionAnchorMutated?.(update),
    listSessionSnapshots: (id): BrowserSnapshot[] | null => {
      const manager = managers.get(id)
      if (!manager) return null
      return [
        manager.getSnapshot(WINDOW_ID_MAIN),
        ...windows.listForSession(id).map((entry) => manager.getSnapshot(entry.windowId))
      ]
    }
  })

  /** init 已被显式切换（switchSession/destroySession）打断即不再补做启动恢复 */
  let initHandled = false

  const snapshotListeners = new Set<SnapshotListener>()
  /**
   * 浏览器生命周期通知（录屏线 20261009231903 步骤 5，五路自动停止的挂载面）：
   * 包装层（closeTab/switchTab/moveTabToWindow/switchSession/destroySession/
   * closeSession）在副作用完成点 emit，装配层订阅并路由到录制钩子——registry 不
   * import 录制域（分层：编排注入反向依赖，onSnapshotChanged 同款先例）
   */
  const lifecycleListeners = new Set<BrowserLifecycleListener>()
  const emitLifecycle = (
    kind: BrowserLifecycleKind,
    sessionId: string | null,
    tabId?: string,
    windowId?: string
  ): void => {
    // null 仅 'session-switched'（切到零会话空态）合法携带；其余 kind 调用点恒非 null
    for (const listener of lifecycleListeners) {
      try {
        listener(kind, sessionId, tabId, windowId)
      } catch (error) {
        console.warn('[registry] 生命周期通知回调失败:', error)
      }
    }
  }
  const focusListeners = new Set<FocusAddressListener>()
  const findRequestListeners = new Set<FindRequestListener>()
  const findResultListeners = new Set<FindResultListener>()
  /**
   * 克隆进行中的会话 id（closeSession 源 → cp 完成 的窗口期，秒级）：期间禁止对其
   * 切换激活/批量打开/销毁——源分区正处于"已收尾待复制/复制中"状态，任何中途重建
   * manager 的路径都会让活库并发写入污染克隆副本（且无告警）。目标 id 一并占用，
   * 防复制落盘期间被提前懒创建
   */
  const cloningIds = new Set<string>()
  /**
   * 导入静默窗口占用（Chrome 导入专项）：runImportQuiesced 进入/退出，语义同 cloningIds
   * ——窗口期对守卫入口（switch/destroy/clonePartition）拒绝触达该会话，
   * 防导入写分区落盘期间重建 manager（活库）产生脏写
   */
  const importingIds = new Set<string>()
  /**
   * 待补载集合（R1 定案）：ensureManager 安排了"缓存未命中现读补载"的会话 id。
   * 补载 .then 的守卫语义见 ensureManager 内注释（L4 修订后含批量打开叠加径）
   */
  const pendingBackfill = new Set<string>()

  function activeManager(): TearOffTabManager | null {
    return activeSessionId !== null ? (managers.get(activeSessionId) ?? null) : null
  }

  /**
   * 窗口作用域会话归属判定（focusAddress / findRequest / findResult 三订阅共用的
   * 守卫，审查 L1 抽出）：主窗口须会话激活、独立窗口须绑定会话相符——后台会话的
   * 页面侧请求与计数不上浮主窗，陈旧会话的残余事件不外泄
   */
  function windowBoundTo(windowId: string, sessionId: string): boolean {
    const bound = windowId === WINDOW_ID_MAIN ? activeSessionId : windows.getSessionId(windowId)
    return bound === sessionId
  }

  /**
   * 作用域 → manager：主窗口作用域路由激活 manager（现行为）；独立窗口作用域经登记表
   * 路由其绑定会话的 manager（ipc 命令面的统一出口；未登记/会话无 manager 返回 null，
   * 后者已在 resolveSenderScope 拒绝，此处兜底）
   */
  function scopedManager(windowId: string): TearOffTabManager | null {
    if (windowId === WINDOW_ID_MAIN) return activeManager()
    const sessionId = windows.getSessionId(windowId)
    return sessionId !== null ? (managers.get(sessionId) ?? null) : null
  }

  function emptySnapshot(): BrowserSnapshot {
    // 零会话空态恒属主窗口：无激活会话时不存在任何窗口托管该会话的 Tab（步骤 3 定向
    // 推送同此口径——空态快照只发主窗口）；布局树为单空叶、无焦点（分栏 2026-12-11）
    return {
      windowId: WINDOW_ID_MAIN,
      sessionId: null,
      tabs: [],
      activeTabId: null,
      devtoolsOpen: false,
      layout: { type: 'pane', paneId: '' },
      focusedPaneId: null,
      htmlFullscreen: false
    }
  }

  function notifySnapshot(): void {
    const snapshot = getSnapshot()
    for (const cb of snapshotListeners) cb(snapshot)
  }

  /**
   * 摘除某 manager 指定窗口作用域激活 Tab 的页面 view：脱离 contentView 但 webContents
   * 保活，重挂由 manager.attachToWindow 按其缓存矩形完成。组合视图的具体引用和
   * DevTools 设备辅助页归 manager 管理，后台 manager 未挂入时自然 no-op。
   * 现调用方均为主窗口作用域——会话切换/销毁收尾只发生在主窗口（独立窗口的摘挂由
   * manager 挂归窗口自决 + windows.ts closed 级联，不经此函数）
   */
  function detachActiveView(manager: TabManager, windowId: string = WINDOW_ID_MAIN): void {
    manager.detachFromWindow(windowId)
  }

  /**
   * 优雅销毁单个 webContents：先 close()（走页面 unload），等 destroyed 事件确认死透；
   * 宽限内未销毁（beforeunload 卡住等极端场景）再以 waitForBeforeUnload: false 强制销毁，
   * 不让删除流程无限等待
   */
  function closeGracefully(wc: WebContents): Promise<void> {
    return new Promise((resolve) => {
      if (wc.isDestroyed()) {
        resolve()
        return
      }
      let settled = false
      const done = (): void => {
        if (settled) return
        settled = true
        resolve()
      }
      wc.once('destroyed', done)
      wc.close()
      setTimeout(() => {
        if (settled) return
        if (!wc.isDestroyed()) wc.close({ waitForBeforeUnload: false })
        done()
      }, DESTROY_GRACE_MS)
    })
  }

  /**
   * 销毁某分区现存全部 webContents 的共享机制（destroySession 与 closeSession 复用，
   * 抽此防两份拷贝漂移）：有界重扫逐轮优雅 close（走页面 unload）+ 宽限内未死透强制销毁；
   * unload 期间页面仍可能经 window.open 在同分区补生 webContents（manager 已 dispose，
   * newTab 不再复生；扫描兜底历史在途者），扫到即补杀，超轮如实告警不静默。
   * 本函数只杀 webContents；清存储与删目录是 destroySession 独有步骤，closeSession 保留数据
   */
  async function killPartitionWebContents(
    target: Session,
    id: string,
    nextLabel: string
  ): Promise<void> {
    for (let round = 0; round < DESTROY_RESCAN_ROUNDS; round += 1) {
      const dying = webContents
        .getAllWebContents()
        .filter((wc) => !wc.isDestroyed() && wc.session === target)
      if (dying.length === 0) break
      await Promise.all(dying.map(closeGracefully))
    }
    // 重扫超轮仍有存活（unload 卡死等极端场景）：如实告警，不静默
    const survivors = webContents
      .getAllWebContents()
      .filter((wc) => !wc.isDestroyed() && wc.session === target)
    if (survivors.length > 0) {
      console.warn(
        `[registry] 会话 ${id} 销毁重扫 ${DESTROY_RESCAN_ROUNDS} 轮后仍有 ${survivors.length} 个 webContents 未死透（unload 卡死等极端场景），继续执行${nextLabel}；残留进程随应用退出回收`
      )
    }
  }

  /** 代理配置查询共用读盘与已知会话登记；克隆目标沿用源会话配置。 */
  async function findStoredSessionForProxy(
    id: string,
    snapshot?: SessionsSnapshot
  ): Promise<StoredSession | undefined> {
    const loaded = snapshot ?? (await loadSnapshot())
    proxy.noteKnownIds(loaded.sessions.map((item) => item.id))
    return loaded.sessions.find((item) => item.id === id)
  }

  /**
   * 按落盘现值把代理应用到该会话分区（独立代理专项步骤 2）：读盘取配置 → 引擎应用
   * （幂等，值未变不重放）。返回会话是否仍在落盘（激活链据此放弃 await 期间被并发
   * 删除会话的提交）；顺带把当前全量 id 并入引擎反查集（覆盖「会话存在但从未应用」
   * 的 login 反查场景）
   */
  async function applyProxyFromStore(id: string, snapshot?: SessionsSnapshot): Promise<boolean> {
    // snapshot 入参允许调用方复用已读取的快照，
    // 避免逐会话整文件读；缺省自读（单点调用语义不变）
    const item = await findStoredSessionForProxy(id, snapshot)
    if (!item) return false
    await proxy.applySessionProxy(id, item.proxy)
    return true
  }

  /** 懒创建该会话的 manager（persist:sess-<id>）并接线：快照驱动转发/状态聚合/上报去抖 */
  function ensureManager(id: string): TabManager {
    const existing = managers.get(id)
    if (existing) return existing
    const partition = partitionFor(id)
    // handler 必须先于首个 WebContentsView 创建安装，避免页面首个 media 请求落入 Electron
    // 默认自动批准；同一分区重建 manager 时 install 幂等且保留本次运行内的站点决定。
    cameraPermissions.install(id, session.fromPartition(partition))
    // 代理兜底应用（独立代理专项）：主路径（下方激活链 await / 克隆预应用）已覆盖
    // switchSession/init/clone，此处兜住未列举的直接调用方——异步幂等，落地前已建的
    // 连接由引擎配置变更时的 closeAllConnections 收尾重路由
    void applyProxyFromStore(id).catch((error: unknown) => {
      console.warn(`[registry] 会话 ${id} 兜底应用代理失败:`, error)
    })
    const manager = createTabManager(getWindow, {
      sessionId: id,
      partition,
      initialBounds: globalBounds ?? undefined,
      getHomepageUrl,
      getFallbackBackground,
      getResolvedTheme,
      isWindowActive: (windowId) => windowBoundTo(windowId, id),
      onDevToolsTabOpened: (tabId, windowId) => emitLifecycle('tab-switched', id, tabId, windowId),
      getRecordingWindowId: deps.getRecordingWindowId
    })
    managers.set(id, manager)

    // 每 manager 创建时接线一次（存活期内常驻，销毁即随 webContents 一同失效）：
    // ① 快照定向转发（主窗口只收激活会话的 'main' 作用域快照——后台会话快照在此
    // 丢弃防串台，既有行为；独立窗口作用域快照一律放行，ipc 按 windowId 定向——其
    // 绑定会话相对主窗口可能"后台"，但对那个窗口而言永远是前台）；
    // ② 持久化上报由该会话任一作用域快照触发（阶段 10 归并口径放开：recordSnapshot
    // 内部经 listSessionSnapshots 重算「主窗在先 + 独立窗创建序」归并视图——独立窗
    // 的 Tab 增删/导航/关窗级联收缩均如实驱动落盘）；③ 独立窗口作用域清空 → 收口关窗
    manager.onSnapshotChanged((snapshot) => {
      if (snapshot.windowId !== WINDOW_ID_MAIN || snapshot.sessionId === activeSessionId) {
        for (const cb of snapshotListeners) cb(snapshot)
      }
      persistence.recordSnapshot(id)
      // 「窗口应销毁」信号取快照监听形态（设计取舍：closeTab 与 tear-off 两条清空
      // 路径一处收口，免为两处返回值扩签名；'main' 作用域空态合法，永不触发关窗）
      if (snapshot.windowId !== WINDOW_ID_MAIN && snapshot.tabs.length === 0) {
        windows.closeWindow(snapshot.windowId)
      }
    })
    manager.onFocusAddressRequest((windowId) => {
      // focus-address 只可能来自挂入中的页面（后台 view 收不到键盘输入），守卫见 windowBoundTo
      if (!windowBoundTo(windowId, id)) return
      for (const cb of focusListeners) cb(windowId)
    })
    manager.onFindRequest((windowId) => {
      // find 请求与 focus-address 同规：页面聚焦态按键只可能来自挂入中的页面
      if (!windowBoundTo(windowId, id)) return
      for (const cb of findRequestListeners) cb(windowId)
    })
    manager.onFindResult((windowId, result) => {
      // found-in-page 计数只发往发生查找的宿主窗口（同 windowBoundTo 守卫）
      if (!windowBoundTo(windowId, id)) return
      for (const cb of findResultListeners) cb(windowId, result)
    })
    // 历史采集接线（地址栏补全）：manager 上抛的导航事实转发 history 模块合并落盘；
    // about:blank 过滤与超长拒绝在 recordVisit 内承担（manager 只上抛不过滤）
    manager.onVisit((fact) => history.recordVisit(id, fact))

    // 懒创建即按恢复集多开 Tab（阶段 6）：缓存有恢复集则逐条过白名单恢复（顺序 +
    // 激活位），缺失/空则建一个空白 Tab；页面运行态不还原（URL 级恢复，PRD 3.6.4）
    persistence.applyRestore(manager, id, false)
    // 缓存未命中即现读一次落盘补载：命中不了的两类场景——①启动预读未完成的毫秒窗口；
    // ②运行期新增的会话（克隆产物：其 id 只在落盘里，永不进内存缓存，启动预读的共享
    // promise 快照也不含它，故必须现读）。读回后若该会话仍处于"零恢复"状态（唯一 Tab
    // 还是空白页）才补做恢复（用户已自行导航/开 Tab 则不打扰），保住 PRD 3.1.4 的恢复语义
    if (!persistence.hasRestore(id)) {
      pendingBackfill.add(id)
      void trackUpdateWork(
        loadSnapshot()
          .then((snapshot) => {
            // 已注销守卫（F2 定案）与补载资格守卫（R1 定案：复用路径已撤销），
            // 任一失效即不再补载；delete 恒执行保证集合条目总被清理
            const armed = pendingBackfill.delete(id)
            if (!managers.has(id) || !armed) return
            persistence.ingest(snapshot)
            const item = snapshot.sessions.find((entry) => entry.id === id)
            if (!item || item.tabs.length === 0) return
            // L4 叠加径（takeBatchOpened）已随 2026-10-23 批量多选退役删除
            // 常规径守卫：补载判据从"激活 Tab 是空白页"收紧为"唯一 Tab 是空白页"——
            // 多 Tab 恢复下，用户已自行加 Tab（tabs.length > 1）同样视为"已自行接管"，不打扰
            const current = manager.getSnapshot()
            if (current.tabs.length !== 1) return
            const activeTab = current.tabs.find((tab) => tab.id === current.activeTabId)
            if (!activeTab || activeTab.url !== BLANK_URL) return
            persistence.applyRestore(manager, id, true)
          })
          .catch(() => undefined)
      ) // loadSnapshot 坏数据自回退不 reject，此处仅兜底防未处理拒绝
    }
    return manager
  }

  /**
   * 激活切换代号（last-wins 收敛）：代理应用是异步链（读盘 + setProxy），await 期间
   * 可能又有新的切换/清空发起——只有最新代号有权提交切换，复刻同步版的「后发覆盖」
   * 语义（独立代理专项步骤 2 引入）
   */
  let switchGeneration = 0

  function switchSession(id: string | null): Promise<void> | void {
    initHandled = true
    if (id === activeSessionId) {
      // 同 id no-op 仍推进代号作废在途激活（审查中 2）：用户点回当前会话是最新意图，
      // 若不推进，先前在途的 prepareActivation 会在 await 后提交——落盘 activeId、
      // registry 激活位与面板三方失配（极端时序下删除级联切换恰为同 id 时，stale
      // 提交还会复活已删除会话的激活画面）
      switchGeneration += 1
      return
    }
    // 被篡改 id 前置拒绝（R2 定案）：在任何副作用（摘旧 view、置 activeSessionId）之前
    // 早退——深层 ensureManager→partitionFor 的抛错点晚于摘 view，会让浏览器区冻结在
    // "有快照无视图"状态；此处早退保住旧会话画面可用（后续推送被 renderer 守卫丢弃
    // 属篡改数据固有的一致性破损，点击任一合法会话即恢复）
    if (id !== null && !SESSION_ID_RE.test(id)) {
      console.warn(`[registry] 拒绝切换到非法会话 id "${id}"（疑似落盘数据被篡改）`)
      return
    }
    // 克隆窗口期守卫：源/目标分区正被复制，中途激活会重建源 manager 使副本落入活库
    // （renderer 该行有「克隆中…」反馈；数秒窗口后 clone 收尾的 setActive 接管画面）
    if (id !== null && cloningIds.has(id)) return
    // 导入静默窗口守卫：分区正被写入导入数据，激活会重建 manager（活库），与克隆同理由拒绝
    if (id !== null && importingIds.has(id)) {
      console.warn(`[registry] 会话 ${id} 正在导入 Chrome 数据，本次切换请求已跳过`)
      return
    }
    const generation = ++switchGeneration
    // null（清空激活）无代理可应用，同步提交；非 null 走激活链：await 代理应用完成
    // 再提交切换（分区首个 loadURL 前生效，PRD 4.14）——await 期间旧画面保持挂载
    // （无空窗）、命令作用域仍按旧激活位（与同步版一致），并发切换由 generation 收敛
    if (id === null) {
      commitSwitch(null)
      return
    }
    return trackUpdateWork(prepareActivation(id, generation))
  }

  /** 激活链的异步前段：await 代理应用，完成后守卫仍有效才提交切换 */
  async function prepareActivation(id: string, generation: number): Promise<void> {
    let alive = true
    try {
      alive = await applyProxyFromStore(id)
    } catch (error) {
      // 读盘/应用失败如实告警后继续激活：代理缺失不应冻结会话切换（下次切换幂等补应用）
      console.warn(`[registry] 会话 ${id} 激活前应用代理失败（按既有配置继续激活）:`, error)
    }
    if (alive && generation === switchGeneration && !cloningIds.has(id) && !importingIds.has(id)) {
      try {
        const partition = partitionFor(id)
        await deps.prepareExtensions?.(partition, session.fromPartition(partition))
      } catch (error) {
        console.warn(`[registry] 会话 ${id} 插件挂载失败:`, error)
      }
    }
    if (generation !== switchGeneration) return // await 期间已有更新的切换/清空发起
    if (!alive) return // await 期间会话已被删除（删除链自带切换/空态收口，此处不复活）
    // 窗口期守卫复验：await 期间进入克隆/导入窗口的分区不得激活（活库理由同上）
    if (cloningIds.has(id) || importingIds.has(id)) {
      console.warn(`[registry] 会话 ${id} 激活前进入克隆/导入窗口，本次切换已跳过`)
      return
    }
    commitSwitch(id)
  }

  /** 切换的同步提交段（原 switchSession 主体，语义零变更：摘旧 → 置位 → 通知 → 挂新） */
  function commitSwitch(id: string | null): void {
    // ① 摘除旧激活 manager 的激活 view：webContents 全部保活（Tab、滚动、登录态原样保留），
    //    切回时由 attachToWindow 按其缓存矩形重挂。摘除前先退出 HTML 全屏引发的窗口
    //    OS 全屏态（槽位在 = 窗口全屏源于网页全屏而非用户自主全屏，退出不误伤）——
    //    否则新会话壳层全显而窗口钉在全屏，矛盾态且无出路提示（review 20260918125417
    //    中 1）。旧会话 Tab 的 DOM 全屏态保留：若 Chromium 将窗口退出视同全屏结束，
    //    leave 链自清槽位；若保留，切回旧会话呈窗口内全屏（view 整窗 + 壳隐藏），Esc 即退
    const prev = activeManager()
    if (prev) {
      if (prev.hasHtmlFullscreen(WINDOW_ID_MAIN)) {
        getWindow(WINDOW_ID_MAIN)?.setFullScreen(false)
      }
      detachActiveView(prev)
    }
    activeSessionId = id
    emitLifecycle('session-switched', id)
    // ② null = 摘除全部（零会话空态），快照同步广播空态
    if (id === null) {
      notifySnapshot()
      return
    }
    // ③ 懒创建（新建的 manager 在 newTab 内已按 initialBounds/缓存矩形即时挂入）并重挂；
    //    懒创建路径 newTab 已自行 emitChange，此处再广播一次同值快照（幂等，覆盖切回既有会话路径）
    const manager = ensureManager(id)
    manager.attachToWindow()
    notifySnapshot()
  }

  async function destroySession(id: string): Promise<void> {
    // 克隆窗口期守卫：正被复制的分区销毁会让 cp 半途落空且清数据与复制竞态；
    // 如实告警后跳过（会话元数据已删，分区残留由克隆失败清理路径或人工处理）
    if (cloningIds.has(id)) {
      console.warn(`[registry] 会话 ${id} 正在克隆中，本次销毁请求已跳过`)
      throw new Error('SESSION_BUSY')
    }
    // 导入静默窗口守卫：导入写分区中途销毁会让迁移/清数据与写入竞态（同克隆时序理由）
    if (importingIds.has(id)) {
      console.warn(`[registry] 会话 ${id} 正在导入 Chrome 数据，本次销毁请求已跳过`)
      throw new Error('SESSION_BUSY')
    }
    const partition = partitionFor(id)
    const target = session.fromPartition(partition)
    await deps.terminateExtensions?.(partition, target)
    await historyIcons.cancel(id, true)
    // 删除会话先封死该 Session 的权限 handler 与在途请求；closeSession（克隆临时收尾）
    // 不走此分支，源会话本次运行内的授权决定得以保留，目标 id 天然不继承。
    cameraPermissions.disposeSession(id)
    // 代理凭据表与模块登记一并清理（独立代理专项）：凭据不留驻已销毁会话（id 含
    // 时间戳不复用，登记残留只碍反查）；closeSession 不走此分支，会话仍存活
    await proxy.dropSession(id)
    emitLifecycle('session-gone', id)
    // 先关该会话全部独立窗壳（步骤 5 会话级联）：closeAllForSession 同步发起 win.close()
    // 即返回，closed（含页面 unload）异步落地——销毁链不必等它；窗口内页面 webContents
    // 由下方 killPartitionWebContents 按 session 分区扫杀兜底覆盖，两路都杀不冲突
    //（已销毁者被 isDestroyed 过滤）。壳先关让窗口即时从用户视野消失，随后照走既有销毁链
    windows.closeAllForSession(id)
    const manager = managers.get(id)
    // 先摘注册表引用再清除：清除后不得再实例化该分区（fromPartition 会惰性重建空目录，
    // 阶段4步骤1 冒烟定案），从 Map 移除 manager 即天然保证——本函数此后也不再触碰该分区 session
    managers.delete(id)
    persistence.dropSession(id)
    // 历史随会话销毁彻底清除（PRD 3.1.2「永久删除」；deleteBatch 级联逐会话走本链天然覆盖）
    await history.dropHistory(id)
    // 正常编排里被删激活会话时 index.ts 已先切换走（onDeleted 级联）；此处兜底摘 view 与空态
    const wasActive = activeSessionId === id
    if (wasActive) activeSessionId = null

    if (manager) {
      // ② 先注销 manager（封死 newTab）：销毁等待期内垂死页面仍可能经 window.open
      //    触发 newTab 复生 webContents（复生 = 清除后数据覆写回盘 + 泄漏，H2 定案路径）
      manager.dispose()
      detachActiveView(manager)
      // ③ 先销毁该分区全部页面 webContents（原生受管 DevTools 随宿主 wc.close() 自然带走）；
      //    webContents 存活时清存储会被内存态覆写回盘（冒烟定案时序，顺序不可颠倒），
      //    销毁机制由 killPartitionWebContents 共享（closeSession 同用）
    }
    await retireDevToolsWindowState(target)
    await killPartitionWebContents(target, id, '清除')
    // ② 清分区存储（cookies / localStorage / 缓存索引等）；失败如实告警不静默，
    //    文案带分区名与目录位置（userData/Partitions/ 下），残留可人工核查
    try {
      await target.clearStorageData()
    } catch (error) {
      console.warn(
        `[registry] 清除会话 ${id} 分区存储失败（分区 ${partition}，目录 userData/Partitions/ 下可能残留，请手动核查）:`,
        error
      )
      throw error
    }
    // ③ 删分区落盘目录（force 容忍目录本就不存在——从未激活过的会话；
    //    partitionDir 对被篡改 id 抛错也落此 catch，目录不会被误删）
    try {
      await rm(partitionDir(partition), { recursive: true, force: true })
    } catch (error) {
      console.warn(
        `[registry] 删除会话 ${id} 分区目录失败（分区 ${partition}，目录位于 userData/Partitions/ 下，残留请手动核查）:`,
        error
      )
      throw error
    }
    if (wasActive) notifySnapshot()
  }

  /**
   * 关闭该会话：销毁全部 webContents 但保留分区数据与元数据（与 destroySession 的语义
   * 分叉：跳过 clearStorageData 与删目录），供 clonePartition 在复制前收尾活库（活库的
   * LevelDB/Cookies journal 未落盘，直接 cp 会得到不一致副本）。关后 manager 从注册表
   * 摘除（reported/状态条目/去抖定时器一并清掉），下次激活该会话由 ensureManager 懒创建
   * 并按 restoreSets 缓存重载恢复集。被关的是激活会话时只摘 view、置空激活标记，
   * **不**切空态**不**广播空态快照——克隆完成后 renderer 的 setActive(新会话) 接管画面，
   * 全程只切一次，避免中间空态闪烁。manager 不存在（从未激活过或已关闭）时 no-op
   * resolve（窗口级联照走——克隆前源会话独立窗口全关的收口不依赖 manager 存在）
   */
  async function closeSession(id: string): Promise<void> {
    await historyIcons.cancel(id)
    const manager = managers.get(id)
    if (manager) {
      // 显式操作打断启动恢复（与 switchSession 同规）：防止恢复路径在关闭后重建该会话的
      // manager，让随后的分区复制重新落入"活库"状态
      initHandled = true
      // 冲刷前置（阶段 10 时序翻转，契约点 4）：settleSession 在关窗级联之前——此刻
      // 独立窗全部存活，flushReport 捕获完整归并集（克隆恢复集语义 = 关闭发起时刻的
      // 归并快照）。关窗级联发生在下方 managers.delete 之后，flushReport 的
      // listSessionSnapshots 判据已摘空（manager 不在注册表返回 null），级联收缩不会
      // 再抢写缩水列表
      // await：克隆随后读 restoreSets 缓存，冲刷写盘与缓存前移须先落定（审查 B）
      await persistence.settleSession(id)
    }
    if (manager) {
      const partition = partitionFor(id),
        target = session.fromPartition(partition)
      try {
        await deps.suspendExtensions?.(partition, target)
      } catch (error) {
        // 尚未关页面或复制分区；临时静默失败尝试恢复，原错误仍向上层报告。
        try {
          await deps.prepareExtensions?.(partition, target)
        } catch {
          console.warn('[registry] 临时静默失败后的插件恢复失败')
        }
        throw error
      }
    }
    // 入口关该会话全部独立窗壳（步骤 5 会话级联，时序口径同 destroySession 内注释）；
    // clonePartition 经此入口调用天然覆盖——克隆前源会话独立窗口全关，窗内页面不再写入
    // 分区，复制不落入活库。manager 不存在（无窗可关）时此调用本身即 no-op
    windows.closeAllForSession(id)
    emitLifecycle('session-gone', id)
    if (!manager) return
    managers.delete(id)
    // 恢复集保留（settleSession 的分叉点）：该会话仍在落盘元数据里存活，
    // 下次激活须按恢复集重载（PRD 3.1.4 恢复语义，计划用例 A 的"源会话切回重载"）
    if (activeSessionId === id) activeSessionId = null
    // 先 dispose 封死 newTab（销毁等待期内垂死页面 window.open 的复生路径），再摘 view、
    // 杀 webContents（共享销毁机制，含宽限与有界重扫）
    manager.dispose()
    detachActiveView(manager)
    const target = session.fromPartition(partitionFor(id))
    await killPartitionWebContents(target, id, '关闭')
    await flushDevToolsWindowStates(target)
  }

  /**
   * 导入静默窗口（契约点 4）：closeSession 收尾活库的时序语义与克隆同源（库 journal
   * 未落盘时直接动落盘会得到不一致副本）；task 抛错同样走 finally 释放守卫并恢复激活
   * 画面——导入失败不得把浏览器区冻结在「有快照无视图」态（clonePartition 失败恢复先例）
   */
  async function runImportQuiesced<T>(
    id: string,
    task: () => Promise<T>
  ): Promise<{ result: T; restoreFailed: boolean }> {
    // 触发条件实为该会话克隆中（非导入）：文案用泛化的 errors.sessionBusy（克隆/导入
    // 两种占用），不用导入专用的 chromeImport.errors.busy（消费点保留在 inFlight 单飞）
    if (cloningIds.has(id)) throw new Error(t('errors.sessionBusy'))
    importingIds.add(id)
    let result: T
    let restoreFailed = false
    try {
      await closeSession(id)
      result = await task()
    } finally {
      importingIds.delete(id)
      try {
        // 运行时激活位可能为空，同时另一会话已选中但还在准备代理或扩展。
        // 先查持久化选择，再用切换代号保护读盘间隙，沿同一激活链等待快照发布。
        const generation = switchGeneration
        const snapshot = await loadSnapshot(true)
        if (generation === switchGeneration && snapshot.activeId === id && activeSessionId !== id) {
          await switchSession(id)
        }
      } catch (error) {
        restoreFailed = true
        console.warn(`[registry] 导入后恢复会话 ${id} 失败:`, error)
      }
    }
    return { result, restoreFailed }
  }

  /** 分区目录单源解析（chromeImport 编排取写入口径）：partitionFor/partitionDir 守卫不旁路 */
  function getPartitionDir(id: string): string {
    return partitionDir(partitionFor(id))
  }

  /**
   * 克隆分区目录（close-then-copy）：先 closeSession 源会话收尾活库，再递归复制分区目录
   * 到目标（排除缓存类目录，登录态与站点数据全量保真）。源目录不存在（从未激活过的会话）
   * 时跳过复制——产物为空白环境，克隆零异常边界。复制失败先清目标残留再上抛（handler 转
   * IPC 错误，元数据不落盘），残留路径如实告警不静默
   */
  async function clonePartition(srcId: string, dstId: string): Promise<void> {
    // 导入静默窗口守卫：源/目标任一在导入中即拒绝（导入与克隆都在动分区落盘，并发必脏）
    if (importingIds.has(srcId) || importingIds.has(dstId)) {
      throw new Error(t('chromeImport.errors.busy'))
    }
    cloningIds.add(srcId)
    cloningIds.add(dstId)
    // closeSession 会置空 activeSessionId（当源是激活会话）：失败恢复的判据须先行捕获
    const wasActive = activeSessionId === srcId
    let failed = false
    try {
      await closeSession(srcId)
      const srcDir = partitionDir(partitionFor(srcId))
      const dstDir = partitionDir(partitionFor(dstId))
      // 源分区目录不存在：从未激活过的会话无数据可复制，产物为空白环境（零异常）
      let srcStat: Awaited<ReturnType<typeof stat>> | null = null
      try {
        srcStat = await stat(srcDir)
      } catch (error) {
        if (!isENOENT(error)) throw error
      }
      if (srcStat) {
        if (!srcStat.isDirectory()) {
          throw new Error(t('errors.cloneSourceNotDirectory', { path: srcDir }))
        }
        try {
          await cp(srcDir, dstDir, {
            recursive: true,
            // 按 basename 排除缓存类目录（返回 false 的目录整体跳过，子内容不再遍历）
            filter: (srcPath: string): boolean =>
              !CLONE_EXCLUDED_DIR_BASENAMES.has(basename(srcPath))
          })
          // 复制完成后目标目录就位性复核：半成品复制在此暴露（失败走下方清理路径）
          const dstStat = await stat(dstDir)
          if (!dstStat.isDirectory()) {
            throw new Error(t('errors.cloneTargetNotDirectory', { path: dstDir }))
          }
          // 克隆携带历史（用户批复假设 2）：先冲刷源会话待写再复制文件与内存条目
          // （settle 时点快照语义，与分区复制同口径）；失败走同一清理路径视为克隆失败
          await history.cloneHistory(srcId, dstId)
        } catch (error) {
          failed = true
          // 任何失败先清目标残留再上抛：半成品目录会让新会话挂在不一致环境上；
          // 残留路径如实告警（清理自身失败也告警，交人工核查），不静默
          try {
            await rm(dstDir, { recursive: true, force: true })
          } catch (cleanupError) {
            console.warn(
              `[registry] 清理克隆目标残留目录失败（${dstDir}，请手动核查）:`,
              cleanupError
            )
          }
          console.warn(
            `[registry] 克隆分区目录失败（${srcDir} → ${dstDir}），已清理目标残留:`,
            error
          )
          throw error
        }
      }
    } finally {
      cloningIds.delete(srcId)
      cloningIds.delete(dstId)
      // 失败恢复（M2）：源是激活会话且克隆失败时，closeSession 已摘 view 置空激活标记、
      // renderer 侧 setActive 未发生（clone handler 抛错）——不恢复会让浏览器区冻结在
      // "有快照无视图"状态直到用户手动点击。守卫已解除，切回源会话（manager 重建 +
      // lastUrl 重载）即可恢复可用（活页面状态不还原，如实代价）
      if (failed && wasActive) switchSession(srcId)
      // 克隆产物分区预应用代理（独立代理专项步骤 2）：按源会话落盘现值应用到目标分区，
      // 在新会话激活前完成——renderer setActive 的激活链（prepareActivation）随后幂等
      // 复核（元数据携带的 proxy 与此处同源自落盘）。失败如实告警，由激活链兜底补应用；
      // 元数据写盘失败的孤儿分区带一份代理配置无流量触达（id 不复用），无清理面
      if (!failed) {
        try {
          const src = await findStoredSessionForProxy(srcId)
          if (src) await proxy.applySessionProxy(dstId, src.proxy)
        } catch (error) {
          console.warn(
            `[registry] 克隆产物 ${dstId} 预应用代理失败（激活时按落盘配置补应用）:`,
            error
          )
        }
      }
    }
  }

  // openUrlInSessions（批量打开测试地址编排）已于 2026-10-23 随批量多选功能退役删除

  function init(activeId: string | null): void {
    // 读盘一次缓存各会话恢复集（与 ensureManager 的补载共享同一 in-flight promise）：
    // switchSession 是同步签名，取值只能前置到缓存里
    const storeReady = persistence.preload()
    if (activeId === null) return
    // 启动恢复（PRD 3.1.4）：读盘完成后恢复上次激活会话，懒创建经恢复集缓存多开 Tab；
    // 读盘期间已有显式切换/销毁（极端竞态）则跳过，以显式操作为准
    void storeReady
      .then(() => {
        if (initHandled) return
        initHandled = true
        if (!persistence.hasRestore(activeId)) return // 悬空 activeId（loadSnapshot 已会重置，双保险）
        switchSession(activeId)
      })
      .catch((error: unknown) => {
        // 含被篡改 id 被 partitionFor 读入口拒绝等场景：启动恢复失败如实告警，不崩进程
        console.warn('[registry] 启动恢复激活会话失败:', error)
      })
  }

  // —— TabManager 兼容命令面：按 windowId 作用域路由（ipc 层经 sender 解析显式传入；
  // 缺省 'main' 兼容 registry 内部调用点与 persistence 恢复路径）——
  // 主窗口作用域无激活会话时命令类 no-op 返回空态快照（getActiveWebContents 返回
  // null）；真正的拒绝语义（「未选择会话」）由 ipc 层在通道入口守卫承担（阶段4 步骤 6）；
  // 独立窗口作用域的会话存活性已在 resolveSenderScope 校验（ipc 层拒绝）。

  function newTab(url?: string, windowId: string = WINDOW_ID_MAIN): BrowserSnapshot {
    const manager = scopedManager(windowId)
    const snapshot = manager ? manager.newTab(url, windowId) : emptySnapshot()
    if (manager) {
      // 新 Tab 必然成为该窗激活位（manager.newTab 内 activate）——录制中被录 Tab 让位
      // 须可被生命周期观察到（审查中-9：否则录制挂在已摘离的 view 上继续）
      const sessionId =
        windowId === WINDOW_ID_MAIN ? activeSessionId : windows.getSessionId(windowId)
      if (sessionId !== null && snapshot.activeTabId !== null) {
        emitLifecycle('tab-switched', sessionId, snapshot.activeTabId, windowId)
      }
    }
    return snapshot
  }

  function newUserTab(windowId: string = WINDOW_ID_MAIN): BrowserSnapshot {
    const manager = scopedManager(windowId)
    const snapshot = manager ? manager.newUserTab(windowId) : emptySnapshot()
    if (manager) {
      const sessionId =
        windowId === WINDOW_ID_MAIN ? activeSessionId : windows.getSessionId(windowId)
      if (sessionId !== null && snapshot.activeTabId !== null) {
        emitLifecycle('tab-switched', sessionId, snapshot.activeTabId, windowId)
      }
    }
    return snapshot
  }

  function closeTab(id: string, windowId: string = WINDOW_ID_MAIN): BrowserSnapshot {
    const manager = scopedManager(windowId)
    const snapshot = manager ? manager.closeTab(id, windowId) : emptySnapshot()
    if (manager) {
      const sessionId =
        windowId === WINDOW_ID_MAIN ? activeSessionId : windows.getSessionId(windowId)
      emitLifecycle('tab-closed', sessionId, id)
    }
    return snapshot
  }

  function switchTab(id: string, windowId: string = WINDOW_ID_MAIN): BrowserSnapshot {
    const manager = scopedManager(windowId)
    const snapshot = manager ? manager.switchTab(id, windowId) : emptySnapshot()
    if (manager) {
      const sessionId =
        windowId === WINDOW_ID_MAIN ? activeSessionId : windows.getSessionId(windowId)
      emitLifecycle('tab-switched', sessionId, id)
    }
    return snapshot
  }

  function reorderTabs(
    paneId: string,
    ids: string[],
    windowId: string = WINDOW_ID_MAIN
  ): BrowserSnapshot {
    const manager = scopedManager(windowId)
    return manager ? manager.reorderTabs(paneId, ids, windowId) : emptySnapshot()
  }

  function toggleDevTools(windowId: string = WINDOW_ID_MAIN): BrowserSnapshot {
    const manager = scopedManager(windowId)
    return manager ? manager.toggleDevTools(windowId) : emptySnapshot()
  }

  function closeDevTools(windowId: string = WINDOW_ID_MAIN): BrowserSnapshot {
    const manager = scopedManager(windowId)
    return manager ? manager.closeDevTools(windowId) : emptySnapshot()
  }

  function getActiveWebContents(windowId: string = WINDOW_ID_MAIN): WebContents | null {
    return scopedManager(windowId)?.getActiveWebContents(windowId) ?? null
  }

  function setBounds(payload: PanesBoundsPayload, windowId: string = WINDOW_ID_MAIN): void {
    if (windowId === WINDOW_ID_MAIN) {
      const container = payload.container
      // 全局缓存最近一次非零**单窗格形态**的主窗容器矩形：新建 manager 的 initialBounds
      // （managers 恒以单叶布局创建，见 ensureManager）。多窗格容器的 y≈0 坐标系与单
      // 窗格不同（顶栏带在窗格内部），喂给单窗格 manager 会盖住顶栏（2026-12-12
      // 顶栏闪失 bug 实证）；零容器是收起信号（弹层悬挂），不进缓存
      if (container.width > 0 && container.height > 0 && payload.panes.length === 1) {
        globalBounds = container
      }
      const active = activeManager()
      const reportLeafCount = payload.panes.length
      for (const manager of managers.values()) {
        if (manager === active) {
          manager.setBounds(payload, WINDOW_ID_MAIN)
          continue
        }
        // 形状过滤（2026-12-12 顶栏闪失 bug）：非激活 manager 只接受与自己布局叶数
        // 一致的容器透传——单/多窗格容器的坐标系不同（多窗格含顶栏带），跨形状透传
        // 会让切回重挂的折算把窗格矩形算错。形状不符时保持自身缓存（陈旧尺寸但形状
        // 正确），切回由渲染层会话切换重报（SplitView/useBrowserBounds 的 sessionId
        // 依赖）即时纠正
        const inactiveLeafCount = leavesInOrder(manager.getSnapshot(WINDOW_ID_MAIN).layout).length
        if (reportLeafCount > 0 && reportLeafCount === inactiveLeafCount) {
          manager.setContainerOnly(container, WINDOW_ID_MAIN)
        }
      }
      return
    }
    // 独立窗口矩形只写该窗口绑定会话的 manager 槽位（其他会话无该窗口作用域，广播无意义）
    scopedManager(windowId)?.setBounds(payload, windowId)
  }

  /** 容器矩形透传（分栏）：'main' 广播对非激活 manager 只更新容器缓存，见 setBounds */
  function setContainerOnly(rect: SetBoundsPayload, windowId: string = WINDOW_ID_MAIN): void {
    scopedManager(windowId)?.setContainerOnly(rect, windowId)
  }

  /** 切换该窗口焦点窗格（分栏，2026-12-11）：路由到作用域 manager。 */
  function focusPane(windowId: string, paneId: string): BrowserSnapshot {
    const manager = scopedManager(windowId)
    return manager ? manager.focusPane(windowId, paneId) : emptySnapshot()
  }

  /** 应用分栏预设布局（分栏，2026-12-11；2026-12-12 收窄为仅单窗格可用）：路由到作用域 manager。
   *  副作用完成后按快照焦点 Tab 补发 tab-switched（分栏审查中-1）：预设空槽开新页会吸收
   *  原窗格被录 Tab（挂摘不 emit），录制无法观察让位——同 newTab/newUserTab wrapper 的
   *  补发模式；钩子对同 Tab 通知幂等零动作，多窗格 no-op 路径补发无害 */
  function applySplitPreset(windowId: string, preset: SplitPreset): BrowserSnapshot {
    const manager = scopedManager(windowId)
    const snapshot = manager ? manager.applySplitPreset(windowId, preset) : emptySnapshot()
    if (manager && snapshot.activeTabId !== null) {
      const sessionId =
        windowId === WINDOW_ID_MAIN ? activeSessionId : windows.getSessionId(windowId)
      if (sessionId !== null) {
        emitLifecycle('tab-switched', sessionId, snapshot.activeTabId, windowId)
      }
    }
    return snapshot
  }

  /** 已分栏窗格按方向拆分（2026-12-12 规则收窄）：路由到作用域 manager。 */
  function splitPaneAt(
    windowId: string,
    paneId: string,
    direction: SplitDirection
  ): BrowserSnapshot {
    const manager = scopedManager(windowId)
    return manager ? manager.splitPaneAt(windowId, paneId, direction) : emptySnapshot()
  }

  /** 分界线比例提交（分栏，2026-12-11）：路由到作用域 manager。 */
  function setSplitRatio(windowId: string, nodeId: string, ratio: number): BrowserSnapshot {
    const manager = scopedManager(windowId)
    return manager ? manager.setSplitRatio(windowId, nodeId, ratio) : emptySnapshot()
  }

  /**
   * tab 右键菜单三原语路由（2026-12-14 交互调整）：呈现态与批量关闭都路由到作用域
   * manager（窗格从锚点标签派生，见 manager 实现注）
   */
  function tabMenuState(
    windowId: string,
    tabId: string
  ): { closeCurrent: boolean; closeAll: boolean; closeRight: boolean } | null {
    const manager = scopedManager(windowId)
    return manager ? manager.tabMenuState(windowId, tabId) : null
  }

  function closePaneTabs(windowId: string, tabId: string): BrowserSnapshot {
    const manager = scopedManager(windowId)
    return manager ? manager.closePaneTabs(windowId, tabId) : emptySnapshot()
  }

  function closeTabsToRight(windowId: string, tabId: string): BrowserSnapshot {
    const manager = scopedManager(windowId)
    return manager ? manager.closeTabsToRight(windowId, tabId) : emptySnapshot()
  }

  function attachToWindow(windowId: string = WINDOW_ID_MAIN): void {
    // 路由到作用域 manager（主窗口重开由 index.ts 调用、独立窗口就绪由 windows.ts 回调
    // 经 onIndependentWindowReady 调用）；无该作用域 manager 时无 view 需要重挂
    scopedManager(windowId)?.attachToWindow(windowId)
  }

  function destroyTabsInWindow(windowId: string): void {
    scopedManager(windowId)?.destroyTabsInWindow(windowId)
  }

  function getSnapshot(windowId: string = WINDOW_ID_MAIN): BrowserSnapshot {
    return scopedManager(windowId)?.getSnapshot(windowId) ?? emptySnapshot()
  }

  /**
   * tearOffTab / moveTabToWindow 共享的作用域解析前导（L2 收敛，阶段 10 顺手抽取）：
   * sessionId 解析（'main' → 激活会话；独立窗 → 登记表绑定会话）+ manager 存在性 +
   * Tab 存在性三段，任一失败抛中文错误；返回 sessionId 供建窗/同会话校验续用
   */
  function requireScopeForTab(
    id: string,
    windowId: string
  ): { sessionId: string; manager: TearOffTabManager } {
    const sessionId = windowId === WINDOW_ID_MAIN ? activeSessionId : windows.getSessionId(windowId)
    if (sessionId === null) throw new Error(t('errors.noSessionSelected'))
    const manager = managers.get(sessionId)
    if (!manager) throw new Error(t('errors.sessionUnavailable'))
    if (!manager.getSnapshot(windowId).tabs.some((tab) => tab.id === id)) {
      throw new Error(t('errors.tabNotFound'))
    }
    return { sessionId, manager }
  }

  async function tearOffTab(
    id: string,
    windowId: string = WINDOW_ID_MAIN,
    at?: { x?: number; y?: number }
  ): Promise<BrowserSnapshot> {
    // 前导先行一次（L2 共享段）：会话解析供标题读取用；Tab 存在性提前到此与旧时点
    //（读盘 await 之后）等价——拖拽路径的 dragStart 侧已守卫过存在性，此处防内部误用
    const { sessionId } = requireScopeForTab(id, windowId)
    // 建窗标题=会话名（与会话名严格同源，不做乐观标题）：会话元数据只在落盘（store.ts），
    // 读盘异步——先读再建窗，期间被移出的 Tab 仍挂源窗口、用户无感；读不到回退占位
    // 标题，不阻断 tear-off 主流程（标题随后续重命名经 setTitleForSession 同步）
    let title = t('menu.sessionWindow')
    try {
      const stored = await loadSnapshot()
      const found = stored.sessions.find((item) => item.id === sessionId)
      if (found) title = found.name
    } catch {
      // loadSnapshot 坏数据自回退不 reject，此处仅兜底 fs 层异常
    }
    // await 间隙事件循环让位、状态可能已变（会话被销毁/关闭、Tab 已被关闭）：建窗前重走
    // 共享前导重验三段，失效即抛中文错误（窗尚未建，无需回滚）；建窗绑定以后一次解析
    // 结果为准（与前导校验通过的作用域恒一致）
    const resolved = requireScopeForTab(id, windowId)
    const created = windows.createWindow(resolved.sessionId, title, at)
    const snapshot = resolved.manager.tearOffTab(id, windowId, created.windowId)
    emitLifecycle('tab-moved', resolved.sessionId, id, windowId)
    return snapshot
  }

  function moveTabToWindow(
    id: string,
    sourceWindowId: string,
    targetWindowId: string,
    insertIndex?: number,
    targetPaneId?: string
  ): void {
    const { sessionId, manager } = requireScopeForTab(id, sourceWindowId)
    // 目标窗同会话强校验（拒绝判定已在拖拽控制器按命中集预判，此处兜底拦截竞态与
    // 内部误用——异会话一律拒绝，无任何宽容路径，计划 2.2 定案）。同窗调用仅在带
    // 目标窗格定向时放行（分栏 B8「本窗口其他窗格」移入路径；无窗格定向的同窗调用
    // 维持既有拒绝——旧语义下同窗并入即无操作，不是合法迁移）
    if (targetWindowId === sourceWindowId && targetPaneId === undefined) {
      throw new Error(t('errors.moveTargetSameWindow'))
    }
    const targetSessionId =
      targetWindowId === WINDOW_ID_MAIN ? activeSessionId : windows.getSessionId(targetWindowId)
    if (targetSessionId !== sessionId) throw new Error(t('errors.moveTargetSessionMismatch'))
    manager.moveTabToWindow(id, sourceWindowId, targetWindowId, insertIndex, targetPaneId)
    emitLifecycle('tab-moved', sessionId, id, sourceWindowId)
  }

  function splitTabToPane(
    id: string,
    sourceWindowId: string,
    targetWindowId: string,
    targetPaneId: string,
    zone: DropZone,
    newPaneId?: string
  ): void {
    const { sessionId, manager } = requireScopeForTab(id, sourceWindowId)
    // 目标窗同会话强校验（同 moveTabToWindow 口径；同窗拆分 = targetWindowId 即
    // source，天然放行——四向落区的主路径）
    const targetSessionId =
      targetWindowId === WINDOW_ID_MAIN ? activeSessionId : windows.getSessionId(targetWindowId)
    if (targetSessionId !== sessionId) throw new Error(t('errors.moveTargetSessionMismatch'))
    manager.splitTabToPane(id, sourceWindowId, targetWindowId, targetPaneId, zone, newPaneId)
    emitLifecycle('tab-moved', sessionId, id, sourceWindowId)
  }

  /**
   * 各窗格内容矩形只读快照（manager 矩形 + zones 逐项补齐，2026-12-12 规则收窄）：
   * zones = allowedDropZones(该 manager 该窗口布局, paneId)——布局快照现取，窗格
   * 已从布局移除（矩形查询与快照间的极端竞态）等取值失败时按不可拆（空集）收口，
   * 拖拽裁决退化为移入，不抛错
   */
  function getPaneRects(
    windowId: string
  ): Array<{ paneId: string; rect: SetBoundsPayload; zones: DropZone[] }> {
    const manager = scopedManager(windowId)
    const items = manager?.getPaneRects(windowId) ?? []
    if (items.length === 0) return []
    const layout = manager!.getSnapshot(windowId).layout
    return items.map((item) => {
      let zones: DropZone[] = []
      try {
        zones = allowedDropZones(layout, item.paneId)
      } catch {
        zones = []
      }
      return { ...item, zones }
    })
  }

  async function mergeWindowToMain(windowId: string): Promise<void> {
    const sessionId = windows.getSessionId(windowId)
    const manager = sessionId === null ? undefined : managers.get(sessionId)
    const requireSource = (): void => {
      if (!sessionId || !manager || managers.get(sessionId) !== manager) {
        throw new Error(t('errors.sessionUnavailable'))
      }
      if (!windows.getWindowById(windowId) || windows.getSessionId(windowId) !== sessionId) {
        throw new Error(t('errors.unknownCommandSource'))
      }
      if (cloningIds.has(sessionId) || importingIds.has(sessionId)) {
        throw new Error(t('errors.sessionBusy'))
      }
      if (manager.getSnapshot(windowId).tabs.length === 0) {
        throw new Error(t('errors.tabNotFound'))
      }
    }
    requireSource()
    // 保存先于页面迁移：磁盘失败时源窗与页面完全保留。工作区视野同步切到可见归属。
    const stored = await mutateSnapshot((snapshot) => {
      requireSource()
      const item = snapshot.sessions.find((entry) => entry.id === sessionId)
      if (!item) throw new Error(t('errors.sessionNotFound'))
      snapshot.activeId = item.id
      const view = snapshot.activeWorkspaceId
      const workspaceId = item.workspaceId ?? WORKSPACE_VIEW_UNGROUPED
      if (view !== WORKSPACE_VIEW_ALL && view !== workspaceId) {
        snapshot.activeWorkspaceId = workspaceId
      }
      const workspace = snapshot.workspaces.find((entry) => entry.id === item.workspaceId)
      if (workspace) workspace.lastActiveSessionId = item.id
      return snapshot
    })
    // 保存期用户可能关闭源窗；已保存的激活事实仍同步，但不复活被关窗口或会话。
    if (!sessionId || !manager || managers.get(sessionId) !== manager) return
    const main = deps.ensureMainWindow()
    deps.onMergeSessionsChanged(stored)
    // 目标会话已有活 manager，代理早已应用；直接提交切换并作废更旧的异步激活链。
    switchGeneration += 1
    initHandled = true
    commitSwitch(sessionId)
    if (!windows.getWindowById(windowId)) return
    requireSource()
    if (main.isDestroyed()) throw new Error(t('errors.unknownCommandSource'))
    const source = manager.getSnapshot(windowId)
    const previousMainTabId = manager.getSnapshot(WINDOW_ID_MAIN).activeTabId
    manager.mergeAllTabsToMain(windowId)
    for (const tab of source.tabs) emitLifecycle('tab-moved', sessionId, tab.id, windowId)
    const nextMainTabId = manager.getSnapshot(WINDOW_ID_MAIN).activeTabId
    if (nextMainTabId !== null && nextMainTabId !== previousMainTabId) {
      emitLifecycle('tab-switched', sessionId, nextMainTabId, WINDOW_ID_MAIN)
    }
    // 源窗已由空快照收口关闭；不主动 close 一个仍持有 Tab 的窗口。
    if (main.isMinimized()) main.restore()
    main.show()
    main.focus()
    manager.getActiveWebContents(WINDOW_ID_MAIN)?.focus()
  }

  function getActiveSessionId(): string | null {
    return activeSessionId
  }

  function getRestoreSet(id: string): RestoreSet | undefined {
    return persistence.getRestore(id)
  }

  function resolveSenderScope(sender: WebContents): SenderWindowScope {
    const win = BrowserWindow.fromWebContents(sender)
    if (!win || win.isDestroyed()) throw new Error(t('errors.unknownCommandSource'))
    if (win === getWindow(WINDOW_ID_MAIN)) {
      return { windowId: WINDOW_ID_MAIN, sessionId: activeSessionId }
    }
    const windowId = String(win.id)
    const sessionId = windows.getSessionId(windowId)
    if (sessionId === null) throw new Error(t('errors.unknownCommandSource'))
    // 独立窗口守卫：绑定会话的 manager 须仍在注册表（会话销毁/关闭后的残余窗口命令
    // 一律拒绝——步骤 5 起会话级联会先关掉这些窗口，此处是过渡期兜底）
    if (!managers.has(sessionId)) throw new Error(t('errors.sessionUnavailable'))
    return { windowId, sessionId }
  }

  function onIndependentWindowReady(sessionId: string, windowId: string): void {
    // 按会话直查 manager（sessionId 由 windows.ts 显式携带，不依赖登记表反查——
    // 回调时序上窗口必在表，但显式传参免一次查表且语义更直）；manager 不存在说明
    // 会话已销毁/关闭（过渡期窗口未随之关闭的场景），无 view 可挂
    managers.get(sessionId)?.attachToWindow(windowId)
  }

  function onIndependentWindowClosed(sessionId: string, windowId: string): void {
    // 只做 manager 内存态清理（webContents 兜底补刀）；manager 可能已随会话销毁/关闭
    // 摘除——摘除时 killPartitionWebContents 已按分区扫杀其 webContents，无 Tab 可清
    managers.get(sessionId)?.destroyTabsInWindow(windowId)
  }

  function onSnapshotChanged(cb: SnapshotListener): () => void {
    snapshotListeners.add(cb)
    return () => snapshotListeners.delete(cb)
  }

  function onBrowserLifecycle(cb: BrowserLifecycleListener): () => void {
    lifecycleListeners.add(cb)
    return () => lifecycleListeners.delete(cb)
  }

  function onFocusAddressRequest(cb: FocusAddressListener): () => void {
    focusListeners.add(cb)
    return () => focusListeners.delete(cb)
  }

  function detachFromWindow(windowId: string = WINDOW_ID_MAIN): void {
    scopedManager(windowId)?.detachFromWindow(windowId)
  }

  function onFindRequest(cb: FindRequestListener): () => void {
    findRequestListeners.add(cb)
    return () => findRequestListeners.delete(cb)
  }

  function onFindResult(cb: FindResultListener): () => void {
    findResultListeners.add(cb)
    return () => findResultListeners.delete(cb)
  }

  /** 退出前冲刷全部待写的上报去抖并封笔（index.ts 的 before-quit 钩子；聚合 persistence 与 history 两路写盘，返回全部在途写盘的汇合 promise） */
  function flushPendingReports(): Promise<void> {
    return Promise.all([
      persistence.flushAll(),
      flushDevToolsWindowStates(),
      history.flushAll(),
      historyIcons.shutdown().finally(historyIconTools.dispose)
    ]).then(() => undefined)
  }

  /** 注销全部 manager（封死一切 newTab 创建路径）；单会话销毁走 destroySession */
  function dispose(): void {
    for (const manager of managers.values()) manager.dispose()
  }

  /** 兜底底色聚合：迭代全部会话 manager 透传（空 Map no-op；后台/零视图 manager 同样覆盖） */
  function applyFallbackBackground(color: string): void {
    for (const manager of managers.values()) manager.applyFallbackBackground(color)
  }

  return {
    newTab,
    newUserTab,
    closeTab,
    tearOffTab,
    moveTabToWindow,
    splitTabToPane,
    getPaneRects,
    mergeWindowToMain,
    getActiveSessionId,
    getRestoreSet,
    resolveSenderScope,
    onIndependentWindowReady,
    onIndependentWindowClosed,
    switchTab,
    reorderTabs,
    setBounds,
    setContainerOnly,
    focusPane,
    applySplitPreset,
    splitPaneAt,
    setSplitRatio,
    tabMenuState,
    closePaneTabs,
    closeTabsToRight,
    toggleDevTools,
    closeDevTools,
    getActiveWebContents,
    attachToWindow,
    detachFromWindow,
    destroyTabsInWindow,
    applyFallbackBackground,
    dispose,
    getSnapshot,
    onSnapshotChanged,
    onBrowserLifecycle,
    onFocusAddressRequest,
    onFindRequest,
    onFindResult,
    switchSession,
    destroySession,
    closeSession,
    clonePartition,
    runImportQuiesced,
    getPartitionDir,
    init,
    flushPendingReports,
    async prepareUpdate() {
      const results = await Promise.allSettled([
        persistence.prepareUpdate([...managers.keys()]),
        history.prepareUpdate(),
        historyIcons.cancelAll().finally(historyIconTools.dispose),
        ...[...managers.keys()].map(async (id) => {
          const partition = session.fromPartition(partitionFor(id))
          partition.flushStorageData()
          await partition.cookies.flushStore()
        })
      ])
      const failed = results.find((result) => result.status === 'rejected')
      if (failed?.status === 'rejected') throw failed.reason
    },
    resumeUpdate() {
      persistence.resumeUpdate([...managers.keys()])
      history.resumeUpdate()
    },
    history,
    resolveHistoryIcon(id, entry) {
      if (cloningIds.has(id) || importingIds.has(id) || isUpdatePreparing())
        return Promise.resolve(null)
      return historyIcons.resolve(id, entry)
    }
  }
}
