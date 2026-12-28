import type { UpdateSnapshot } from './updates'
// 原生弹层辅通道共享契约（主进程 / preload / renderer 三方共用）。
import type {
  ChromeImportPolicy,
  ChromeImportScope,
  ChromeImportScopePlan,
  ChromeProfileInfo
} from './chromeImport'
import type { SessionProxyConfig } from './sessions'
// 设计依据 PRD 4.10 / 4.11：破坏性确认走 showMessageBox（2026-09-18 增量，计划
// notes/plans/20260918182549-删除会话原生确认框开发计划.md 第 2.4 节）；选择类
// 「移动到工作区」走主进程模态子窗口（2026-09-21 增量，计划 notes/plans/
// 20260921135305-工作区体验双升级开发计划.md 第 2.4 节）；输入类「工作区重命名」
// 同机制承载（2026-09-21 二次增量，计划 notes/plans/20260921155828-工作区菜单
// 右对齐与重命名原生化开发计划.md 第 2.4 节）——弹层存续期间页面视图
// 保持可见且内容原样，不经 overlay 悬挂登记收起右区（弹框期间浏览器区变白即事故）。
// 2026-09-30 导入专项反馈轮：「导入 Chrome 数据」选择/冲突裁决迁同一原生 sheet
// 机制（渲染层 antd Modal 版退役），导入结果/错误反馈改主进程 information 型
// showMessageBox（chromeImport/index.ts 完成点内联，渲染层 antd message 退役）。
//
// 契约要点（confirmDestructive）：
// - 载荷只带数据参数（kind + 插值用 name/count），标题/正文/按钮文案由主进程
//   经 main/i18n.ts 语言态复用既有字典键组装（sessions.* 命名空间原位复用，
//   i18n 零新增），与 main/browser/permissions.ts 摄像头对话框先例同构——
//   触发源在 renderer 时经 invoke 通道，permissions 是主进程内部直调无通道
// - 返回 ConfirmDestructiveResult（2026-12-14「下次不再提示」增量，计划
//   plans/2026-12-14-确认框下次不再提示.md）：confirmed 仅当用户按下确认按钮；
//   取消按钮/Esc/关闭弹框/宿主窗缺失一律 { confirmed: false, suppressNext: false }；
//   入参守卫失败抛 errors.invalidSessionParams（ipc-utils 惯例）
// - session-delete 场景框底带「下次不再提示」勾选（checkboxLabel），确认且勾选时
//   suppressNext = true——是否落盘由调用方编排（本通道仍只确认不落盘）；其余场景
//   （factory-reset）不出勾选，suppressNext 恒 false
// - 「取消」为 cancelId 兼安全默认按钮（用户裁决 2026-09-18：Enter/Esc 均等同
//   取消，防误触不可逆删除——与原渲染层版 Enter=删除的行为差异）
// - 本域是纯 UI 辅通道：主进程只弹框返回选择结果，不落盘、不触碰会话快照与
//   分区；删除执行仍由 sessions:delete / sessions:delete-batch / workspaces:delete
//   既有通道闭环，确认与执行两段解耦
//
// 契约要点（confirmWorkspaceDelete，2026-09-24 增量，计划
// notes/plans/20260924222050-删除工作区会话处置弹窗开发计划.md 第 2.4 节）：
// - 删除工作区确认由两键升级为会话处置三选（PRD 4.10 / 验收 34）：含会话工作区
//   呈「取消 / 保留会话 / 删除全部会话」三键、结论按 WorkspaceDeleteChoice 三态
//   返回；空工作区维持两键、确认亦返回 delete-all（无会话可删，与既有行为等价）
// - 载荷只带数据参数（name + count），文案由主进程经 main/i18n 语言态组装；
//   「取消」安全默认沿用用户裁决 2026-09-18；delete-all 由 renderer 编排既有
//   sessions:delete-batch → workspaces:delete 闭环、keep-sessions 由
//   workspaces:delete 闭环（确认与执行两段解耦）；同日 ConfirmKind 的
//   workspace-delete 值退役迁本通道（消费面唯一 = WorkspaceSwitcher）
//
// 契约要点（workspacePicker 三通道，模态子窗口承载「移动到工作区」目标选择与
// 「工作区重命名」输入（2026-09-21 二次增量，计划 notes/plans/20260921155828-
// 工作区菜单右对齐与重命名原生化开发计划.md 第 2.4 节））：
// - show（主窗 shell 触发）→ payload（sheet 页面拉取展示上下文）→ pick（sheet 页面
//   提交选择）三段；主进程持单请求 pending 态（sheet 为窗口模态，主窗输入被阻塞
//   天然单飞，防御性拒绝二次请求）；requestId 由 show 生成、经 payload 下发、pick
//   回传校验（陈旧 sheet 窗的迟到提交不命中即拒绝）
// - 展示数据（工作区列表/当前归属/计数徽标/预填现名）由主进程从权威快照现取组装进
//   WorkspacePickerContext，不经 IPC 传展示字符串；文案由 sheet 页面经 useT
//   消费既有字典键（选择场景 sessions.moveModal.*、重命名场景
//   sessions.workspaceSwitcher.renameModalTitle 等，i18n 零新增）
// - 结果按 kind 分流：选择场景 picked（workspaceId 为目标工作区 id，null = 移出
//   未分组）；重命名场景 submitted（name 为过守卫的新名）；cancelled 覆盖 Esc /
//   关闭弹框 / 父窗缺失 / 建窗失败 / 二次请求被拒等全部未提交路径；移动与重命名
//   执行仍由既有 workspaces:move-session / rename 通道闭环
// - 导入场景（2026-09-30 导入专项反馈轮原生化，用户反馈「模态框用原生框」）：两 kind
//   复用同一 sheet 机制——select（profile 选择 + 内容勾选，上下文 profiles 由主进程
//   探测现取）与 conflict（localStorage 冲突裁决，计数经 show 载荷数据参数回传）；
//   pick 结论（chrome-import-picked / chrome-import-policy）由 renderer 编排
//   chromeImport 域 dry-run/execute 通道闭环（确认与执行两段解耦同先例）；导入的
//   结果/错误反馈改主进程 information 型 showMessageBox（chromeImport/index.ts 完成
//   点内联弹出，渲染层 antd message 退役）
// - 加载动画（2026-09-30 反馈轮三，用户反馈导入过程要加载动画）：导入两 kind pick
//   必带 keepOpen=true——提交后 sheet 不关、转入加载态（sheet 页本地态：按钮
//   「导入中…」+ 控件锁定），pending 立即收敛放行编排；sheet 的关闭改由 renderer
//   编排在 dry-run/execute 完成点经 workspacePickerClose 显式触发，主进程另有 60s
//   兜底自动关（编排异常不卡死模态）。workspace-picker 通道合计 4 → 5 条
// - 独立代理增量（2026-10-15，计划 notes/plans/20261015025109-独立代理开发计划.md
//   第 3 节）：session-proxy kind 扩入本 sheet 家族——「代理设置」表单（协议/
//   地址/端口/账号/密码 + 出口 IP 检测），入口在会话行菜单；sheet 只返回结论
//   （session-proxy-submitted 携 proxy 或 null = 清除），保存/清除执行由既有
//   sessions:set-proxy 通道闭环（确认与执行两段解耦同先例）；检测不经 sheet 结论
//   ——sheet 页面直接调 sessions:check-proxy 按草稿值探测（探测通道化，结论非
//   模态产出；探测目标会话 id 经上下文 targetSessionId 下发，主进程快照现取）；
//   取消（Esc/关框）零副作用。keepOpen 不使用（保存即关窗）
// - 模态子窗口度量常量（与 WorkspacePickerWindow 组件、app.css、主进程建窗
//   高度计算同源配对，omniboxSuggest 度量常量先例）

