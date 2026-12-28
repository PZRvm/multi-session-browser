import type { UpdateSnapshot } from '../shared/updates'
// 工作区模态框（原生 sheet）装配（PRD 4.11，契约见 shared/dialog.ts）：选择类
// 「移动到工作区」与输入类「工作区重命名」（2026-09-21 二次增量，同机制第三 kind
// workspace-rename——sheet 页面按上下文 kind 分支渲染，预填现名由主进程快照现取；
// 2026-10-15 独立代理专项扩第六 kind session-proxy——「代理设置」表单：预填现值与
// 检测目标会话（targetSessionId）由快照现取，pick 结论再过 normalizeProxyConfig
// 守卫，保存/清除执行由 sessions:set-proxy 通道闭环，检测由 sheet 页面直调
// sessions:check-proxy，两段解耦同先例）
// 弹主进程模态子窗口——macOS 呈原生
// sheet（窗口模态，冒烟实证 parent sheet-begin 触发、父窗 isEnabled()=false 被阻塞；
// Windows/Linux 呈系统框模态对话框），模态存续期间页面视图保持可见且内容原样，
// 不经 overlay 悬挂登记收起右区（浏览器区变白即事故）。展示数据（工作区列表/当前
// 归属/计数徽标）由主进程从权威快照现取组装进 WorkspacePickerContext，sheet 页面
// 零事实；文案由页面经 i18n 随界面语言（键复用 sessions.moveModal.*，i18n 零新增）。
// 确参与执行两段解耦（对齐 dialogs.ts 先例）：本模块只返回选择结果，不落盘、不触碰
// 会话快照写入与分区；移动执行仍由 workspaces:move-session / move-sessions-batch
// 既有通道闭环。窗口形态与度量（sheet-smoke 实测 + DIP 常量）：darwin frame:false
// 无框 sheet（模态呈现与定位由 macOS 托管，本机呈父窗居中卡片），win/linux 系统
// 框 + resizable false + 字典取词标题；建窗 query 带 role/lang（设置窗先例，
// 语言首帧注入防闪变），后续亮暗翻转由 appearance 广播链自动覆盖
//（getAllWindows setBackgroundColor，设置窗同款零接线）。

import { BrowserWindow, dialog, ipcMain } from 'electron'
import { randomUUID } from 'crypto'
import { join, resolve } from 'path'
import { is } from '@electron-toolkit/utils'
import {
  DIALOG_CHANNELS,
  UPDATE_DETAILS_WIDTH,
  CHROME_IMPORT_SHEET_WIDTH,
  PICKER_WINDOW_WIDTH,
  SHEET_FORM_WIDTH,
  WORKSPACE_PICKER_WINDOW_ROLE,
  pickerWindowHeight,
  type PickerSheetCopy,
  type ShowWorkspacePickerPayload,
  type WorkspacePickerContext,
  type WorkspacePickerKind,
  type WorkspacePickerResult
} from '../shared/dialog'
import {
  normalizeProxyConfig,
  SESSION_ID_RE,
  WORKSPACE_ID_RE,
  WORKSPACE_NAME_MAX
} from '../shared/sessions'
import {
  CHROME_IMPORT_POLICIES,
  CHROME_IMPORT_PROGRESS_CHANNEL,
  CHROME_IMPORT_SCOPES,
  chromeConflictLine,
  chromeImportScopeLabelKey,
  type ChromeImportProgress
} from '../shared/chromeImport'
import { isRecord } from '../shared/guards'
import {
  AVAILABLE_IMPORT_SCOPES,
  chromeDetector,
  peekStagedScopes,
  showChromeImportResultDialog
} from './browser/chromeImport'
import { defaultChromeRootDir } from './browser/chromeImport/detect'
import { getAppearanceBackgroundColor, preserveWindowTransparency } from './appearance'
import { installShellInputGuard } from './inputGuard'
import { getCurrentLanguage, t } from './i18n'
import { loadSnapshot } from './store'
import { logFailureAsync } from './ipc-utils'
import type { ResolvedTheme } from '../shared/appearance'

/** kind 白名单（对齐 CONFIRM_KINDS allowlist 先例），白名单外整单拒绝；
 * workspace-move-batch 已于 2026-10-23 随批量多选退役删除 */
const PICKER_KINDS: readonly Exclude<WorkspacePickerKind, 'app-update'>[] = [
  'workspace-move-single',
  'workspace-rename',
  'chrome-import-select',
  'chrome-import-conflict',
  'session-proxy'
]

function isPickerKind(value: string): value is Exclude<WorkspacePickerKind, 'app-update'> {
  return (PICKER_KINDS as readonly string[]).includes(value)
}

/**
 * 在途请求态：模态阻塞主窗输入天然单飞（二次请求不可达），此态是防御面——
 * 陈旧 sheet 窗的迟到 pick 靠 requestId 比对拒绝，重复 show 直接以 cancelled
 * 收敛并留 warn（正常路径不触达）
 */
