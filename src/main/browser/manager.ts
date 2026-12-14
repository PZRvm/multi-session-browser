import { isUpdatePreparing, canCompleteUpdateRestore } from '../updatePreparation'
// 浏览器 Tab 管理器：主进程持有全部 WebContentsView；分区与会话 id 由创建方传入
// （registry 按一会话一分区注入 persist:sess-<id>，本模块不拼分区字符串）。
// 本模块不含任何 IPC（命令通道与状态推送由 ipc.ts 装配，见步骤 3）；
// 窗口引用一律经 getWindow(windowId) 现取、禁止缓存（macOS 关窗重建场景）。
// 阶段7—8 起模型按宿主窗口索引：Tab 归属宿主窗口（TabEntry.windowId），激活位与
// 布局缓存按窗口分槽；步骤 3 起独立窗口作用域可达（tear-off 迁移 + windows.ts 登记表，
// 本模块仍不感知窗口创建/销毁——级联经 registry 回调触达 destroyTabsInWindow）。
// 2026-12-11 起增会话内分栏窗格层：布局树按窗口存（单窗格 = 单叶特例，行为与旧模型
// 等价），叶 id = paneId；原「一窗一份」的激活位/内容矩形下沉为窗格维度
//（activeByPane/boundsByPane），窗口维度保留焦点窗格（focusedPaneByWindow，I3：窗口
// 激活 Tab = 焦点窗格激活 Tab）、容器矩形（containerByWindow）、悬挂与 HTML 全屏。
// 不变量 I1—I4 见 shared/splitLayout.ts 与分栏开发计划 Phase 2。

import { BrowserWindow, WebContentsView, session } from 'electron'
import { prepareStorePageSession, attachStorePageTarget } from '../extensions/store-page'
import type { Input, WebContents } from 'electron'
import {
  WINDOW_ID_MAIN,
  BROWSER_VIEW_CORNER_RADIUS,
  browserErrorCardPalette,
  pageErrorReasonKey,
  type BrowserErrorCardPalette,
  type BrowserSnapshot,
  type BrowserTabState,
  type FoundInPageResult,
  type PanesBoundsPayload,
  type SetBoundsPayload
} from '../../shared/browser'
import { matchBrowserShortcut, type BrowserShortcutId } from '../../shared/browserShortcuts'
import { PAGE_TITLE_MAX } from '../../shared/sessions'
import { t } from '../i18n'
import type { VisitFact } from './history'
import { invalidateEngineTabUrl, notifyEngineTab } from '../extensions/dev-entry'
import { escapeHtml } from './html'
import { isOpenableUrl } from './url'
import { createDevToolsHost, type DevToolsHost } from './devtools'
import { createBottomRoundedContainer, type BottomRoundedContainer } from './roundedBottomContainer'
import {
  adjacentPane,
  allowedSplitDirections,
  cloneTree,
  isValidSplitTreeShape,
  leavesInOrder,
  presetTree,
  removePane as removePaneFromTree,
  setRatio as setRatioInTree,
  splitPane,
  type DropZone,
  type SplitDirection,
  type SplitNode,
  type SplitPreset
} from '../../shared/splitLayout'
import { applyNativeBottomCornersList } from './nativeBottomCorners'

const BLANK_URL = 'about:blank'
export { BLANK_URL }

// Chromium 网络层 net::ERR_ABORTED 的错误码（did-fail-load 的 errorCode）：停止加载/
// 被新导航替换。Electron 39 对该失败的 code 字段是空串、描述不进 reject message，
// 只能按此数值判定（2026-09-20 修复轮实测：用户终端 -3 失败的 code 为 ''）
const NET_ERR_ABORTED = -3
/** 悬挂（确认框等弹层）时的收起矩形 */
const HIDDEN_RECT: SetBoundsPayload = { x: 0, y: 0, width: 0, height: 0 }
/**
 * 弹层收起态的应用矩形（非录制窗，F'）：1×1 而非 0×0——录制中的 view 经历零尺寸→
 * 恢复会触发合成层不跟随新 bounds（破版，见 setBounds 注），1×1 避开零尺寸路径；
 * 悬挂信号仍以 renderer 的 0×0 上报表达（判定语义不变）
 */
const COLLAPSE_RECT: SetBoundsPayload = { x: 0, y: 0, width: 1, height: 1 }
/** 空会话快照的占位布局树（单空叶，paneId ''）：布局树缺失（零 Tab 空态）时快照兜底 */
const EMPTY_LAYOUT: SplitNode = { type: 'pane', paneId: '' }

/** 页面侧快捷键匹配：Input 适配 shared 单源匹配函数（规则见 shared/browserShortcuts） */
function matchShortcut(input: Input): BrowserShortcutId | null {
  if (input.type !== 'keyDown') return null
  return matchBrowserShortcut({
    key: input.key,
    ctrl: input.control,
    meta: input.meta,
    shift: input.shift,
    alt: input.alt
  })
}

interface TabEntry {
  id: string
  view: WebContentsView
  /** 底角裁切容器：懒创建（clipHostOf）——挂载前不建，恢复会话批量建 Tab 不再产生闲置视图 */
  clipHost: BottomRoundedContainer | null
  /** 该 Tab 的 view 当前挂入的宿主窗口（WINDOW_ID_MAIN；独立窗口 id 步骤 3 tear-off 起可达） */
  windowId: string
  /** 该 Tab 归属的窗格 id（2026-12-11 分栏；I1：标签恒属一个窗格，窗格至少一 Tab） */
  paneId: string
  url: string
  title: string
  faviconUrl: string | null
  loading: boolean
  /**
   * 最近一次主 frame 加载失败（2026-10-20 交互修复专项瞬态）：did-fail-load 置位、
   * did-start-loading 清位、did-stop-loading 据此注入错误卡（Electron 无内建错误页，
   * 失败落 chrome-error 空白页，不自绘即与加载中不可区分的白屏）。仅主进程内存态，
   * 不进快照不落盘
   */
  loadError: { code: number; description: string; url: string } | null
  /** 该 Tab 的 DevTools 开关态；快照 devtoolsOpen 取焦点窗格激活 Tab 的此字段 */
  devtoolsOpen: boolean
  devtoolsHost: DevToolsHost | null
}

export type SnapshotListener = (snapshot: BrowserSnapshot) => void

/** windowId = 请求来源页面所在宿主窗口：独立窗口的地址栏聚焦须发往该窗口而非主窗口 */
export type FocusAddressListener = (windowId: string) => void

/**
 * 页面聚焦态 Cmd/Ctrl+F 的查找栏唤起请求（键位 find，见 shared/browserShortcuts）：
 * manager 吞键后上抛，ipc 按来源窗口定向推 find-request 给 shell renderer 开栏
 * （focus-address 同构）
 */
export type FindRequestListener = (windowId: string) => void

/**
 * found-in-page 计数事件（页内查找引擎回执）：windowId = 发生查找的 Tab 归属宿主
 * 窗口，ipc 据此定向推 find-result；result 载荷见 shared/browser 的 FoundInPageResult
 */
export type FindResultListener = (windowId: string, result: FoundInPageResult) => void

/**
 * 页面侧导航事实监听（地址栏历史补全的采集面）。manager 只上抛事实不碰持久化，
 * registry 订阅后转发 history.recordVisit；kind 语义（visit 计数 / title、favicon
 * 元数据补写）与时序背景见 browser/history.ts 头注释
 */
export type VisitListener = (fact: VisitFact) => void

// windowId 参数缺省 'main'：ipc 层经 sender 作用域解析后显式传入（主窗口来源 →
// 'main'，独立窗口来源 → 其窗口 id）；缺省值仅兼容 registry 内部 main 作用域调用点
// 与 persistence 恢复路径
export interface TabManager {
  /**
   * 新建 Tab 归属指定窗口并立即激活（挂入该窗 contentView、应用该窗当前 bounds）；
   * 空url 加载 about:blank。paneId 缺省 = 窗口焦点窗格（无布局则先建单叶窗格）；
   * 显式传入时须为该窗口布局树中的窗格，否则回退焦点窗格
   */
  newTab: (url?: string, windowId?: string, paneId?: string) => BrowserSnapshot
  /**
   * 用户语义新建 Tab（renderer ⌘T / Tab 栏 +、页面聚焦态快捷键、会话首 Tab 与零恢复
   * 集兜底，PRD 3.8.2 2026-09-17 修订）：主页设置非空时加载主页，留空与 newTab() 同为
   * 空白页；归属窗口与激活语义同 newTab。恢复径逐条 newTab(url) 与 window.open 的
   * newTab(openUrl) 不经此口——恢复地址与页面指定地址优先于主页
   */
  newUserTab: (windowId?: string, paneId?: string) => BrowserSnapshot
  /**
   * 关闭 Tab；"最后留一"仅主窗口作用域（Chrome 式保底 Tab，现行为不变）；独立窗口
   * 作用域最后一个 Tab 允许关闭——关毕该作用域空快照经 emitChange 分发，关窗由
   * registry 快照监听收口（manager 不直接关窗）；id 不存在或异窗托管时 no-op；
   * 均返回该窗口作用域快照。窗格因此变空时窗格从布局树移除（唯一窗格保留），
   * 焦点转移见 removePaneIfEmpty
   */
  closeTab: (id: string, windowId?: string) => BrowserSnapshot
  /** 切换指定窗口的激活 Tab；旧 view 脱离 contentView 但不销毁（页面状态保留）；Tab 点击即焦点窗格转移 */
  switchTab: (id: string, windowId?: string) => BrowserSnapshot
  /**
   * 同窗格 Tab 重排（栏内拖拽排序，2026-09-18；2026-12-11 收窄到窗格）：ids 须为该
   * 窗格全部 Tab id 的无重复全序（纯重排不增删）——集合不符/含未知或越权 id/有重复
   * 整单拒绝抛中文错误（对齐 sessions reorder 整单拒绝口径），通过即 applyTabOrder
   * 全序覆盖并 emitChange；视图挂摘与激活位零触碰（激活 Tab 重排后仍激活）
   */
  reorderTabs: (paneId: string, ids: string[], windowId?: string) => BrowserSnapshot
  /** 设置该窗口布局矩形（容器 + 窗格矩形列表，窗口内容坐标系 DIP），逐窗格作用于激活 view */
  setBounds: (payload: PanesBoundsPayload, windowId?: string) => void
  /**
   * 仅更新容器矩形缓存（registry 的 'main' 矩形广播对非激活 manager 的透传通道，
   * 2026-12-11 分栏）：零容器置悬挂态、非零解除并写容器缓存；不触碰窗格矩形缓存
   * 与最近上报容器，无 view 应用动作
   */
  setContainerOnly: (rect: SetBoundsPayload, windowId?: string) => void
  /** 切换该窗口焦点窗格的激活 Tab 的原生受管 DevTools；无激活 Tab 时 no-op；返回该窗口作用域快照 */
  toggleDevTools: (windowId?: string) => BrowserSnapshot
  /** 关闭该窗口焦点窗格激活 Tab 的 DevTools；未开或无激活 Tab 时 no-op；返回该窗口作用域快照 */
  closeDevTools: (windowId?: string) => BrowserSnapshot
  /** 该窗口焦点窗格激活 Tab 的 webContents；无激活 Tab 或已销毁时返回 null（导航类命令的唯一取用口） */
  getActiveWebContents: (windowId?: string) => WebContents | null
  /** 窗口（重）建后重挂该窗口全部窗格的激活 view；macOS 关窗重开由 index.ts 调用 */
  attachToWindow: (windowId?: string) => void
  /** 会话切换时摘除该窗口全部窗格视图，保留实例。 */
  detachFromWindow: (windowId?: string) => void
  /**
   * 窗口销毁级联（windows.ts 的 closed 回调经 registry 触达）：销毁该窗口作用域全部
   * Tab 的 webContents 并清该窗口窗格/焦点/布局/悬挂/全屏槽位；仅对已销毁窗口调用，
   * 不做 view 摘除（contentView 随窗口回收，销毁后的窗口不可再触碰）
   */
  destroyTabsInWindow: (windowId: string) => void
  /**
   * WebContentsView 页面首帧前兜底底色随主题（2026-09-25）：遍历本 manager 全部 Tab
   * 的视图（含未挂载/悬挂态——防切换激活时以旧色兜底首帧）逐个 setBackgroundColor。
   * 对 webContents 已销毁的视图调用安全无副作用；只设合成器底色，不触碰页面渲染。
   */
  applyFallbackBackground: (color: string) => void
  /** 切换焦点窗格（I3）：布局树中不存在的窗格 no-op；全屏期间不生效 */
  focusPane: (windowId: string, paneId: string) => BrowserSnapshot
  /**
   * 应用分栏预设布局（2026-12-11）：见分栏计划 R4。2026-12-12 规则收窄：预设只在
   * 单窗格可用——该窗口叶数 > 1 时 no-op 返回快照。全屏期间不生效
   */
  applySplitPreset: (windowId: string, preset: SplitPreset) => BrowserSnapshot
  /**
   * 已分栏窗格按方向拆分（2026-12-12 规则收窄，窗格分栏按钮径）：direction 须为
   * allowedSplitDirections 的允许项（根叶两向皆可；horizontal 分叉子只能 'vertical'、
   * vertical 分叉子只能 'horizontal'；深度 ≥2 或叶满 4 无允许项）——不允许即 no-op
   * 返回快照。拆分落 zone：horizontal → 'right'、vertical → 'bottom'；新窗格各开一个
   * 新标签页，焦点收口回拆分前的焦点窗格（newUserTab 的 activate 会把焦点切到新窗格，
   * 创建完成后恢复）。全屏期间不生效；窗格不在树中 no-op
   */
  splitPaneAt: (windowId: string, paneId: string, direction: SplitDirection) => BrowserSnapshot
  /** 分界线比例（主进程钳制 0.25–0.75 后写树）；全屏期间不生效 */
  setSplitRatio: (windowId: string, nodeId: string, ratio: number) => BrowserSnapshot
  /**
   * tab 右键菜单三项 enabled 语义（2026-12-14 交互调整，呈现单源）：锚点不存在
   * 返回 null。语义见实现注
   */
  tabMenuState: (
    windowId: string,
    tabId: string
  ) => { closeCurrent: boolean; closeAll: boolean; closeRight: boolean } | null
  /** 关闭锚点标签所在窗格全部标签（右键菜单执行面）：守卫与拆除序见实现注 */
  closePaneTabs: (windowId: string, tabId: string) => BrowserSnapshot
  /** 关闭窗格创建序中锚点右侧全部标签（右键菜单执行面）：锚点保留 */
  closeTabsToRight: (windowId: string, tabId: string) => BrowserSnapshot
  /**
   * 各窗格内容矩形只读快照（分栏 B8 拖拽落点命中的主进程布局事实源，registry 转发
   * 给拖拽控制器依赖注入）：返回值按窗口内容坐标系（DIP，与 renderer CSS px 同值）。
   * 口径——悬挂窗返回空集（确认框等弹层收起态无可见内容可命中）；HTML 全屏窗返回
   * 单叶整窗（全屏 Tab 所在窗格的 fullWindowRect，与实际挂入的唯一视图一致）；正常
   * 窗逐叶给出窗格矩形缓存（缺省回退容器矩形——与 paneRect 的视图兜底口径一致），
   * 零尺寸窗格（收起态）不列入。只读不触发任何视图动作
   */
  getPaneRects: (windowId: string) => Array<{ paneId: string; rect: SetBoundsPayload }>
  /**
   * 恢复落盘分栏布局（B9 分栏随恢复集落盘，persistence.applyRestore 主窗作用域消费）：
   * 形状校验（isValidSplitTreeShape——叶 ≤ 上限、paneId 非空且全树唯一、节点结构合法）
   * 不过返回 false 并中文告警、零槽位改动（调用方走现状单窗格路径）；通过则深拷贝
   * 落盘树（剥叶上 activeTabId 只留契约字段）写入该窗口布局槽，焦点窗格钳制到树内
   *（无效回退首叶），逐叶初始化激活槽位（null = 待首个标签建立），并把 paneSeq/forkSeq
   * 推进到落盘 pane-N/fork-N 形态 id 的最大编号之后（恢复后新分配不复用落盘编号）。
   * 落盘 paneId 由外部给定、不走分配器（与 realizePaneIds 的分叉点）；HTML 全屏/
   * 悬挂槽位不受影响；不主动 emitChange——恢复链随后的逐条 newTab 各自收口快照。
   * 声明为可选成员的原因：SessionBrowserRegistry（registry.ts）extends 本基面且其
   * 返回对象逐项枚举成员，必选成员会强制该文件扩列（B9 不触碰 registry.ts）；
   * createTabManager 产出的实例恒提供实现，消费方（persistence）经 ?. 调用即可
   */
  restoreLayout?: (windowId: string, layout: SplitNode, focusedPaneId: string | null) => boolean
  /**
   * 注销本 manager：此后 newTab 一律 no-op。注册表销毁会话时于关闭 webContents 前
   * 调用——销毁等待期内垂死页面仍可能经 window.open 触发 newTab，若放行会在同分区
   * 复生 webContents（清除后数据覆写回盘 + 泄漏），dispose 后一切创建路径封死
   */
  dispose: () => void
  /** 该窗口作用域的全量快照 */
  getSnapshot: (windowId?: string) => BrowserSnapshot
  /** 订阅快照变化（每持有 Tab 的窗口各一份，见 emitChange），返回退订函数 */
  onSnapshotChanged: (cb: SnapshotListener) => () => void
  /** 订阅 focus-address 请求（页面侧 Cmd/Ctrl+L、页面侧快捷键新建空 Tab；回调带来源窗口 id），返回退订函数 */
  onFocusAddressRequest: (cb: FocusAddressListener) => () => void
  /** 订阅 find 请求（页面侧 Cmd/Ctrl+F 唤起 shell 查找栏；回调带来源窗口 id），返回退订函数 */
  onFindRequest: (cb: FindRequestListener) => () => void
  /** 订阅 found-in-page 计数事件（回调带 Tab 归属窗口 id 与结果载荷），返回退订函数 */
  onFindResult: (cb: FindResultListener) => () => void
}

