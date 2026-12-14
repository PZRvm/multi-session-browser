// 拖拽会话控制器（阶段 9）：Tab 拖出/拖入手势的主进程裁决中枢。dragStart 开启光标
// 轮询（约 16ms）驱动同会话窗口命中与悬停高亮推送（仅变化时经回调广播），dragEnd
// 按上报屏幕坐标裁决——语义冻结于 notes/plans/20260913023538-阶段9拖出拖入手势
// 开发计划.md 第 3 节契约点 3。
// 阶段 10：悬停推送携带悬停窗内容坐标（cursorX/cursorY）；目标窗经 dragInsert 命令
// 上报插入位 hint（setInsertHint 只存不验，匹配守卫在 ipc 层），moved-window 裁决按
// hint 插入、无 hint / hint 异窗回退末位（契约点 1/3，阶段 10 计划第 3 节）。
// 2026-09-25 拖出裁决阈值修订（Chrome 对齐）：命中测试从「窗口 bounds」细化为
// 「Tab 栏矩形」（各窗 renderer 经 report-tabstrip-rect 上报关栏视口矩形，本控制器
// 叠加 contentBounds 原点换算屏幕矩形）。修订记录见
// notes/plans/20260925085925-拖出裁决阈值修订.md 第 1 节。
// 分栏 B8（2026-12-11，契约 = 分栏计划 Phase 2「拖拽裁决」节 + B8 节）：Tab 栏矩形
// 升级为「每窗每窗格一条」（report-tabstrip-rect 的 paneId 按窗格存储）；新增窗格
// 内容矩形命中（registry 转发 manager.getPaneRects 注入）——拖拽会话多存落点
// { paneId, zone }（网页区按「离边最近且在该边 25% 边带内」算 zone，否则 center），
// 随 tab-drag-hover 推送（dropPaneId/dropZone，窗格或落点变化即时重发）；落点高亮
// 由 dropHighlight.ts 的透明 WebContentsView 覆盖层承担（仅悬停命中网页区期间挂载）；
// dragEnd 裁决矩阵升级——源窗格（标签栏或网页区 center）stayed、同会话窗格标签栏
// 按 hint 移入、同会话窗格网页区 center 或满 4 叶移入并激活、四向拆出新窗格
//（splitTabToPane，返回 'split'）、异会话标签栏 rejected、异会话网页区与其余位置
// 建新窗（分栏计划 B8 验证：异会话不接收、按现状建新窗）。落点在 dragEnd 按上报
// 坐标重算，不消费悬停缓存的落点；hint 只在标签栏命中路径消费。
// 2026-12-12 分栏规则收窄：窗格矩形逐项携带 zones（allowedDropZones 单源），网页区
// zone 计算后按可拆性过滤——四向 zone 不在允许集内（不可拆窗格 / 违反逐层交替方向）
// 一律按 center 移入处理（paneContentAt 单点过滤，悬停与 dragEnd 裁决同源收口）；
// dropHighlight 行为不变（窗格级高亮保留）。
// 分层约束：不拼分区串（persist:sess-<id> 单源在 registry）、不碰持久化、不直接持有
// 页面视图——迁移一律经注入的 registry 原语（moveTabToWindow / splitTabToPane /
// tearOffAt），高亮层经注入的 dropHighlight（其内部 WebContentsView 自管）；
// 悬停推送不在此发 IPC，经 onHoverChanged 回调交 ipc.ts 定向发送（同会话窗口全集，
// 异会话窗口零触达）。
// 轮询定时器生命周期：随 dragStart 建立、随 dragEnd 收尾 / 60s 过期 / 后到者接管而
// 清除——仅存在于 dragStart—dragEnd 窗口期，应用内无任何常驻轮询。pollIntervalMs
// 依赖可注入（缺省常量）仅为 node:test 驱动轮询步进的测试缝，生产装配不传。

import { screen } from 'electron'
import type { BrowserWindow } from 'electron'
import {
  WINDOW_ID_MAIN,
  type SetBoundsPayload,
  type TabDragHoverPayload,
  type TabDragOutcome,
  type TabDragPreviewPayload
} from '../../shared/browser'
import { SPLIT_MAX_PANES, type DropZone } from '../../shared/splitLayout'
import type { DragPreview } from './dragPreview'
import type { DropHighlight } from './dropHighlight'
import type { IndependentWindows } from './windows'

/** 光标轮询间隔（约一帧）：拖拽期间唯一的高频工作，窗口期外不存在 */
const POLL_INTERVAL_MS = 16
/**
 * 悬停窗内光标位移重发阈值：落点未变但光标仍在同一窗格内移动时（插入指示器须随
 * 光标实时更新），位移超过此值即重发悬停推送（携带新 cursorX/cursorY）；静止时零流量。
 * 值取 2px——低于人手抖动噪声、高于亚像素舍入误差
 */
const HOVER_CURSOR_EMIT_DELTA_PX = 2
/** 拖拽会话过期时限：dragend 丢失（平台极端场景）时的轮询泄漏兜底，超时清态并告警 */
const SESSION_EXPIRE_MS = 60_000
/**
 * 上报坐标陈旧判定半径：dragend 上报恰为 (0,0)（Windows 窗外释放坐标缺失的常见
 * 取值）且与最后轮询光标相距超此值时视为无效上报，径用轮询点裁决——(0,0) 也可能
 * 是主屏左上角的真实释放点，两条件缺一不可
 */
const STALE_REPORT_RADIUS_PX = 100
/** 落区边带占比（分栏计划「拖拽裁决」节）：光标离某边最近且在该边 25% 边带内即该方向 */
const ZONE_BAND_RATIO = 0.25