interface PendingPicker {
  requestId: string
  importSessionId?: string
  chromeFolderOwner?: BrowserWindow
  /** 槽位预留期为 null，上下文组装完成后回填（payload 通道对 null 按无上下文兜底） */
  context: WorkspacePickerContext | null
  resolve: (result: WorkspacePickerResult) => void
  sheet: BrowserWindow | null
}

let pending: PendingPicker | null = null

/**
 * 提交后的导入加载窗口。切换到冲突裁决时由 renderer 关闭，执行时由主进程持有。
 * 非空定时器表示执行尚未接手，允许 renderer 或兜底定时器关闭。
 */
let managedImport: {
  sheet: BrowserWindow
  sessionId: string
  timer: ReturnType<typeof setTimeout> | null
} | null = null

/** keepOpen 加载态兜底时长（对齐 dry-run 最坏路径：钥匙串授权等待上限 20s + 大体量
 *  源快照复制 + 四类型探测——审查 20261028170000 低-8；编排正常远快于此，兜底只防
 *  编排异常卡死模态） */
const MANAGED_SHEET_FALLBACK_MS = 120_000

/** 释放 keepOpen 引用与兜底定时器（关闭路径统一收口） */
function closeManagedImport(sheet: BrowserWindow): void {
  if (managedImport?.sheet !== sheet) return
  if (managedImport.timer !== null) clearTimeout(managedImport.timer)
  managedImport = null
  if (!sheet.isDestroyed()) sheet.destroy()
}

/** 写入开始后由该次导入持有窗口，关闭动作只作用于接手时的窗口。 */
export function holdChromeImportPicker(
  sender: Electron.WebContents,
  sessionId: string
): { close: () => void; report: (progress: ChromeImportProgress) => void } | undefined {
  const current = managedImport
  if (
    !current ||
    current.timer === null ||
    current.sessionId !== sessionId ||
    current.sheet.isDestroyed() ||
    current.sheet.getParentWindow()?.webContents !== sender
  ) {
    return
  }
  clearTimeout(current.timer)
  current.timer = null
  current.sheet.setClosable(false)
  return {
    close: () => closeManagedImport(current.sheet),
    report: (progress) => {
      if (managedImport === current && !current.sheet.isDestroyed()) {
        current.sheet.webContents.send(CHROME_IMPORT_PROGRESS_CHANNEL, progress)
      }
    }
  }
}

/**
 * dry-run 核对段与取消置位的进度转发（2026-12-28 重设计）：按会话匹配 managed
 * sheet 直推，不接管窗口所有权（接管仍走 holdChromeImportPicker——dry-run 期间
 * 兜底定时器未清，窗口随时可被 renderer 关闭切入冲突裁决）。会话不匹配或窗口已
 * 销毁时静默丢弃（进度是尽力而为的展示面，非事实面）。
 */
export function reportChromeImportProgress(
  sessionId: string,
  progress: ChromeImportProgress
): void {
  const current = managedImport
  if (current && current.sessionId === sessionId && !current.sheet.isDestroyed()) {
    current.sheet.webContents.send(CHROME_IMPORT_PROGRESS_CHANNEL, progress)
  }
}

/** 守卫失败统一抛出的业务错误（dialogs.ts 同款文案键） */
function invalidParams(): Error {
  return new Error(t('errors.invalidSessionParams'))
}

/** 入参守卫：kind 白名单 + 按 kind 校验必填数据参数（缺传/类型非法/彼此禁传字段出现，整单拒绝抛业务错误） */
function parsePickerPayload(payload: unknown): ShowWorkspacePickerPayload {
  if (!isRecord(payload)) throw invalidParams()
  const kind = payload.kind
  if (typeof kind !== 'string' || !isPickerKind(kind)) {
    throw invalidParams()
  }
  if (kind === 'chrome-import-select' || kind === 'chrome-import-conflict') {
    // 导入两 kind：sessionId 必填过格式单源；select 禁传 planId、conflict 必填 planId
    // （2026-10-28 权威制：冲突摘要按 planId 从导入暂存现取，renderer 不自报计数）
    if (payload.ids !== undefined || payload.workspaceId !== undefined) throw invalidParams()
    const sessionId = payload.sessionId
    if (typeof sessionId !== 'string' || !SESSION_ID_RE.test(sessionId)) throw invalidParams()
    if (kind === 'chrome-import-select') {
      if (payload.planId !== undefined || payload.keepOpen !== undefined) {
        throw invalidParams()
      }
      return { kind, sessionId }
    }
    const planId = payload.planId
    if (typeof planId !== 'string' || planId === '') throw invalidParams()
    if (payload.keepOpen !== undefined) throw invalidParams()
    return { kind, sessionId, planId }
  }
  if (kind === 'workspace-move-single') {
    if (payload.ids !== undefined || payload.workspaceId !== undefined) throw invalidParams()
    const sessionId = payload.sessionId
    if (typeof sessionId !== 'string' || !SESSION_ID_RE.test(sessionId)) throw invalidParams()
    return { kind, sessionId }
  }
  // workspace-move-batch 分支已于 2026-10-23 随批量多选退役删除（kind 已出白名单）
  if (kind === 'session-proxy') {
    // 独立代理设置：sessionId 必填过格式单源；禁传其余 kind 的数据参数与 keepOpen
    //（互斥校验风格同先例——keepOpen 属导入加载态语义，本 kind 保存即关窗）
    if (
      payload.ids !== undefined ||
      payload.workspaceId !== undefined ||
      payload.planId !== undefined ||
      payload.keepOpen !== undefined
    ) {
      throw invalidParams()
    }
    const sessionId = payload.sessionId
    if (typeof sessionId !== 'string' || !SESSION_ID_RE.test(sessionId)) throw invalidParams()
    return { kind, sessionId }
  }
  // workspace-rename：workspaceId 必填过 WORKSPACE_ID_RE；现名由主进程快照现取（渲染层不传名）
  if (payload.sessionId !== undefined || payload.ids !== undefined) throw invalidParams()
  if (payload.keepOpen !== undefined) throw invalidParams()
  const workspaceId = payload.workspaceId
  if (typeof workspaceId !== 'string' || !WORKSPACE_ID_RE.test(workspaceId)) throw invalidParams()
  return { kind, workspaceId }
}