export const DIALOG_CHANNELS = {
  confirmDestructive: 'dialog:confirm-destructive',
  confirmWorkspaceDelete: 'dialog:confirm-workspace-delete',
  // confirm-close-pane 通道（2026-12-11 分栏 B5 关闭窗格处置选择框）已随 2026-12-14
  // 窗格关闭钮下线退役删除
  showWorkspacePicker: 'dialog:show-workspace-picker',
  workspacePickerPayload: 'dialog:workspace-picker-payload',
  workspacePickerPick: 'dialog:workspace-picker-pick',
  workspacePickerClose: 'dialog:workspace-picker-close'
} as const

/**
 * 破坏性确认的场景白名单（kind，主进程 switch 分支组文案）；workspace-delete 已于
 * 2026-09-24 退役迁 confirmWorkspaceDelete 三态通道（其结论非二值，不复用本类型）；
 * sessions-batch-close 已于 2026-10-23 随批量多选功能退役删除；factory-reset 于
 * 2026-10-31 增量（用户裁决：恢复出厂确认改原生提示窗——渲染层两步弹层与输入
 * 确认词随之退役，PRD 3.8.3 / 4.9 / 验收 26 同日修订标注）
 */
export type ConfirmKind = 'session-delete' | 'factory-reset'

export interface ConfirmDestructivePayload {
  /** 确认场景；白名单外的 kind 守卫整单拒绝 */
  kind: ConfirmKind
  /** 会话名：session-delete 必填（正文 {name} 插值），仅展示用不落盘；factory-reset
   * 无数据参数（后果清单为全局事实，不经载荷传展示字符串） */
  name?: string
}