/**
 * 落区判定纯函数（分栏 B8）：点在矩形内的局部坐标 → 「离哪条边最近且在该边 25% 边带
 * 内」的方向，四边带皆不在 → center。命中判定先于本函数（调用方保证点在矩形内）；
 * 距离并列时按 left/right/top/bottom 顺序取先（确定性 tiebreak，实测并列仅见于
 * 窄窗格的边带交叠区）。导出供 node:test 直接断言矩阵
 */
export function dropZoneFor(
  localX: number,
  localY: number,
  width: number,
  height: number
): DropZone {
  const bandX = width * ZONE_BAND_RATIO
  const bandY = height * ZONE_BAND_RATIO
  const candidates: Array<{ zone: DropZone; dist: number }> = []
  if (localX <= bandX) candidates.push({ zone: 'left', dist: localX })
  if (width - localX <= bandX) candidates.push({ zone: 'right', dist: width - localX })
  if (localY <= bandY) candidates.push({ zone: 'top', dist: localY })
  if (height - localY <= bandY) candidates.push({ zone: 'bottom', dist: height - localY })
  if (candidates.length === 0) return 'center'
  let best = candidates[0]
  for (let i = 1; i < candidates.length; i += 1) {
    if (candidates[i].dist < best.dist) best = candidates[i]
  }
  return best.zone
}

/**
 * 落点高亮矩形纯函数（2026-12-14 交互调整）：窗格内容矩形 × 落区 → 高亮层绘制矩形
 * ——四向落区只盖对应半区（left/right/top/bottom 各取一半），center（移入）保持
 * 整矩形。与实际拆分结果同构（splitPane 对半切），高亮即拆分预览。导出供 node:test
 * 直接断言矩阵
 */
export function dropZoneRect(
  rect: { x: number; y: number; width: number; height: number },
  zone: DropZone
): { x: number; y: number; width: number; height: number } {
  const halfW = rect.width / 2
  const halfH = rect.height / 2
  switch (zone) {
    case 'left':
      return { x: rect.x, y: rect.y, width: halfW, height: rect.height }
    case 'right':
      return { x: rect.x + halfW, y: rect.y, width: halfW, height: rect.height }
    case 'top':
      return { x: rect.x, y: rect.y, width: rect.width, height: halfH }
    case 'bottom':
      return { x: rect.x, y: rect.y + halfH, width: rect.width, height: halfH }
    case 'center':
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
  }
}

/** 命中候选窗口：sessionId 为该窗对拖拽会话而言的归属（主窗口随当前激活会话，可 null） */
interface HitCandidate {
  windowId: string
  win: BrowserWindow
  sessionId: string | null
}

/**
 * 落点解析的单窗命中（resolvePaneHits 收集项）：kind 标记裁决语义——'source' =
 * 源窗格标签栏或源窗格网页区 center（stayed，悬停期不给反馈）；'tabstrip' = 可移入
 * 的窗格标签栏（移入语义，无 zone）；'content' = 可移入/拆分的窗格网页区（带 zone）
 */
interface PaneHit extends HitCandidate {
  paneId: string
  kind: 'source' | 'tabstrip' | 'content'
  /** zone 仅 content 命中携带（source/tabstrip 恒 null） */
  zone: DropZone | null
  /** content 命中的窗格内容矩形（窗口内容坐标系，高亮层定位用；其余恒 null） */
  rect: SetBoundsPayload | null
}

interface DragSession {
  sessionId: string
  tabId: string
  sourceWindowId: string
  /**
   * 被拖 Tab 的源窗格 id（dragStart 由 ipc 层按作用域快照解析携带）：源窗格标签栏与
   * 源窗格网页区 center 的 stayed 判定、悬停反馈过滤的依据（窗格 id 会话内唯一，
   * 跨会话撞号由 windowId 联判兜住）；null = 上报缺失（旧装配兼容，按无源窗格处理）
   */
  sourcePaneId: string | null
  /** 最后一次轮询光标点（dragEnd 复检与陈旧上报的兜底坐标源；null = 尚无样本） */
  lastPolledPoint: { x: number; y: number } | null
  /** 当前悬停窗（无悬停为 null）；落点变化时广播（窗内光标位移超阈值亦重发，见 pollOnce） */
  hoverWindowId: string | null
  /** 当前悬停落点的窗格 id（strip/content 命中皆有；悬停推送的 dropPaneId 数据源） */
  hoverPaneId: string | null
  /** 当前悬停落点的 zone（仅 content 命中；strip 恒 null——推送按此省略 dropZone） */
  hoverZone: DropZone | null
  /** 当前挂载高亮层的窗口 id（仅 content 命中期间非 null；收尾/切换即摘） */
  highlightWindowId: string | null
  /** 最近一次悬停推送发出时的光标点（窗内位移重发的判据；null = 未发过） */
  lastHoverCursor: { x: number; y: number } | null
  /**
   * 目标窗上报的插入位 hint（阶段 10 起，尽力而为瞬态；分栏 B8 起按窗格细分）：
   * 只存不验（匹配守卫在 ipc 层——sender 窗 = 当前悬停窗且 tabId 匹配）；落点切换
   * （窗/窗格/zone 任一变化）即清（新落点的指示器上报前回退末位）。收尾不清本字段
   * ——endSession 只摘 session 引用，dragEnd 的裁决在收场之后仍需从该对象读取
   * hint，hint 随会话对象丢弃而一并消亡
   */
  insertHint: { windowId: string; paneId: string; index: number } | null
}