/**
 * 从权威快照现取组装展示上下文（不经 IPC 传展示字符串，渲染层不持第二份事实）：
 * rename 按目标工作区回填预填现名（currentName），工作区已不存在（弹层窗口期内被
 * 并发删除）返回 null 交由调用方按取消收敛——过期目标不做拒绝式报错；single 列全部
 * 工作区、当前归属行带 current 标记（2026-09-21 用户反馈：当前行不再隐藏，sheet 呈
 * 「当前所在」禁用态作位置指示），showMoveOut = 当前已分组。
 * workspace-move-batch 分支已于 2026-10-23 随批量多选退役删除
 */
async function buildContext(
  request: ShowWorkspacePickerPayload,
  requestId: string,
  parent: BrowserWindow
): Promise<WorkspacePickerContext | null> {
  const snapshot = await loadSnapshot()
  if (request.kind === 'chrome-import-select' || request.kind === 'chrome-import-conflict') {
    // 目标会话存在性现取（弹层窗口期内被并发删除返回 null 交由调用方按取消收敛，
    // 与 rename 目标消失同口径）；select 态 profiles 由探测现取（只读，毫秒级）
    const session = snapshot.sessions.find((s) => s.id === request.sessionId)
    if (!session) return null
    if (request.kind === 'chrome-import-select') {
      let selection
      try {
        selection = await chromeDetector.listProfiles()
      } catch (error) {
        const code = isRecord(error) ? error.code : undefined
        if (process.platform !== 'darwin' || (code !== 'EPERM' && code !== 'EACCES')) throw error
        const current = pending
        if (parent.isDestroyed() || current?.requestId !== requestId) return null

        // 系统选择器由 OS 持有，重复请求不能用 resolveCancelled 关掉它。
        current.chromeFolderOwner = parent
        try {
          const chromeRoot = resolve(defaultChromeRootDir())
          const { canceled, filePaths } = await dialog.showOpenDialog(parent, {
            title: t('chromeImport.dialog.title'),
            message: t('chromeImport.dialog.allowChromeFolder'),
            buttonLabel: t('chromeImport.dialog.allowChromeFolderButton'),
            defaultPath: chromeRoot,
            properties: ['openDirectory', 'noResolveAliases']
          })
          if (canceled || parent.isDestroyed() || pending !== current) return null
          if (filePaths.length !== 1 || resolve(filePaths[0]) !== chromeRoot) {
            showChromeImportResultDialog(() => parent, t('chromeImport.dialog.allowChromeFolder'))
            return null
          }
          // 系统授权后按既有默认目录重新枚举，所选路径不参与导入。
          selection = await chromeDetector.listProfiles()
        } finally {
          delete current.chromeFolderOwner
        }
      }
      return {
        requestId,
        kind: request.kind,
        sessionName: session.name,
        importSessionId: session.id,
        chromeDetected: selection.detected,
        chromeProfiles: selection.profiles,
        // 可选内容类型集：主进程引擎就绪度单源（2026-10-28 四类型；sheet 据此渲染
        // 勾选行，未就绪类型不出现不占位）
        chromeScopes: [...AVAILABLE_IMPORT_SCOPES],
        options: [],
        showMoveOut: false
      }
    }
    // 冲突摘要权威制（2026-10-28）：按 planId 从导入暂存只读现取（只含 conflicts > 0
    // 的 scope，逐类型带单位与计数）；planId 未命中（过期/已消费）返回 null 按取消收敛
    // （parse 已保证 conflict kind 必填 planId，此处类型守卫为防御面）
    const planId = request.planId
    const conflictScopes =
      typeof planId === 'string'
        ? peekStagedScopes(planId)?.filter((item) => item.conflicts > 0)
        : undefined
    if (!conflictScopes || conflictScopes.length === 0) return null
    return {
      requestId,
      kind: request.kind,
      sessionName: session.name,
      importSessionId: session.id,
      chromeConflictScopes: conflictScopes,
      options: [],
      showMoveOut: false
    }
  }
  if (request.kind === 'workspace-rename') {
    const workspace = snapshot.workspaces.find((w) => w.id === request.workspaceId)
    if (!workspace) return null
    return {
      requestId,
      kind: request.kind,
      currentName: workspace.name,
      options: [],
      showMoveOut: false
    }
  }
  if (request.kind === 'workspace-move-single') {
    const session = snapshot.sessions.find((s) => s.id === request.sessionId)
    if (!session) return null
    return {
      requestId,
      kind: request.kind,
      sessionName: session.name,
      options: snapshot.workspaces.map((w) => ({
        id: w.id,
        name: w.name,
        ...(w.id === session.workspaceId ? { current: true } : {})
      })),
      showMoveOut: session.workspaceId !== null
    }
  }
  if (request.kind === 'session-proxy') {
    // 会话名与现有代理配置由权威快照现取（标题插值 / 表单预填 / 清除钮可用性）；
    // targetSessionId 供 sheet 检测按钮锚定该会话分区探测；会话已消失（弹层窗口期
    // 内被并发删除）返回 null 交由调用方按取消收敛——对齐 rename 过期目标先例
    const session = snapshot.sessions.find((s) => s.id === request.sessionId)
    if (!session) return null
    return {
      requestId,
      kind: request.kind,
      sessionName: session.name,
      currentProxy: session.proxy,
      targetSessionId: session.id,
      options: [],
      showMoveOut: false
    }
  }
  // 类型穷尽守卫（审查 20261023145932 低-5）：五 kind 全覆盖后 request.kind 收敛为
  // never——新增 WorkspacePickerKind 漏分支时下方调用编译报错（早于运行时暴露）
  return assertUnhandledPickerKind(request.kind)
}