/**
 * tear-off 迁移原语（registry 建窗后调用）。独立成扩展面而不并入 TabManager 基面：
 * 基面是 registry 对 ipc 暴露的命令兼容面，registry 的 tear-off 命令是「读会话名 +
 * 建窗 + 迁移」的异步编排（签名/返回类型均不同），同名混入基面会让两种语义纠缠
 */
export type TearOffTabManager = TabManager & {
  /**
   * 把 sourceWindowId 作用域的 Tab 迁往 targetWindowId 窗口：摘 view 保活（webContents
   * 不销毁、页面状态原样）并改写归属；源窗口激活位按 closeTab 邻位规则补位（可至
   * 0 Tab，合法空态），目标窗口激活位置为该 Tab；view 不在此挂入目标窗口——建窗
   * ready-to-show 后由 attachToWindow 重挂（windows.ts 回调链，防白屏）；双侧作用域
   * 快照各分发一次；id 不存在或不属 source 作用域时 no-op 返回源作用域快照
   *（跨作用域越权已由 ipc 层守卫拦截，此处防御性兜底）
   */
  tearOffTab: (id: string, sourceWindowId: string, targetWindowId: string) => BrowserSnapshot
  /**
   * 把 Tab 从 sourceWindowId 作用域并入既有 targetWindowId 窗口（阶段 9 拖拽
   * 'moved-window' 裁决的迁移原语；阶段 10 增按位插入；分栏 B8 增目标窗格定向）。
   * 与 tearOffTab 同构（摘 view 保活 + 归属改写 + 源窗邻位补位），收尾差异：目标窗
   * 已就绪，走 activate 收尾——摘目标窗旧激活 view 并即时挂入新 view。不复用
   * tearOffTab：它对目标窗只置激活位不挂 view（新建窗的防白屏时序），对已就绪窗口
   * 会造成新旧激活 view 双挂叠加。
   * targetPaneId（分栏 B8，可缺省）：给定且为该窗口布局树中的叶 → 迁入该窗格，
   * insertIndex 按**该窗格自身**标签序列计（0 = 最左，窗格标签数 = 末位之后；负 → 0、
   * 超上界 → 末位钳制），其余窗格的标签相对序不受扰动（I2 按窗格子序成立）；
   * 未给定或窗格已不存在 → 现行为（目标窗焦点窗格，insertIndex 按窗作用域 Tab 序列计）
   */
  moveTabToWindow: (
    id: string,
    sourceWindowId: string,
    targetWindowId: string,
    insertIndex?: number,
    targetPaneId?: string
  ) => BrowserSnapshot
  /**
   * 拆分迁移原语（分栏 B8 拖拽 'split' 裁决）：在 targetWindowId 的 targetPaneId 叶
   * 位置按 zone（left/right/top/bottom）拆出新窗格，被拖 Tab 迁入新窗格并激活（焦点
   * 随 activate 落到新窗格）。源窗格变空的两种结果（分栏计划 R4）：源窗格仍为该窗口
   * 唯一窗格 → newUserTab 补一个新标签页；否则 removePaneIfEmpty 移除。满 4 叶由
   * 调用方先判定（拖拽控制器按 getPaneRects 长度预判退化移入）；zone=center、窗格
   * 不在树中、Tab 失效等前置不符时 no-op 返回源作用域快照。全屏期间布局命令不生效
   * （分栏计划「视图挂摘」节）——抛中文错误由调用方回退移入。newPaneId 可选覆盖
   * （测试注入用；缺省走分配器，会话存活期间不复用）
   */
  splitTabToPane: (
    id: string,
    sourceWindowId: string,
    targetWindowId: string,
    targetPaneId: string,
    zone: DropZone,
    newPaneId?: string
  ) => BrowserSnapshot
  /** 本独立窗全部 Tab 按序追加到主窗，保留激活页；批量完成后才发快照。 */
  mergeAllTabsToMain: (sourceWindowId: string) => void
  /**
   * 订阅页面侧导航事实（历史采集面，kind 语义见 history.ts 的 VisitFact），返回退订
   * 函数。挂在 TearOffTabManager 扩展面而非 TabManager 基面：基面是 registry 对 ipc
   * 暴露的作用域命令兼容面，采集订阅是具体 manager 的能力（registry 持
   * TearOffTabManager 实例，ensureManager 接线 history.recordVisit）
   */
  onVisit: (cb: VisitListener) => () => void
  /**
   * 该窗口是否处于 HTML 全屏态（槽位现读）。registry 切会话编排用：旧会话持有槽位
   * 即窗口 OS 全屏源于 HTML 全屏（非用户自主全屏），摘 view 前主动退出窗口全屏态
   * 消除「窗口钉在全屏 + 新会话壳层全显」的矛盾（review 20260918125417 中 1）
   */
  hasHtmlFullscreen: (windowId?: string) => boolean
}

