// 扩展面板原生子窗口共享契约（主进程 / preload / renderer 三方共用）。
// 契约见 book/plans/20261111-扩展面板原生子窗口化.md Phase 2。
//
// 承载机制（omniboxSuggest 同款）：扩展面板由主进程原生子窗口（BrowserWindow）承载
// ——DOM 弹层越过工具栏即被右侧 WebContentsView 原生层遮挡，旧 overlayDepth 整页收
// 起方案以「页面白屏」为代价，本方案取代之：面板打开期间页面保持可见可交互（Chrome
// 对齐），原生层零触碰，overlayDepth 不再登记。
//
// 与建议子窗的两处刻意分歧（plan Phase 1）：
// 1. focusable:true + blur 关闭（action popup 先例）：外点含页面区点击即关（Chrome
//    菜单语义；建议面板是键盘驱动无需此项）；
// 2. 主进程按网格行数和屏幕可用空间确定高度，子窗按 viewport 限制滚动区域。
//    enablePreferredSizeMode 只用于首帧显窗判定。
//
// 数据流单源：面板数据由宿主 shell 经 show 命令全量推送（打开时现取 extensions:list
// 一发全量），主进程只做承载（建窗/定位/转发），子窗纯渲染零自治零拉取；pick 仅上报
// 经主进程转发回宿主 shell，open/manage/close 三语义状态机唯一在宿主 shell（togglePin
// 已随 2026-12-10 固定功能退役删除）。类型只是编译期约定——跨 IPC 边界的运行时守卫在
// main 侧落实。

import type { ExtensionListItem } from './extensions/management'

/** 子窗角色 query 值（main.tsx 角色分流 + 主进程建窗注入） */
export const EXTENSIONS_PANEL_WINDOW_ROLE = 'extensions-panel'

/** 子窗高度下限（工作区下方空间小于此值时拒绝展示；列表溢出走 CSS 滚动） */
export const EXTENSIONS_PANEL_MIN_HEIGHT = 88
/** 子窗面板高度上限（超出部分 CSS 滚动承担） */
export const EXTENSIONS_PANEL_MAX_HEIGHT = 420
/** 面板宽度（CSS .chrome-ext-panel 承载态 width 与本常量对账，改一处必改另一处） */
export const EXTENSIONS_PANEL_WIDTH = 280
/** 阴影环带宽（双层短模糊 box-shadow 的 3σ 在 24px 内归零，同建议面板 SUGGEST_SHADOW_MARGIN） */
export const EXTENSIONS_PANEL_SHADOW_MARGIN = 24
/** —— 面板高度公式常量（issue 2026-12-10 可维护性项 1：原主进程四魔数 + 定位留白
 * 入 shared 单源，与 app.css 的 .chrome-ext-panel 样式及主进程 computeBounds 对账，
 * 改值多处对账改一处）—— */
/** 标题与内距（57 = 上内距 12 + 标题行 20 + 标题下 9 + 面板上内距 16） */
export const EXTENSIONS_PANEL_HEADER_AND_PADDING = 57
/** 单行瓷砖高（图标 28 + 瓷砖内距） */
export const EXTENSIONS_PANEL_ROW_HEIGHT = 44
/** 行距 */
export const EXTENSIONS_PANEL_ROW_GAP = 10
/** 空态行高（无插件时的引导行） */
export const EXTENSIONS_PANEL_EMPTY_STATE_HEIGHT = 26
/** 面板顶距按钮底沿的尖角间距 */
export const EXTENSIONS_PANEL_TOP_GAP = 9
/** 顶部尖角水平中心相对面板左缘的钳制内距 */
export const EXTENSIONS_PANEL_ARROW_CLAMP = 24
/** 工作区水平内缩与窗口水平内缩（computeBounds 钳制用） */
export const EXTENSIONS_PANEL_WORK_AREA_INSET = 4
export const EXTENSIONS_PANEL_OWNER_INSET = 8
/** 网格列数（4 列） */
export const EXTENSIONS_PANEL_GRID_COLUMNS = 4

/**
 * 面板自然高度（纯函数，shared 单源——issue 2026-12-10 可维护性项 1）：标题与内距
 * + 条目数另加一格管理入口的网格行 + 空态行，按上限钳制。与 app.css 的面板内距、
 * 标题、四列网格及空态行对账。
 */
export function extensionsPanelHeight(itemCount: number): number {
  const rows = Math.ceil((itemCount + 1) / EXTENSIONS_PANEL_GRID_COLUMNS)
  const natural =
    EXTENSIONS_PANEL_HEADER_AND_PADDING +
    rows * EXTENSIONS_PANEL_ROW_HEIGHT +
    (rows - 1) * EXTENSIONS_PANEL_ROW_GAP +
    (itemCount === 0 ? EXTENSIONS_PANEL_EMPTY_STATE_HEIGHT : 0)
  return Math.min(EXTENSIONS_PANEL_MAX_HEIGHT, natural)
}

/** 拼图按钮在宿主窗口内容坐标系（DIP 与 CSS px 同值）下的矩形 */
export interface ExtensionsPanelAnchorPayload {
  x: number
  y: number
  width: number
  height: number
}

/** show 命令载荷（幂等全量：打开即整包，主进程转发并定位） */
export interface ExtensionsPanelShowPayload {
  anchor: ExtensionsPanelAnchorPayload
  items: ExtensionListItem[]
}

/** data 推送载荷（主进程 → 子窗：show 的数据部分与顶部尖角水平中心） */
export interface ExtensionsPanelDataPayload {
  items: ExtensionListItem[]
  /** 顶部尖角相对面板左缘的水平中心坐标（px） */
  arrowX?: number
}

/** pick 上报载荷（子窗 → 主进程转发回宿主 shell，三语义；togglePin 已随 2026-12-10
 * 固定功能退役删除，2026-12-14 通道清理） */
export interface ExtensionsPanelPickPayload {
  kind: 'open' | 'manage' | 'close'
  /** kind=open 时必填的扩展 ID */
  id?: string
}

/** 主进程 → 宿主 shell 的 picked 转发载荷（与 pick 同构，主进程白名单校验后定向转发） */
export interface ExtensionsPanelPickedPayload {
  kind: 'open' | 'manage' | 'close'
  id?: string
}

export interface ExtensionsPanelChannels {
  show: 'extensions-panel:show'
  hide: 'extensions-panel:hide'
  pick: 'extensions-panel:pick'
  setMousePassthrough: 'extensions-panel:set-mouse-passthrough'
  data: 'extensions-panel:data'
  picked: 'extensions-panel:picked'
  closed: 'extensions-panel:closed'
}

export const EXTENSIONS_PANEL_CHANNELS: ExtensionsPanelChannels = {
  show: 'extensions-panel:show',
  hide: 'extensions-panel:hide',
  pick: 'extensions-panel:pick',
  setMousePassthrough: 'extensions-panel:set-mouse-passthrough',
  data: 'extensions-panel:data',
  picked: 'extensions-panel:picked',
  closed: 'extensions-panel:closed'
} as const
