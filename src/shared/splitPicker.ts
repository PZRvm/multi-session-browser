// 分栏布局选择器原生子窗口共享契约（主进程 / preload / renderer 三方共用）。
// 分栏计划 B7（book/plans/2026-12-11-会话内分栏.md「Phase 2 设计 → 渲染层」布局选择器段）。
//
// 承载机制（omniboxSuggest / extensionsPanel 同款原生子窗池）：布局选择器由主进程
// 原生子窗口（BrowserWindow）承载——渲染层 DOM 弹层压不过网页 WebContentsView 原生层
//（learn 2026-11 路线选型），原生子窗 parent 归属宿主使其浮于网页之上，页面保持可见。
// 与扩展面板两处刻意对齐的分歧（相对建议子窗）：
// 1. focusable:true + blur 关闭（action popup 先例）：外点含页面区点击即关（Chrome
//    菜单语义），blur 只 hide 复用不销毁，并推 closed 让宿主 shell 收回开合态；
// 2. 定高模式（不用 preferred-size）：选项固定一行网格（1–3 项，2026-12-12 规则收窄
//    后不再有五项形态），子窗高度确定性常量计算（无内容量变化，preferred-size
//    machinery 无必要）——高度公式见下方度量常量注释，与 app.css 的 .split-picker
//    系同源配对，改 CSS 必须同步改这里。
//
// 数据流单源（照 omniboxSuggest 推送模式）：可拆选项由宿主 shell 打开时按发起窗格的
// allowedSplitDirections 从快照 layout 现算并以 show 全量推送（2026-12-12 规则收窄：
// 单叶 = 三预设，深度 1 = 单个方向选项，不可拆的窗格按钮本就不渲染），主进程只做
// 承载（建窗/定位/转发），子窗纯渲染零自治零拉取（无当前勾选态）；pick 仅上报选项
// key 经主进程转发回宿主 shell——applySplitPreset / splitPane 命令由宿主 shell 发起
//（按 sender 作用域路由，picker 子窗自己不是命令发起方）。类型只是编译期约定——
// 跨 IPC 边界的运行时守卫在 main 侧落实。

import type { SplitDirection, SplitPreset } from './splitLayout'

/** 子窗角色 query 值（main.tsx 角色分流 + 主进程建窗注入） */
export const SPLIT_PICKER_WINDOW_ROLE = 'split-picker'

/**
 * 选择器面板宽度（原型稿 .popover width: 248px，box-sizing: border-box；
 * CSS .split-picker 承载态 width 与本常量对账，改一处必改另一处）
 */
export const SPLIT_PICKER_WIDTH = 248
/**
 * 选择器面板定高（border-box）= 上内距 8 + 标题行 26（11px/行高 16 + 上下内距 4/6）
 * + 选项网格行 48 + 下内距 8；子窗高度恒 = 本值 + 阴影环带 ×2（主进程定位单源消费，
 * CSS .split-picker 承载态 height 对账）
 */
export const SPLIT_PICKER_HEIGHT = 90
/** 面板与触发钮下沿的间距（原型稿 openSplitPopover：r.bottom + 6） */
export const SPLIT_PICKER_GAP = 6
/** 阴影环带宽（面板矩形外扩本值的透明边供 CSS box-shadow 落影；同扩展面板
 * EXTENSIONS_PANEL_SHADOW_MARGIN——双层短模糊 box-shadow 的 3σ 在 24px 内归零） */
export const SPLIT_PICKER_SHADOW_MARGIN = 24

/** 分栏按钮在宿主窗口内容坐标系（DIP 与 CSS px 同值）下的矩形（触发钮现读 rect） */
export interface SplitPickerAnchorPayload {
  x: number
  y: number
  width: number
  height: number
}

/**
 * 可拆选项条目（2026-12-12 规则收窄，宿主按发起窗格的可拆方向现算）：
 * - preset 存在 → 宿主消费为 store.applySplitPreset(preset)（单叶窗格的三预设）；
 * - direction 存在（preset 缺省）→ 宿主消费为 store.splitPane(发起窗格, direction)
 *   （深度 1 窗格的单个方向选项）。
 * label 为宿主打开时按当前语言现取的已本地化文案（子窗直渲不取词）；key 为 pick
 * 回传对账用的稳定标识（宿主自定：预设名或 'direction'）
 */
export interface SplitPickerOption {
  key: string
  label: string
  preset?: SplitPreset
  direction?: SplitDirection
}

/** show 命令载荷（幂等全量：打开即整包，主进程转发并定位；面板打开期间布局不变
 * ——子窗持焦期间宿主无交互面，无需重发） */
export interface SplitPickerShowPayload {
  anchor: SplitPickerAnchorPayload
  /** 按发起窗格可拆方向现算的选项列表（1–3 项；空集的窗格按钮不渲染，宿主防御不 open） */
  options: SplitPickerOption[]
}

/** data 推送载荷（主进程 → 子窗：show 的数据部分，定位信息不下发） */
export interface SplitPickerDataPayload {
  options: SplitPickerOption[]
}

/**
 * pick 上报载荷（子窗 → 主进程转发回宿主 shell，双语义）：
 * - pick：点选选项（只回 key，语义对账在宿主侧按 show 时的 options 完成）；
 * - dismiss：Esc 纯关闭（extensionsPanel pick kind 'close' 同款先例）——与「选中即
 *   应用」分流，避免 Esc 被迫携带当前选项造成重复应用
 */
export type SplitPickerPickPayload = { kind: 'pick'; key: string } | { kind: 'dismiss' }

/** 主进程 → 宿主 shell 的 picked 转发载荷（与 pick 同构，主进程白名单校验后定向转发） */
export type SplitPickerPickedPayload = SplitPickerPickPayload

/**
 * 分栏布局选择器子窗通道（独立常量对象不并入 BROWSER_CHANNELS 本体——
 * shared/history.ts 先例）：
 * - show：宿主 shell → 主进程命令——开/更新面板（定位 + 数据；幂等）
 * - hide：宿主 shell → 主进程命令——收起面板（隐藏子窗不销毁，复用）
 * - pick：子窗 → 主进程命令——点选布局项 / Esc 关闭上报
 * - setMousePassthrough：子窗 → 主进程命令——阴影环带鼠标穿通切换（渲染端按光标
 *   是否在面板实域切换 setIgnoreMouseEvents，环带点击穿透回宿主页面；穿透点击使
 *   宿主窗夺焦 → 子窗 blur → 关闭，与「点别处关闭」语义闭环）
 * - data：主进程 → 子窗推送——渲染数据
 * - picked：主进程 → 宿主 shell 推送——pick 转发（按子窗 parent 归属定向，只达
 *   发起面板的宿主窗口）
 * - closed：主进程 → 宿主 shell 推送——blur 关闭通知（宿主据此收回开合态）
 */
export const SPLIT_PICKER_CHANNELS = {
  show: 'split-picker:show',
  hide: 'split-picker:hide',
  pick: 'split-picker:pick',
  setMousePassthrough: 'split-picker:set-mouse-passthrough',
  data: 'split-picker:data',
  picked: 'split-picker:picked',
  closed: 'split-picker:closed'
} as const