export function createTabManager(
  getWindow: (windowId: string) => BrowserWindow | null,
  opts: {
    sessionId: string
    partition: string
    initialBounds?: SetBoundsPayload
    /** 当前主页（空串 = 未设置）现取：registry 注入 settings 域同步缓存——newTab 为同步函数，主页须经内存缓存同步可取 */
    getHomepageUrl: () => string
    /** WebContentsView 兜底底色现取（chrome surface 族随亮暗，单源 shared/browser.ts）：registry 注入外观快照派生——newTab 同步函数同上不容 await */
    getFallbackBackground: () => string
    /** 当前解析主题（'light' | 'dark'）现取：registry 注入外观快照——错误卡配色派生（现取口径同上） */
    getResolvedTheme: () => 'light' | 'dark'
    /** 原生浮动 DevTools 可在后台会话发起操作；新 Tab 不得挂到其他会话的前台窗口。 */
    isWindowActive?: (windowId: string) => boolean
    /** DevTools 链接新建并激活 Tab 后通知 registry，沿现有生命周期处理录制等订阅。 */
    onDevToolsTabOpened?: (tabId: string, windowId: string) => void
    /**
     * 录制中锚定窗现取（录屏线 F''，可缺省）：该窗的弹层收起用「整尺寸移出屏幕」
     * 替代 1×1——被录 view 的合成输出尺寸不变（弹层期间捕获画面不出现缩小损坏段）；
     * 非录制窗维持 1×1（既有弹层行为，页面近乎不可见但布局稳定）
     */
    getRecordingWindowId?: () => string | null
  }
): TearOffTabManager {
  // Map 迭代序即创建序（窗格内标签序沿用创建序；快照按窗格阅读序分组输出）
  const tabs = new Map<string, TabEntry>()
  let seq = 0
  // —— 窗格层槽位（2026-12-11 分栏）——
  // 每窗口布局树（叶 = 窗格；单窗格 = 单叶特例，行为与旧「一窗一份」模型等价）。
  // presetTree 产出的空槽位叶 paneId 为 ''，由 realizePaneIds 分配真实窗格
  const layoutByWindow = new Map<string, SplitNode>()
  // 每窗口焦点窗格（I3：窗口激活 Tab = 焦点窗格激活 Tab）
  const focusedPaneByWindow = new Map<string, string | null>()
  // 每窗格激活表：paneId → 该窗格激活 Tab id（null = 窗格无激活位）。同一 manager 的
  // Tab 分布于多个宿主窗口（tear-off 起），窗格 id 会话内唯一，槽位互不挤占
  const activeByPane = new Map<string, string | null>()
  // 每窗格内容矩形缓存（分栏 set-bounds 的 panes 列表逐窗格写入；缺省回退容器矩形）
  const boundsByPane = new Map<string, SetBoundsPayload>()
  // 每窗口容器矩形（窗格矩形坐标系基准；初值取创建方传入的 initialBounds——registry
  // 的全局 bounds 缓存语义即主窗口内容区矩形，只垫 'main' 槽位）
  const containerByWindow = new Map<string, SetBoundsPayload>()
  if (opts.initialBounds) containerByWindow.set(WINDOW_ID_MAIN, opts.initialBounds)
  // 容器矩形最近一次随完整窗格列表上报的值（attachToWindow 对比折算窗格缓存矩形，
  // 防窗口在其他会话存活期被拉伸后切回首帧错位；见 attachToWindow）
  const lastReportedContainerByWindow = new Map<string, SetBoundsPayload>()
  // 窗格/分叉 id 分配序号：会话存活期间不复用（B9 落盘恢复时从最大编号后继续）
  let paneSeq = 0
  let forkSeq = 0
  // 悬挂态按窗口分槽（取舍：单份标志在多窗口下会"A 窗收起连坐 B 窗"——收起信号源自
  // 该窗口 renderer 的零矩形上报，作用域本就按窗口，分槽才是语义自洽；每 manager 窗口
  // 数个位数，无成本代价）：悬挂期间挂入该窗口的 view 一律按 HIDDEN_RECT 收起，布局
  // 缓存保留最后有效值，该窗口的非零矩形上报即解除悬挂并恢复
  const suspendedByWindow = new Set<string>()
  // HTML 全屏态按窗口分槽（视频全屏按钮等 Fullscreen API 路径）：windowId → 触发全屏
  // 的 Tab id。Chromium 全屏获批后 Electron 只把宿主窗口置为 OS 全屏，不动 view
  // bounds（壳层也不隐藏）——接管与恢复均在本模块收口：全屏期间视图矩形一律
  // 整窗矩形、setBounds 上报只应用不写缓存（防整窗矩形污染布局缓存，退出后恢复进
  // 入全屏前的最后正常布局）。值记 Tab id 是为关闭/迁移持有 Tab 时精准释放槽位
  //（wc 销毁不保证补发 leave-html-full-screen）
  const htmlFullscreenByWindow = new Map<string, string>()
  // 注销标志（注册表销毁会话前置位）：封死 newTab 创建路径，防垂死页面复生 webContents
  let disposed = false
  const listeners = new Set<SnapshotListener>()
  const focusListeners = new Set<FocusAddressListener>()
  const findRequestListeners = new Set<FindRequestListener>()
  const findResultListeners = new Set<FindResultListener>()
  const visitListeners = new Set<VisitListener>()

  /** focus-address 请求点：manager 不碰 IPC，ipc.ts 订阅后按来源窗口定向转发 */
  function requestFocusAddress(windowId: string): void {
    for (const cb of focusListeners) cb(windowId)
  }

  /** find 请求点（页面侧 Cmd/Ctrl+F）：同 focus-address，ipc.ts 订阅后定向转发 */
  function requestFindBar(windowId: string): void {
    for (const cb of findRequestListeners) cb(windowId)
  }

  /**
   * 历史采集点：只携带事件自身确定的信息（did-navigate 时 TabEntry 的 title/favicon
   * 还是上一页旧值，不可上抛）——visit 事件 url 取刚落地的导航地址，title/favicon
   * 事件 url 取 Tab 当前地址、只带本事件新值。manager 不碰持久化，registry 订阅转发
   */
  function emitVisit(
    kind: VisitFact['kind'],
    tab: TabEntry,
    overrides: { url?: string; title?: string; faviconUrl?: string | null } = {}
  ): void {
    if (visitListeners.size === 0) return
    const fact: VisitFact = {
      kind,
      url: overrides.url ?? tab.url,
      title: overrides.title ?? '',
      faviconUrl: overrides.faviconUrl ?? null
    }
    for (const cb of visitListeners) cb(fact)
  }

  /** 该窗口托管的 Tab id 列表（创建序）："最后留一"作用域判定与邻位补位共用 */
  function scopedTabIds(windowId: string): string[] {
    const ids: string[] = []
    for (const tab of tabs.values()) {
      if (tab.windowId === windowId) ids.push(tab.id)
    }
    return ids
  }

  /** 持有 Tab 的宿主窗口集合（按 Tab 归属聚合）：作用域快照分发的目标全集 */
  function hostedWindowIds(): Set<string> {
    const ids = new Set<string>()
    for (const tab of tabs.values()) ids.add(tab.windowId)
    return ids
  }

  // —— 窗格层原语（2026-12-11 分栏）——

  /** 分配窗格 id：会话存活期间不复用（pane-<自增>） */
  function allocatePaneId(): string {
    paneSeq += 1
    return `pane-${paneSeq}`
  }

  /** 分配分叉 id：会话存活期间不复用（fork-<自增>） */
  function allocateNodeId(): string {
    forkSeq += 1
    return `fork-${forkSeq}`
  }

  /** 该窗口布局树（缺省惰性建单叶窗格：首个 Tab 创建前的空态合法） */
  function ensureLayout(windowId: string): SplitNode {
    let layout = layoutByWindow.get(windowId)
    if (!layout) {
      const paneId = allocatePaneId()
      layout = { type: 'pane', paneId }
      layoutByWindow.set(windowId, layout)
      focusedPaneByWindow.set(windowId, paneId)
      activeByPane.set(paneId, null)
    }
    return layout
  }

  /** 该窗口焦点窗格（未显式聚焦或焦点叶已被移除时回退阅读序首叶） */
  function focusedPaneIdOf(windowId: string): string | null {
    const layout = layoutByWindow.get(windowId)
    if (!layout) return null
    const focused = focusedPaneByWindow.get(windowId) ?? null
    const leaves = leavesInOrder(layout)
    if (focused !== null && leaves.some((leaf) => leaf.paneId === focused)) {
      return focused
    }
    return leaves[0]?.paneId ?? null
  }

  /** presetTree 产出的空槽位叶（paneId ''）换成真实窗格 id，并初始化激活槽位 */
  function realizePaneIds(tree: SplitNode): SplitNode {
    if (tree.type === 'pane') {
      if (tree.paneId === '') {
        const paneId = allocatePaneId()
        activeByPane.set(paneId, null)
        return { type: 'pane', paneId }
      }
      activeByPane.set(tree.paneId, activeByPane.get(tree.paneId) ?? null)
      return tree
    }
    return {
      type: 'split',
      nodeId: tree.nodeId === '' ? allocateNodeId() : tree.nodeId,
      direction: tree.direction,
      ratio: tree.ratio,
      children: [realizePaneIds(tree.children[0]), realizePaneIds(tree.children[1])]
    }
  }

  /** 清理不再出现在任何窗口布局树中的窗格槽位（activeByPane/boundsByPane 孤儿条目） */
  function prunePaneSlots(): void {
    const live = new Set<string>()
    for (const tree of layoutByWindow.values()) {
      for (const leaf of leavesInOrder(tree)) live.add(leaf.paneId)
    }
    for (const paneId of [...activeByPane.keys()]) {
      if (!live.has(paneId)) activeByPane.delete(paneId)
    }
    for (const paneId of [...boundsByPane.keys()]) {
      if (!live.has(paneId)) boundsByPane.delete(paneId)
    }
  }

  /**
   * 序号推进（B9）：恢复落盘树后把 paneSeq/forkSeq 推进到树内 pane-N/fork-N 形态 id
   * 的最大编号之后——allocatePaneId/allocateNodeId 自增分配，推进即保证恢复后新建的
   * 窗格/分叉不复用落盘编号（同会话内 id 唯一的前提；分叉 id 撞号会让 setRatio 的
   * findForkPath 命中错分叉）。非 pane-N/fork-N 形态的落盘 id（如预设骨架的 p1/p2，
   * 不出自本分配器）不参与推进
   */
  function advanceSeqPastRestoredTree(tree: SplitNode): void {
    let maxPane = paneSeq
    let maxFork = forkSeq
    const walk = (node: SplitNode): void => {
      if (node.type === 'pane') {
        const m = /^pane-(\d+)$/.exec(node.paneId)
        if (m) {
          const n = Number(m[1])
          if (Number.isSafeInteger(n) && n > maxPane) maxPane = n
        }
        return
      }
      const m = /^fork-(\d+)$/.exec(node.nodeId)
      if (m) {
        const n = Number(m[1])
        if (Number.isSafeInteger(n) && n > maxFork) maxFork = n
      }
      walk(node.children[0])
      walk(node.children[1])
    }
    walk(tree)
    paneSeq = maxPane
    forkSeq = maxFork
  }

  /**
   * 恢复落盘分栏布局（B9，消费方 persistence.applyRestore；语义见 TabManager 接口注）：
   * 形状校验不过返回 false 零改动（调用方走现状单窗格路径）；通过则深拷贝写槽 +
   * 焦点钳制 + 逐叶激活槽位初始化 + 序号推进 + 旧树孤儿槽位清理（补载径空白占位
   * 窗格等）。落盘 paneId 外部给定，不走分配器
   */
  function restoreLayout(
    windowId: string,
    layout: SplitNode,
    focusedPaneId: string | null
  ): boolean {
    if (!isValidSplitTreeShape(layout)) {
      console.warn(
        `[browser] 会话 ${opts.sessionId} 恢复分栏布局被拒绝：形状校验未过（窗格数超限/窗格 id 非法或重复/节点结构非法），已按单窗格继续`
      )
      return false
    }
    // cloneTree 复验形状（前已过校验不抛）并深拷贝：与调用方入参隔离，剥叶上
    // activeTabId 等附加字段只留契约结构
    const tree = cloneTree(layout)
    const leaves = leavesInOrder(tree)
    layoutByWindow.set(windowId, tree)
    // 焦点窗格钳制到树内，无效回退首叶
    focusedPaneByWindow.set(
      windowId,
      focusedPaneId !== null && leaves.some((leaf) => leaf.paneId === focusedPaneId)
        ? focusedPaneId
        : (leaves[0]?.paneId ?? null)
    )
    // 落盘不携带窗格级激活态，逐叶置空待首个标签建立
    for (const leaf of leaves) activeByPane.set(leaf.paneId, null)
    advanceSeqPastRestoredTree(tree)
    // 旧树被替换后的孤儿槽位清理（不触碰 HTML 全屏/悬挂等窗口级槽位）
    prunePaneSlots()
    return true
  }

  /**
   * 窗格内补位回退链（分栏审查低-4 单源）：迁移/关闭前取序（含本 Tab）并按
   * 「窗格内右邻 → 左邻 → 窗序右邻 → 窗序左邻」求补位 Tab id。closeTab /
   * moveTabToWindow / tearOffTab / splitTabToPane 四处同规则共用
   */
  function resolveNeighborId(windowId: string, paneId: string, id: string): string | null {
    const order = scopedTabIds(windowId)
    const paneOrder = order.filter((tid) => tabs.get(tid)?.paneId === paneId)
    const indexInPane = paneOrder.indexOf(id)
    const windowIndex = order.indexOf(id)
    return (
      paneOrder[indexInPane + 1] ??
      (indexInPane > 0 ? paneOrder[indexInPane - 1] : null) ??
      order[windowIndex + 1] ??
      (windowIndex > 0 ? order[windowIndex - 1] : null) ??
      null
    )
  }

  /** 迁移 Tab 的目标窗格：焦点窗格优先；窗口尚无布局则建单叶 */
  function targetPaneFor(windowId: string): string {
    const layout = ensureLayout(windowId)
    return focusedPaneIdOf(windowId) ?? leavesInOrder(layout)[0].paneId
  }

  /**
   * 插件引擎「当前页」对齐（2026-12-11 分栏）：多窗格并存时 selectTab 以最后挂入者
   * 为准会漂移，挂摘/焦点变化后显式对齐到焦点窗格激活 Tab（未装插件 no-op）。
   *
   * 同时是窗格结构变化的统一收尾点（预设切换 / 拆分 / 关闭窗格 / 全屏重挂 / 会话
   * 重挂都在此收口），故在此触发合成层底角聚合——否则「逐窗格开新页」这类多步
   * 结构变化结束后无人重算蒙版，后挂入的窗格（如四宫格下排）会保持直角
   * （2026-12-12 可见窗实测暴露）。聚合不依赖焦点标签是否存在，放在早退之前
   */
  function alignEngineToFocused(windowId: string): void {
    applyNativeCornersFor(windowId)
    const paneId = focusedPaneIdOf(windowId)
    const activeId = paneId !== null ? (activeByPane.get(paneId) ?? null) : null
    const tab = activeId !== null ? tabs.get(activeId) : undefined
    if (!tab || tab.view.webContents.isDestroyed()) return
    notifyEngineTab(opts.partition, tab.view.webContents, getWindow(windowId) ?? undefined)
  }

  /**
   * 窗格内已无 Tab 时把窗格从布局树移除（关掉窗格最后一个标签的路径；唯一窗格保留
   * ——主窗 0-Tab 与独立窗空态都建立在单空窗格上），焦点按相邻规则转移
   */
  function removePaneIfEmpty(paneId: string, windowId: string): void {
    const layout = layoutByWindow.get(windowId)
    if (!layout) return
    const leaves = leavesInOrder(layout)
    if (!leaves.some((leaf) => leaf.paneId === paneId)) return
    const stillHasTabs = [...tabs.values()].some(
      (tab) => tab.paneId === paneId && tab.windowId === windowId
    )
    if (stillHasTabs) return
    if (leaves.length <= 1) return
    const adjacent = adjacentPane(layout, paneId)
    const nextTree = removePaneFromTree(layout, paneId).tree
    layoutByWindow.set(windowId, nextTree)
    if (focusedPaneByWindow.get(windowId) === paneId) {
      focusedPaneByWindow.set(windowId, adjacent ?? leavesInOrder(nextTree)[0]?.paneId ?? null)
    }
    activeByPane.delete(paneId)
    boundsByPane.delete(paneId)
    prunePaneSlots()
  }

  /** 上次每窗快照（结构共享，第二轮渲染性能项）：内容完全未变时沿用旧对象引用——
   * renderer zustand 按引用比较，引用稳定才能让 memo 化的行组件与 selector 订阅
   * 真正跳过重渲染（Toolbar/TabStrip 收窄的前置） */
  const lastSnapshots = new Map<string, BrowserSnapshot>()
  /** 快照布局树的叶补 activeTabId 副本缓存：键 = 布局树引用 + 各窗格激活位摘要，内容不变引用不变（结构共享前置） */
  const enrichedLayoutCache = new Map<
    string,
    { layout: SplitNode; key: string; enriched: SplitNode }
  >()

  function enrichedLayout(windowId: string): SplitNode {
    const layout = layoutByWindow.get(windowId) ?? EMPTY_LAYOUT
    const parts: string[] = []
    for (const leaf of leavesInOrder(layout)) {
      parts.push(`${leaf.paneId}:${activeByPane.get(leaf.paneId) ?? ''}`)
    }
    const key = parts.join('|')
    const cached = enrichedLayoutCache.get(windowId)
    if (cached && cached.layout === layout && cached.key === key) return cached.enriched
    const enriched = enrichNode(layout)
    enrichedLayoutCache.set(windowId, { layout, key, enriched })
    return enriched
  }

  function enrichNode(node: SplitNode): SplitNode {
    if (node.type === 'pane') {
      const activeTabId = node.paneId === '' ? null : (activeByPane.get(node.paneId) ?? null)
      return { type: 'pane', paneId: node.paneId, activeTabId }
    }
    return {
      type: 'split',
      nodeId: node.nodeId,
      direction: node.direction,
      ratio: node.ratio,
      children: [enrichNode(node.children[0]), enrichNode(node.children[1])]
    }
  }

  function buildSnapshot(windowId: string): BrowserSnapshot {
    const prev = lastSnapshots.get(windowId)
    const prevById = new Map((prev?.tabs ?? []).map((tab) => [tab.id, tab]))
    // 快照 tabs 按窗格阅读序分组输出（I2：平铺序 = 阅读序拼接各窗格标签栏序，窗格内
    // 沿用创建序）；布局树缺失（零 Tab 空态）时退化为平铺
    const layout = layoutByWindow.get(windowId)
    const orderedPaneIds = layout ? leavesInOrder(layout).map((leaf) => leaf.paneId) : []
    const list: BrowserTabState[] = []
    for (const paneId of orderedPaneIds) {
      for (const tab of tabs.values()) {
        // 作用域过滤：只输出该窗口托管的 tabs（全会话 tabs 盲发各窗口即串台，计划 2.3 数据原则）
        if (tab.windowId !== windowId || tab.paneId !== paneId) continue
        if (tab.view.webContents.isDestroyed()) continue
        const blank = tab.url === BLANK_URL
        // 空白 Tab 标题经字典取词（common.blankTabTitle，构建快照时现取——语言切换后
        // 新建 Tab 即新语言；TabStrip 的兜底渲染消费同一键）
        const title = blank ? t('common.blankTabTitle') : tab.title
        const faviconUrl = blank ? null : tab.faviconUrl
        // canGoBack/canGoForward 构建快照时从 webContents 现读，不缓存
        const canGoBack = tab.view.webContents.navigationHistory.canGoBack()
        const canGoForward = tab.view.webContents.navigationHistory.canGoForward()
        const old = prevById.get(tab.id)
        if (
          old !== undefined &&
          old.paneId === tab.paneId &&
          old.url === tab.url &&
          old.title === title &&
          old.faviconUrl === faviconUrl &&
          old.loading === tab.loading &&
          old.canGoBack === canGoBack &&
          old.canGoForward === canGoForward
        ) {
          list.push(old)
        } else {
          list.push({
            id: tab.id,
            paneId: tab.paneId,
            url: tab.url,
            title,
            faviconUrl,
            loading: tab.loading,
            canGoBack,
            canGoForward
          })
        }
      }
    }
    // activeTabId = 焦点窗格的激活 Tab（I3）；devtoolsOpen 同源；htmlFullscreen 窗口级。
    // 快照 layout 用叶补 activeTabId 的缓存副本（渲染层每窗格标签栏/工具栏取数的唯一来源）
    const paneId = focusedPaneIdOf(windowId)
    const activeId = paneId !== null ? (activeByPane.get(paneId) ?? null) : null
    const active = activeId !== null ? tabs.get(activeId) : undefined
    const devtoolsOpen = active?.devtoolsOpen ?? false
    const htmlFullscreen = htmlFullscreenByWindow.has(windowId)
    const enriched = enrichedLayout(windowId)
    // 内容全等（Tab 引用逐一相同 + 标量字段全等）时沿用旧快照对象，引用即相等语义
    if (
      prev !== undefined &&
      prev.sessionId === opts.sessionId &&
      prev.activeTabId === activeId &&
      prev.devtoolsOpen === devtoolsOpen &&
      prev.htmlFullscreen === htmlFullscreen &&
      prev.focusedPaneId === paneId &&
      prev.layout === enriched &&
      prev.tabs.length === list.length &&
      prev.tabs.every((item, index) => item === list[index])
    ) {
      return prev
    }
    // sessionId 由创建方（registry）注入：快照归属会话，registry/renderer 据此丢弃过期快照
    const snapshot: BrowserSnapshot = {
      windowId,
      sessionId: opts.sessionId,
      tabs: list,
      activeTabId: activeId,
      devtoolsOpen,
      layout: enriched,
      focusedPaneId: paneId,
      htmlFullscreen
    }
    lastSnapshots.set(windowId, snapshot)
    return snapshot
  }

  function emitChange(): void {
    // 快照按窗口作用域分发：持有 Tab 的窗口 + 曾持有而今已空的窗口（布局槽仍在——
    // tear-off 移出/独立窗口关最后 Tab 后 0-Tab 是合法可达态，源窗口 renderer 需收到
    // 清空事实、registry 据空快照收口关窗；槽位在窗口销毁级联 destroyTabsInWindow 清除）
    const windowIds = new Set<string>([...hostedWindowIds(), ...layoutByWindow.keys()])
    for (const windowId of windowIds) {
      const snapshot = buildSnapshot(windowId)
      for (const cb of listeners) cb(snapshot)
    }
  }

  /** 该窗口内容区的整窗矩形（HTML 全屏态的覆盖矩形）：窗口引用现取不缓存，窗口缺失回退零矩形 */
  function fullWindowRect(windowId: string): SetBoundsPayload {
    const win = getWindow(windowId)
    if (!win) return HIDDEN_RECT
    const [width, height] = win.getContentSize()
    return { x: 0, y: 0, width, height }
  }

  /**
   * 该 Tab 所属窗格当前应有的矩形（挂入 view 与逐窗格应用共用）：窗口悬挂收起优先
   *（弹层必须可见），其次窗格矩形缓存，再次容器矩形（窗格上报未到达时的兜底），
   * 均无则零矩形。HTML 全屏不走本函数——全屏 Tab 由收口点显式应用整窗矩形
   */
  function paneRect(tab: TabEntry): SetBoundsPayload {
    if (suspendedByWindow.has(tab.windowId)) return collapseRectFor(tab.windowId)
    return boundsByPane.get(tab.paneId) ?? containerByWindow.get(tab.windowId) ?? HIDDEN_RECT
  }

  /** 该窗口当前应有的视图圆角：HTML 全屏槽位存在时归零（画布扩满整窗），否则面板半径 */
  function radiusFor(windowId: string): number {
    return htmlFullscreenByWindow.has(windowId) ? 0 : BROWSER_VIEW_CORNER_RADIUS
  }

  /** 对指定 Tab 的 view 应用矩形（destroyed 防御；DevTools 停靠面与页面 clipHost 两路同构） */
  function applyTabRect(tab: TabEntry, rect: SetBoundsPayload): void {
    if (!tabs.has(tab.id) || tab.view.webContents.isDestroyed()) return
    const radius = radiusFor(tab.windowId)
    if (tab.devtoolsHost) {
      tab.devtoolsHost.setRadius(radius)
      tab.devtoolsHost.setBounds(rect)
    } else {
      const clip = tab.clipHost
      // 容器尚未创建（Tab 从未挂载）时跳过：attachView 挂入时会按 paneRect 重设
      if (!clip) return
      clip.setLayout(rect, radius)
      clip.setChildBounds(tab.view, { x: 0, y: 0, width: rect.width, height: rect.height })
    }
  }

  /** 按布局树逐窗格把各窗格激活 view 应用到 paneRect 现值（窗格矩形缓存的统一应用收口） */
  function applyWindowLayout(windowId: string): void {
    const layout = layoutByWindow.get(windowId)
    if (!layout) return
    for (const leaf of leavesInOrder(layout)) {
      const activeId = activeByPane.get(leaf.paneId) ?? null
      const tab = activeId !== null ? tabs.get(activeId) : undefined
      if (!tab) continue
      applyTabRect(tab, paneRect(tab))
    }
    applyNativeCornersFor(windowId)
  }

  /**
   * macOS 合成层底角裁切的唯一写入点（2026-12-12 验收修复）：按窗口聚合**当前挂入**
   * 的全部窗格容器矩形，一次写入多矩形蒙版。分栏后同窗口有多个 BottomRoundedContainer
   * 同时挂入，旧实现各自调桥会互相覆盖（蒙版状态按窗口存一份，后到者清掉先到者），
   * 四宫格下只剩最后一个窗格有圆弧——聚合后每个窗格的左下/右下两角都有 12px 弧线。
   * 调用时机：窗格矩形应用后（applyWindowLayout / attachToWindow / detachFromWindow /
   * 全屏进出）；空集等价清除蒙版（全部摘下或全屏归零）。非 darwin 由桥入口自行 no-op
   */
  function applyNativeCornersFor(windowId: string): void {
    if (process.platform !== 'darwin') return
    const win = getWindow(windowId)
    if (!win || win.isDestroyed()) return
    const layout = layoutByWindow.get(windowId)
    if (!layout) return
    const fullscreenTabId = htmlFullscreenByWindow.get(windowId)
    const rects: Array<{ x: number; y: number; width: number; height: number; radius: number }> = []
    for (const leaf of leavesInOrder(layout)) {
      const activeId = activeByPane.get(leaf.paneId) ?? null
      const tab = activeId !== null ? tabs.get(activeId) : undefined
      // 只计入当前挂入本窗口的容器：摘下保活的窗格（切会话/全屏期间）不参与裁切；
      // 带停靠 DevTools 的 Tab 视图在 devtoolsHost 内，同样经其 clipHost 挂入
      if (!tab || tab.view.webContents.isDestroyed()) continue
      const clip = tab.clipHost
      if (!clip || !clip.isAttachedTo(win)) continue
      const { rect, radius } = clip.getLayout()
      // 全屏槽位存在时半径归零（画布扩满整窗，同 radiusFor 口径）
      const appliedRadius = fullscreenTabId !== undefined ? 0 : radius
      if (rect.width <= 0 || rect.height <= 0) continue
      rects.push({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        radius: appliedRadius
      })
    }
    applyNativeBottomCornersList(win, rects)
  }

  /**
   * 该窗口视图矩形的收口应用点（HTML 全屏进出、亮暗切换、弹层收起等的统一出口）：
   * 全屏槽位存在时只对全屏 Tab 应用整窗矩形（其余视图已摘下保活）；否则逐窗格应用
   */
  function applyRectToActive(windowId: string): void {
    const fullscreenTabId = htmlFullscreenByWindow.get(windowId)
    if (fullscreenTabId !== undefined) {
      const fullscreenTab = tabs.get(fullscreenTabId)
      if (fullscreenTab) applyTabRect(fullscreenTab, fullWindowRect(windowId))
      applyNativeCornersFor(windowId)
      return
    }
    applyWindowLayout(windowId)
  }

  /**
   * 释放该 Tab 持有的 HTML 全屏槽位并恢复布局（关闭/ tear-off /跨窗迁移持有 Tab 的
   * 收口）：wc 销毁不保证补发 leave-html-full-screen，槽位残留会让窗口卡在全屏布局
   * （整窗矩形盖壳层）。须在改写 tab.windowId 前调用——槽位按归属窗口查
   */
  function releaseFullscreenSlot(tab: TabEntry): void {
    if (htmlFullscreenByWindow.get(tab.windowId) !== tab.id) return
    htmlFullscreenByWindow.delete(tab.windowId)
    applyRectToActive(tab.windowId)
  }

  /**
   * clipHost 惰性访问（issue 2026-12-10 可维护性项 3）：首次访问创建底角裁切容器——
   * 原 createTab 即建两 View 的写法在恢复会话批量建 Tab 时产生大量仅挂载一个的闲置
   * 视图；未挂载 Tab 的 setLayout 跳过（attachView 挂入时会按 paneRect 重设，状态
   * 无损）。
   */
  function clipHostOf(tab: TabEntry): BottomRoundedContainer {
    if (!tab.clipHost) tab.clipHost = createBottomRoundedContainer()
    return tab.clipHost
  }

  /** 挂摘一律解析 Tab 归属窗口：挂入窗口与 tab.windowId 恒同窗（步骤 3 tear-off 改写归属后重挂） */
  function attachView(tab: TabEntry): void {
    const win = getWindow(tab.windowId)
    if (!win) return
    if (!opts.isWindowActive || opts.isWindowActive(tab.windowId)) {
      // 矩形解析：本 Tab 持有 HTML 全屏槽位 → 整窗矩形；否则按窗格解析（悬挂收起/
      // 窗格缓存/容器兜底——非全屏 Tab 在全屏窗口内挂入走窗格矩形，摘挂收口见
      // enter/leave-html-full-screen）
      const rect =
        htmlFullscreenByWindow.get(tab.windowId) === tab.id
          ? fullWindowRect(tab.windowId)
          : paneRect(tab)
      const radius = radiusFor(tab.windowId)
      const clip = clipHostOf(tab)
      if (tab.devtoolsHost) {
        tab.devtoolsHost.attach(win, rect, clip)
        tab.devtoolsHost.setRadius(radius)
      } else {
        clip.attachTo(win)
        clip.addChild(tab.view)
        clip.setLayout(rect, radius)
        clip.setChildBounds(tab.view, {
          x: 0,
          y: 0,
          width: rect.width,
          height: rect.height
        })
      }
    }
    // 插件引擎 tab 注册（幂等）：已挂载分区的内容脚本注入与 popup tab 语义前置；
    // 未装插件（无引擎）时 no-op，零开销
    notifyEngineTab(opts.partition, tab.view.webContents, win)
  }

  function detachView(tab: TabEntry): void {
    if (tab.devtoolsHost) {
      // R3（issue 2026-11-16）：绑定目标切走时先挂起浮动窗——旧调试页继续显示会被
      // 误当成当前页；切回原目标经 attachView → attach → layout 自动恢复显示
      tab.devtoolsHost.suspend()
      tab.devtoolsHost.detach()
      return
    }
    tab.clipHost?.detach()
  }

  /**
   * 激活指定窗格内的 Tab（窗格维度，2026-12-11 分栏）：旧 Tab 的页面 view 脱离但保持
   * 存活，新 Tab 的页面 view 挂入（挂入窗口 = 该 Tab 归属窗口，调用方保证二者一致）。
   * 原生 DevTools 由对应页面 webContents 固定绑定；兼容宿主与页面组合视图一起挂摘，
   * 浮动调试窗保留原目标。摘除前对旧 Tab 停止页内查找并清高亮——「切 Tab 即清旧 Tab
   * 高亮」的源头保证，renderer 关栏无需依赖先发 find-stop 的推送时序（会话切换走
   * registry 的 detachActiveView，同款清理在其内承担）。
   * Tab 点击即焦点转移（I3 兜底）：activate 必然把焦点窗格落到目标 Tab 所在窗格——
   * 显式 focus-pane 命令之外的一切激活路径（新建/切换/迁移/补位）都经此保持窗口激活
   * Tab = 焦点窗格激活 Tab 的不变量
   */
  function activate(id: string, windowId: string): void {
    const next = tabs.get(id)
    if (!next || next.windowId !== windowId) return
    const paneId = next.paneId
    const prevId = activeByPane.get(paneId) ?? null
    const prev = prevId !== null ? tabs.get(prevId) : undefined
    if (prev && prev.id !== id) {
      if (!prev.view.webContents.isDestroyed()) {
        prev.view.webContents.stopFindInPage('clearSelection')
      }
      detachView(prev)
    }
    activeByPane.set(paneId, id)
    focusedPaneByWindow.set(windowId, paneId)
    attachView(next)
  }

  /** 用户语义新标签页（PRD 3.8.2 修订）：主页非空加载主页、留空与 newTab() 同为空白；
   *  分流语义见 TabManager.newUserTab 注释 */
  /**
   * 构建错误卡注入 HTML（2026-10-20 交互修复专项）：Chrome 错误页同构的裸排版块，
   * 视觉契约见 DESIGN.md「页面加载失败卡」。插值一律 escapeHtml——URL 与错误描述
   * 是页面可控输入；重试 = location.reload()（Chromium 对主 frame 失败的 reload
   * 语义即重试原导航，验收以 CDP 实证）
   */
  function buildErrorCardHtml(args: {
    palette: BrowserErrorCardPalette
    heading: string
    retryLabel: string
    url: string
    code: string
    codeNum: string
  }): string {
    const { palette, heading, retryLabel, url, code, codeNum } = args
    return [
      '<style>',
      'html, body { margin: 0; padding: 0; }',
      `body { background: ${palette.bg}; color: ${palette.ink}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Helvetica Neue', Arial, sans-serif; -webkit-font-smoothing: antialiased; }`,
      `::selection { background: ${palette.selectVeil}; }`,
      '.msb-error-wrap { min-height: 100vh; display: flex; justify-content: center; }',
      '.msb-error { max-width: 560px; box-sizing: border-box; padding: 15vh 32px 48px; }',
      '.msb-error-icon { display: block; margin: 0 0 24px; }',
      `.msb-error h1 { margin: 0 0 12px; font-size: 21px; line-height: 1.45; font-weight: 600; color: ${palette.ink}; }`,
      `.msb-error-url { margin: 0; font-size: 13px; line-height: 1.6; color: ${palette.inkDim}; word-break: break-all; user-select: text; cursor: text; }`,
      `.msb-error-code { margin: 16px 0 0; font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; font-size: 12px; line-height: 1.6; color: ${palette.inkDim}; user-select: text; cursor: text; }`,
      `.msb-error button { margin-top: 28px; height: 34px; padding: 0 20px; border-radius: 8px; border: 1px solid ${palette.line}; background: transparent; color: ${palette.ink}; font-size: 13px; font-weight: 500; font-family: inherit; cursor: pointer; }`,
      `.msb-error button:hover { background: ${palette.hoverVeil}; }`,
      `.msb-error button:active { background: ${palette.activeVeil}; }`,
      `.msb-error button:focus-visible { outline: 2px solid ${palette.inkDim}; outline-offset: 2px; }`,
      '</style>',
      '<div class="msb-error-wrap"><div class="msb-error">',
      `<svg class="msb-error-icon" width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true"><circle cx="28" cy="28" r="25" stroke="${palette.inkDim}" stroke-width="2.5"/><line x1="28" y1="16" x2="28" y2="31" stroke="${palette.inkDim}" stroke-width="3" stroke-linecap="round"/><circle cx="28" cy="39.5" r="2" fill="${palette.inkDim}"/></svg>`,
      `<h1>${escapeHtml(heading)}</h1>`,
      `<p class="msb-error-url">${escapeHtml(url)}</p>`,
      `<p class="msb-error-code">${escapeHtml(code)} · ${escapeHtml(codeNum)}</p>`,
      `<button type="button" onclick="location.reload()">${escapeHtml(retryLabel)}</button>`,
      '</div></div>'
    ].join('')
  }

  /**
   * 注入页面加载失败错误卡（2026-10-20 交互修复专项）：did-stop-loading 且失败置位
   * 时调用——此刻页面已停在 chrome-error 空白页，写入自绘 DOM 即不再白屏。注入
   * 表达式前置 chrome-error 位置自守卫（审查中-1）：「派发后、执行前」用户已发起新
   * 导航且新页已提交的极窄交错下，防止陈旧注入覆盖新提交页面的 body——判定不满足
   * 即空操作，语义零损失。注入失败（view 销毁等竞态）中文告警静默降级，不劣化于
   * 现状白屏
   */
  function injectErrorCard(tab: TabEntry): void {
    const loadError = tab.loadError
    if (!loadError) return
    const wc = tab.view.webContents
    if (wc.isDestroyed()) return
    const reasonKey = pageErrorReasonKey(loadError.code, loadError.description)
    const html = buildErrorCardHtml({
      palette: browserErrorCardPalette(opts.getResolvedTheme()),
      heading: reasonKey
        ? t(`browser.pageError.reasons.${reasonKey}`)
        : t('browser.pageError.title'),
      retryLabel: t('browser.pageError.retry'),
      url: loadError.url,
      code: loadError.description || 'ERR_UNKNOWN',
      codeNum: String(loadError.code)
    })
    void wc
      .executeJavaScript(
        `if (location.href.startsWith('chrome-error://')) document.body.innerHTML = ${JSON.stringify(html)};`
      )
      .catch((injectError: unknown) => {
        console.warn('[browser] 错误卡注入失败:', injectError)
      })
  }

  function newUserTab(windowId: string = WINDOW_ID_MAIN, paneId?: string): BrowserSnapshot {
    return newTab(opts.getHomepageUrl() || undefined, windowId, paneId)
  }

  function newTab(
    url?: string,
    windowId: string = WINDOW_ID_MAIN,
    paneId?: string
  ): BrowserSnapshot {
    if (isUpdatePreparing() && !canCompleteUpdateRestore()) return buildSnapshot(windowId)
    // 已注销（注册表销毁会话）：拒绝一切创建，防垂死页面 window.open 复生 webContents
    if (disposed) return buildSnapshot(windowId)
    // 目标窗格解析（分栏）：显式 paneId 须为该窗口树中的叶，否则回退焦点窗格
    //（缺省建单叶窗格）；新建 Tab 落焦点窗格末位（Map 迭代序即窗格内创建序）
    const layout = ensureLayout(windowId)
    const leaves = leavesInOrder(layout)
    const targetPaneId =
      paneId !== undefined && leaves.some((leaf) => leaf.paneId === paneId)
        ? paneId
        : (focusedPaneIdOf(windowId) ?? leaves[0].paneId)
    seq += 1
    const id = `tab-${seq}`
    prepareStorePageSession(session.fromPartition(opts.partition))
    const view = new WebContentsView({
      // 只设分区，不设 preload/nodeIntegration/contextIsolation（网页内容不可信）
      webPreferences: { partition: opts.partition }
    })
    // 页面加载前兜底底色（= --content 单源 shared/browser.ts），防透明闪烁
    view.setBackgroundColor(opts.getFallbackBackground())
    // 子视图自身保持直角，仅由 BottomRoundedContainer 裁切底部两角
    try {
      view.setBorderRadius(0)
    } catch {
      // 忽略
    }
    const target = url ?? BLANK_URL
    const tab: TabEntry = {
      id,
      view,
      clipHost: null,
      windowId,
      paneId: targetPaneId,
      url: target,
      title: '',
      faviconUrl: null,
      loading: false,
      loadError: null,
      devtoolsOpen: false,
      devtoolsHost: null
    }
    tabs.set(id, tab)
    const wc = view.webContents
    attachStorePageTarget(wc, () => getWindow(tab.windowId))
    trackPageFocus(id, wc)

    // 插件引擎 tabDetails 缓存失效：导航后 tabs.query 的 URL 才正确（Cookie-Editor
    // 等依赖当前页 URL 的插件 popup 依赖此点；缓存首建后 lib 永不更新，必须主动失效）
    wc.on('will-navigate', (event) => {
      if (isUpdatePreparing()) event.preventDefault()
    })
    wc.on('will-redirect', (event) => {
      if (isUpdatePreparing()) event.preventDefault()
    })
    wc.on('did-navigate', () => invalidateEngineTabUrl(opts.partition, wc))
    wc.on('did-navigate-in-page', () => invalidateEngineTabUrl(opts.partition, wc))
    // 任一加载/导航事件后重算快照并触发回调（含 canGoBack/canGoForward 现读）
    wc.on('did-start-loading', () => {
      // 新导航开启即清失败态：错误卡随后续结果重新裁决（重试成功自然清除）
      tab.loadError = null
      tab.loading = true
      emitChange()
    })
    wc.on('did-stop-loading', () => {
      tab.loading = false
      // 失败置位时注入错误卡（2026-10-20 交互修复专项）：此刻页面已停在 chrome-error
      // 空白页，写入自绘 DOM 即不再白屏
      if (tab.loadError) injectErrorCard(tab)
      emitChange()
    })
    wc.on('did-navigate', (_event, navigatedUrl) => {
      tab.url = navigatedUrl
      emitVisit('visit', tab)
      emitChange()
    })
    wc.on('did-navigate-in-page', (_event, navigatedUrl, isMainFrame) => {
      // 子框架的页内导航不改主 frame 地址
      if (!isMainFrame) return
      tab.url = navigatedUrl
      emitVisit('visit', tab)
      emitChange()
    })
    wc.on('page-title-updated', (_event, title) => {
      tab.title = title.length > PAGE_TITLE_MAX ? title.slice(0, PAGE_TITLE_MAX) : title
      emitVisit('title', tab, { title: tab.title })
      emitChange()
    })
    wc.on('page-favicon-updated', (_event, icons) => {
      // icons 是图标 URL 数组，取最后一个；无图标置 null
      tab.faviconUrl = icons.length > 0 ? icons[icons.length - 1] : null
      emitVisit('favicon', tab, { faviconUrl: tab.faviconUrl })
      emitChange()
    })
    // 主 frame 失败导航的统一日志（单点）：覆盖地址栏/恢复/克隆等 loadURL 路径与页内
    // 链点击路径（loadURL 的 reject 本就由此事件驱动，原 url.ts logLoadFailure 已退役，
    // Electron C++ 对同一失败还有一条固定警告、已由 main/warnings.ts 接管吞掉）。
    // ERR_ABORTED（停止加载/被新导航替换）属正常静默；失败呈现走自绘错误卡（见下）
    wc.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === NET_ERR_ABORTED) return
      console.warn(`[browser] 加载失败 ${validatedURL}: ${errorDescription} (${errorCode})`)
      // 失败态置位（2026-10-20 交互修复专项）：did-stop-loading 时据此注入错误卡，
      // 如实呈现可读原因 + 原码；Electron 无 Chromium 内建错误页资源（失败落
      // chrome-error://chromewebdata 空白页），不再依赖「内建错误页呈现」
      tab.loadError = {
        code: errorCode,
        description: errorDescription,
        url: validatedURL || tab.url
      }
    })
    // 页内查找计数回执：windowId 取 Tab 归属宿主窗口，ipc 层据此定向推送 find-result
    wc.on('found-in-page', (_event, result) => {
      for (const cb of findResultListeners) cb(tab.windowId, result)
    })
    // DevTools 经原生关闭钮等途径关闭时同步状态；本方主动关闭已先复位，守卫拦下重复处理。
    wc.on('devtools-closed', () => {
      if (!tab.devtoolsOpen) return
      closeTabDevTools(tab)
      emitChange()
    })
    // DevTools 的资源链接走专门事件，不经过页面 window.open。归属取来源 Tab 的
    // 当前窗口（可被转移），不取主窗口当前激活会话；后台会话只更新自己的 Tab 集。
    wc.on('devtools-open-url', (_event, openUrl) => {
      const win = getWindow(tab.windowId)
      if (
        disposed ||
        isUpdatePreparing() ||
        tabs.get(tab.id) !== tab ||
        wc.isDestroyed() ||
        !win ||
        win.isDestroyed() ||
        !isOpenableUrl(openUrl)
      ) {
        return
      }
      const snapshot = newTab(openUrl, tab.windowId, tab.paneId)
      if (snapshot.activeTabId) opts.onDevToolsTabOpened?.(snapshot.activeTabId, tab.windowId)
    })
    // 官方 DevTools 每次打开创建独立 webContents；在其聚焦时接管 F12 关闭语义。
    wc.on('devtools-opened', () => {
      const devtools = wc.devToolsWebContents
      if (!devtools) return
      devtools.on('before-input-event', (event, input) => {
        if (!tab.devtoolsOpen || matchShortcut(input) !== 'toggle-devtools') return
        event.preventDefault()
        closeTabDevTools(tab)
        emitChange()
      })
    })

    // HTML 全屏（视频全屏按钮等 Fullscreen API 路径）：Chromium 获批后 Electron 只把
    // 宿主窗口置为/退出 OS 全屏，view bounds 与 renderer 壳层均无人动——本模块按窗口
    // 槽位接管恢复（取舍见 htmlFullscreenByWindow 声明处），壳层显隐随快照字段下发
    wc.on('enter-html-full-screen', () => {
      // 防御：全屏请求需可见元素+用户手势，只有该窗格激活 Tab（挂入渲染中）可达此
      // 事件；非激活来源忽略，防槽位被错误置位扩整窗
      if (activeByPane.get(tab.paneId) !== tab.id) return
      htmlFullscreenByWindow.set(tab.windowId, tab.id)
      // 焦点给全屏标签所在的窗格（分栏计划「视图挂摘」节）：快照 activeTabId 随之
      // 对准全屏 Tab，退出后焦点恢复由该窗格既有激活位承接
      focusedPaneByWindow.set(tab.windowId, tab.paneId)
      // 其余窗格激活视图摘下保活（只挂全屏这一个视图，防多视图叠在整窗画布上方）
      const win = getWindow(tab.windowId)
      const layout = layoutByWindow.get(tab.windowId)
      if (win && layout) {
        for (const leaf of leavesInOrder(layout)) {
          const paneActiveId = activeByPane.get(leaf.paneId) ?? null
          const other = paneActiveId !== null ? tabs.get(paneActiveId) : undefined
          if (!other || other.id === tab.id) continue
          if (other.devtoolsHost || other.clipHost?.isAttachedTo(win)) detachView(other)
        }
      }
      // 立即扩整窗：不等 renderer 壳层隐藏后的锚点重报，防窗口全屏过渡期内容区外露
      applyRectToActive(tab.windowId)
      emitChange()
    })
    wc.on('leave-html-full-screen', () => {
      // 只清自己置位的槽位：全屏 Tab 被切走后窗口保持全屏布局（Chrome 切 Tab 不退
      // 全屏语义），其他 Tab 的进出事件不得误清
      if (htmlFullscreenByWindow.get(tab.windowId) !== tab.id) return
      htmlFullscreenByWindow.delete(tab.windowId)
      // 退出后重挂：进入时摘下的保活视图全部恢复（attachToWindow 的全窗格挂摘循环
      // 同时把全屏 Tab 的 view 收回窗格矩形——其 clipHost 仍挂入即按 paneRect 重排版）
      attachToWindow(tab.windowId)
      emitChange()
    })

    // 页面侧快捷键（Chrome 对齐最小集，键位表 shared/browserShortcuts 与 renderer shell 侧共用）：
    // 命中即吞掉按键防页面默认行为，未命中放行；close-devtools（ESC）仅该 Tab DevTools 已开时吞键。
    // 原自定义截图快捷键分支（getScreenshotShortcut + matchConfiguredShortcut 命中吞键并
    // 推送 CAPTURE_CHANNELS.request）已随 2026-10-29 截图快捷键退役删除。
    wc.on('before-input-event', (event, input) => {
      const action = matchShortcut(input)
      if (isUpdatePreparing() && action) {
        event.preventDefault()
        return
      }
      if (!action) return
      // 未开 DevTools 时 ESC 原样放行（不吞键，页面自留行为不受影响）
      if (action === 'close-devtools' && !tab.devtoolsOpen) return
      // HTML 全屏期间查找栏不可达（PRD 3.7.3，Chrome 对齐）：不吞键不唤起，按键留给页面
      if (action === 'find' && htmlFullscreenByWindow.has(tab.windowId)) return
      event.preventDefault()
      // 页面侧命令的作用域 = 触发页面所在 Tab 的宿主窗口（事件时现读 tab.windowId）
      switch (action) {
        case 'reload':
          wc.reload()
          break
        case 'new-tab':
          // 用户语义新建（主页非空加载主页，PRD 3.8.2 修订）：落发起页面所在窗格
          //（分栏计划「焦点与命令作用域」节），新建后随即请求聚焦地址栏（Chrome
          // Cmd+T 惯例）
          newUserTab(tab.windowId, tab.paneId)
          requestFocusAddress(tab.windowId)
          break
        case 'close-tab':
          // 最后留一由 closeTab 内部 no-op 承担
          closeTab(tab.id, tab.windowId)
          break
        case 'focus-address':
          requestFocusAddress(tab.windowId)
          break
        case 'find':
          // 页面聚焦态 Cmd/Ctrl+F：吞键后唤起该窗口 shell 查找栏（引擎在 find-start 命令，
          // 此处只做开栏请求；shell 聚焦态不经此路，renderer 本地直接开栏）
          requestFindBar(tab.windowId)
          break
        case 'toggle-devtools':
          // 页面聚焦态下该 Tab 即其宿主窗口的激活 Tab，开关作用于该窗口激活位
          toggleDevTools(tab.windowId)
          break
        case 'close-devtools':
          // 上方守卫已确保该 Tab 的 DevTools 处于开启态
          closeDevTools(tab.windowId)
          break
      }
    })

    // target=_blank / window.open 一律拒绝弹窗，转为本浏览器新 Tab（落触发页面所在的
    // 窗格——分栏计划「焦点与命令作用域」节；宿主窗口随 Tab 归属）；
    // URL 是页面可控输入，仅放行与地址栏一致的 scheme 白名单，其余（mailto: 等）拒绝且不建 Tab
    wc.setWindowOpenHandler(({ url: openUrl }) => {
      if (!isUpdatePreparing() && openUrl && isOpenableUrl(openUrl)) {
        newTab(openUrl, tab.windowId, tab.paneId)
      }
      return { action: 'deny' }
    })

    // 先激活（挂入 contentView、应用当前 bounds），再发起加载——保证首条快照已带 activeTabId
    activate(id, windowId)

    // 导航失败的呈现由本模块自绘错误卡承担（did-fail-load 置位 + did-stop-loading
    // 注入，2026-10-20 交互修复专项）：Electron 无 Chromium 内建错误页资源，失败落
    // chrome-error://chromewebdata 空白页（2026-10-20 探针实测），不自绘即白屏；
    // 失败日志由 did-fail-load 单点承担
    void wc.loadURL(target).catch(() => {})

    emitChange()
    return buildSnapshot(windowId)
  }

  function closeTab(id: string, windowId: string = WINDOW_ID_MAIN): BrowserSnapshot {
    const target = tabs.get(id)
    // id 不存在或不属该窗口托管时 no-op
    if (!target || target.windowId !== windowId) {
      return buildSnapshot(windowId)
    }
    // 作用域内 id 序列（创建序）：最后留一判定与邻位补位均以该窗口托管为准。
    // 最后留一仅主窗口作用域（Chrome 式保底 Tab，现行为不变）；独立窗口最后一个
    // Tab 允许关闭——关毕该作用域空快照经 emitChange 分发，registry 快照监听收口
    // 关窗（manager 不直接关窗）
    const windowOrder = scopedTabIds(windowId)
    if (windowId === WINDOW_ID_MAIN && windowOrder.length <= 1) {
      return buildSnapshot(windowId)
    }
    // 关闭前取序与补位链经 resolveNeighborId 单源（窗格内右邻→左邻→窗序右邻→
    // 窗序左邻；落点随 activate 的焦点转移到邻位所在窗格）
    const nextId = resolveNeighborId(windowId, target.paneId, id)
    tabs.delete(id)
    // 持有 HTML 全屏槽位时先释放（wc 销毁不保证补发 leave 事件，理由见 releaseFullscreenSlot）
    releaseFullscreenSlot(target)
    detachView(target)
    // 原生受管 DevTools 与页面 webContents 同生命周期，关闭后再销毁页面。
    closeTabDevTools(target)
    const activeId = activeByPane.get(target.paneId) ?? null
    if (activeId === id) {
      // 关闭激活 Tab：独立窗口关最后 Tab 时 nextId 为 null → 该窗口清空
      //（槽位保留至销毁级联）
      activeByPane.set(target.paneId, null)
      if (nextId !== null) activate(nextId, windowId)
    }
    // 销毁 = removeChildView + webContents.close()
    target.view.webContents.close()
    // 窗格因此变空时从布局树移除（唯一窗格保留），焦点按相邻规则转移
    removePaneIfEmpty(target.paneId, windowId)
    emitChange()
    return buildSnapshot(windowId)
  }

  function tearOffTab(id: string, sourceWindowId: string, targetWindowId: string): BrowserSnapshot {
    const target = tabs.get(id)
    // 校验 Tab 属发起作用域（跨作用域越权命令防御性 no-op——存在性守卫在 ipc 层）
    if (!target || target.windowId !== sourceWindowId) {
      return buildSnapshot(sourceWindowId)
    }
    // 迁移前源侧取序与补位链经 resolveNeighborId 单源（与 closeTab 同规则）；
    // 摘 view 保活（webContents 不销毁，页面滚动/输入/登录态/DevTools 原样）；重挂由
    // 建窗 ready-to-show 后的 attachToWindow 完成（windows.ts 回调链，防白屏）
    const sourcePaneId = target.paneId
    const nextId = resolveNeighborId(sourceWindowId, sourcePaneId, id)
    releaseFullscreenSlot(target)
    detachView(target)
    target.windowId = targetWindowId
    // 目标窗格 = 目标窗焦点窗格（缺省建单叶）；目标窗激活位置为该 Tab（只置位不挂
    // view，理由见上方 detachView 注释）
    target.paneId = targetPaneFor(targetWindowId)
    // 源窗格激活位补位：被移出的是源窗格激活 Tab 时按窗格内邻位规则（右邻优先，退
    // 左邻，再回退窗口序）；源窗格可至空（窗格移除/唯一窗格保留置空均属合法）
    const activeId = activeByPane.get(sourcePaneId) ?? null
    if (activeId === id) {
      activeByPane.set(sourcePaneId, null)
      if (nextId !== null) activate(nextId, sourceWindowId)
    }
    activeByPane.set(target.paneId, id)
    focusedPaneByWindow.set(targetWindowId, target.paneId)
    // 源侧收尾：源窗格因此变空时从布局树移除（唯一窗格保留）
    removePaneIfEmpty(sourcePaneId, sourceWindowId)
    emitChange()
    return buildSnapshot(sourceWindowId)
  }

  /**
   * 作用域内 Tab 重排的 Map 迭代序应用原语（moveTabToWindow 按位插入与 reorderTabs
   * 全序重排的单源）：tabs Map 对既有键直接 set 不移动位序，逐键 delete + set 使其
   * 落到 Map 末尾——按 orderedIds 顺序全部应用后，迭代序即 orderedIds。ids 内不存
   * 在的键跳过；作用域外的键不被触碰（其他窗口作用域的相对序不受扰动）
   */
  function applyTabOrder(orderedIds: string[]): void {
    for (const tabId of orderedIds) {
      const tab = tabs.get(tabId)
      if (!tab) continue
      tabs.delete(tabId)
      tabs.set(tabId, tab)
    }
  }

  function moveTabToWindow(
    id: string,
    sourceWindowId: string,
    targetWindowId: string,
    insertIndex?: number,
    targetPaneId?: string
  ): BrowserSnapshot {
    const target = tabs.get(id)
    // 校验 Tab 属发起作用域（跨作用域/会话越权的强校验在 registry，此处防御性 no-op）
    if (!target || target.windowId !== sourceWindowId) {
      return buildSnapshot(sourceWindowId)
    }
    // 迁移前源侧取序与补位链经 resolveNeighborId 单源（与 closeTab 同规则）；
    // 摘 view 保活（webContents 不销毁，页面滚动/输入/登录态/DevTools 原样）
    const sourcePaneId = target.paneId
    const nextId = resolveNeighborId(sourceWindowId, sourcePaneId, id)
    releaseFullscreenSlot(target)
    detachView(target)
    target.windowId = targetWindowId
    // 目标窗格（分栏 B8）：显式 paneId 须为该窗口树中的叶，否则回退目标窗焦点窗格
    //（缺省建单叶）——陈旧 hint 的窗格被移除时静默回退焦点窗格，迁移不因此失败
    const layout = ensureLayout(targetWindowId)
    const leaves = leavesInOrder(layout)
    const paneTargeted =
      targetPaneId !== undefined && leaves.some((leaf) => leaf.paneId === targetPaneId)
    target.paneId = paneTargeted ? targetPaneId : targetPaneFor(targetWindowId)
    // 源窗格激活位补位：被移出的是源窗格激活 Tab 时按窗格内邻位规则（右邻优先，退
    // 左邻，再回退窗口序）
    const activeId = activeByPane.get(sourcePaneId) ?? null
    if (activeId === id) {
      activeByPane.set(sourcePaneId, null)
      if (nextId !== null) activate(nextId, sourceWindowId)
    }
    // 按位插入（阶段 10；分栏 B8 增窗格定向口径）：窗格定向时 insertIndex 按**该窗格
    // 自身**标签序列计，其余窗格标签的相对序不受扰动（I2 按窗格子序成立）——被迁 Tab
    // 插到窗格第 at 个既有标签之前（at = 窗格标签数 → 最后一个窗格标签之后，窗格
    // 原空则追加窗作用域末尾）；非窗格定向沿用现行为（窗作用域序列计）
    const seq = scopedTabIds(targetWindowId).filter((tabId) => tabId !== id)
    if (paneTargeted) {
      const paneRest = seq.filter((tabId) => tabs.get(tabId)?.paneId === targetPaneId)
      const at =
        insertIndex === undefined
          ? paneRest.length
          : Math.min(Math.max(insertIndex, 0), paneRest.length)
      let ordered: string[]
      if (paneRest.length === 0) {
        ordered = [...seq, id]
      } else if (at >= paneRest.length) {
        const anchor = seq.indexOf(paneRest[paneRest.length - 1])
        ordered = [...seq.slice(0, anchor + 1), id, ...seq.slice(anchor + 1)]
      } else {
        const anchor = seq.indexOf(paneRest[at])
        ordered = [...seq.slice(0, anchor), id, ...seq.slice(anchor)]
      }
      applyTabOrder(ordered)
    } else {
      const insertAt =
        insertIndex === undefined ? seq.length : Math.min(Math.max(insertIndex, 0), seq.length)
      applyTabOrder([...seq.slice(0, insertAt), id, ...seq.slice(insertAt)])
    }
    // 目标窗已就绪，activate 收尾：摘目标窗格旧激活 view + 即时挂入新 view——只置激活位
    // 会与目标窗格旧激活 view 双挂叠加（tearOffTab 的只置位是新建窗的防白屏时序，不适用）
    activate(id, targetWindowId)
    // 源侧收尾：源窗格因此变空时从布局树移除（唯一窗格保留）
    removePaneIfEmpty(sourcePaneId, sourceWindowId)
    emitChange()
    return buildSnapshot(sourceWindowId)
  }

  /**
   * 拆分迁移原语（分栏 B8 拖拽 'split' 裁决，语义见 TearOffTabManager.splitTabToPane
   * 接口注）：树改写走 splitPane 纯函数（满 4 叶/center 落区由其抛错，调用方按契约
   * 预判退化移入），迁移与补位同 moveTabToWindow，源窗格两种空态在此收口
   */
  function splitTabToPane(
    id: string,
    sourceWindowId: string,
    targetWindowId: string,
    targetPaneId: string,
    zone: DropZone,
    newPaneId?: string
  ): BrowserSnapshot {
    const target = tabs.get(id)
    if (!target || target.windowId !== sourceWindowId) {
      return buildSnapshot(sourceWindowId)
    }
    const layout = layoutByWindow.get(targetWindowId)
    if (!layout) return buildSnapshot(sourceWindowId)
    if (!leavesInOrder(layout).some((leaf) => leaf.paneId === targetPaneId)) {
      // 目标窗格已被移除（拖拽期间布局漂移）：防御性 no-op，Tab 原位不丢
      return buildSnapshot(sourceWindowId)
    }
    // 全屏期间布局命令不生效（分栏计划「视图挂摘」节）：抛错由拖拽控制器回退移入
    if (htmlFullscreenByWindow.has(targetWindowId)) {
      throw new Error('全屏期间不拆分窗格')
    }
    // 迁移前判据快照：源窗在拆分前的叶数——同窗拆分先加叶，迁移后再数叶会把单窗格
    // 拆分误判成多窗格而移除源窗格，拆分形态不落地（分栏计划 R4「唯一窗格补新页」
    // 的判据以迁移前为准）
    const sourceLayoutBefore = layoutByWindow.get(sourceWindowId)
    const sourcePaneWasSoleLeaf =
      sourceLayoutBefore !== undefined && leavesInOrder(sourceLayoutBefore).length === 1
    const newPane = newPaneId ?? allocatePaneId()
    const nextTree = splitPane(layout, targetPaneId, zone, newPane, allocateNodeId())
    layoutByWindow.set(targetWindowId, nextTree)
    activeByPane.set(newPane, null)
    // 迁移前源侧取序与补位链经 resolveNeighborId 单源（与 moveTabToWindow 同规则）
    const sourcePaneId = target.paneId
    const nextId = resolveNeighborId(sourceWindowId, sourcePaneId, id)
    // 摘 view 保活（被拖 Tab 持有源窗 HTML 全屏槽位时一并释放，wc 不保证补发 leave）
    releaseFullscreenSlot(target)
    detachView(target)
    target.windowId = targetWindowId
    target.paneId = newPane
    // 源窗格激活位补位：被移出的是源窗格激活 Tab 时按窗格内邻位规则（右邻优先，退
    // 左邻，再回退窗口序）
    const activeId = activeByPane.get(sourcePaneId) ?? null
    if (activeId === id) {
      activeByPane.set(sourcePaneId, null)
      if (nextId !== null) activate(nextId, sourceWindowId)
    }
    // 被拖 Tab 迁入新窗格并激活（activate 把焦点窗格落到新窗格；新窗格视图即时挂入）
    activate(id, targetWindowId)
    // 源窗格两种空态（分栏计划 R4，判据见上方迁移前快照）：唯一窗格 → 保留并补一个
    // 新标签页（同窗单窗格拆分因此落地为两窗格形态）；否则变空即移除
    const sourcePaneHasTabs = [...tabs.values()].some(
      (tab) => tab.windowId === sourceWindowId && tab.paneId === sourcePaneId
    )
    if (sourcePaneWasSoleLeaf) {
      if (!sourcePaneHasTabs) newUserTab(sourceWindowId, sourcePaneId)
    } else {
      removePaneIfEmpty(sourcePaneId, sourceWindowId)
    }
    // 补页的 activate 会把焦点抢回源窗格（同窗拆分 + 补页路径）：拆分意图的焦点在被
    // 拖 Tab 的新窗格，收口回新窗格（跨窗路径幂等——activate 已设同一窗格）
    focusedPaneByWindow.set(targetWindowId, newPane)
    emitChange()
    return buildSnapshot(sourceWindowId)
  }

  function mergeAllTabsToMain(sourceWindowId: string): void {
    if (sourceWindowId === WINDOW_ID_MAIN) return
    const sourceIds = scopedTabIds(sourceWindowId)
    if (sourceIds.length === 0) return
    const mainIds = scopedTabIds(WINDOW_ID_MAIN)
    // 保留激活页：源窗焦点窗格的激活 Tab（无焦点位回退首个源 Tab）
    const sourceFocusedPane = focusedPaneIdOf(sourceWindowId)
    const activeId =
      (sourceFocusedPane !== null ? (activeByPane.get(sourceFocusedPane) ?? null) : null) ??
      sourceIds[0]
    // 迁移前记录源窗格集合：迁移后逐窗格收尾（清激活槽 + 变空窗格移除）
    const sourcePaneIds = [
      ...new Set(
        [...tabs.values()].filter((tab) => tab.windowId === sourceWindowId).map((t) => t.paneId)
      )
    ]
    // 所有归属先更新，随后只激活一次、通知一次，空窗关闭不会打断半途迁移。
    for (const id of sourceIds) {
      const tab = tabs.get(id)!
      releaseFullscreenSlot(tab)
      detachView(tab)
      tab.windowId = WINDOW_ID_MAIN
      // 迁移目标窗格 = 主窗焦点窗格末位（分栏计划「焦点与命令作用域」节）
      tab.paneId = targetPaneFor(WINDOW_ID_MAIN)
    }
    // 源窗格激活槽清空（被并走的 Tab 不再是该窗格激活位），变空的窗格从布局树移除
    //（唯一窗格保留——源窗 0-Tab 是合法可达态，registry 据空快照收口关窗）
    for (const paneId of sourcePaneIds) {
      activeByPane.set(paneId, null)
      removePaneIfEmpty(paneId, sourceWindowId)
    }
    applyTabOrder([...mainIds, ...sourceIds])
    activate(activeId, WINDOW_ID_MAIN)
    emitChange()
  }

  function destroyTabsInWindow(windowId: string): void {
    const doomed: TabEntry[] = []
    for (const tab of tabs.values()) {
      if (tab.windowId === windowId) doomed.push(tab)
    }
    // 槽位清理无条件执行（0 Tab 窗口也有窗格/布局/焦点/容器/悬挂/全屏残留）：遍历该
    // 窗口布局树叶删窗格槽位，窗口级槽位一并清。布局树删除后 emitChange 不再覆盖该窗
    //——窗口已销毁不需要快照（与旧模型删除激活/矩形槽位后不覆盖的语义一致）
    const layout = layoutByWindow.get(windowId)
    if (layout) {
      for (const leaf of leavesInOrder(layout)) {
        activeByPane.delete(leaf.paneId)
        boundsByPane.delete(leaf.paneId)
      }
    }
    layoutByWindow.delete(windowId)
    focusedPaneByWindow.delete(windowId)
    containerByWindow.delete(windowId)
    lastReportedContainerByWindow.delete(windowId)
    suspendedByWindow.delete(windowId)
    htmlFullscreenByWindow.delete(windowId)
    // 结构共享两缓存按窗清理（分栏审查低-6）：原级联漏删，残留键直到进程退出
    lastSnapshots.delete(windowId)
    enrichedLayoutCache.delete(windowId)
    if (doomed.length === 0) return
    for (const tab of doomed) {
      tabs.delete(tab.id)
      // 不做 view 摘除（窗口已销毁，contentView 随之回收，销毁后的窗口不可触碰）；
      // 原生受管 DevTools 随宿主 webContents 同生命周期，先关再补刀 webContents
      closeTabDevTools(tab)
      const wc = tab.view.webContents
      if (!wc.isDestroyed()) wc.close()
    }
    emitChange()
  }

  function switchTab(id: string, windowId: string = WINDOW_ID_MAIN): BrowserSnapshot {
    const target = tabs.get(id)
    // id 不存在、异窗托管或已是其窗格激活位均 no-op（窗格维度判定，非焦点窗格内切换
    // 不经此清空焦点）
    if (!target || target.windowId !== windowId || activeByPane.get(target.paneId) === id) {
      return buildSnapshot(windowId)
    }
    activate(id, windowId)
    emitChange()
    return buildSnapshot(windowId)
  }

  function reorderTabs(
    paneId: string,
    ids: string[],
    windowId: string = WINDOW_ID_MAIN
  ): BrowserSnapshot {
    // 整单校验（2026-12-11 收窄到窗格）：长度一致 + 无重复 + 每项均为该窗格本作用域
    // Tab（覆盖未知 id 与越权 id），三者成立则 ids 与现序集合必然一致；不匹配整单
    // 拒绝（renderer 回滚本地预览序）
    const current = scopedTabIds(windowId).filter((tid) => tabs.get(tid)?.paneId === paneId)
    const valid =
      ids.length === current.length &&
      new Set(ids).size === ids.length &&
      ids.every((id) => {
        const tab = tabs.get(id)
        return tab?.windowId === windowId && tab.paneId === paneId
      })
    if (!valid) throw new Error(t('errors.tabReorderInvalidOrder'))
    applyTabOrder(ids)
    emitChange()
    return buildSnapshot(windowId)
  }

  /**
   * 收起应用矩形（2026-10-10 破版二轮 F'/F''）：双因素实证——「录制进行中（合成器挂
   * 视频捕获轨道）」+「view 经历零尺寸→恢复」同时满足时，恢复后的合成层不跟随新
   * bounds（页面绘制停在 0,0 小块、盖住壳层，用户两轮报告"网页跑到左上角"；纯录制
   * 或纯弹层收起均不触发，真实键盘/鼠标交互可稳定复现）。据此：
   * - 非录制窗：应用 1×1（避开零尺寸路径；左上角 1 像素残点弹层期间不可感知）
   * - 录制中锚定窗（F''）：应用「整尺寸移出屏幕」——1×1 仍会让捕获轨道在弹层期间
   *   录到缩小画面（实测产物含损坏段），移出屏幕保持合成输出尺寸、捕获内容无损
   */
  function collapseRectFor(windowId: string): SetBoundsPayload {
    if (opts.getRecordingWindowId?.() === windowId) {
      const cached = containerByWindow.get(windowId)
      if (cached && cached.width > 0 && cached.height > 0) {
        return { x: -cached.width - 64, y: cached.y, width: cached.width, height: cached.height }
      }
    }
    return COLLAPSE_RECT
  }

  /**
   * 设置该窗口布局矩形（分栏载荷：容器 + 窗格矩形列表，窗口内容坐标系 DIP）：
   * - 零容器矩形是「收起信号」（确认框等弹层悬挂）：置该窗口悬挂态并逐窗格应用收起
   *   矩形，不污染窗格布局缓存；非零解除悬挂。
   * - 非零：panes 列表逐窗格写入矩形缓存——未列出或零矩形窗格删缓存（应用时回退
   *   HIDDEN_RECT 即收起）；container/lastReported 容器缓存同步更新。
   * - HTML 全屏期间的非零上报只应用不写缓存：壳层隐藏后锚点扩满窗口，整窗矩形若入
   *   缓存，退出全屏会恢复成整窗布局盖住壳层；缓存保留进入全屏前最后正常布局。
   * 应用统一走 applyWindowLayout 逐窗格收口（仅各窗格激活 view 生效，未激活 view 保持
   * 脱离状态，切回时由 activate 应用）
   */
  function setBounds(payload: PanesBoundsPayload, windowId: string = WINDOW_ID_MAIN): void {
    const container = payload.container
    if (container.width <= 0 || container.height <= 0) {
      // 分栏审查低-2：HTML 全屏期间窗格壳卸载上报零容器是瞬态（退出全屏恢复布局），
      // 不得置悬挂——悬挂态下全屏退出重挂走恢复布局路径会闪 1×1 空窗
      if (!htmlFullscreenByWindow.has(windowId)) suspendedByWindow.add(windowId)
      applyWindowLayout(windowId)
      return
    }
    suspendedByWindow.delete(windowId)
    // HTML 全屏槽位存在时只对全屏 Tab 应用整窗矩形，任何缓存都不写
    const fullscreenTabId = htmlFullscreenByWindow.get(windowId)
    if (fullscreenTabId !== undefined) {
      const fullscreenTab = tabs.get(fullscreenTabId)
      if (fullscreenTab) applyTabRect(fullscreenTab, fullWindowRect(windowId))
      return
    }
    const layout = ensureLayout(windowId)
    const reported = new Map(payload.panes.map((pane) => [pane.paneId, pane.rect]))
    for (const leaf of leavesInOrder(layout)) {
      const rect = reported.get(leaf.paneId)
      if (rect && rect.width > 0 && rect.height > 0) boundsByPane.set(leaf.paneId, rect)
      // 未列出/零矩形窗格写收起标记（契约：没列出的窗格按收起处理）——不删缓存项，
      // 防 paneRect 的容器兜底把应收起窗格按容器矩形整幅挂出
      else boundsByPane.set(leaf.paneId, HIDDEN_RECT)
    }
    containerByWindow.set(windowId, container)
    lastReportedContainerByWindow.set(windowId, container)
    applyWindowLayout(windowId)
  }

  /**
   * 仅更新容器矩形缓存（registry 的 'main' 矩形对非激活 manager 的透传通道，分栏下
   * 窗格矩形是会话私有布局不再广播）：零容器置悬挂态、非零解除并写容器缓存；
   * 不触碰窗格矩形缓存与最近上报容器（后者由完整 setBounds 上报维护）。
   * 非激活 manager 在主窗口无挂入 view（切会话已全摘），无需应用动作
   */
  function setContainerOnly(rect: SetBoundsPayload, windowId: string = WINDOW_ID_MAIN): void {
    if (rect.width <= 0 || rect.height <= 0) {
      suspendedByWindow.add(windowId)
      return
    }
    suspendedByWindow.delete(windowId)
    containerByWindow.set(windowId, rect)
  }

  /** 官方面板保留 Dock side 与设备工具栏；兼容宿主只处理原生视图布局。 */
  function openTabDevTools(tab: TabEntry): void {
    const wc = tab.view.webContents
    if (wc.isDestroyed()) return
    tab.devtoolsOpen = true
    const host = createDevToolsHost(tab.view, () => {
      if (!tab.devtoolsOpen) return
      closeTabDevTools(tab)
      emitChange()
    })
    tab.devtoolsHost = host
    const win = getWindow(tab.windowId)
    if (win && (!opts.isWindowActive || opts.isWindowActive(tab.windowId))) {
      host.attach(win, paneRect(tab), clipHostOf(tab))
      host.setRadius(radiusFor(tab.windowId))
    }
    host.open()
  }

  /** 关闭该 Tab 的原生受管 DevTools */
  function closeTabDevTools(tab: TabEntry): void {
    if (!tab.devtoolsOpen) return
    // 先复位标志再关，防 closeDevTools 同步触发 devtools-closed 事件造成重入
    tab.devtoolsOpen = false
    const host = tab.devtoolsHost
    tab.devtoolsHost = null
    const wc = tab.view.webContents
    if (host) {
      host.close()
      if (tabs.has(tab.id) && activeByPane.get(tab.paneId) === tab.id) {
        attachView(tab)
      }
    } else if (!wc.isDestroyed()) {
      wc.closeDevTools()
    }
  }

  /** 切换焦点窗格激活 Tab 的 DevTools：已开则关、未开则开；无激活 Tab 时 no-op 返回该窗口快照 */
  function toggleDevTools(windowId: string = WINDOW_ID_MAIN): BrowserSnapshot {
    const paneId = focusedPaneIdOf(windowId)
    const activeId = paneId !== null ? (activeByPane.get(paneId) ?? null) : null
    const tab = activeId !== null ? tabs.get(activeId) : undefined
    if (!tab) return buildSnapshot(windowId)
    if (tab.devtoolsOpen) closeTabDevTools(tab)
    else openTabDevTools(tab)
    emitChange()
    return buildSnapshot(windowId)
  }

  /** 关闭焦点窗格激活 Tab 的 DevTools；未开或无激活 Tab 时 no-op 返回该窗口快照 */
  function closeDevTools(windowId: string = WINDOW_ID_MAIN): BrowserSnapshot {
    const paneId = focusedPaneIdOf(windowId)
    const activeId = paneId !== null ? (activeByPane.get(paneId) ?? null) : null
    const tab = activeId !== null ? tabs.get(activeId) : undefined
    if (!tab || !tab.devtoolsOpen) return buildSnapshot(windowId)
    closeTabDevTools(tab)
    emitChange()
    return buildSnapshot(windowId)
  }

  // —— 分栏命令面（2026-12-11）：四个窗格命令 + 容器透传，作用域按 windowId ——

  /**
   * 网页区点击聚焦（2026-12-14 补齐分栏 B2 未落地的一环）：点进某窗格的网页时页面
   * 拿到原生键盘焦点，但壳层「焦点窗格」此前无人更新——focusedPaneByWindow 只在
   * 激活/拆分/关闭/显式 focus-pane 命令时写入，渲染层注释声称的「webContents focus
   * 事件随快照下发」在主进程侧从未实现。后果：点网页切不了焦点窗格，非焦点窗格的
   * 降噪样式也就分不出来。监听 Tab 页面 webContents 的 focus，把焦点窗格对齐到该
   * Tab 所在窗格并下发快照。守卫：HTML 全屏期间 no-op（与 focusPane 命令同口径）；
   * 仅该窗格的激活 Tab（隐藏 Tab 的编程式聚焦不改焦点）；窗格须仍在树中；单窗格
   * 无焦点可言（零 IPC）。既有编程式聚焦点（findStop 归还页面、registry 会话切换
   * 聚焦激活页）落的都是焦点窗格的激活 Tab，经此恒为 no-op
   */
  function trackPageFocus(id: string, wc: WebContents): void {
    wc.on('focus', () => {
      if (disposed) return
      // Tab 归属以现值为准（tear-off / 迁移会改写 windowId 与 paneId）
      const tab = tabs.get(id)
      if (!tab || htmlFullscreenByWindow.has(tab.windowId)) return
      if (activeByPane.get(tab.paneId) !== id) return
      const layout = layoutByWindow.get(tab.windowId)
      if (!layout) return
      const leaves = leavesInOrder(layout)
      if (leaves.length < 2 || !leaves.some((leaf) => leaf.paneId === tab.paneId)) return
      if (focusedPaneIdOf(tab.windowId) === tab.paneId) return
      focusedPaneByWindow.set(tab.windowId, tab.paneId)
      alignEngineToFocused(tab.windowId)
      emitChange()
    })
  }

  /** 切换焦点窗格：布局树中不存在的窗格或全屏期间 no-op；成功即对齐扩展引擎当前页 */
  function focusPane(windowId: string, paneId: string): BrowserSnapshot {
    if (htmlFullscreenByWindow.has(windowId)) return buildSnapshot(windowId)
    const layout = layoutByWindow.get(windowId)
    if (!layout || !leavesInOrder(layout).some((leaf) => leaf.paneId === paneId)) {
      return buildSnapshot(windowId)
    }
    focusedPaneByWindow.set(windowId, paneId)
    alignEngineToFocused(windowId)
    emitChange()
    return buildSnapshot(windowId)
  }

  /**
   * 应用分栏预设布局（分栏计划 R4；2026-12-12 规则收窄）：预设只在单窗格可用——
   * 入口守卫该窗口叶数 > 1 时 no-op 返回快照（已分栏的窗格不再接受预设切换，树的
   * 深层调整只能走按方向的 splitPaneAt / 拖拽落区）。守卫后 presetTree 从单叶出发
   * 不会再产生 absorbed 窗格（absorbed 并入逻辑已随之删除），实现即「建骨架 → 空
   * 槽各开一个新标签页 → 焦点收口回原窗格」。全屏期间不生效
   */
  function applySplitPreset(windowId: string, preset: SplitPreset): BrowserSnapshot {
    if (htmlFullscreenByWindow.has(windowId)) return buildSnapshot(windowId)
    const layout = ensureLayout(windowId)
    const currentPaneIds = leavesInOrder(layout).map((leaf) => leaf.paneId)
    // 新规则守卫：预设只对单窗格可用，多窗格 no-op
    if (currentPaneIds.length > 1) return buildSnapshot(windowId)
    const previousFocusedPaneId = focusedPaneByWindow.get(windowId) ?? null
    const { tree } = presetTree(preset, currentPaneIds)
    const realized = realizePaneIds(tree)
    layoutByWindow.set(windowId, realized)
    // 空槽位各开一个新标签页（newUserTab → activate 会把焦点切到新窗格，创建全部
    // 完成后统一收口焦点）
    for (const leaf of leavesInOrder(realized)) {
      const hasTabs = [...tabs.values()].some(
        (tab) => tab.windowId === windowId && tab.paneId === leaf.paneId
      )
      if (!hasTabs) newUserTab(windowId, leaf.paneId)
    }
    const finalLeaves = leavesInOrder(realized)
    if (
      previousFocusedPaneId !== null &&
      finalLeaves.some((leaf) => leaf.paneId === previousFocusedPaneId)
    ) {
      focusedPaneByWindow.set(windowId, previousFocusedPaneId)
    } else {
      focusedPaneByWindow.set(windowId, finalLeaves[0]?.paneId ?? null)
    }
    emitChange()
    return buildSnapshot(windowId)
  }

  /**
   * 已分栏窗格按方向拆分（2026-12-12 规则收窄，窗格分栏按钮径；语义见 TabManager
   * splitPaneAt 接口注）：树改写走 splitPane 纯函数（zone：horizontal → 'right'、
   * vertical → 'bottom'），可拆性由 allowedSplitDirections 前置裁决——不允许（错误
   * 方向 / 深度 ≥2 / 叶满 4 / 窗格不在树中）一律 no-op 返回快照，不抛错。新窗格开
   * 新页后焦点收口回拆分前的焦点窗格
   */
  function splitPaneAt(
    windowId: string,
    paneId: string,
    direction: SplitDirection
  ): BrowserSnapshot {
    if (htmlFullscreenByWindow.has(windowId)) return buildSnapshot(windowId)
    const layout = ensureLayout(windowId)
    // 窗格须在树中；direction 须为该窗格允许项（含叶满 4 / 深度 ≥2 的不可拆裁决）
    if (!leavesInOrder(layout).some((leaf) => leaf.paneId === paneId)) {
      return buildSnapshot(windowId)
    }
    if (!allowedSplitDirections(layout, paneId).includes(direction)) {
      return buildSnapshot(windowId)
    }
    const previousFocusedPaneId = focusedPaneIdOf(windowId)
    const zone: DropZone = direction === 'horizontal' ? 'right' : 'bottom'
    const newPane = allocatePaneId()
    layoutByWindow.set(windowId, splitPane(layout, paneId, zone, newPane, allocateNodeId()))
    // 新窗格初始化激活槽并开新页（newUserTab → activate 会把焦点切到新窗格）
    activeByPane.set(newPane, null)
    newUserTab(windowId, newPane)
    // 焦点收口回拆分前的焦点窗格（拆分不改变窗口焦点语义；原窗格 = 拆分发起窗格，
    // 通常即焦点窗格）
    focusedPaneByWindow.set(windowId, previousFocusedPaneId ?? paneId)
    alignEngineToFocused(windowId)
    emitChange()
    return buildSnapshot(windowId)
  }

  /**
   * 分界线比例提交：主进程钳制 0.25–0.75 后写树。全屏期间 no-op；找不到分叉的错误
   * 让其上抛（ipc 层 logFailure 记录，renderer 据失败回滚本地比例）
   */
  function setSplitRatio(windowId: string, nodeId: string, ratio: number): BrowserSnapshot {
    if (htmlFullscreenByWindow.has(windowId)) return buildSnapshot(windowId)
    const tree = ensureLayout(windowId)
    layoutByWindow.set(windowId, setRatioInTree(tree, nodeId, ratio))
    emitChange()
    return buildSnapshot(windowId)
  }

  /** 锚点所在窗格的标签创建序（tab 右键菜单三原语共用的窗格序单源） */
  function paneOrderOf(windowId: string, paneId: string): string[] {
    return scopedTabIds(windowId).filter((id) => tabs.get(id)?.paneId === paneId)
  }

  /**
   * 批量拆除（tab 右键菜单批量关闭共用，与 closeTab 单关拆除同序）：删槽 → 释放
   * 全屏槽位 → 摘 view → 关 DevTools → 销毁 webContents。调用方负责收口
   * （removePaneIfEmpty / 激活位修复 / emitChange）
   */
  function teardownTabs(ids: string[]): void {
    for (const id of ids) {
      const tab = tabs.get(id)
      if (!tab) continue
      tabs.delete(id)
      releaseFullscreenSlot(tab)
      detachView(tab)
      closeTabDevTools(tab)
      if (!tab.view.webContents.isDestroyed()) tab.view.webContents.close()
    }
  }

  /**
   * tab 右键菜单三项 enabled 语义（2026-12-14 交互调整，呈现单源）：closeCurrent
   * 尊重主窗最后留一守卫（与 closeTab 内部 no-op、标签关闭钮禁用同口径）；closeAll
   * = 守卫后仍有可关标签（多窗格恒真，主窗整窗即窗格时须 ≥2）；closeRight = 窗格
   * 创建序中锚点右侧有标签。锚点不存在（stale）返回 null
   */
  function tabMenuState(
    windowId: string,
    tabId: string
  ): { closeCurrent: boolean; closeAll: boolean; closeRight: boolean } | null {
    const anchor = tabs.get(tabId)
    if (!anchor || anchor.windowId !== windowId) return null
    const windowOrder = scopedTabIds(windowId)
    const paneOrder = paneOrderOf(windowId, anchor.paneId)
    const isMain = windowId === WINDOW_ID_MAIN
    const closeCurrent = !(isMain && windowOrder.length <= 1)
    const closeAll = paneOrder.length > (isMain && windowOrder.length === paneOrder.length ? 1 : 0)
    const closeRight = paneOrder.indexOf(tabId) < paneOrder.length - 1
    return { closeCurrent, closeAll, closeRight }
  }

  /**
   * 关闭锚点标签所在窗格的全部标签（2026-12-14 tab 右键菜单执行面）：主窗整窗即
   * 窗格时尊重最后留一守卫保留锚点（「关闭所有」退化为「关闭其他」，与 closeTab
   * 守卫同口径）；窗格因此清空即经 removePaneIfEmpty 移除并按相邻规则转移焦点
   * （唯一窗格保留）。全屏期间不生效。只 emitChange 一次
   */
  function closePaneTabs(windowId: string, tabId: string): BrowserSnapshot {
    if (htmlFullscreenByWindow.has(windowId)) return buildSnapshot(windowId)
    const anchor = tabs.get(tabId)
    if (!anchor || anchor.windowId !== windowId) return buildSnapshot(windowId)
    const paneId = anchor.paneId
    const windowOrder = scopedTabIds(windowId)
    const paneOrder = paneOrderOf(windowId, paneId)
    let ids = paneOrder
    if (windowId === WINDOW_ID_MAIN && windowOrder.length === ids.length) {
      ids = ids.filter((id) => id !== tabId)
    }
    if (ids.length === 0) return buildSnapshot(windowId)
    teardownTabs(ids)
    removePaneIfEmpty(paneId, windowId)
    if (tabs.has(tabId)) {
      // 唯一窗格保留路径（守卫后锚点仍在窗格）：激活槽被关掉的激活锚点
      const slot = activeByPane.get(paneId) ?? null
      if (slot === null || !tabs.has(slot)) activate(tabId, windowId)
    } else {
      // 锚点已随窗格关闭：唯一窗格保留（独立窗单窗格）时 removePaneIfEmpty 因唯一叶
      // 早退不清槽——照 closeTab 口径清激活槽，防快照 activeTabId 指向已销毁 Tab（I3）
      const layout = layoutByWindow.get(windowId)
      if (layout && leavesInOrder(layout).some((leaf) => leaf.paneId === paneId)) {
        activeByPane.set(paneId, null)
      }
    }
    emitChange()
    return buildSnapshot(windowId)
  }

  /**
   * 关闭窗格创建序中锚点右侧全部标签（2026-12-14 tab 右键菜单执行面）：锚点保留，
   * 窗格不会清空，无窗格移除面；锚点在主窗整窗将空场景也不会被关闭（本原语不关
   * 锚点）。窗格激活槽被关闭的激活锚点。只 emitChange 一次
   */
  function closeTabsToRight(windowId: string, tabId: string): BrowserSnapshot {
    if (htmlFullscreenByWindow.has(windowId)) return buildSnapshot(windowId)
    const anchor = tabs.get(tabId)
    if (!anchor || anchor.windowId !== windowId) return buildSnapshot(windowId)
    const paneOrder = paneOrderOf(windowId, anchor.paneId)
    const ids = paneOrder.slice(paneOrder.indexOf(tabId) + 1)
    if (ids.length === 0) return buildSnapshot(windowId)
    teardownTabs(ids)
    // 窗格激活槽被关闭的激活锚点（锚点未被关闭恒存在，窗格不清空）
    const slot = activeByPane.get(anchor.paneId) ?? null
    if (slot === null || !tabs.has(slot)) activate(tabId, windowId)
    emitChange()
    return buildSnapshot(windowId)
  }

  /**
   * 各窗格内容矩形只读快照（语义见 TabManager.getPaneRects 接口注）：悬挂空集、
   * 全屏单叶整窗、正常逐叶矩形缓存（缺省回退容器矩形，与 paneRect 视图兜底同口径），
   * 零尺寸窗格不列入
   */
  function getPaneRects(windowId: string): Array<{ paneId: string; rect: SetBoundsPayload }> {
    if (suspendedByWindow.has(windowId)) return []
    const fullscreenTabId = htmlFullscreenByWindow.get(windowId)
    if (fullscreenTabId !== undefined) {
      const fullscreenTab = tabs.get(fullscreenTabId)
      return fullscreenTab ? [{ paneId: fullscreenTab.paneId, rect: fullWindowRect(windowId) }] : []
    }
    const layout = layoutByWindow.get(windowId)
    if (!layout) return []
    const container = containerByWindow.get(windowId)
    const result: Array<{ paneId: string; rect: SetBoundsPayload }> = []
    for (const leaf of leavesInOrder(layout)) {
      const rect = boundsByPane.get(leaf.paneId) ?? container ?? HIDDEN_RECT
      if (rect.width > 0 && rect.height > 0) {
        result.push({ paneId: leaf.paneId, rect: { ...rect } })
      }
    }
    return result
  }

  function getSnapshot(windowId: string = WINDOW_ID_MAIN): BrowserSnapshot {
    return buildSnapshot(windowId)
  }

  function getActiveWebContents(windowId: string = WINDOW_ID_MAIN): WebContents | null {
    const paneId = focusedPaneIdOf(windowId)
    const activeId = paneId !== null ? (activeByPane.get(paneId) ?? null) : null
    if (activeId === null) return null
    const tab = tabs.get(activeId)
    if (!tab || tab.view.webContents.isDestroyed()) return null
    return tab.view.webContents
  }

  /**
   * 窗口（重）建或会话切回后重挂该窗口全部窗格的激活 view（macOS 关窗重开由 index.ts、
   * 独立窗口就绪由 windows.ts、HTML 全屏退出由 leave-html-full-screen 调用）：
   * - 容器折算：窗口在其他会话存活期可能被拉伸，窗格缓存矩形按最近一次上报容器折算
   *   到当前容器（比例缩放四舍五入），并同步 lastReported——防切回首帧错位。
   * - 挂摘循环：HTML 全屏槽位存在时只挂全屏 Tab（其余窗格激活视图已挂入的摘下保活）；
   *   否则逐窗格——DevTools 停靠或未挂入走 attachView（应用 paneRect），已挂入的仅
   *   重排版到 paneRect 现值。
   * 循环后对齐扩展引擎当前页到焦点窗格激活 Tab
   */
  function attachToWindow(windowId: string = WINDOW_ID_MAIN): void {
    const win = getWindow(windowId)
    if (!win) return
    const container = containerByWindow.get(windowId)
    const lastReported = lastReportedContainerByWindow.get(windowId)
    if (
      container &&
      lastReported &&
      lastReported.width > 0 &&
      lastReported.height > 0 &&
      (container.width !== lastReported.width || container.height !== lastReported.height)
    ) {
      const scaleX = container.width / lastReported.width
      const scaleY = container.height / lastReported.height
      const layout = layoutByWindow.get(windowId)
      if (layout) {
        for (const leaf of leavesInOrder(layout)) {
          const cached = boundsByPane.get(leaf.paneId)
          if (!cached) continue
          boundsByPane.set(leaf.paneId, {
            x: Math.round(cached.x * scaleX),
            y: Math.round(cached.y * scaleY),
            width: Math.round(cached.width * scaleX),
            height: Math.round(cached.height * scaleY)
          })
        }
      }
      lastReportedContainerByWindow.set(windowId, container)
    }
    const layout = layoutByWindow.get(windowId)
    const fullscreenTabId = htmlFullscreenByWindow.get(windowId)
    if (fullscreenTabId !== undefined) {
      // HTML 全屏：只挂全屏 Tab；其余窗格激活视图摘下保活
      const fullscreenTab = tabs.get(fullscreenTabId)
      if (fullscreenTab && !fullscreenTab.view.webContents.isDestroyed()) {
        attachView(fullscreenTab)
      }
      if (layout) {
        for (const leaf of leavesInOrder(layout)) {
          const activeId = activeByPane.get(leaf.paneId) ?? null
          const tab = activeId !== null ? tabs.get(activeId) : undefined
          if (!tab || tab.id === fullscreenTabId) continue
          if (tab.devtoolsHost || tab.clipHost?.isAttachedTo(win)) detachView(tab)
        }
      }
      alignEngineToFocused(windowId)
      return
    }
    if (layout) {
      for (const leaf of leavesInOrder(layout)) {
        const activeId = activeByPane.get(leaf.paneId) ?? null
        const tab = activeId !== null ? tabs.get(activeId) : undefined
        if (!tab || tab.view.webContents.isDestroyed()) continue
        // DevTools 停靠面或未挂入 → 走 attachView（挂入 + 应用 paneRect）；已挂入
        // 仅同步 bounds（含悬挂收起）
        if (tab.devtoolsHost || !tab.clipHost?.isAttachedTo(win)) {
          attachView(tab)
        } else {
          applyTabRect(tab, paneRect(tab))
        }
      }
    }
    // 全窗格挂摘收尾：alignEngineToFocused 内含合成层底角聚合（结构变化统一收尾点）
    alignEngineToFocused(windowId)
  }

  function onSnapshotChanged(cb: SnapshotListener): () => void {
    listeners.add(cb)
    return () => listeners.delete(cb)
  }

  /** 会话切换时摘除该窗口全部窗格激活视图（页面保活），重挂由 attachToWindow 承担。 */
  function detachFromWindow(windowId: string = WINDOW_ID_MAIN): void {
    const layout = layoutByWindow.get(windowId)
    if (!layout) return
    for (const leaf of leavesInOrder(layout)) {
      const activeId = activeByPane.get(leaf.paneId) ?? null
      const tab = activeId !== null ? tabs.get(activeId) : undefined
      if (!tab) continue
      if (!tab.view.webContents.isDestroyed()) tab.view.webContents.stopFindInPage('clearSelection')
      detachView(tab)
    }
    // 全部摘下后清除本窗合成层裁切（空集等价清除，防陈旧蒙版裁切下一个会话）
    applyNativeCornersFor(windowId)
  }

  function onFocusAddressRequest(cb: FocusAddressListener): () => void {
    focusListeners.add(cb)
    return () => focusListeners.delete(cb)
  }

  function onFindRequest(cb: FindRequestListener): () => void {
    findRequestListeners.add(cb)
    return () => findRequestListeners.delete(cb)
  }

  function onFindResult(cb: FindResultListener): () => void {
    findResultListeners.add(cb)
    return () => findResultListeners.delete(cb)
  }

  function onVisit(cb: VisitListener): () => void {
    visitListeners.add(cb)
    return () => visitListeners.delete(cb)
  }

  function hasHtmlFullscreen(windowId: string = WINDOW_ID_MAIN): boolean {
    return htmlFullscreenByWindow.has(windowId)
  }

  function dispose(): void {
    disposed = true
  }

  function applyFallbackBackground(color: string): void {
    for (const tab of tabs.values()) tab.view.setBackgroundColor(color)
    // 亮暗切换也需更新底角下的壳层底图；矩形未变时 ResizeObserver 不会重新上报。
    // 有布局槽位的窗口逐窗格重排版（圆角随全屏槽位现算）
    for (const windowId of layoutByWindow.keys()) applyRectToActive(windowId)
  }

  return {
    newTab,
    newUserTab,
    closeTab,
    tearOffTab,
    moveTabToWindow,
    splitTabToPane,
    mergeAllTabsToMain,
    destroyTabsInWindow,
    applyFallbackBackground,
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
    getPaneRects,
    restoreLayout,
    toggleDevTools,
    closeDevTools,
    getActiveWebContents,
    attachToWindow,
    detachFromWindow,
    dispose,
    getSnapshot,
    onSnapshotChanged,
    onFocusAddressRequest,
    onFindRequest,
    onFindResult,
    onVisit,
    hasHtmlFullscreen
  }
}