/** never 参数 = kind 分支全覆盖的类型证明；到达即理论不可达，留痕后抛业务错误 */
function assertUnhandledPickerKind(kind: never): never {
  console.warn('[dialog] 工作区选择框上下文组装遭遇未覆盖 kind（理论不可达）:', kind)
  throw invalidParams()
}

/** pending 兜底收敛：取消路径（Esc/关窗/父窗级联/重复请求）一律 cancelled（契约二值诚实） */
function resolveCancelled(reason: string): void {
  if (!pending) return
  console.warn(`[dialog] 工作区选择框以取消收敛（${reason}）`)
  const { resolve, sheet } = pending
  pending = null
  resolve({ status: 'cancelled' })
  // 上一请求未收敛即被二次 show 取代时，旧 sheet 一并关闭（模态期用户路径不可达，防御面）
  if (sheet && !sheet.isDestroyed()) sheet.close()
}

/** 更新详情只接受可信更新域传入的快照，复用原生sheet和请求生命周期。 */
export function showUpdateDetailsWindow(
  parent: BrowserWindow,
  update: UpdateSnapshot,
  deps: { getResolvedTheme: () => ResolvedTheme }
): Promise<WorkspacePickerResult> {
  if (pending || managedImport || parent.isDestroyed())
    return Promise.resolve({ status: 'cancelled' })
  return new Promise((resolve) => {
    const requestId = randomUUID()
    const context: WorkspacePickerContext = {
      requestId,
      kind: 'app-update',
      options: [],
      showMoveOut: false,
      updateDetails: structuredClone(update)
    }
    pending = { requestId, context, resolve, sheet: null }
    try {
      openSheet(parent, deps, context)
    } catch (error) {
      console.warn('[updates] 更新日志窗口打开失败:', error)
      resolveCancelled('更新窗口打开失败')
    }
  })
}