/**
 * 破坏性确认结论：confirmed = 用户按下确认按钮；suppressNext = 用户确认且勾选了
 * 「下次不再提示」。勾选只在 session-delete 场景出现，取消时勾了不算。
 */
export interface ConfirmDestructiveResult {
  confirmed: boolean
  suppressNext: boolean
}

/** 出「下次不再提示」勾选的场景（恢复出厂恒确认——它本身就是确认偏好的复位口） */
export function canSuppressConfirm(kind: ConfirmKind): boolean {
  return kind === 'session-delete'
}

/**
 * 原生框返回值 → 确认结论（纯函数，主进程 handler 与单元测试共用）：buttons[1]
 * 为确认钮；suppressNext 只在确认、本场景出勾选、用户勾选三者同时成立时为 true
 */
export function resolveConfirmResult(input: {
  response: number
  checkboxChecked: boolean
  canSuppress: boolean
}): ConfirmDestructiveResult {
  const confirmed = input.response === 1
  return {
    confirmed,
    suppressNext: confirmed && input.canSuppress && input.checkboxChecked
  }
}

/**
 * 删除工作区会话处置选择载荷（2026-09-24 增量）：单场景无 kind 白名单——name
 * 非空供正文 {name} 插值、count 决定三键（>0）/两键（=0）形态；显示面由主进程
 * 按显示上限 clamp 兜底（跨 IPC 载荷不可信任口径，与 confirmDestructive 同惯例）
 */
export interface ConfirmWorkspaceDeletePayload {
  /** 工作区名：正文 {name} 插值，仅展示用不落盘 */
  name: string
  /** 工作区内会话数：>0 呈三键处置选择；=0 呈两键删除确认 */
  count: number
}

/**
 * 删除工作区会话处置结论（三态）：delete-all = 用户按下「删除全部会话」（空工作区
 * 两键框按下「删除」亦返回此值，此时无会话可删与既有行为等价）；keep-sessions =
 * 用户按下「保留会话」（会话移入未分组）；cancel 覆盖 取消钮/Esc/关框/宿主窗缺失/
 * 入参守卫失败/invoke 异常（renderer 薄封装吞错）等全部未确认路径
 */
export type WorkspaceDeleteChoice = 'delete-all' | 'keep-sessions' | 'cancel'

// confirm-close-pane 载荷/结论类型（ConfirmClosePanePayload / ClosePaneChoice /
// ConfirmClosePaneResult）已随 2026-12-14 窗格关闭钮下线退役删除

/** 建窗 query role 值与 main.tsx 角色分流单源（SETTINGS_WINDOW_ROLE 同款先例） */
export const WORKSPACE_PICKER_WINDOW_ROLE = 'workspace-picker'

/**
 * 模态框场景白名单（kind，主进程 switch 分支组装上下文；2026-09-21 二次增量扩
 * workspace-rename——重命名输入复用同一 sheet 机制，类型/通道/角色命名保持 Picker
 * 家族不改，语义扩围以头注与本注为准；2026-09-30 导入专项反馈轮扩 chrome-import-select /
 * chrome-import-conflict——「导入 Chrome 数据」选择与冲突裁决由同一原生 sheet 承载，
 * 替代渲染层 antd Modal 版 ImportChromeDialog（用户反馈：模态框用原生框）；
 * 2026-10-15 独立代理专项扩 session-proxy——「代理设置」表单复用同一 sheet 机制）
 */
export type WorkspacePickerKind =
  | 'app-update'
  | 'workspace-move-single'
  | 'workspace-rename'
  | 'chrome-import-select'
  | 'chrome-import-conflict'
  | 'session-proxy'

/**
 * show 通道载荷：只带数据参数——single 必填 sessionId、rename 必填 workspaceId、
 * session-proxy 必填 sessionId（守卫强制；各 kind 禁传彼此的数据参数）。
 * workspace-move-batch 已于 2026-10-23 随批量多选功能退役删除
 */