export interface TabDragController {
  dragStart(p: {
    sessionId: string
    tabId: string
    sourceWindowId: string
    /** 被拖 Tab 的源窗格 id（ipc 层按作用域快照解析；缺失按无源窗格处理） */
    sourcePaneId?: string | null
    preview?: TabDragPreviewPayload
  }): void
  dragEnd(p: {
    tabId: string
    sourceWindowId: string
    /** 释放时来源窗口的会话绑定（ipc 层现解析）：与拖拽会话不符即 stayed——切会话/删会话 mid-drag 后 isTabInScope 会按当前激活 manager 查 id，跨会话 tab id 撞号会别名命中（阶段 10 实证） */
    scopeSessionId: string | null
    screenX: number
    screenY: number
    canceled?: boolean
  }): Promise<TabDragOutcome>
  onHoverChanged(cb: (p: TabDragHoverPayload) => void): () => void
  /**
   * 当前活动拖拽会话的悬停态（dragInsert 的 hint 匹配守卫用，ipc 层拉取）：无活动会话
   * 返回 null；hoverWindowId 为 null = 无悬停（任何 hint 上报都不应匹配）
   */
  getDragHoverState(): { tabId: string; hoverWindowId: string | null } | null
  /** 存储目标窗上报的插入位 hint（只存不验——守卫在 ipc 层；无活动会话时 no-op） */
  setInsertHint(hint: { windowId: string; paneId: string; index: number } | null): void
  /**
   * 存储某窗口某窗格的 TabStrip 视口矩形（窗口内容坐标 DIP；ipc 层经 sender 归属
   * 该窗口，结构守卫后透传，分栏 B8 起按窗格分条）。零/负尺寸或 null = 该窗格
   * TabStrip 已卸载（HTML 全屏壳层隐藏等），删该窗格条目。尽力而为缓存：丢失上报的
   * 后果是该窗格 Tab 栏不被命中（释放走建窗），TabStrip 重挂载/resize 即自愈
   */
  setTabstripRect(windowId: string, paneId: string, rect: SetBoundsPayload | null): void
  /** 清空某窗口的全部窗格 TabStrip 矩形条目（窗口销毁级联调用，分栏审查低-3：
   *  条目残留在命中集遍历中不可达但占内存，窗口关闭时随级联清空） */
  clearTabstripRectsForWindow(windowId: string): void
}