export function registerWorkspacePickerIpc(deps: {
  /** 主窗口解析（parent 归属 + sender 白名单判据；macOS 关窗期间为 null → cancelled） */
  getMainWindow: () => BrowserWindow | null
  /** 当前解析主题（建窗背景色，设置窗同款注入） */
  getResolvedTheme: () => ResolvedTheme
}): void {
  // show：主窗 shell 触发（sender 白名单 = 主窗，对齐 settings:open 先例）——守卫 →
  // 同步预留 pending 槽位（取消上一请求 + 立即占位，检查与赋值之间不得插入 await，
  // 否则并发二次 show 在模态生效前的窗口期互顶、首请求 resolve 丢失——审查中 1）→
  // 槽位占位后异步组装上下文（快照现取）→ 建模态子窗，等 pick/closed 收敛后返回
  // 结论。主窗缺失（macOS 关窗期间不可达入口）、会话已消失、组装失败一律
  // cancelled，不抛错
  ipcMain.handle(
    DIALOG_CHANNELS.showWorkspacePicker,
    (event, payload: unknown): Promise<WorkspacePickerResult> =>
      logFailureAsync(
        DIALOG_CHANNELS.showWorkspacePicker,
        payload,
        async (): Promise<WorkspacePickerResult> => {
          const request = parsePickerPayload(payload)
          const mainWindow = deps.getMainWindow()
          if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
            console.warn('[dialog] 拒绝非主窗来源的工作区选择框请求')
            return { status: 'cancelled' }
          }
          return new Promise<WorkspacePickerResult>((resolve) => {
            if (managedImport || pending?.chromeFolderOwner === mainWindow) {
              resolve({ status: 'cancelled' })
              return
            }
            if (pending) {
              resolveCancelled('二次 show（模态生效前的并发窗口，防御面）')
            }
            const requestId = randomUUID()
            const importSessionId =
              request.kind === 'chrome-import-select' || request.kind === 'chrome-import-conflict'
                ? request.sessionId
                : undefined
            pending = { requestId, context: null, resolve, sheet: null, importSessionId }
            void (async () => {
              try {
                const context = await buildContext(request, requestId, mainWindow)
                // 槽位仍归属本请求且上下文就绪：回填并开 sheet；否则（会话已消失 /
                // 组装失败 / 槽位已被防御路径接管）按取消收敛本请求
                if (pending && pending.requestId === requestId && context) {
                  pending.context = context
                  openSheet(mainWindow, deps, context)
                  return
                }
              } catch (error) {
                console.warn(
                  '[dialog] 工作区选择框上下文组装失败:',
                  error instanceof Error ? error.message : String(error)
                )
                if (pending?.requestId === requestId && request.kind === 'chrome-import-select') {
                  resolveCancelled('Chrome 导入窗口打开失败')
                  showChromeImportResultDialog(
                    () => mainWindow,
                    t('chromeImport.dialog.loadFailed')
                  )
                  return
                }
              }
              if (pending && pending.requestId === requestId) {
                resolve({ status: 'cancelled' })
                pending = null
              }
            })()
          })
        },
        'dialog'
      )
  )

  // payload：sheet 页面拉取展示上下文（仅认在途 sheet 窗 webContents，其他来源返回
  // null——sheet 页面按空态兜底渲染并允许关闭）
  ipcMain.handle(DIALOG_CHANNELS.workspacePickerPayload, (event): WorkspacePickerContext | null => {
    if (!pending || !pending.context || !pending.sheet || pending.sheet.isDestroyed()) return null
    if (event.sender !== pending.sheet.webContents) return null
    if (pending.context.kind === 'app-update' && event.senderFrame !== event.sender.mainFrame)
      return null
    return pending.context
  })

  // pick：sheet 页面提交（仅认 sheet 窗；requestId 不匹配即拒绝——陈旧窗口的
  // 迟到提交不命中）；按 pending kind 分流校验与收敛：选择场景 workspaceId 必填
  // （null = 移出未分组），重命名场景只带 name（主进程守卫 trim 非空 + 长度上限，
  // 拒绝时 sheet 保持开启可再编辑——正常路径保存钮空禁用不可达，防御面）；命中即
  // resolve 结论并关窗，closed 钩子见 pending 已清零 no-op
  ipcMain.handle(DIALOG_CHANNELS.workspacePickerPick, (event, payload: unknown): { ok: true } => {
    if (!isRecord(payload) || typeof payload.requestId !== 'string') {
      throw invalidParams()
    }
    if (!pending || !pending.sheet || pending.sheet.isDestroyed()) return { ok: true }
    if (event.sender !== pending.sheet.webContents) return { ok: true }
    if (payload.requestId !== pending.requestId) {
      console.warn('[dialog] 工作区选择框收到 requestId 不匹配的迟到提交，已忽略')
      return { ok: true }
    }
    // 跨 kind 互斥字段单点防御（独立代理审查低）：proxy 为 session-proxy 结论专属，
    // 其余 kind 载荷出现即载荷串染，整单拒绝（其余分支各自的禁传清单维持原样）
    if (pending.context?.kind !== 'session-proxy' && payload.proxy !== undefined) {
      throw invalidParams()
    }
    if (
      pending.context?.kind !== 'app-update' &&
      (payload.updateVersion !== undefined || payload.updateAction !== undefined)
    )
      throw invalidParams()
    let result: WorkspacePickerResult
    if (pending.context?.kind === 'app-update') {
      if (event.senderFrame !== event.sender.mainFrame) throw invalidParams()
      const details = pending.context.updateDetails
      const version = details?.downloadedVersion ?? details?.candidateVersion
      const action = details?.downloadedVersion ? 'install' : 'download'
      if (!version || payload.updateVersion !== version || payload.updateAction !== action)
        throw invalidParams()
      if (
        Object.keys(payload).some(
          (key) => !['requestId', 'updateVersion', 'updateAction'].includes(key)
        )
      )
        throw invalidParams()
      result = { status: 'update-action', version, action }
    } else if (pending.context?.kind === 'workspace-rename') {
      if (payload.workspaceId !== undefined || payload.keepOpen !== undefined) throw invalidParams()
      const name = typeof payload.name === 'string' ? payload.name.trim() : ''
      if (!name || name.length > WORKSPACE_NAME_MAX) {
        console.warn('[dialog] 工作区重命名提交被守卫拒绝（空名或超长），sheet 保持开启')
        return { ok: true }
      }
      result = { status: 'submitted', name }
    } else if (pending.context?.kind === 'chrome-import-select') {
      if (payload.workspaceId !== undefined || payload.policy !== undefined) throw invalidParams()
      if (payload.keepOpen !== true) throw invalidParams()
      const profileDir = payload.profileDir
      if (typeof profileDir !== 'string' || profileDir.trim() === '') throw invalidParams()
      if (
        !Array.isArray(payload.scopes) ||
        payload.scopes.length === 0 ||
        !payload.scopes.every((item) => typeof item === 'string')
      ) {
        throw invalidParams()
      }
      // scopes 闭集守卫重排（跨 IPC 载荷不可信任，白名单外静默剔除）
      const selected = new Set<string>(payload.scopes as string[])
      const scopes = CHROME_IMPORT_SCOPES.filter((scope) => selected.has(scope))
      if (scopes.length === 0) throw invalidParams()
      result = { status: 'chrome-import-picked', profileDir: profileDir.trim(), scopes }
    } else if (pending.context?.kind === 'chrome-import-conflict') {
      if (payload.workspaceId !== undefined || payload.profileDir !== undefined) {
        throw invalidParams()
      }
      if (payload.scopes !== undefined || payload.keepOpen !== true) throw invalidParams()
      const policy = payload.policy
      if (
        typeof policy !== 'string' ||
        !(CHROME_IMPORT_POLICIES as readonly string[]).includes(policy)
      ) {
        throw invalidParams()
      }
      result = {
        status: 'chrome-import-policy',
        policy: policy as (typeof CHROME_IMPORT_POLICIES)[number]
      }
    } else if (pending.context?.kind === 'session-proxy') {
      // 独立代理提交：proxy 必填（null = 清除回直连，合法语义对齐 set-note 空串
      // 先例）；非 null 须过 normalizeProxyConfig 守卫，非法拒绝、sheet 保持不关
      //（对齐 rename 拒绝先例——正常路径保存钮空值已禁不可达，防御面）；禁传
      // 其余 kind 的结论参数与 keepOpen（保存即关窗语义）
      if (
        payload.workspaceId !== undefined ||
        payload.name !== undefined ||
        payload.profileDir !== undefined ||
        payload.scopes !== undefined ||
        payload.policy !== undefined ||
        payload.keepOpen !== undefined
      ) {
        throw invalidParams()
      }
      if (payload.proxy === undefined) throw invalidParams()
      const proxy = payload.proxy === null ? null : normalizeProxyConfig(payload.proxy)
      if (payload.proxy !== null && proxy === null) {
        console.warn('[dialog] 代理设置提交被守卫拒绝（配置非法），sheet 保持开启')
        return { ok: true }
      }
      result = { status: 'session-proxy-submitted', proxy }
    } else {
      if (payload.keepOpen !== undefined) throw invalidParams()
      const wid = payload.workspaceId
      if (wid === undefined || (wid !== null && typeof wid !== 'string')) throw invalidParams()
      result = { status: 'picked', workspaceId: wid }
    }
    const { resolve, importSessionId } = pending
    const sheet = pending.sheet
    pending = null
    resolve(result)
    if (payload.keepOpen === true && importSessionId) {
      // 等待探测或执行接管。执行接管后取消该兜底，写入未结束时主窗保持模态。
      const timer = setTimeout(() => {
        console.warn('[dialog] 导入加载态 sheet 超时未关闭，兜底自动关')
        closeManagedImport(sheet)
      }, MANAGED_SHEET_FALLBACK_MS)
      timer.unref?.()
      managedImport = { sheet, sessionId: importSessionId, timer }
      return { ok: true }
    }
    // 窗口关闭走 closed 钩子自清引用；此处 pending 已前置清零，钩子 no-op
    sheet.close()
    return { ok: true }
  })

  // renderer 只关闭尚未由执行接手的导入窗口，如切入冲突裁决或探测失败。
  ipcMain.handle(DIALOG_CHANNELS.workspacePickerClose, (event): { ok: true } => {
    const mainWindow = deps.getMainWindow()
    if (!mainWindow || event.sender !== mainWindow.webContents) return { ok: true }
    if (managedImport?.timer) closeManagedImport(managedImport.sheet)
    return { ok: true }
  })

  // resize（2026-12-28 重设计二轮）：导入 sheet 高度自适应——渲染层按页面真实内容
  // 高（.picker-body 实测，height:auto + min-height:100vh 布局）回报目标内容高度，
  // 主进程照设；估算公式只定首帧，建窗后由本通道收敛到真实排版（估行与真实字体
  // 折行的偏差、sheet 附加扣减的时序差，一并消除）。重复/等值调用幂等（等值不重设），
  // 只认发起方对应的在途 sheet；高度越界（防御面）直接忽略
  ipcMain.handle(DIALOG_CHANNELS.workspacePickerResize, (event, payload: unknown): { ok: true } => {
    const sheet =
      pending && !pending.sheet?.isDestroyed() && event.sender === pending.sheet?.webContents
        ? pending.sheet
        : managedImport &&
            !managedImport.sheet.isDestroyed() &&
            event.sender === managedImport.sheet.webContents
          ? managedImport.sheet
          : null
    if (!sheet) return { ok: true }
    const height =
      typeof payload === 'object' &&
      payload !== null &&
      typeof (payload as { height?: unknown }).height === 'number'
        ? (payload as { height: number }).height
        : NaN
    if (!Number.isInteger(height) || height < 150 || height > 800) return { ok: true }
    const [width, current] = sheet.getContentSize()
    if (current !== height) sheet.setContentSize(width, height)
    return { ok: true }
  })

  console.log(
    `[dialog] 工作区选择模态框已注册（${Object.keys(DIALOG_CHANNELS).length - 1} 条 picker 通道）`
  )
}