export interface ShowWorkspacePickerPayload {
  kind: Exclude<WorkspacePickerKind, 'app-update'>
  /** 单条移动的目标会话 id（workspace-move-single / session-proxy 必填，须过 SESSION_ID_RE） */
  sessionId?: string
  /** 重命名的目标工作区 id（workspace-rename 必填，须过 WORKSPACE_ID_RE；现名由主进程从快照现取，渲染层不传名） */
  workspaceId?: string
  /**
   * chrome-import-conflict 必填（string；2026-10-28 站点数据专项改 planId 制）：冲突
   * 摘要不再由 renderer 自报计数——主进程按 planId 从导入暂存现取权威的按类型/单位
   * 摘要数组（未命中 planId 整单拒绝）；chrome-import-select 禁传
   */
  planId?: string
}

/**
 * show 通道返回值（亦即模态框的最终结论）：picked 携带用户点选的目标工作区 id
 * （null = 移出未分组，仅选择场景）；submitted 携带过主进程守卫的新名（仅重命名
 * 场景）；chrome-import-picked 携带所选 profile 目录与内容勾选（仅导入选择场景，
 * scopes 经主进程闭集守卫重排）；chrome-import-policy 携带冲突裁决结论（仅导入
 * 冲突场景）；session-proxy-submitted 携带过 normalizeProxyConfig 守卫的代理配置
 * 或 null = 清除（仅代理设置场景，2026-10-15 增量）；cancelled 覆盖 Esc /
 * 关闭弹框 / 父窗缺失 / 建窗失败 / 目标已消失 / 二次请求被拒等全部未提交路径
 */
export type WorkspacePickerResult =
  | { status: 'picked'; workspaceId: string | null }
  | { status: 'submitted'; name: string }
  | { status: 'chrome-import-picked'; profileDir: string; scopes: ChromeImportScope[] }
  | { status: 'chrome-import-policy'; policy: ChromeImportPolicy }
  | { status: 'session-proxy-submitted'; proxy: SessionProxyConfig | null }
  | { status: 'update-action'; version: string; action: 'download' | 'install' }
  | { status: 'cancelled' }

/** 选项行数据：single 场景含当前归属行（current 标记，sheet 侧禁点） */
export interface WorkspacePickerOption {
  id: string
  name: string
  /** single 场景：该行是会话当前归属（目标不可再选，sheet 呈「当前所在」禁用态） */
  current?: boolean
}

/** payload 通道返回的展示上下文：全部由主进程从权威快照现取组装，sheet 页面零事实 */
export interface WorkspacePickerContext {
  updateDetails?: UpdateSnapshot
  /** show 时刻生成的请求 id，pick 回传须一致（陈旧窗口迟到提交不命中即拒绝） */
  requestId: string
  kind: WorkspacePickerKind
  /** 单条场景：目标会话名（title {name} 插值） */
  sessionName?: string
  /**
   * single：全部工作区（会话当前归属行带 current 标记——用户反馈 2026-09-21：
   * 当前行不再隐藏，sheet 呈「当前所在」禁用态作位置指示）；rename：不使用（无选项行）
   */
  options: WorkspacePickerOption[]
  /** 是否显示「移出（未分组）」行：single = 当前已分组；rename 不使用 */
  showMoveOut: boolean
  /** 重命名场景：预填的当前名称（主进程从权威快照现取）；选择场景缺省 */
  currentName?: string
  /**
   * chrome-import-select：profile 枚举（dir + Local State 显示名，主进程现取）与
   * 探测结论（false = 未检测到 Chrome，sheet 呈提示 + 仅取消钮）；其余 kind 不使用
   */
  chromeDetected?: boolean
  chromeProfiles?: ChromeProfileInfo[]
  /**
   * chrome-import-select：可选内容类型集（2026-10-28 四类型：主进程按引擎就绪度给出，
   * sheet 据此渲染勾选行与初始勾选——未就绪类型不出现）；其余 kind 不使用
   */
  chromeScopes?: ChromeImportScope[]
  /**
   * chrome-import-conflict：冲突摘要数组（2026-10-28 改主进程权威制——按 show 载荷
   * planId 从导入暂存现取，只含 conflicts > 0 的 scope，每项带单位与计数；renderer
   * 不自报破坏范围）；其余 kind 不使用
   */
  chromeConflictScopes?: ChromeImportScopePlan[]
  /**
   * session-proxy：预填的现有代理配置（主进程从权威快照现取；null = 未配置）；
   * 其余 kind 不使用
   */
  currentProxy?: SessionProxyConfig | null
  /**
   * session-proxy：检测按钮的探测目标会话 id（sheet 页面按草稿值调
   * sessions:check-proxy 须锚定该会话分区，2026-10-15 增量；主进程从权威快照
   * 现取回填，渲染层不传）；其余 kind 不使用
   */
  targetSessionId?: string
  /**
   * chrome-import 两 kind：目标会话 id（2026-12-28 重设计——sheet 页「取消」钮经
   * chromeImport:cancel 通道按 sessionId + phase 中断在途核对/写入；主进程按
   * show 载荷回填，渲染层不传）；其余 kind 不使用
   */
  importSessionId?: string
}

