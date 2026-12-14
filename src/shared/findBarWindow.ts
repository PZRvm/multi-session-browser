// 页内查找悬浮卡原生子窗口共享契约（主进程 / preload / renderer 三方共用）。
//
// 承载机制（extensions/panel 同款）：查找卡由主进程透明原生子窗口（BrowserWindow）
// 承载——WebContentsView 原生层覆盖内容区，DOM 无法浮于网页之上；旧停靠让位条
// （chrome-body 顶部 36px）以「压缩页面」为代价，本方案取代之：查找期间页面保持
// 完整可见，查找卡真悬浮于焦点窗格网页右上角（Chrome find-in-page 形态，2026-12-14
// 用户裁决：真悬浮 + 全圆角胶囊）。
//
// 与扩展面板的两处刻意分歧：
// 1. 无 blur 关闭——Chrome 查找条失焦不关闭（点网页继续保留查找态），关闭只走
//    ESC / 关闭钮 / Ctrl+F 再按；
// 2. 双向数据流——查询词与计数由宿主 shell 经 data 推送（store 单源），子窗输入与
//    动作（next/prev/close）经 IPC 上报回宿主 shell 调 store（searchFind /
//    findNextStep / closeFind），查找状态机唯一在宿主 shell。

/** 子窗角色 query 值（main.tsx 角色分流 + 主进程建窗注入） */
export const FIND_BAR_WINDOW_ROLE = 'find-bar'

/** 查找卡高度（CSS .findbar-card 承载态 height 与本常量对账，改一处必改另一处；
 *  Chrome find-in-page 直出观感 2026-12-14 用户裁决） */
export const FIND_BAR_CARD_HEIGHT = 44
/** 卡片宽度（CSS 同源对账；输入 + 计数 + 上/下一处 + 关闭钮的单行容量） */
export const FIND_BAR_CARD_WIDTH = 348
/** 阴影环带宽（双层投影模糊在 24px 内归零，同建议面板 SUGGEST_SHADOW_MARGIN） */
export const FIND_BAR_SHADOW_MARGIN = 24
/** 卡片距窗格内容区右缘/上缘的内缩（px；上缘 12 与工具栏拉开距离——用户裁决） */
export const FIND_BAR_INSET = 12

/** 焦点窗格内容区（canvas 网页卡）在宿主窗口内容坐标系（DIP 与 CSS px 同值）下的矩形 */
export interface FindBarAnchorPayload {
  x: number
  y: number
  width: number
  height: number
}

/** data 推送载荷（宿主 shell → 主进程 → 子窗：store 查找瞬态全量） */
export interface FindBarDataPayload {
  query: string
  /** 当前命中序号（1 起；未解析前 0） */
  ordinal: number
  /** 总命中数 */
  matches: number
  /** 是否已收到首个回执（未解析前不显 n/m 与红显） */
  resolved: boolean
}

/** show 命令载荷（幂等全量：锚点 + 数据整包，主进程定位并转发） */
export interface FindBarShowPayload {
  anchor: FindBarAnchorPayload
  data: FindBarDataPayload
}

/** 输入上报载荷（子窗 → 主进程转发回宿主 shell 调 searchFind） */
export interface FindBarInputPayload {
  text: string
}

/** 动作上报载荷（子窗 → 主进程转发回宿主 shell：findNextStep / closeFind） */
export interface FindBarActionPayload {
  kind: 'next' | 'prev' | 'close'
}

export interface FindBarChannels {
  show: 'find-bar:show'
  hide: 'find-bar:hide'
  data: 'find-bar:data'
  input: 'find-bar:input'
  action: 'find-bar:action'
  /** 阴影环带鼠标穿通切换（issue 2026-12-14 环带吞点击修复，扩展面板同款通道） */
  setMousePassthrough: 'find-bar:set-mouse-passthrough'
}

export const FIND_BAR_CHANNELS: FindBarChannels = {
  show: 'find-bar:show',
  hide: 'find-bar:hide',
  data: 'find-bar:data',
  input: 'find-bar:input',
  action: 'find-bar:action',
  setMousePassthrough: 'find-bar:set-mouse-passthrough'
} as const