/**
 * 建模态子窗（每次请求新建，低频操作不做复用池——与地址栏建议子窗的懒建池场景
 * 不同）：darwin frame:false 无框 sheet，win/linux 系统框 + resizable false + 字典
 * 取词标题；useContentSize 精确按上下文合成内容高度（sheet 随内容定高）；
 * ready-to-show 显窗防白屏；防误刷新守卫与标题覆盖拦截对齐设置窗先例。
 * closed 钩子在 pending 仍在途时兜底 resolve cancelled（Esc/关窗/父窗级联全覆盖）
 */
/**
 * 建窗高度用的界面文案：会换行的勾选标签、冲突说明与摘要按真实文案估行数（估算器在
 * shared/dialog.ts；摘要拼装与 sheet 页面共用 chromeConflictLine 单源，两处各拼一份
 * 就会对不上页面排版）
 */
function sheetCopy(context: WorkspacePickerContext): PickerSheetCopy {
  if (context.kind === 'chrome-import-select') {
    return {
      scopeLabels: (context.chromeScopes ?? []).map((scope) => t(chromeImportScopeLabelKey(scope)))
    }
  }
  if (context.kind === 'chrome-import-conflict') {
    const scopes = context.chromeConflictScopes ?? []
    return {
      conflictDesc: t('chromeImport.conflict.baseDesc'),
      conflictLines: scopes.map((item) => chromeConflictLine(item, t))
    }
  }
  return {}
}