/**
 * pick 通道载荷（sheet 页面 → 主进程）：requestId 须与 pending 请求一致（陈旧
 * 窗口的迟到提交不命中即拒绝）；选择场景 workspaceId 为点选的目标工作区 id
 * （null = 移出未分组）；重命名场景 name 为新名（sheet 页面已 trim，主进程守卫
 * trim 非空 + ≤WORKSPACE_NAME_MAX 后才作结论返回）；取消路径不走本通道（直接
 * 关窗，主进程 closed 钩子兜底 resolve cancelled）
 */
export interface WorkspacePickerPickPayload {
  updateVersion?: string
  updateAction?: 'download' | 'install'
  requestId: string
  /** 选择场景必填：点选的目标工作区 id（null = 移出未分组）；重命名场景禁传（目标已由 pending 上下文持有） */
  workspaceId?: string | null
  /** 重命名场景必填：新名称；选择场景禁传（主进程按 pending kind 分流校验） */
  name?: string
  /** chrome-import-select 必填：所选 profile 目录（须出自 pending 上下文枚举）；其余 kind 禁传 */
  profileDir?: string
  /** chrome-import-select 必填非空：内容勾选（scopes 字符串经主进程闭集守卫重排）；其余 kind 禁传 */
  scopes?: string[]
  /** chrome-import-conflict 必填：冲突裁决结论；其余 kind 禁传 */
  policy?: string
  /**
   * session-proxy 必填：过 sheet 页面本地校验的代理配置，或 null = 清除代理
   * （主进程再过 normalizeProxyConfig 守卫，非法时 sheet 保持不关）；其余 kind
   * 禁传（主进程按 pending kind 分流校验）
   */
  proxy?: SessionProxyConfig | null
  /**
   * chrome-import 两 kind 必传 true（反馈轮三：导入过程加载动画）——提交后 sheet
   * 不立即关闭，转入加载态（按钮「导入中…」+ 控件锁定，sheet 页本地态），由
   * renderer 编排在 dry-run/execute 完成点经 workspacePickerClose 显式关闭；主进程
   * 另有 60s 兜底自动关（编排异常也不卡死模态）。其余 kind 禁传（提交即关窗语义不变）
   */
  keepOpen?: boolean
}

/**
 * 模态框窗口度量（DIP，2026-12-10 macOS 系统 sheet 形态定稿：与 WorkspacePickerWindow
 * 组件、app.css picker 段、主进程建窗高度计算同源配对，改值多处对账）。
 * macOS sheet 依靠 OS 原生圆角裁切与 vibrancy: 'sheet'，页面不再自绘 CSS 圆角。
 * 形态分两式：
 * - 提示式（宽 260，内距上 20、左右 20、下 16）：应用图标 64（左上）→ 标题 13/700
 *   （图标下 16）→ 说明 13/400 次级色（标题下 10，行高 17）→ 区块间距 10 → 附件区
 *   （上距 16，内部纵向间距 8，水平居中）→ 胶囊按钮 24 高（附件下 16）。固定段
 *   （内距 20 + 图标 64 + 16 + 标题 18 + 10 + 按钮上距 16 + 按钮 24 + 底边距 16，
 *   无说明无附件）= 184。
 * - 导入两 kind（2026-12-28 重设计，宽 340，内距上 22）：图标居中于 80 高图标区
 *   （角标/光晕呼吸位）→ 标题居中 13/700 行高 17 → 说明 13/400（标题下 6）→ 冲突
 *   摘要收微明度面块（说明下 10，12px 行高 16、内距 9）→ 表单（上距 14，控件 26、
 *   勾选行 20/距 7，整列铺满）→ 进度块（上距 12，文字行 15 + 距 6 + 条 4，常驻
 *   占位防窗口跳高）→ 胶囊按钮 24 高（块下 14）。核对/取消/导入三相位共用同一
 *   窗口尺寸——相位切换零跳变。
 * - 表单式（宽 400；软件更新 480）：标签右对齐、控件左对齐、按钮右下；控件
 *   统一 24 高，行距 10。
 * 会换行的文案只有两处：导入选择的勾选标签、冲突裁决的说明与摘要。建窗前量不到
 * 真实字体，主进程按真实文案用 estimateTextLines 估行数（文案经 PickerSheetCopy
 * 传入，与 sheet 页面同键同参）。各式高度在 macOS 上按三语真实文案逐 kind 实测对齐；
 * 估算偏差由页面上可伸缩的区域吸收，按钮始终留在窗口内。
 * 无动画：sheet 直接出现和消失（2026-12-10 用户裁决），默认按钮不脉冲。
 */