export function createTabDragController(deps: {
  getMainWindow: () => BrowserWindow | null
  windows: IndependentWindows
  getActiveSessionId: () => string | null
  /**
   * dragEnd 全量重验：Tab 是否仍在源窗作用域（会话 manager 摘除后快照为空态、必不
   * 含该 Tab——本谓词天然覆盖契约点 f 的「会话 manager 仍在注册表」判据）
   */
  isTabInScope: (tabId: string, windowId: string) => boolean
  moveTabToWindow: (
    tabId: string,
    sourceWindowId: string,
    targetWindowId: string,
    insertIndex?: number,
    targetPaneId?: string
  ) => void
  /**
   * 拆分迁移原语（分栏 B8 'split' 裁决；registry 转发 manager.splitTabToPane）：
   * 满 4 叶由本控制器按窗格矩形数预判退化移入；前置突变（全屏等）抛错时回退移入
   */
  splitTabToPane: (
    tabId: string,
    sourceWindowId: string,
    targetWindowId: string,
    targetPaneId: string,
    zone: DropZone
  ) => void
  /**
   * 各窗格内容矩形（分栏 B8，registry 转发 manager.getPaneRects 并逐项补 zones）：
   * 窗口内容坐标系的 { paneId, rect, zones } 列表——窗格网页区命中判定、zone 计算
   * 与满 4 叶预判的布局事实源。zones = allowedDropZones（2026-12-12 规则收窄：该
   * 窗格允许的四向落区；不可拆窗格为空集，算出的四向 zone 一律按 center 移入处理）
   */
  getPaneContentRects: (
    windowId: string
  ) => Array<{ paneId: string; rect: SetBoundsPayload; zones: DropZone[] }>
  /** 落点高亮覆盖层（分栏 B8，透明 WebContentsView「网页盖网页」载体）：挂/摘/级联清理 */
  dropHighlight: DropHighlight
  /** 跟随虚影窗（可选携带时 dragStart 建窗，轮询驱动跟随，收口统一销毁） */
  preview: DragPreview
  /** 落点附近建新窗（空白/异会话网页区裁决的异步编排，registry 建窗编排） */
  tearOffAt: (tabId: string, sourceWindowId: string, at: { x: number; y: number }) => Promise<void>
  /** 轮询间隔注入（测试缝）：缺省 POLL_INTERVAL_MS，生产装配不传 */
  pollIntervalMs?: number
}): TabDragController {
  const {
    getMainWindow,
    windows,
    getActiveSessionId,
    isTabInScope,
    moveTabToWindow,
    splitTabToPane,
    getPaneContentRects,
    dropHighlight,
    preview,
    tearOffAt
  } = deps

  const hoverListeners = new Set<(p: TabDragHoverPayload) => void>()
  // 全局单活动拖拽会话（契约点 3）：后到 dragStart 先清旧态再接管
  let session: DragSession | null = null
  // 轮询/过期定时器与 session 同生命周期成对出现（见文件头注释的结构性保证）
  let pollTimer: ReturnType<typeof setInterval> | null = null
  let expireTimer: ReturnType<typeof setTimeout> | null = null
  // 各窗口各窗格 TabStrip 视口矩形缓存（窗口内容坐标，windowId → paneId → rect）：
  // 命中测试的标签栏布局事实源。条目不随窗口/窗格销毁清理——已销毁窗口不进候选集、
  // 其矩形自然不被查询，已移除窗格的条目不被命中（该窗格内容矩形随布局同步消失）；
  // Electron 窗口 id 单调不复用、窗格 id 会话存活期不复用，残留条目无别名风险
  //（量级 = 历史窗口数 × 历史窗格数，个位数量级）
  const tabstripRects = new Map<string, Map<string, SetBoundsPayload>>()

  /**
   * 悬停推送：hoverWindowId 非 null 时对当前悬停窗计算光标内容坐标（getContentBounds
   * 原点起算的 DIP，与 renderer CSS px 同值）——坐标随悬停窗计算一次（不是各广播目标
   * 各算），广播桥接原样转发；取值失败（窗口已销毁/无边窗/getContentBounds 异常）静默
   * 省略字段，消费方按无坐标处理（只高亮不指示）。分栏 B8：悬停窗格命中时补
   * dropPaneId（strip/content 命中皆有）与 dropZone（仅 content）——契约约定两字段
   * 仅 hoverWindowId 非 null 时携带，无命中（含源窗格 stayed 态）一并省略
   */
  function emitHover(target: DragSession, hoverWindowId: string | null): void {
    const payload: TabDragHoverPayload = {
      sessionId: target.sessionId,
      tabId: target.tabId,
      hoverWindowId
    }
    const point = target.lastPolledPoint
    if (hoverWindowId !== null && point) {
      const win =
        hoverWindowId === WINDOW_ID_MAIN ? getMainWindow() : windows.getWindowById(hoverWindowId)
      try {
        if (win && !win.isDestroyed()) {
          const bounds = win.getContentBounds()
          payload.cursorX = point.x - bounds.x
          payload.cursorY = point.y - bounds.y
        }
      } catch {
        // 极端窗口态下 getContentBounds 抛错：省略坐标，悬停高亮不受影响
      }
      if (target.hoverPaneId !== null) {
        payload.dropPaneId = target.hoverPaneId
        if (target.hoverZone !== null) payload.dropZone = target.hoverZone
      }
    }
    for (const cb of hoverListeners) cb(payload)
  }

  function stopTimers(): void {
    if (pollTimer !== null) {
      clearInterval(pollTimer)
      pollTimer = null
    }
    if (expireTimer !== null) {
      clearTimeout(expireTimer)
      expireTimer = null
    }
  }

  /** 会话收场（dragEnd / 过期 / 后到者接管共用）：停轮询 + 摘会话 + 销虚影 + 摘高亮层 + 广播 hover 终态 null */
  function endSession(target: DragSession): void {
    // 已被先行清场/接管的防御（幂等）
    if (session !== target) return
    session = null
    stopTimers()
    preview.hide()
    if (target.highlightWindowId !== null) {
      dropHighlight.hide(target.highlightWindowId)
      target.highlightWindowId = null
    }
    emitHover(target, null)
  }

  /** 主窗口候选：存活且未最小化才进命中集（sessionId 随当前激活会话，不符即拒绝态） */
  function mainCandidate(): HitCandidate | null {
    const win = getMainWindow()
    if (!win || win.isDestroyed() || win.isMinimized()) return null
    return { windowId: WINDOW_ID_MAIN, win, sessionId: getActiveSessionId() }
  }

  /**
   * 全应用窗口集（任意会话）：主窗口 + 全部独立窗口——dragEnd 裁决的入口命中（命中
   * 源窗格 → stayed、同会话窗格 → moved/split、异会话标签栏 → rejected、其余建窗），
   * 排除最小化与已销毁
   */
  function allAppCandidates(): HitCandidate[] {
    const candidates: HitCandidate[] = []
    const main = mainCandidate()
    if (main) candidates.push(main)
    for (const entry of windows.listAll()) {
      if (entry.win.isMinimized()) continue
      candidates.push({ windowId: entry.windowId, win: entry.win, sessionId: entry.sessionId })
    }
    return candidates
  }

  /**
   * 同会话命中集：主窗口（仅当主窗激活会话 = 拖拽会话，PRD 3.6.2）+ 该会话全部独立
   * 窗口——悬停候选的基础集合（分栏 B8 起不再减源窗口：源窗其他窗格标签栏与源窗格
   * 网页区都是合法落点，源窗格自身命中在 resolvePaneHits 标记 'source' 后滤除）
   */
  function sameSessionCandidates(target: DragSession): HitCandidate[] {
    const candidates: HitCandidate[] = []
    const main = mainCandidate()
    if (main && main.sessionId === target.sessionId) candidates.push(main)
    for (const entry of windows.listForSession(target.sessionId)) {
      if (entry.win.isMinimized()) continue
      candidates.push({ windowId: entry.windowId, win: entry.win, sessionId: entry.sessionId })
    }
    return candidates
  }

  /**
   * 点命中的该窗口 Tab 栏窗格 id（2026-09-25 修订：Tab 栏矩形取代窗口 bounds；分栏
   * B8 起按窗格分条遍历）。屏幕矩形 = 窗口 contentBounds 原点（现取，窗口移动自动
   * 跟随）+ renderer 上报的视口矩形；未上报（新窗首帧未落/上报丢失）或窗口已销毁
   * 视为不命中——矩形缺失走建窗属自愈路径（TabStrip 重挂载/resize 重报）
   */
  function tabstripPaneAt(candidate: HitCandidate, point: { x: number; y: number }): string | null {
    const panes = tabstripRects.get(candidate.windowId)
    if (!panes || candidate.win.isDestroyed()) return null
    let origin: { x: number; y: number }
    try {
      const bounds = candidate.win.getContentBounds()
      origin = { x: bounds.x, y: bounds.y }
    } catch {
      return null
    }
    for (const [paneId, rect] of panes) {
      if (rect.width <= 0 || rect.height <= 0) continue
      const sx = origin.x + rect.x
      const sy = origin.y + rect.y
      if (
        point.x >= sx &&
        point.x <= sx + rect.width &&
        point.y >= sy &&
        point.y <= sy + rect.height
      ) {
        return paneId
      }
    }
    return null
  }

  /**
   * 点命中的该窗口窗格网页区（分栏 B8）：窗格内容矩形（registry 转发 manager
   * getPaneRects——悬挂空集、全屏单叶整窗、零尺寸窗格不列入）叠加 contentBounds
   * 原点换算屏幕矩形，命中即按局部坐标算 zone。矩形列表缺失（会话无 manager 等极端
   * 态）或窗口已销毁视为不命中。2026-12-12 规则收窄：算出的 zone 不在该窗格 zones
   * （allowedDropZones）内 → 按 'center'（移入）处理——悬停与 dragEnd 裁决共用本
   * 解析单源，四向落区在此一次过滤即同时收口两条路径
   */
  function paneContentAt(
    candidate: HitCandidate,
    point: { x: number; y: number }
  ): { paneId: string; zone: DropZone; rect: SetBoundsPayload } | null {
    if (candidate.win.isDestroyed()) return null
    let panes: Array<{ paneId: string; rect: SetBoundsPayload; zones: DropZone[] }>
    try {
      panes = getPaneContentRects(candidate.windowId)
    } catch {
      return null
    }
    if (panes.length === 0) return null
    let origin: { x: number; y: number }
    try {
      const bounds = candidate.win.getContentBounds()
      origin = { x: bounds.x, y: bounds.y }
    } catch {
      return null
    }
    for (const { paneId, rect, zones } of panes) {
      if (rect.width <= 0 || rect.height <= 0) continue
      const sx = origin.x + rect.x
      const sy = origin.y + rect.y
      if (
        point.x >= sx &&
        point.x <= sx + rect.width &&
        point.y >= sy &&
        point.y <= sy + rect.height
      ) {
        const computed = dropZoneFor(point.x - sx, point.y - sy, rect.width, rect.height)
        // 可拆性过滤（2026-12-12）：四向 zone 不在该窗格允许集内 → 退化为移入
        const zone: DropZone =
          computed !== 'center' && !zones.includes(computed) ? 'center' : computed
        return { paneId, zone, rect }
      }
    }
    return null
  }

  /**
   * 逐窗落点收集（悬停与 dragEnd 共用的命中解析单源）：每窗至多一条命中——Tab 栏
   * 优先（栏矩形与网页区矩形不重叠，栏上不再看内容区），其次窗格网页区。源窗格的
   * 标签栏命中与源窗格网页区 center 命中标 'source'（stayed 语义）：dragEnd 参与多窗
   * tiebreak（与旧「源窗栏 stayed」同构，重叠窗口由聚焦序裁决），悬停解析则滤除
   * （源窗格上无落点反馈）。窗格 id 会话内唯一，跨会话撞号由 windowId 联判兜住
   */
  function resolvePaneHits(
    candidates: HitCandidate[],
    target: DragSession,
    point: { x: number; y: number }
  ): PaneHit[] {
    const hits: PaneHit[] = []
    for (const candidate of candidates) {
      const stripPaneId = tabstripPaneAt(candidate, point)
      if (stripPaneId !== null) {
        hits.push({
          ...candidate,
          paneId: stripPaneId,
          kind:
            candidate.windowId === target.sourceWindowId && stripPaneId === target.sourcePaneId
              ? 'source'
              : 'tabstrip',
          zone: null,
          rect: null
        })
        continue
      }
      const content = paneContentAt(candidate, point)
      if (content) {
        const isSourceCenter =
          content.zone === 'center' &&
          candidate.windowId === target.sourceWindowId &&
          content.paneId === target.sourcePaneId
        hits.push({
          ...candidate,
          paneId: content.paneId,
          kind: isSourceCenter ? 'source' : 'content',
          zone: content.zone,
          rect: content.rect
        })
      }
    }
    return hits
  }

  /**
   * 多窗命中重叠的确定性 tiebreak（契约点 c）：当前聚焦者优先；其次最近聚焦序
   * （windows.ts 序表，主窗口不在登记表恒为最旧序）；序号并列时非主窗口优先——即
   * 「主窗口兜底最后」。Electron 无 z 序 API，他应用窗口遮挡我方窗口属已知边界，
   * 如实记录不做原生探测
   */
  function pickHit<T extends HitCandidate>(hits: T[]): T | null {
    let best: T | null = null
    for (const cur of hits) {
      if (!best) {
        best = cur
        continue
      }
      if (best.win.isFocused() !== cur.win.isFocused()) {
        if (cur.win.isFocused()) best = cur
        continue
      }
      const curSeq = windows.getFocusSeq(cur.windowId)
      const bestSeq = windows.getFocusSeq(best.windowId)
      if (curSeq !== bestSeq) {
        if (curSeq > bestSeq) best = cur
        continue
      }
      if (best.windowId === WINDOW_ID_MAIN) best = cur
    }
    return best
  }

  /**
   * 当前悬停落点：同会话窗口的窗格标签栏（非源窗格）或窗格网页区（源窗格网页区
   * center 之外）——落点反馈的呈现面由 kind 决定（标签栏 = renderer 栏高亮 + 插入
   * 指示器，网页区 = 主进程透明覆盖层），源窗格命中一律无反馈（释放即 stayed）
   */
  function hoverTargetAt(target: DragSession, point: { x: number; y: number }): PaneHit | null {
    const hits = resolvePaneHits(sameSessionCandidates(target), target, point).filter(
      (hit) => hit.kind !== 'source'
    )
    return pickHit(hits)
  }

  /** 悬停落点的稳定键（窗/窗格/zone 任一变化即视为落点切换；无命中恒 null） */
  function hitKey(hit: PaneHit | null): string | null {
    if (!hit) return null
    return `${hit.windowId}|${hit.paneId}|${hit.zone ?? ''}`
  }

  function sessionHoverKey(target: DragSession): string | null {
    if (target.hoverWindowId === null || target.hoverPaneId === null) return null
    return `${target.hoverWindowId}|${target.hoverPaneId}|${target.hoverZone ?? ''}`
  }

  /** 高亮层随落点切换（仅 content 命中挂载；同窗内窗格切换 show 幂等重定位）。
   *  2026-12-14 交互调整：传 dropZoneRect(hit.rect, hit.zone) —— 四向落区只亮对应
   *  半区矩形，center（移入）保持整区；zone 仅 content 命中非空，窄化后传入 */
  function applyHighlightTransition(active: DragSession, hit: PaneHit | null): void {
    const nextWindowId = hit !== null && hit.kind === 'content' ? hit.windowId : null
    if (active.highlightWindowId === nextWindowId) {
      if (nextWindowId !== null && hit !== null && hit.rect !== null && hit.zone !== null) {
        dropHighlight.show(nextWindowId, hit.win, dropZoneRect(hit.rect, hit.zone))
      }
      return
    }
    if (active.highlightWindowId !== null) dropHighlight.hide(active.highlightWindowId)
    active.highlightWindowId = nextWindowId
    if (nextWindowId !== null && hit !== null && hit.rect !== null && hit.zone !== null) {
      dropHighlight.show(nextWindowId, hit.win, dropZoneRect(hit.rect, hit.zone))
    }
  }

  /** 上报坐标陈旧形态判定（常量注释见 STALE_REPORT_RADIUS_PX） */
  function isStaleReport(
    reported: { x: number; y: number },
    polled: { x: number; y: number } | null
  ): boolean {
    if (!polled) return false
    if (reported.x !== 0 || reported.y !== 0) return false
    const dx = reported.x - polled.x
    const dy = reported.y - polled.y
    return dx * dx + dy * dy > STALE_REPORT_RADIUS_PX * STALE_REPORT_RADIUS_PX
  }

  /**
   * 标签栏命中的裁决（分栏 B8 矩阵 b）：异会话窗栏（含主窗激活会话不符）→ rejected
   * （零副作用，源 Tab 原位不丢）；同会话窗栏（含本窗口其他窗格）→ moveTabToWindow
   * 按 hint 插入（hint 的 windowId+paneId 双匹配才透传 index——悬停已切走 / 无上报时
   * undefined = 该窗格末位）。迁移原语失败（与预判间的极端竞态）按 stayed 收场并
   * 如实告警——dragEnd 是收尾语义，不抛错
   */
  function adjudicateStrip(active: DragSession, hit: PaneHit): TabDragOutcome {
    if (hit.sessionId !== active.sessionId) return 'rejected'
    try {
      const hint = active.insertHint
      const insertIndex =
        hint !== null && hint.windowId === hit.windowId && hint.paneId === hit.paneId
          ? hint.index
          : undefined
      moveTabToWindow(active.tabId, active.sourceWindowId, hit.windowId, insertIndex, hit.paneId)
      return 'moved-window'
    } catch (error) {
      console.warn(
        `[dragging] 并入窗口 ${hit.windowId} 窗格 ${hit.paneId} 失败，Tab 保持原位:`,
        error
      )
      return 'stayed'
    }
  }

  /**
   * 网页区命中的裁决（分栏 B8 矩阵 c；2026-12-12 zones 过滤已在 paneContentAt 收口
   * ——不可拆窗格的四向 zone 一律以 center 到达本函数）：异会话窗口的窗格网页区不
   * 接收（分栏计划 B8 验证口径：不接收、按现状建新窗）；同会话——center 或该窗布局
   * 已满 4 叶 → 移入该窗格并激活（'moved-window'，插入位 = 该窗格末位）；四向 →
   * splitTabToPane 拆出新窗格（'split'），拆分前置突变（全屏等布局命令不生效场景）
   * 抛错时回退移入，落点不落空。回退移入仍失败按 stayed 收场
   */
  function adjudicateContent(
    active: DragSession,
    hit: PaneHit,
    at: { x: number; y: number }
  ): Promise<TabDragOutcome> {
    if (hit.sessionId !== active.sessionId) return tearOffAtPoint(active, at)
    let paneCount = 0
    try {
      paneCount = getPaneContentRects(hit.windowId).length
    } catch {
      paneCount = 0
    }
    if (hit.zone === 'center' || paneCount >= SPLIT_MAX_PANES) {
      try {
        moveTabToWindow(active.tabId, active.sourceWindowId, hit.windowId, undefined, hit.paneId)
        return Promise.resolve('moved-window')
      } catch (error) {
        console.warn(
          `[dragging] 移入窗口 ${hit.windowId} 窗格 ${hit.paneId} 失败，Tab 保持原位:`,
          error
        )
        return Promise.resolve('stayed')
      }
    }
    const zone = hit.zone
    if (zone === null) {
      // 类型收窄防御：网页区命中恒带 zone（null 仅属标签栏命中，不进本函数）
      return Promise.resolve('stayed')
    }
    try {
      splitTabToPane(active.tabId, active.sourceWindowId, hit.windowId, hit.paneId, zone)
      return Promise.resolve('split')
    } catch (error) {
      console.warn(
        `[dragging] 窗口 ${hit.windowId} 窗格 ${hit.paneId} 拆分失败，回退移入该窗格:`,
        error
      )
      try {
        moveTabToWindow(active.tabId, active.sourceWindowId, hit.windowId, undefined, hit.paneId)
        return Promise.resolve('moved-window')
      } catch (moveError) {
        console.warn('[dragging] 拆分回退移入也失败，Tab 保持原位:', moveError)
        return Promise.resolve('stayed')
      }
    }
  }

  /** 空白裁决：落点附近建新窗（tearOffAt 内读盘取会话名，异步）；失败按 stayed 收场 */
  async function tearOffAtPoint(
    active: DragSession,
    at: { x: number; y: number }
  ): Promise<TabDragOutcome> {
    try {
      await tearOffAt(active.tabId, active.sourceWindowId, at)
      return 'moved-new-window'
    } catch (error) {
      console.warn(`[dragging] 落点建窗失败（${at.x},${at.y}），Tab 保持原位:`, error)
      return 'stayed'
    }
  }

  function dragStart(p: {
    sessionId: string
    tabId: string
    sourceWindowId: string
    sourcePaneId?: string | null
    preview?: TabDragPreviewPayload
  }): void {
    if (session) {
      // 单活动会话约束：后到 dragStart 接管——先广播旧会话清态（旧源窗半透明/悬停
      // 高亮/虚影回收）再重置；正常 UI 流不应出现（释放必达或 60s 过期先行），告警留痕
      console.warn(
        `[dragging] 拖拽会话未收尾即收到新 dragStart（旧 tab ${session.tabId}，新 tab ${p.tabId}），清旧态后接管`
      )
      endSession(session)
    }
    const created: DragSession = {
      sessionId: p.sessionId,
      tabId: p.tabId,
      sourceWindowId: p.sourceWindowId,
      sourcePaneId: p.sourcePaneId ?? null,
      lastPolledPoint: null,
      hoverWindowId: null,
      hoverPaneId: null,
      hoverZone: null,
      highlightWindowId: null,
      lastHoverCursor: null,
      insertHint: null
    }
    session = created
    // 轮询与过期定时器随会话成对建立（生命周期保证见文件头注释）
    pollTimer = setInterval(pollOnce, deps.pollIntervalMs ?? POLL_INTERVAL_MS)
    expireTimer = setTimeout(() => {
      // 60s 无释放：dragend 丢失的平台兜底，清态（停轮询 + 销虚影 + 广播终态）并告警
      if (session !== created) return
      console.warn(
        `[dragging] 拖拽会话 ${SESSION_EXPIRE_MS / 1000} 秒未收到 dragEnd（tab ${created.tabId}），按过期清态`
      )
      endSession(created)
    }, SESSION_EXPIRE_MS)
    // 初始态广播一次（悬停即时计算，通常为 null——dragStart 时光标仍在源 Tab 上）；
    // 同时垫底 lastPolledPoint，保证紧随的 dragEnd 有复检坐标可用
    const cursor = screen.getCursorScreenPoint()
    created.lastPolledPoint = { x: cursor.x, y: cursor.y }
    const initialHit = hoverTargetAt(created, created.lastPolledPoint)
    applyHighlightTransition(created, initialHit)
    created.hoverWindowId = initialHit?.windowId ?? null
    created.hoverPaneId = initialHit?.paneId ?? null
    created.hoverZone = initialHit?.zone ?? null
    // 初始广播即垫底 lastHoverCursor：初始悬停非 null 时，后续窗内位移的重发判据从
    // 此基线起算（否则 pollOnce 的 null 早退会让指示器冻结在入窗位置）
    created.lastHoverCursor = { x: cursor.x, y: cursor.y }
    emitHover(created, created.hoverWindowId)
    // 跟随虚影（可选）：锚定抓取点建窗，此后由轮询逐帧 moveTo（endSession 统一销毁）。
    // 建窗属纯视觉增强，极端资源态失败不阻断拖拽会话与命令成功——告警降级为无虚影
    try {
      if (p.preview) preview.show(p.preview, created.lastPolledPoint)
    } catch (error) {
      console.warn('[dragging] 拖拽虚影建窗失败，本次拖拽以无虚影继续:', error)
    }
  }

  function pollOnce(): void {
    const active = session
    if (!active) {
      // 防御（endSession 已停表）；真到此处也自查停表，杜绝泄漏轮询
      stopTimers()
      return
    }
    const cursor = screen.getCursorScreenPoint()
    active.lastPolledPoint = { x: cursor.x, y: cursor.y }
    preview.moveTo(active.lastPolledPoint)
    const hit = hoverTargetAt(active, active.lastPolledPoint)
    // 落点未变（窗/窗格/zone 全同）：窗内光标位移超阈值才重发（插入指示器随光标更新，
    // 静止零流量）；同落点重发不清插入位 hint——旧 hint 是该窗格的最后已知位，优于
    // 无 hint 的末位回退（新 index 上报到达前的毫秒级窗口内，last-known 比回退更接近
    // 真实意图）。落点变化（窗格或 zone 变化）即时发，不走位移阈值
    if (hitKey(hit) === sessionHoverKey(active)) {
      if (hit === null || active.lastHoverCursor === null) return
      const dx = cursor.x - active.lastHoverCursor.x
      const dy = cursor.y - active.lastHoverCursor.y
      if (dx * dx + dy * dy <= HOVER_CURSOR_EMIT_DELTA_PX * HOVER_CURSOR_EMIT_DELTA_PX) return
      active.lastHoverCursor = { x: cursor.x, y: cursor.y }
      emitHover(active, active.hoverWindowId)
      return
    }
    // 落点切换（窗口/窗格/zone 任一变化）：清插入位 hint——旧窗格 hint 对新窗格无意义，
    // 新落点的指示器上报前回退末位；高亮层随 content 命中切换挂载/摘除/重定位
    active.insertHint = null
    applyHighlightTransition(active, hit)
    active.hoverWindowId = hit?.windowId ?? null
    active.hoverPaneId = hit?.paneId ?? null
    active.hoverZone = hit?.zone ?? null
    active.lastHoverCursor = { x: cursor.x, y: cursor.y }
    emitHover(active, active.hoverWindowId)
  }

  /**
   * dragEnd 裁决（分栏 B8 矩阵，优先级从高到低）：a. 取消/会话绑定漂移/Tab 失效 →
   * stayed（现状）；b. 命中源窗格（标签栏或网页区 center）→ stayed；c. 命中同会话
   * 窗格标签栏 → 移入该窗格（moved-window），异会话标签栏 → rejected；d. 命中同会话
   * 窗格网页区 → center 或满 4 叶移入并激活（moved-window）、四向拆分（split），
   * 异会话网页区与其余一切位置 → 建新窗（moved-new-window，分栏计划 B8 验证口径）。
   * 落点按上报坐标重算（不用悬停缓存的落点），hint 只在标签栏路径消费
   */
  async function dragEnd(p: {
    tabId: string
    sourceWindowId: string
    scopeSessionId: string | null
    screenX: number
    screenY: number
    canceled?: boolean
  }): Promise<TabDragOutcome> {
    const active = session
    // 无匹配活动会话（tabId/来源对不上，或已过期——过期钩子清态时已广播终态）：
    // 收尾语义不抛错，径返 stayed。此处不广播清态——stray 上报可能撞上另一个活动
    // 会话的窗口期，清态会踩掉它的高亮态
    if (!active || active.tabId !== p.tabId || active.sourceWindowId !== p.sourceWindowId) {
      return 'stayed'
    }
    // 先收场（停轮询、摘会话、销虚影、摘高亮层、广播 hover 终态 null）：裁决含 await
    //（空白径读盘建窗），收场前置让紧随的新 dragStart 无缝接管、已死会话不再轮询；
    // 一切 stayed 早退都在收场之后，杜绝轮询/虚影/高亮残留
    endSession(active)
    // 会话绑定漂移守卫（阶段 10）：拖拽期间来源窗口的会话绑定已变（删会话级联切换/
    // 显式切会话）——本拖拽的上下文已失效；且 isTabInScope 按当前激活 manager 查 id，
    // 跨会话 tab id 撞号会别名命中他窗会话的 Tab，必须前置拦截
    if (active.sessionId !== p.scopeSessionId) return 'stayed'
    // 全量重验（契约点 f）：Tab 仍在源窗作用域——失效（Tab 被关/会话被删/主窗来源的
    // 激活会话已切走）即 stayed，零副作用不抛错
    if (!isTabInScope(p.tabId, p.sourceWindowId)) return 'stayed'
    // 显式取消（Esc，阶段 10 修订）：一律 stayed——坐标假想点在窗口重叠下会误命中
    // 他窗（执行期实证），取消语义不参与坐标裁决
    if (p.canceled === true) return 'stayed'

    const reported = { x: p.screenX, y: p.screenY }
    const polled = active.lastPolledPoint
    const stale = isStaleReport(reported, polled)
    // 裁决点：上报坐标；(0,0) 陈旧形态（Windows 窗外释放坐标缺失的已知取值，与最后
    // 轮询点联合判定）径用轮询点
    const primary = stale && polled ? polled : reported
    const best = pickHit(resolvePaneHits(allAppCandidates(), active, primary))
    if (!best) {
      // 未命中任何窗格（标签栏/网页区）：离开窗格区的一切位置（源窗/他窗内容区外、
      // 软件外空白）均建新窗（2026-09-25 修订 + 分栏 B8，Chrome 对齐——「拖离 Tab 栏
      // 即可拖出」扩展为「拖离窗格区即可拖出」），落点即裁决点。刻意不做"零命中改用
      // 轮询点复检"：轮询点滞后最多一帧（16ms），快速甩出栏外释放时轮询点仍可能落在
      // 源窗窗格内，会把合法的拖出误裁成 stayed；非 (0,0) 的平台坐标缺陷形态留
      // Windows 实测裁决（阶段 9 计划契约点 3 波次 3 检查点定案），不为投机兜底牺牲
      // 正常路径
      return tearOffAtPoint(active, primary)
    }
    switch (best.kind) {
      case 'source':
        // 源窗格标签栏 / 源窗格网页区中间落区：留在原位（零副作用，与旧「源窗栏
        // stayed」同构扩展到窗格维度）
        return 'stayed'
      case 'tabstrip':
        return adjudicateStrip(active, best)
      case 'content':
        return adjudicateContent(active, best, primary)
    }
  }

  function onHoverChanged(cb: (p: TabDragHoverPayload) => void): () => void {
    hoverListeners.add(cb)
    return () => hoverListeners.delete(cb)
  }

  function getDragHoverState(): { tabId: string; hoverWindowId: string | null } | null {
    if (!session) return null
    return { tabId: session.tabId, hoverWindowId: session.hoverWindowId }
  }

  function setInsertHint(hint: { windowId: string; paneId: string; index: number } | null): void {
    if (!session) return
    session.insertHint = hint
  }

  function setTabstripRect(windowId: string, paneId: string, rect: SetBoundsPayload | null): void {
    if (rect === null || rect.width <= 0 || rect.height <= 0) {
      // 清该窗格条目（TabStrip 卸载/窗格移除）；窗口尚有其他窗格条目则保留窗口桶
      tabstripRects.get(windowId)?.delete(paneId)
      return
    }
    let panes = tabstripRects.get(windowId)
    if (!panes) {
      panes = new Map()
      tabstripRects.set(windowId, panes)
    }
    panes.set(paneId, rect)
  }

  function clearTabstripRectsForWindow(windowId: string): void {
    tabstripRects.delete(windowId)
  }

  return {
    dragStart,
    dragEnd,
    onHoverChanged,
    getDragHoverState,
    setInsertHint,
    setTabstripRect,
    clearTabstripRectsForWindow
  }
}