function openSheet(
  mainWindow: BrowserWindow,
  deps: { getResolvedTheme: () => ResolvedTheme },
  context: WorkspacePickerContext
): void {
  const sheetCopyData = sheetCopy(context)
  const contentHeight = pickerWindowHeight(context, sheetCopyData)
  const width =
    context.kind === 'app-update'
      ? UPDATE_DETAILS_WIDTH
      : context.kind === 'session-proxy'
        ? SHEET_FORM_WIDTH
        : context.kind === 'chrome-import-select' || context.kind === 'chrome-import-conflict'
          ? CHROME_IMPORT_SHEET_WIDTH
          : PICKER_WINDOW_WIDTH
  const sheet = new BrowserWindow({
    width,
    // darwin 创建期补偿（实测 sheet 附加扣减 28px，见 ready-to-show 复核注释）——
    // 首帧即正确尺寸，滑出动画不带二次形变
    height: contentHeight + (process.platform === 'darwin' ? 28 : 0),
    useContentSize: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    // win/linux 系统框需要标题；darwin 无框不展示（title 仍归窗口本体语义）。
    // session-proxy 标题 {name} 插值（会话名经上下文快照现取）
    title:
      context.kind === 'app-update'
        ? t('updates.detailsTitle')
        : context.kind === 'workspace-rename'
          ? t('sessions.workspaceSwitcher.renameModalTitle')
          : context.kind === 'chrome-import-select' || context.kind === 'chrome-import-conflict'
            ? t('chromeImport.dialog.title')
            : context.kind === 'session-proxy'
              ? t('sessions.sessionProxy.sheetTitle', { name: context.sessionName ?? '' })
              : t('sessions.moveModal.titleFallback'),
    autoHideMenuBar: true,
    // darwin 无框 sheet 走原生 vibrancy: 'sheet' 与 OS 原生圆角裁切（页内不自绘 CSS
    // border-radius，避免与系统原生圆角叠出四角白边）
    ...(process.platform === 'darwin'
      ? {
          frame: false as const,
          vibrancy: 'sheet' as const,
          visualEffectState: 'active' as const
        }
      : {}),
    backgroundColor:
      process.platform === 'darwin'
        ? '#00000000'
        : getAppearanceBackgroundColor(deps.getResolvedTheme()),
    parent: mainWindow,
    modal: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      ...(context.kind === 'app-update' ? { backgroundThrottling: false } : {})
    }
  })
  // darwin 透明材质底（原生 vibrancy + --sheet-material 染色）：跳过外观循环的整窗
  // setBackgroundColor（拖拽虚影/气泡先例）
  if (process.platform === 'darwin') preserveWindowTransparency(sheet)

  // 拖动期 vibrancy 降级（2026-12-28 用户反馈：导入 sheet 拖动卡顿明显）：无框
  // vibrancy 窗在拖动的每一帧都要对身后大面积父窗内容重新高斯模糊（WindowServer
  // 逐帧成本，macOS 26/27 非不透明窗口的已知代价）。降级语义——窗口真实位移
  // （'move' 事件）期间临时停用 vibrancy、落同外观窗口底色（叠加页面自身
  // --sheet-material 0.93 染色后整体近乎实色），位移停止约 220ms 后恢复毛玻璃：
  // 静止观感不变，拖动中近似实色换流畅。窗口保持 preserveWindowTransparency 登记
  // （WeakSet 不回收），外观同步循环不会插手降级期的底色。只挂导入两 kind——
  // 唯一带 app-region: drag 拖拽热区的 sheet（其余 kind 无拖拽区，不牵连）
  if (
    process.platform === 'darwin' &&
    (context.kind === 'chrome-import-select' || context.kind === 'chrome-import-conflict')
  ) {
    /** 位移停止后恢复毛玻璃的静默时长 */
    const DRAG_DEGRADE_RESTORE_MS = 220
    /** 建窗/滑出动画阶段系统也会触发 move，show 起该时长内的位移一律忽略（防刚开就闪实色） */
    const SHEET_SLIDE_IGNORE_MS = 600
    let shownAt = 0
    let restoreTimer: ReturnType<typeof setTimeout> | null = null
    // 导入两 kind ready-to-show 后恒 show（agent-debug 隐藏仅 app-update），以显窗
    // 时刻作为滑出动画计时起点
    sheet.once('ready-to-show', () => {
      shownAt = Date.now()
    })
    sheet.on('move', () => {
      if (sheet.isDestroyed()) return
      // 未显窗（shownAt 未落）或滑出动画期内的系统位移不算真实拖动
      if (shownAt === 0 || Date.now() - shownAt < SHEET_SLIDE_IGNORE_MS) return
      if (restoreTimer === null) {
        // 首次真实位移：停用 vibrancy（WindowServer 不再逐帧重模糊）并落同外观底色
        sheet.setVibrancy(null)
        sheet.setBackgroundColor(getAppearanceBackgroundColor(deps.getResolvedTheme()))
        console.log('[dialog] 导入 sheet 拖动中，临时停用 vibrancy 降级为实色底')
      } else {
        clearTimeout(restoreTimer)
      }
      // 连续位移只刷新恢复定时器；静默约 220ms 后恢复毛玻璃
      restoreTimer = setTimeout(() => {
        restoreTimer = null
        if (sheet.isDestroyed()) return
        sheet.setVibrancy('sheet')
        sheet.setBackgroundColor('#00000000')
        console.log('[dialog] 导入 sheet 拖动结束，恢复 vibrancy 毛玻璃透明底')
      }, DRAG_DEGRADE_RESTORE_MS)
      restoreTimer.unref?.()
    })
    // 关窗路径清恢复定时器（降级中途关闭不留悬空句柄）
    sheet.once('closed', () => {
      if (restoreTimer !== null) {
        clearTimeout(restoreTimer)
        restoreTimer = null
      }
    })
  }
  if (pending) pending.sheet = sheet

  // 防误刷新守卫（主窗/独立窗/设置窗同规则共用）
  installShellInputGuard(sheet.webContents)
  // 标题归主进程管理（win/linux 系统框；拦截 renderer 页面 document.title 覆盖）
  sheet.on('page-title-updated', (event) => event.preventDefault())
  sheet.once('ready-to-show', () => {
    if (sheet.isDestroyed()) return
    if (!(context.kind === 'app-update' && process.argv.includes('--agent-debug'))) sheet.show()
    // macOS sheet 附加时系统扣减标准标题条高度（实测恒定 −28px，frame:false 亦然；
    // Windows/Linux 理论不失配）——显窗后复核内容高度，失配即重申，flex 列布局
    // 才不会被压缩出内滚
    if (sheet.getContentSize()[1] !== contentHeight) {
      sheet.setContentSize(width, contentHeight)
    }
  })
  // 窗口任何路径关闭：keepOpen 加载态引用一并释放（兜底定时器同步清）；在途请求
  // 兜底以取消收敛
  sheet.once('closed', () => {
    closeManagedImport(sheet)
    if (pending && pending.sheet === sheet) {
      resolveCancelled('sheet 窗口关闭（Esc/关闭钮/父窗级联）')
    }
  })

  // 同 renderer 入口 + role/lang query（设置窗同款首帧注入；无框 sheet 无需
  // chrome 参数）；catch 静默关闭期在途加载的 ERR_ABORTED（close 触发 unload 竞态）
  const query = new URLSearchParams({
    role: WORKSPACE_PICKER_WINDOW_ROLE,
    lang: getCurrentLanguage()
  })
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    sheet
      .loadURL(`${process.env['ELECTRON_RENDERER_URL']}?${query.toString()}`)
      .catch(() => undefined)
  } else {
    sheet
      .loadFile(join(__dirname, '../renderer/index.html'), { query: Object.fromEntries(query) })
      .catch(() => undefined)
  }
  console.log(`[dialog] 工作区选择模态框已创建（requestId=${context.requestId}）`)
}