export const UPDATE_DETAILS_WIDTH = 480
export const UPDATE_DETAILS_HEIGHT = 420
export const PICKER_WINDOW_WIDTH = 260
/** 表单式（session-proxy）窗宽 */
export const SHEET_FORM_WIDTH = 400
/** 导入两 kind 窗宽（2026-12-28 重设计：260 → 340——下拉 + 四行勾选 + 进度块在
 *  260 列宽下呈窄长条，加宽后比例均衡；移动/重命名等简单提示式维持 260） */
export const CHROME_IMPORT_SHEET_WIDTH = 340
/** 提示式固定段高（见形态注记：内距 20 + 图标 64 + 16 + 标题 18 + 10 + 按钮上距 16 + 按钮 24 + 底边距 16） */
export const SHEET_PROMPT_BASE = 184
/** 提示式内容宽（窗宽减左右内距），说明与摘要按它估行数 */
export const SHEET_CONTENT_WIDTH = PICKER_WINDOW_WIDTH - 40
/** 说明行高（13px/400，行高 17） */
export const SHEET_DESC_LINE = 17
/** 控件统一 24 高（弹出式按钮/文本框/分段控件） */
export const SHEET_CONTROL_HEIGHT = 24
/** 附件区上距（说明/标题 → 附件区） */
export const SHEET_ATTACH_GAP = 16
/** 移动工作区的目标下拉上距。 */
export const SHEET_MOVE_ATTACH_GAP = 8
/** 勾选/单选行高（.picker-check：13px 字行高 17，标签放不下时按 17 一行换行长高）与行距 */
export const SHEET_CHECK_HEIGHT = 17
export const SHEET_CHECK_GAP = 8
/** 勾选框边长与它到标签的间距；标签可用宽 = 内容宽 − 两者 */
export const SHEET_CHECK_BOX = 14
export const SHEET_CHECK_LABEL_WIDTH = SHEET_CONTENT_WIDTH - SHEET_CHECK_BOX - 8
/** 附件区内部纵向间距（.picker-form 的 gap：标签 → 控件 → 勾选列 → 进度行 → 按钮行） */
export const SHEET_FORM_GAP = 8
/** 「未检测到 Chrome」提示行高（.picker-empty，12px 字） */
export const SHEET_EMPTY_HEIGHT = 18
/** 说明上距（标题 → 说明）；SHEET_SUMMARY_GAP 已随 2026-12-28 冲突面块化退役 */
export const SHEET_DESC_GAP = 10
/** 表单式内距/标题/行高/行距/检测结果占位/按钮行上距 */
export const SHEET_FORM_PAD_TOP = 16
export const SHEET_FORM_PAD_BOTTOM = 16
export const SHEET_FORM_TITLE_HEIGHT = 18
export const SHEET_FORM_TITLE_GAP = 12
export const SHEET_FORM_ROW = 24
export const SHEET_FORM_ROW_GAP = 10
export const SHEET_FORM_CHECK_RESULT_HEIGHT = 18
export const SHEET_FORM_FOOT_GAP = 10

/** —— 导入两 kind 专用度量（2026-12-28 重设计，与 app.css .picker-body--import 段
 *  同源配对，改一处必改另一处；与上方提示式常量并列而非复用，防止单侧改动互相
 *  牵连——原型 book/docs/prototypes/chrome-import-dialog-redesign.html 页脚为准） —— */
/** 导入两 kind 内容宽（340 − 40），导入页说明/摘要/勾选标签估行用 */
export const SHEET_IMPORT_CONTENT_WIDTH = CHROME_IMPORT_SHEET_WIDTH - 40
/** 导入两 kind 内距上（.picker-body--import padding-top；其余提示式 20） */
export const SHEET_IMPORT_PAD_TOP = 22
/** 导入头部图标区高（图标 64 + 角标/光晕呼吸位 16；.picker-head-ico） */
export const SHEET_IMPORT_ICON_AREA = 80
/** 导入图标区 → 标题距（其余提示式 16） */
export const SHEET_IMPORT_TITLE_GAP = 10
/** 导入标题行高（.picker-title 13px/700） */
export const SHEET_IMPORT_TITLE_LINE = 17
/** 导入标题 → 说明距（冲突页，其余提示式 10） */
export const SHEET_IMPORT_DESC_GAP = 6
/** 导入控件高（profile 弹出式按钮；其余提示式 24） */
export const SHEET_IMPORT_CONTROL_HEIGHT = 26
/** 导入勾选/单选行高与行距（.picker-check；其余提示式 17/8） */
export const SHEET_IMPORT_CHECK_HEIGHT = 20
export const SHEET_IMPORT_CHECK_GAP = 7
/** 导入勾选标签估宽（内容宽减勾选框 14 与间距 8） */
export const SHEET_IMPORT_CHECK_LABEL_WIDTH = SHEET_IMPORT_CONTENT_WIDTH - SHEET_CHECK_BOX - 8
/** 导入头部/说明 → 表单距、表单内勾选列上距 */
export const SHEET_IMPORT_FORM_GAP = 14
export const SHEET_IMPORT_OPTS_GAP = 10
/**
 * 导入进度块（2026-12-28 重设计：一行文字升级为文字行 + 4px 圆角条，常驻占位防
 * 窗口跳高；块高 = 文字行 15 + 行距 6 + 条 4）与块上距（.picker-progress）
 */
export const SHEET_IMPORT_PROGRESS_HEIGHT = 25
export const SHEET_IMPORT_PROGRESS_GAP = 12
/** 冲突摘要面块（.picker-conflicts：12px 字行高 16、内距 9、行距 4、上距 10） */
export const SHEET_CONFLICT_LINE = 16
export const SHEET_CONFLICT_BLOCK_PAD = 9
export const SHEET_CONFLICT_LINE_GAP = 4
export const SHEET_CONFLICT_BLOCK_GAP = 10
/** 冲突面块内行估宽（内容宽减面块左右内距 12×2） */
export const SHEET_CONFLICT_TEXT_WIDTH = SHEET_IMPORT_CONTENT_WIDTH - 24
/** 导入按钮行上距（.picker-foot；其余提示式 16） */
export const SHEET_IMPORT_FOOT_GAP = 14
/** 冲突说明估行/排版宽（.picker-conflict-desc max-width，居中后不铺满内容宽） */
export const SHEET_IMPORT_DESC_WIDTH = 284

/** 建窗高度要用到的界面文案：会换行的标签、说明与摘要按真实文案估行数 */
export interface PickerSheetCopy {
  /** 导入选择页各勾选项的标签，顺序同 chromeScopes；缺省按每项一行 */
  scopeLabels?: readonly string[]
  /** 冲突裁决页的基础句与逐类摘要；缺省按各一行 */
  conflictDesc?: string
  conflictLines?: readonly string[]
}

const WIDE_CHAR =
  /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/

/**
 * 估算一段文案在给定宽度内排几行。建窗前量不到真实字体，按偏保守的字符宽度累加：
 * 全角 13px，其余 7.3px（13px 系统字体下拉丁字符均宽偏大取），向上取整。估少了由
 * 页面上可收缩的区域滚动兜底，估多了由可伸展的区域吸收，按钮都不受影响。
 */
export function estimateTextLines(text: string, availableWidth: number): number {
  let width = 0
  for (const char of text) width += WIDE_CHAR.test(char) ? 13 : 7.3
  return Math.max(1, Math.ceil(width / availableWidth))
}

/** 由上下文合成窗口内容高度（主进程建窗用；与上述常量同源，公式变更只改此处） */
export function pickerWindowHeight(
  context: WorkspacePickerContext,
  copy: PickerSheetCopy = {}
): number {
  if (context.kind === 'app-update') return UPDATE_DETAILS_HEIGHT
  if (context.kind === 'workspace-move-single') {
    return SHEET_PROMPT_BASE + SHEET_MOVE_ATTACH_GAP + SHEET_CONTROL_HEIGHT
  }
  if (context.kind === 'workspace-rename') {
    return SHEET_PROMPT_BASE + SHEET_ATTACH_GAP + SHEET_CONTROL_HEIGHT + SHEET_FORM_GAP
  }
  if (context.kind === 'chrome-import-select') {
    // 2026-12-28 重设计度量（340 宽、图标区 80、进度块 25）：未检测到 Chrome =
    // 图标标题 + 提示 + 取消钮；检测到 = profile 弹出式按钮 + 勾选列 + 进度块 +
    // 按钮行（勾选行数随 chromeScopes 伸缩，缺省两行 = 旧上下文防御面；标签换行
    // 按行高 20 逐行累加）
    const scopeCount = Math.max(1, context.chromeScopes?.length ?? 2)
    let scopesHeight = (scopeCount - 1) * SHEET_IMPORT_CHECK_GAP
    for (let index = 0; index < scopeCount; index += 1) {
      scopesHeight +=
        SHEET_IMPORT_CHECK_HEIGHT *
        estimateTextLines(copy.scopeLabels?.[index] ?? '', SHEET_IMPORT_CHECK_LABEL_WIDTH)
    }
    const head =
      SHEET_IMPORT_PAD_TOP +
      SHEET_IMPORT_ICON_AREA +
      SHEET_IMPORT_TITLE_GAP +
      SHEET_IMPORT_TITLE_LINE
    const attachment = context.chromeDetected
      ? SHEET_IMPORT_FORM_GAP + SHEET_IMPORT_CONTROL_HEIGHT + SHEET_IMPORT_OPTS_GAP + scopesHeight
      : SHEET_IMPORT_FORM_GAP + SHEET_EMPTY_HEIGHT
    // 未检测到 Chrome 不会开始导入，不留进度块
    const progress = context.chromeDetected
      ? SHEET_IMPORT_PROGRESS_GAP + SHEET_IMPORT_PROGRESS_HEIGHT
      : 0
    return head + attachment + progress + SHEET_IMPORT_FOOT_GAP + 24 + 16
  }
  if (context.kind === 'chrome-import-conflict') {
    // 说明区 = 基础句（估宽 300）+ 冲突摘要面块（逐类行按面块内宽 276 估行，
    // 类数随 chromeConflictScopes 伸缩，缺省一条记录摘要 = 旧防御面）；附件区 =
    // 两枚单选 + 进度块 + 按钮行
    const lines = copy.conflictLines?.length ? copy.conflictLines : ['']
    const head =
      SHEET_IMPORT_PAD_TOP +
      SHEET_IMPORT_ICON_AREA +
      SHEET_IMPORT_TITLE_GAP +
      SHEET_IMPORT_TITLE_LINE +
      SHEET_IMPORT_DESC_GAP
    let blockHeight = SHEET_CONFLICT_BLOCK_PAD * 2 + (lines.length - 1) * SHEET_CONFLICT_LINE_GAP
    for (const line of lines) {
      blockHeight += SHEET_CONFLICT_LINE * estimateTextLines(line, SHEET_CONFLICT_TEXT_WIDTH)
    }
    return (
      head +
      estimateTextLines(copy.conflictDesc ?? '', SHEET_IMPORT_DESC_WIDTH) * SHEET_DESC_LINE +
      SHEET_CONFLICT_BLOCK_GAP +
      blockHeight +
      SHEET_IMPORT_OPTS_GAP +
      2 * SHEET_IMPORT_CHECK_HEIGHT +
      SHEET_IMPORT_CHECK_GAP +
      SHEET_IMPORT_PROGRESS_GAP +
      SHEET_IMPORT_PROGRESS_HEIGHT +
      SHEET_IMPORT_FOOT_GAP +
      24 +
      16
    )
  }
  if (context.kind === 'session-proxy') {
    // 16 + 18 + 12 + (5×24 + 18 + 5×10) + 10 + 24 + 16 = 284
    return (
      SHEET_FORM_PAD_TOP +
      SHEET_FORM_TITLE_HEIGHT +
      SHEET_FORM_TITLE_GAP +
      5 * SHEET_FORM_ROW +
      SHEET_FORM_CHECK_RESULT_HEIGHT +
      5 * SHEET_FORM_ROW_GAP +
      SHEET_FORM_FOOT_GAP +
      SHEET_CONTROL_HEIGHT +
      SHEET_FORM_PAD_BOTTOM
    )
  }
  return SHEET_PROMPT_BASE
}
