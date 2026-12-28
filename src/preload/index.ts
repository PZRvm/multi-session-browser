import { UPDATE_CHANNELS, type UpdateSnapshot } from '../shared/updates'
import { webUtils, contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { BROWSER_CHANNELS } from '../shared/browser'
import { TOOLBAR_TOOLTIP_CHANNELS } from '../shared/toolbarTooltip'
import type { ToolbarTooltipPayload } from '../shared/toolbarTooltip'
import type {
  ApplySplitPresetPayload,
  BrowserSnapshot,
  CloseTabPayload,
  FindStartPayload,
  FindStopPayload,
  FocusPanePayload,
  PopupTabMenuPayload,
  FoundInPageResult,
  NavigatePayload,
  NewTabPayload,
  OkResult as BrowserOkResult,
  PanesBoundsPayload,
  ReorderTabsPayload,
  SetSplitRatioPayload,
  SplitPaneCommandPayload,
  SwitchTabPayload,
  TabDragEndPayload,
  TabDragHoverPayload,
  TabDragInsertPayload,
  TabDragOutcome,
  TabDragStartPayload,
  TabstripRectPayload
} from '../shared/browser'
import { HISTORY_CHANNELS } from '../shared/history'
import type { HistoryChangedPayload, HistoryEntry } from '../shared/history'
import { OMNIBOX_SUGGEST_CHANNELS } from '../shared/omniboxSuggest'
import { EXTENSIONS_PANEL_CHANNELS } from '../shared/extensionsPanel'
import { SPLIT_PICKER_CHANNELS } from '../shared/splitPicker'
import { FIND_BAR_CHANNELS } from '../shared/findBarWindow'
import type {
  FindBarActionPayload,
  FindBarDataPayload,
  FindBarInputPayload,
  FindBarShowPayload
} from '../shared/findBarWindow'
import type {
  SplitPickerDataPayload,
  SplitPickerPickedPayload,
  SplitPickerPickPayload,
  SplitPickerShowPayload
} from '../shared/splitPicker'
import type {
  OmniboxSuggestDataPayload,
  OmniboxSuggestHoverPayload,
  OmniboxSuggestPickPayload,
  OmniboxSuggestShowPayload,
  OmniboxSuggestShowResult
} from '../shared/omniboxSuggest'
import type {
  ExtensionsPanelDataPayload,
  ExtensionsPanelPickedPayload,
  ExtensionsPanelPickPayload,
  ExtensionsPanelShowPayload
} from '../shared/extensionsPanel'
import { CHROME_IMPORT_CHANNELS, CHROME_IMPORT_PROGRESS_CHANNEL } from '../shared/chromeImport'
import type {
  ChromeImportCancelPayload,
  ChromeImportCancelResult,
  ChromeImportOptions,
  ChromeImportPlan,
  ChromeImportProgress,
  ChromeImportResolution,
  ChromeImportResult,
  ChromeProfilesPayload
} from '../shared/chromeImport'
import { CAPTURE_CHANNELS } from '../shared/capture'
import type {
  CaptureBeginPayload,
  CaptureBeginResult,
  CaptureFeedbackActionPayload,
  CaptureFeedbackDataPayload,
  CaptureFeedbackShowPayload,
  CaptureDismissRequestPayload,
  CaptureEditApplyPayload,
  CaptureEditImagePayload,
  CaptureResult,
  CaptureSavePayload,
  CaptureSaveResult,
  CaptureState,
  CaptureStopResult
} from '../shared/capture'
import { APPEARANCE_CHANNELS } from '../shared/appearance'
import type { AppearanceSnapshot, SetAppearanceModePayload } from '../shared/appearance'
import { SESSIONS_CHANNELS } from '../shared/sessions'
import type {
  BatchDeleteSessionsPayload,
  CheckProxyPayload,
  CloneSessionPayload,
  CreateSessionPayload,
  CreateWorkspacePayload,
  DeleteSessionPayload,
  DeleteWorkspacePayload,
  MoveSessionToWorkspacePayload,
  OkResult,
  PopupRowMenuPayload,
  PopupWorkspaceMenuPayload,
  ProxyCheckResult,
  RenameSessionPayload,
  RowMenuActionPayload,
  SessionAnchorUpdate,
  WorkspaceMenuActionPayload,
  RenameWorkspacePayload,
  ReorderSessionsPayload,
  ReorderWorkspacesPayload,
  SessionsSnapshot,
  SetActiveSessionPayload,
  SetActiveWorkspacePayload,
  SetNotePayload,
  SetProxyPayload,
  StoredSession,
  StoredWorkspace
} from '../shared/sessions'
import { SETTINGS_CHANNELS } from '../shared/settings'
import type {
  OkResult as SettingsOkResult,
  SetHomepagePayload,
  SetLanguagePayload,
  SetShowCapturePayload,
  SetShowRecorderPayload,
  SettingsAppInfo,
  SettingsSnapshot,
  SetConfirmSessionDeletePayload,
  SetConfirmExtensionUninstallPayload
} from '../shared/settings'
import { DIALOG_CHANNELS } from '../shared/dialog'
import { isNativeEditCommand, NATIVE_EDITING_CHANNELS } from '../shared/nativeEditing'
import type { NativeEditCommand } from '../shared/nativeEditing'
import { EXTENSIONS_CHANNELS } from '../shared/extensions/management'
import type {
  ConfirmDestructivePayload,
  ConfirmDestructiveResult,
  ConfirmWorkspaceDeletePayload,
  ShowWorkspacePickerPayload,
  WorkspaceDeleteChoice,
  WorkspacePickerContext,
  WorkspacePickerPickPayload,
  WorkspacePickerResult
} from '../shared/dialog'

// Custom APIs for renderer
const api = {
  updates: {
    getState: () => ipcRenderer.invoke(UPDATE_CHANNELS.state),
    showDetails: () => ipcRenderer.invoke(UPDATE_CHANNELS.details),
    check: () => ipcRenderer.invoke(UPDATE_CHANNELS.check),
    download: () => ipcRenderer.invoke(UPDATE_CHANNELS.download),
    install: () => ipcRenderer.invoke(UPDATE_CHANNELS.install),
    onChanged: (cb: (state: UpdateSnapshot) => void) => {
      const listener = (_event: IpcRendererEvent, state: UpdateSnapshot): void => cb(state)
      ipcRenderer.on(UPDATE_CHANNELS.changed, listener)
      return () => ipcRenderer.removeListener(UPDATE_CHANNELS.changed, listener)
    }
  },
  nativeEditing: {
    onCommand: (callback: (command: NativeEditCommand) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, command: unknown): void => {
        if (isNativeEditCommand(command)) callback(command)
      }
      ipcRenderer.on(NATIVE_EDITING_CHANNELS.command, listener)
      return () => ipcRenderer.removeListener(NATIVE_EDITING_CHANNELS.command, listener)
    }
  },
  toolbarTooltip: {
    show: (payload: ToolbarTooltipPayload): Promise<void> =>
      ipcRenderer.invoke(TOOLBAR_TOOLTIP_CHANNELS.show, payload),
    hide: (): Promise<void> => ipcRenderer.invoke(TOOLBAR_TOOLTIP_CHANNELS.hide)
  },
  appearance: {
    getState: (): Promise<AppearanceSnapshot> => ipcRenderer.invoke(APPEARANCE_CHANNELS.getState),
    setMode: (payload: SetAppearanceModePayload): Promise<AppearanceSnapshot> =>
      ipcRenderer.invoke(APPEARANCE_CHANNELS.setMode, payload),
    onChanged: (callback: (snapshot: AppearanceSnapshot) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, snapshot: AppearanceSnapshot): void => {
        callback(snapshot)
      }
      ipcRenderer.on(APPEARANCE_CHANNELS.changed, listener)
      return () => {
        ipcRenderer.removeListener(APPEARANCE_CHANNELS.changed, listener)
      }
    }
  },
  sessions: {
    list: (): Promise<SessionsSnapshot> => ipcRenderer.invoke(SESSIONS_CHANNELS.list),
    create: (payload: CreateSessionPayload): Promise<StoredSession> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.create, payload),
    rename: (payload: RenameSessionPayload): Promise<StoredSession> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.rename, payload),
    // 会话备注编辑（2026-09-18 增量）：trim 后空串 = 清除备注，合法提交非拒绝
    setNote: (payload: SetNotePayload): Promise<StoredSession> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.setNote, payload),
    delete: (payload: DeleteSessionPayload): Promise<OkResult> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.delete, payload),
    setActive: (payload: SetActiveSessionPayload): Promise<OkResult> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.setActive, payload),
    clone: (payload: CloneSessionPayload): Promise<StoredSession> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.clone, payload),
    // delete-batch 由工作区删除「删除全部会话」处置编排消费（2026-10-23 批量模式退役）
    deleteBatch: (payload: BatchDeleteSessionsPayload): Promise<OkResult> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.deleteBatch, payload),
    // 会话列表排序：只接收当前全部会话 id 的完整顺序（全序），主进程整单校验拒绝制
    reorder: (payload: ReorderSessionsPayload): Promise<OkResult> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.reorder, payload),
    // 工作区六通道（2026-09-15 专项五条；批量移动通道已随 2026-10-23 批量退役删除）：
    // 全部 invoke、零推送（工作区仅主窗左栏操作）
    workspaceCreate: (payload: CreateWorkspacePayload): Promise<StoredWorkspace> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.workspaceCreate, payload),
    workspaceRename: (payload: RenameWorkspacePayload): Promise<StoredWorkspace> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.workspaceRename, payload),
    workspaceDelete: (payload: DeleteWorkspacePayload): Promise<OkResult> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.workspaceDelete, payload),
    workspaceMoveSession: (payload: MoveSessionToWorkspacePayload): Promise<OkResult> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.workspaceMoveSession, payload),
    // 视野切换：id 为 'all'（WORKSPACE_VIEW_ALL 单源）或工作区 id；主进程原子级联
    workspaceSetActive: (payload: SetActiveWorkspacePayload): Promise<OkResult> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.workspaceSetActive, payload),
    // 工作区列表排序（拖动排序专项）：只接收当前全部工作区 id 的完整顺序（全序），
    // 主进程整单校验拒绝制；纯重排不动视野/激活位/激活记忆
    workspaceReorder: (payload: ReorderWorkspacesPayload): Promise<OkResult> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.workspaceReorder, payload),
    // 独立代理增量（2026-10-15）：保存（proxy 非空）/ 清除（null），返回更新后快照
    setProxy: (payload: SetProxyPayload): Promise<StoredSession> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.setProxy, payload),
    // 独立代理增量（2026-10-15）：按草稿值探测该会话出口 IP（三态失败如实分类，不落盘）
    checkProxy: (payload: CheckProxyPayload): Promise<ProxyCheckResult> =>
      ipcRenderer.invoke(SESSIONS_CHANNELS.checkProxy, payload),
    // 行原生菜单增量（2026-10-15 反馈轮四）：请求主进程在指定视口坐标弹出系统原生菜单
    popupRowMenu: (payload: PopupRowMenuPayload): void => {
      ipcRenderer.send(SESSIONS_CHANNELS.popupRowMenu, payload)
    },
    // 行原生菜单增量（2026-10-15 反馈轮四）：订阅菜单项点击结论（定向推回发起窗口）
    onRowMenuAction: (callback: (payload: RowMenuActionPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: RowMenuActionPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(SESSIONS_CHANNELS.rowMenuAction, listener)
      return () => {
        ipcRenderer.removeListener(SESSIONS_CHANNELS.rowMenuAction, listener)
      }
    },
    // 工作区原生菜单增量（2026-10-27）：请求主进程在指定视口坐标弹出工作区原生菜单
    popupWorkspaceMenu: (payload: PopupWorkspaceMenuPayload): void => {
      ipcRenderer.send(SESSIONS_CHANNELS.workspacePopupMenu, payload)
    },
    // 工作区原生菜单增量（2026-10-27）：订阅菜单项点击结论（定向推回发起窗口）
    onWorkspaceMenuAction: (
      callback: (payload: WorkspaceMenuActionPayload) => void
    ): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: WorkspaceMenuActionPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(SESSIONS_CHANNELS.workspaceMenuAction, listener)
      return () => {
        ipcRenderer.removeListener(SESSIONS_CHANNELS.workspaceMenuAction, listener)
      }
    },
    // 会话事实变更订阅（恢复出厂增量）：回调收完整快照，收方以快照权威接管；
    // 退订必须 removeListener 同一 listener
    onChanged: (callback: (snapshot: SessionsSnapshot) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, snapshot: SessionsSnapshot): void => {
        callback(snapshot)
      }
      ipcRenderer.on(SESSIONS_CHANNELS.changed, listener)
      return () => {
        ipcRenderer.removeListener(SESSIONS_CHANNELS.changed, listener)
      }
    },
    // 会话落盘锚点订阅（导航/标题去抖落盘成功后推送）：回调收单会话锚点窄载荷，
    // 收方按 id 只更新对应条目的 pageTitle/lastUrl（零 resync）
    onAnchorChanged: (callback: (update: SessionAnchorUpdate) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, update: SessionAnchorUpdate): void => {
        callback(update)
      }
      ipcRenderer.on(SESSIONS_CHANNELS.anchorChanged, listener)
      return () => {
        ipcRenderer.removeListener(SESSIONS_CHANNELS.anchorChanged, listener)
      }
    }
  },
  browser: {
    getState: (): Promise<BrowserSnapshot> => ipcRenderer.invoke(BROWSER_CHANNELS.getState),
    newTab: (payload?: NewTabPayload): Promise<BrowserSnapshot> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.newTab, payload ?? {}),
    closeTab: (payload: CloseTabPayload): Promise<BrowserSnapshot> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.closeTab, payload),
    switchTab: (payload: SwitchTabPayload): Promise<BrowserSnapshot> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.switchTab, payload),
    // 同窗格 Tab 重排（栏内拖拽排序，2026-12-11 载荷增 paneId）：ids 为该窗格全部
    // Tab id 的无重复全序，整单校验不匹配拒绝（renderer 据失败回滚本地预览序）
    reorderTabs: (payload: ReorderTabsPayload): Promise<BrowserSnapshot> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.reorderTabs, payload),
    mergeToMain: (): Promise<BrowserOkResult> => ipcRenderer.invoke(BROWSER_CHANNELS.mergeToMain),
    navigate: (payload: NavigatePayload): Promise<BrowserSnapshot> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.navigate, payload),
    back: (): Promise<BrowserSnapshot> => ipcRenderer.invoke(BROWSER_CHANNELS.back),
    forward: (): Promise<BrowserSnapshot> => ipcRenderer.invoke(BROWSER_CHANNELS.forward),
    reload: (): Promise<BrowserSnapshot> => ipcRenderer.invoke(BROWSER_CHANNELS.reload),
    stop: (): Promise<BrowserSnapshot> => ipcRenderer.invoke(BROWSER_CHANNELS.stop),
    // 分栏布局矩形上报（2026-12-11）：container + 窗格矩形列表，未列出的窗格按收起处理
    setBounds: (payload: PanesBoundsPayload): Promise<BrowserOkResult> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.setBounds, payload),
    // 分栏命令四条（2026-12-11，2026-12-12 增 split-pane；契约见 shared/browser.ts 头注）：
    // applySplitPreset 切预设（仅单窗格可用）、setSplitRatio 提交分界线比例（主进程钳制）、
    // focusPane 焦点窗格切换（先发本命令再发具体命令，同源有序）、
    // splitPane 已分栏窗格按方向拆分（方向须为 allowedSplitDirections 允许项，不允许主进程 no-op）
    // closePane 关闭窗格命令已随 2026-12-14 窗格关闭钮下线退役删除
    // popupTabMenu：tab 原生右键菜单弹出请求（2026-12-14 交互调整，on 单向，照
    // popup-row-menu 先例）——菜单点击在主进程直连执行，快照广播闭环
    popupTabMenu: (payload: PopupTabMenuPayload): void => {
      ipcRenderer.send(BROWSER_CHANNELS.popupTabMenu, payload)
    },
    applySplitPreset: (payload: ApplySplitPresetPayload): Promise<BrowserSnapshot> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.applySplitPreset, payload),
    splitPane: (payload: SplitPaneCommandPayload): Promise<BrowserSnapshot> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.splitPane, payload),
    setSplitRatio: (payload: SetSplitRatioPayload): Promise<BrowserSnapshot> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.setSplitRatio, payload),
    focusPane: (payload: FocusPanePayload): Promise<BrowserSnapshot> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.focusPane, payload),
    toggleDevTools: (): Promise<BrowserSnapshot> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.toggleDevTools),
    closeDevTools: (): Promise<BrowserSnapshot> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.closeDevTools),
    // 拖拽手势（阶段 9）：dragStart 开启主进程拖拽会话（同会话窗口悬停轮询），
    // dragEnd 上报落点屏幕坐标并取回裁决结果（TabDragOutcome）
    dragStart: (payload: TabDragStartPayload): Promise<BrowserOkResult> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.dragStart, payload),
    dragEnd: (payload: TabDragEndPayload): Promise<TabDragOutcome> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.dragEnd, payload),
    // 拖入插入位上报（阶段 10）：尽力而为 hint——主进程无 hint/陈旧时回退末位追加
    dragInsert: (payload: TabDragInsertPayload): Promise<BrowserOkResult> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.dragInsert, payload),
    // Tab 栏矩形上报（拖出裁决修订）：fire-and-forget 布局通道——TabStrip 挂载/resize
    // 上报视口矩形、卸载上报零矩形清除；主进程据此做 Tab 栏命中裁决
    reportTabstripRect: (payload: TabstripRectPayload): Promise<BrowserOkResult> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.reportTabstripRect, payload),
    // 页内查找（Chrome find-in-page 对齐）：findStart 对激活 Tab 发起/步进查找，
    // findStop 结束会话（缺省清除高亮）且主进程随即归还页面焦点；计数经 onFindResult 推送
    findStart: (payload: FindStartPayload): Promise<BrowserOkResult> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.findStart, payload),
    findStop: (payload?: FindStopPayload): Promise<BrowserOkResult> =>
      ipcRenderer.invoke(BROWSER_CHANNELS.findStop, payload ?? {}),
    // 地址栏历史补全（契约见 shared/history.ts）：拉取当前作用域会话的全量历史镜像；
    // 建议检索在 renderer 本地完成，编辑期零 IPC
    getHistory: (): Promise<HistoryEntry[]> => ipcRenderer.invoke(HISTORY_CHANNELS.get),
    // 历史变化增量推送：payload.entry 按 url 并入镜像；订阅/退订照 onDragHover 惯例
    onHistoryChanged: (callback: (payload: HistoryChangedPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: HistoryChangedPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(HISTORY_CHANNELS.changed, listener)
      return () => {
        ipcRenderer.removeListener(HISTORY_CHANNELS.changed, listener)
      }
    },
    // 推送订阅：listener 内剥离 ipc 事件对象，renderer 回调只收 payload；退订必须 removeListener 同一 listener
    onStateChanged: (callback: (snapshot: BrowserSnapshot) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, snapshot: BrowserSnapshot): void => {
        callback(snapshot)
      }
      ipcRenderer.on(BROWSER_CHANNELS.stateChanged, listener)
      return () => {
        ipcRenderer.removeListener(BROWSER_CHANNELS.stateChanged, listener)
      }
    },
    onFocusAddress: (callback: () => void): (() => void) => {
      const listener = (): void => {
        callback()
      }
      ipcRenderer.on(BROWSER_CHANNELS.focusAddress, listener)
      return () => {
        ipcRenderer.removeListener(BROWSER_CHANNELS.focusAddress, listener)
      }
    },
    // 拖拽悬停推送（主进程 → 同会话窗口广播）：同 onStateChanged 的订阅/退订惯例
    onDragHover: (callback: (payload: TabDragHoverPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: TabDragHoverPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(BROWSER_CHANNELS.dragHover, listener)
      return () => {
        ipcRenderer.removeListener(BROWSER_CHANNELS.dragHover, listener)
      }
    },
    // 页面聚焦态 Cmd/Ctrl+F 唤起 shell 查找栏的推送（focusAddress 同构，无载荷）
    onFindRequest: (callback: () => void): (() => void) => {
      const listener = (): void => {
        callback()
      }
      ipcRenderer.on(BROWSER_CHANNELS.findRequest, listener)
      return () => {
        ipcRenderer.removeListener(BROWSER_CHANNELS.findRequest, listener)
      }
    },
    // found-in-page 计数推送：回调只收结果载荷（Electron 事件对象在此剥离）
    onFindResult: (callback: (result: FoundInPageResult) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, result: FoundInPageResult): void => {
        callback(result)
      }
      ipcRenderer.on(BROWSER_CHANNELS.findResult, listener)
      return () => {
        ipcRenderer.removeListener(BROWSER_CHANNELS.findResult, listener)
      }
    }
  },
  // 地址栏建议原生子窗口（承载机制见 shared/omniboxSuggest.ts 头注释）：宿主 shell
  // 用 show/hide 编排开合 + onHovered/onPicked 消费子窗鼠标转发；子窗用 hover/pick
  // 上报 + onData 接收渲染数据。同一 preload 按窗口角色各取所需
  omniboxSuggest: {
    /** show 返回 canPresent（2026-10-28 融合契约）：主进程裁定面板可否呈现——false
     *  表示工作区空间不足拒绝展示，shell 据此收回融合态（旧回复按当前有效请求核对） */
    show: (payload: OmniboxSuggestShowPayload): Promise<OmniboxSuggestShowResult> =>
      ipcRenderer.invoke(OMNIBOX_SUGGEST_CHANNELS.show, payload),
    hide: (): Promise<BrowserOkResult> => ipcRenderer.invoke(OMNIBOX_SUGGEST_CHANNELS.hide),
    hover: (payload: OmniboxSuggestHoverPayload): Promise<BrowserOkResult> =>
      ipcRenderer.invoke(OMNIBOX_SUGGEST_CHANNELS.hover, payload),
    pick: (payload: OmniboxSuggestPickPayload): Promise<BrowserOkResult> =>
      ipcRenderer.invoke(OMNIBOX_SUGGEST_CHANNELS.pick, payload),
    setMousePassthrough: (enabled: boolean): Promise<BrowserOkResult> =>
      ipcRenderer.invoke(OMNIBOX_SUGGEST_CHANNELS.setMousePassthrough, { enabled }),
    onData: (callback: (payload: OmniboxSuggestDataPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: OmniboxSuggestDataPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(OMNIBOX_SUGGEST_CHANNELS.data, listener)
      return () => {
        ipcRenderer.removeListener(OMNIBOX_SUGGEST_CHANNELS.data, listener)
      }
    },
    onHovered: (callback: (payload: OmniboxSuggestHoverPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: OmniboxSuggestHoverPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(OMNIBOX_SUGGEST_CHANNELS.hovered, listener)
      return () => {
        ipcRenderer.removeListener(OMNIBOX_SUGGEST_CHANNELS.hovered, listener)
      }
    },
    onPicked: (callback: (payload: OmniboxSuggestPickPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: OmniboxSuggestPickPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(OMNIBOX_SUGGEST_CHANNELS.picked, listener)
      return () => {
        ipcRenderer.removeListener(OMNIBOX_SUGGEST_CHANNELS.picked, listener)
      }
    }
  },
  // Chrome 浏览数据导入（契约见 shared/chromeImport.ts）：枚举本机 Chrome profile、
  // dry-run 只读探测（返回冲突摘要并暂存 planId）、execute 消费暂存真正写入目标会话
  // 分区。全部 invoke 零推送；运行时守卫与暂存在主进程 chromeImport/index.ts
  chromeImport: {
    listProfiles: (): Promise<ChromeProfilesPayload> =>
      ipcRenderer.invoke(CHROME_IMPORT_CHANNELS.listProfiles),
    dryRun: (payload: ChromeImportOptions): Promise<ChromeImportPlan> =>
      ipcRenderer.invoke(CHROME_IMPORT_CHANNELS.dryRun, payload),
    execute: (payload: ChromeImportResolution): Promise<ChromeImportResult> =>
      ipcRenderer.invoke(CHROME_IMPORT_CHANNELS.execute, payload),
    /** 取消导入（2026-12-28 双形态）：planId = 清尚未执行的暂存计划；sessionId +
     *  phase = 中断在途核对/写入（写入中断走类型内回滚，结果框如实回报）。无在途
     *  目标返回 cancelled:false（非错误） */
    cancel: (payload: ChromeImportCancelPayload): Promise<ChromeImportCancelResult> =>
      ipcRenderer.invoke(CHROME_IMPORT_CHANNELS.cancel, payload)
  },
  // 快速截图域（契约见 shared/capture.ts）：截图入剪贴板 + 最近一次落盘两 invoke。
  // 原页面聚焦态快捷键触发的回程推送 request 已随 2026-10-29 截图快捷键退役删除。
  // 悬浮反馈条通道（反馈轮三起建，关闭钮增量随 2026-10-14）：
  // show/hide 归宿主 shell（显隐编排），data 归反馈子窗（内容推送），action 归反馈
  // 子窗（「下载」/关闭钮点击上报），downloadRequest / dismissRequest 归宿主 shell
  // （点击回程：汇流 saveLast / 携内容指纹比对镜像后收起）。
  // 录屏面（录屏线 A' 合并融合）：begin/pause/resume/stop 四意图 + stateChanged 订阅；
  // 媒体分块不经本命名空间（采集器专用桥 capturePreload.ts 自持）
  capture: {
    capture: (): Promise<CaptureResult> => ipcRenderer.invoke(CAPTURE_CHANNELS.capture),
    saveLast: (payload: CaptureSavePayload): Promise<CaptureSaveResult> =>
      ipcRenderer.invoke(CAPTURE_CHANNELS.saveLast, payload),
    showFeedback: (payload: CaptureFeedbackShowPayload): Promise<void> =>
      ipcRenderer.invoke(CAPTURE_CHANNELS.showFeedback, payload),
    hideFeedback: (): Promise<void> => ipcRenderer.invoke(CAPTURE_CHANNELS.hideFeedback),
    feedbackAction: (payload: CaptureFeedbackActionPayload): Promise<void> =>
      ipcRenderer.invoke(CAPTURE_CHANNELS.feedbackAction, payload),
    // 截图编辑器四口（2026-10-14 增量）：开窗（宿主/反馈条入口侧）与取图/产出
    // （编辑子窗侧）；取图按 sender 绑定本窗，产出校验本窗 captureId 版本，最近槽仅条件回写
    getEditImage: (): Promise<CaptureEditImagePayload> =>
      ipcRenderer.invoke(CAPTURE_CHANNELS.getEditImage),
    editCopy: (payload: CaptureEditApplyPayload): Promise<void> =>
      ipcRenderer.invoke(CAPTURE_CHANNELS.editCopy, payload),
    editDownload: (payload: CaptureEditApplyPayload): Promise<CaptureSaveResult> =>
      ipcRenderer.invoke(CAPTURE_CHANNELS.editDownload, payload),
    begin: (payload: CaptureBeginPayload): Promise<CaptureBeginResult> =>
      ipcRenderer.invoke(CAPTURE_CHANNELS.begin, payload),
    pause: (): Promise<CaptureState> => ipcRenderer.invoke(CAPTURE_CHANNELS.pause),
    resume: (): Promise<CaptureState> => ipcRenderer.invoke(CAPTURE_CHANNELS.resume),
    stop: (): Promise<CaptureStopResult> => ipcRenderer.invoke(CAPTURE_CHANNELS.stop),
    // 反馈子窗消费：内容推送（主进程 show 时全量发，纯展示零自治）
    onFeedbackData: (callback: (payload: CaptureFeedbackDataPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: CaptureFeedbackDataPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(CAPTURE_CHANNELS.feedbackData, listener)
      return () => {
        ipcRenderer.removeListener(CAPTURE_CHANNELS.feedbackData, listener)
      }
    },
    // 宿主 shell 消费：「下载」点击回程（子窗 action 上报经主进程转发），汇流
    // saveLastCapture（与工具栏钮/快捷键同一动作）
    onDownloadRequest: (callback: () => void): (() => void) => {
      const listener = (): void => {
        callback()
      }
      ipcRenderer.on(CAPTURE_CHANNELS.downloadRequest, listener)
      return () => {
        ipcRenderer.removeListener(CAPTURE_CHANNELS.downloadRequest, listener)
      }
    },
    // 宿主 shell 消费：关闭钮点击回程（子窗 dismiss 上报经主进程转发），携内容
    // 指纹与最近一次 show 镜像比对后收起（防迟到 dismiss 收起新一轮反馈条）
    onDismissRequest: (callback: (payload: CaptureDismissRequestPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: CaptureDismissRequestPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(CAPTURE_CHANNELS.dismissRequest, listener)
      return () => {
        ipcRenderer.removeListener(CAPTURE_CHANNELS.dismissRequest, listener)
      }
    },
    // 录屏状态订阅（全部窗口广播式；录制态胶囊/暂停钮数据源）
    onStateChanged: (callback: (state: CaptureState) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, state: CaptureState): void => {
        callback(state)
      }
      ipcRenderer.on(CAPTURE_CHANNELS.stateChanged, listener)
      return () => {
        ipcRenderer.removeListener(CAPTURE_CHANNELS.stateChanged, listener)
      }
    }
  },
  // 设置域（契约见 shared/settings.ts）：板头齿轮请求主进程打开/聚焦单例设置窗口；
  // 应用菜单路径在主进程内直连不经此通道。阶段三并入关于信息两通道（get-app-info /
  // open-data-dir），阶段四并入值域三通道（get / changed / set-homepage——订阅-推送
  // 返回退订函数的形态对齐 appearance.onChanged 先例）
  settings: {
    open: (): Promise<SettingsOkResult> => ipcRenderer.invoke(SETTINGS_CHANNELS.open),
    getAppInfo: (): Promise<SettingsAppInfo> => ipcRenderer.invoke(SETTINGS_CHANNELS.getAppInfo),
    openDataDir: (): Promise<SettingsOkResult> => ipcRenderer.invoke(SETTINGS_CHANNELS.openDataDir),
    getHomepage: (): Promise<SettingsSnapshot> => ipcRenderer.invoke(SETTINGS_CHANNELS.get),
    setHomepage: (payload: SetHomepagePayload): Promise<SettingsSnapshot> =>
      ipcRenderer.invoke(SETTINGS_CHANNELS.setHomepage, payload),
    // 语言切换（设置专项阶段六）：合法值 = shared/i18n 注册表闭集，主进程守卫承担
    setLanguage: (payload: SetLanguagePayload): Promise<SettingsSnapshot> =>
      ipcRenderer.invoke(SETTINGS_CHANNELS.setLanguage, payload),
    // 工具栏按钮显隐（插件专项收尾）：布尔值守卫在主进程，主窗工具栏经 changed
    // 广播即时收敛
    setShowCapture: (payload: SetShowCapturePayload): Promise<SettingsSnapshot> =>
      ipcRenderer.invoke(SETTINGS_CHANNELS.setShowCapture, payload),
    setShowRecorder: (payload: SetShowRecorderPayload): Promise<SettingsSnapshot> =>
      ipcRenderer.invoke(SETTINGS_CHANNELS.setShowRecorder, payload),
    // 删除会话 / 卸载插件前是否弹确认框（2026-12-14「下次不再提示」）：设置页两个
    // 开关行的写入口，changed 广播同步其余壳层
    setConfirmSessionDelete: (payload: SetConfirmSessionDeletePayload): Promise<SettingsSnapshot> =>
      ipcRenderer.invoke(SETTINGS_CHANNELS.setConfirmSessionDelete, payload),
    setConfirmExtensionUninstall: (
      payload: SetConfirmExtensionUninstallPayload
    ): Promise<SettingsSnapshot> =>
      ipcRenderer.invoke(SETTINGS_CHANNELS.setConfirmExtensionUninstall, payload),
    // setClosePaneAction 关闭窗格处置偏好已随 2026-12-14 窗格关闭钮下线退役删除
    // 恢复出厂（阶段七）：两步确认通过后调用；无 payload，sender 白名单 = 设置窗
    factoryReset: (): Promise<SettingsOkResult> =>
      ipcRenderer.invoke(SETTINGS_CHANNELS.factoryReset),
    onChanged: (callback: (snapshot: SettingsSnapshot) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, snapshot: SettingsSnapshot): void => {
        callback(snapshot)
      }
      ipcRenderer.on(SETTINGS_CHANNELS.changed, listener)
      return () => {
        ipcRenderer.removeListener(SETTINGS_CHANNELS.changed, listener)
      }
    }
  },
  // 窗口壳域（shell 命名空间）已随 2026-10-23 侧边栏收起态退役整体删除
  // 破坏性确认域（契约见 shared/dialog.ts）：删除类二次确认走主进程原生对话框
  // （PRD 4.10），弹框期间页面视图保持可见、不经 overlay 登记收起右区。载荷只带
  // 数据参数，文案由主进程经 main/i18n 语言态复用既有字典键组装；返回
  // { confirmed, suppressNext }——confirmed 仅当用户按下确认按钮，取消/Esc/关闭
  // 一律 false；suppressNext = 确认且勾选「下次不再提示」（仅 session-delete 场景）。
  // 工作区选择模态框（PRD 4.11，2026-09-21 增量）：三通道三侧各取所需——show 归
  // 主窗 shell（发起 + 等待最终结论），payload/pick 归 sheet 页面（拉展示上下文 /
  // 提交选择）；主进程持单请求 pending 态，模态阻塞由窗口系统承担
  extensions: {
    list: (): Promise<import('../shared/extensions/management').ExtensionListResult> =>
      ipcRenderer.invoke(EXTENSIONS_CHANNELS.list),
    installFromStore: (
      id: string
    ): Promise<import('../shared/extensions/management').InstallResult> =>
      ipcRenderer.invoke(EXTENSIONS_CHANNELS.installStore, id),
    importCrx: (): Promise<import('../shared/extensions/management').InstallResult> =>
      ipcRenderer.invoke(EXTENSIONS_CHANNELS.importCrx),
    uninstall: (id: string): Promise<import('../shared/extensions/management').UninstallResult> =>
      ipcRenderer.invoke(EXTENSIONS_CHANNELS.uninstall, id),
    openPopup: (
      id: string,
      anchor: { x: number; y: number }
    ): Promise<{ ok: boolean; error?: string }> =>
      ipcRenderer.invoke(EXTENSIONS_CHANNELS.openPopup, { id, anchor }),
    manage: (): Promise<{ ok: boolean }> => ipcRenderer.invoke(EXTENSIONS_CHANNELS.manage),
    /** 设置窗打开 Chrome 商店：宿主导航激活会话当前标签 */
    openStore: (): Promise<{ ok: boolean; error?: string }> =>
      ipcRenderer.invoke(EXTENSIONS_CHANNELS.openStore),
    /** 拖拽 CRX 导入：path 由 webUtils.getPathForFile 取得（file 落盘路径） */
    importCrxFromPath: (
      path: string
    ): Promise<import('../shared/extensions/management').InstallResult> =>
      ipcRenderer.invoke(EXTENSIONS_CHANNELS.importCrxPath, { path }),
    /** File → 落盘路径（webUtils 必须在 preload 调用；contextBridge 可传 File 对象） */
    getCrxPath: (file: File): string => webUtils.getPathForFile(file),
    /** pins/安装集变更广播订阅：重取 list（list 恒唯一数据源），返回退订函数 */
    onChanged: (callback: () => void): (() => void) => {
      const listener = (): void => callback()
      ipcRenderer.on(EXTENSIONS_CHANNELS.changed, listener)
      return () => {
        ipcRenderer.removeListener(EXTENSIONS_CHANNELS.changed, listener)
      }
    }
  },
  // 扩展面板原生子窗口（承载机制见 shared/extensionsPanel.ts 头注释）：宿主 shell 用
  // show/hide 编排开合 + onPicked/onClosed 消费子窗转发与主进程关闭推送；面板子窗用
  // pick 上报 + onData 接收渲染数据。同一 preload 按窗口角色各取所需
  extensionsPanel: {
    show: (payload: ExtensionsPanelShowPayload): Promise<{ ok: boolean; canPresent: boolean }> =>
      ipcRenderer.invoke(EXTENSIONS_PANEL_CHANNELS.show, payload),
    hide: (): Promise<OkResult> => ipcRenderer.invoke(EXTENSIONS_PANEL_CHANNELS.hide),
    pick: (payload: ExtensionsPanelPickPayload): Promise<OkResult> =>
      ipcRenderer.invoke(EXTENSIONS_PANEL_CHANNELS.pick, payload),
    setMousePassthrough: (enabled: boolean): Promise<OkResult> =>
      ipcRenderer.invoke(EXTENSIONS_PANEL_CHANNELS.setMousePassthrough, { enabled }),
    onData: (callback: (payload: ExtensionsPanelDataPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: ExtensionsPanelDataPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(EXTENSIONS_PANEL_CHANNELS.data, listener)
      return () => {
        ipcRenderer.removeListener(EXTENSIONS_PANEL_CHANNELS.data, listener)
      }
    },
    onPicked: (callback: (payload: ExtensionsPanelPickedPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: ExtensionsPanelPickedPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(EXTENSIONS_PANEL_CHANNELS.picked, listener)
      return () => {
        ipcRenderer.removeListener(EXTENSIONS_PANEL_CHANNELS.picked, listener)
      }
    },
    onClosed: (callback: () => void): (() => void) => {
      const listener = (): void => {
        callback()
      }
      ipcRenderer.on(EXTENSIONS_PANEL_CHANNELS.closed, listener)
      return () => {
        ipcRenderer.removeListener(EXTENSIONS_PANEL_CHANNELS.closed, listener)
      }
    }
  },
  // 分栏布局选择器原生子窗口（承载机制见 shared/splitPicker.ts 头注释；扩展面板
  // 命名空间同构）：宿主 shell 用 show/hide 编排开合 + onPicked/onClosed 消费子窗
  // 转发与主进程关闭推送；选择器子窗用 pick 上报 + onData 接收渲染数据。同一 preload
  // 按窗口角色各取所需
  // 页内查找悬浮卡原生子窗口（承载机制见 shared/findBarWindow.ts 头注释）：宿主 shell
  // 用 show/hide 编排开合 + pushData 推查找瞬态 + onInput/onAction 消费子窗上报；
  // 查找卡子窗用 onData 接收渲染数据 + reportInput/reportAction 上报。同一 preload
  // 按窗口角色各取所需
  findBar: {
    show: (payload: FindBarShowPayload): Promise<{ ok: boolean; canPresent: boolean }> =>
      ipcRenderer.invoke(FIND_BAR_CHANNELS.show, payload),
    hide: (): Promise<OkResult> => ipcRenderer.invoke(FIND_BAR_CHANNELS.hide),
    pushData: (payload: FindBarDataPayload): Promise<OkResult> =>
      ipcRenderer.invoke(FIND_BAR_CHANNELS.data, payload),
    onData: (callback: (payload: FindBarDataPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: FindBarDataPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(FIND_BAR_CHANNELS.data, listener)
      return () => {
        ipcRenderer.removeListener(FIND_BAR_CHANNELS.data, listener)
      }
    },
    reportInput: (payload: FindBarInputPayload): Promise<OkResult> =>
      ipcRenderer.invoke(FIND_BAR_CHANNELS.input, payload),
    reportAction: (payload: FindBarActionPayload): Promise<OkResult> =>
      ipcRenderer.invoke(FIND_BAR_CHANNELS.action, payload),
    /** 阴影环带鼠标穿通切换（issue 2026-12-14 环带吞点击修复）：按光标位置调用 */
    setMousePassthrough: (enabled: boolean): Promise<OkResult> =>
      ipcRenderer.invoke(FIND_BAR_CHANNELS.setMousePassthrough, { enabled }),
    onInput: (callback: (payload: FindBarInputPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: FindBarInputPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(FIND_BAR_CHANNELS.input, listener)
      return () => {
        ipcRenderer.removeListener(FIND_BAR_CHANNELS.input, listener)
      }
    },
    onAction: (callback: (payload: FindBarActionPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: FindBarActionPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(FIND_BAR_CHANNELS.action, listener)
      return () => {
        ipcRenderer.removeListener(FIND_BAR_CHANNELS.action, listener)
      }
    }
  },
  splitPicker: {
    show: (payload: SplitPickerShowPayload): Promise<{ ok: boolean; canPresent: boolean }> =>
      ipcRenderer.invoke(SPLIT_PICKER_CHANNELS.show, payload),
    hide: (): Promise<OkResult> => ipcRenderer.invoke(SPLIT_PICKER_CHANNELS.hide),
    pick: (payload: SplitPickerPickPayload): Promise<OkResult> =>
      ipcRenderer.invoke(SPLIT_PICKER_CHANNELS.pick, payload),
    setMousePassthrough: (enabled: boolean): Promise<OkResult> =>
      ipcRenderer.invoke(SPLIT_PICKER_CHANNELS.setMousePassthrough, { enabled }),
    onData: (callback: (payload: SplitPickerDataPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: SplitPickerDataPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(SPLIT_PICKER_CHANNELS.data, listener)
      return () => {
        ipcRenderer.removeListener(SPLIT_PICKER_CHANNELS.data, listener)
      }
    },
    onPicked: (callback: (payload: SplitPickerPickedPayload) => void): (() => void) => {
      const listener = (_event: IpcRendererEvent, payload: SplitPickerPickedPayload): void => {
        callback(payload)
      }
      ipcRenderer.on(SPLIT_PICKER_CHANNELS.picked, listener)
      return () => {
        ipcRenderer.removeListener(SPLIT_PICKER_CHANNELS.picked, listener)
      }
    },
    onClosed: (callback: () => void): (() => void) => {
      const listener = (): void => {
        callback()
      }
      ipcRenderer.on(SPLIT_PICKER_CHANNELS.closed, listener)
      return () => {
        ipcRenderer.removeListener(SPLIT_PICKER_CHANNELS.closed, listener)
      }
    }
  },
  dialog: {
    confirmDestructive: (payload: ConfirmDestructivePayload): Promise<ConfirmDestructiveResult> =>
      ipcRenderer.invoke(DIALOG_CHANNELS.confirmDestructive, payload),
    // 删除工作区会话处置三选（PRD 4.10，2026-09-24 增量）：结论三态返回，
    // cancel 覆盖全部未确认路径；执行由既有 sessions:delete-batch /
    // workspaces:delete 通道在 renderer 侧编排
    confirmWorkspaceDelete: (
      payload: ConfirmWorkspaceDeletePayload
    ): Promise<WorkspaceDeleteChoice> =>
      ipcRenderer.invoke(DIALOG_CHANNELS.confirmWorkspaceDelete, payload),
    // confirmClosePane 关闭窗格处置选择框已随 2026-12-14 窗格关闭钮下线退役删除
    showWorkspacePicker: (payload: ShowWorkspacePickerPayload): Promise<WorkspacePickerResult> =>
      ipcRenderer.invoke(DIALOG_CHANNELS.showWorkspacePicker, payload),
    workspacePickerPayload: (): Promise<WorkspacePickerContext | null> =>
      ipcRenderer.invoke(DIALOG_CHANNELS.workspacePickerPayload),
    workspacePickerPick: (payload: WorkspacePickerPickPayload): Promise<OkResult> =>
      ipcRenderer.invoke(DIALOG_CHANNELS.workspacePickerPick, payload),
    workspacePickerClose: (): Promise<OkResult> =>
      ipcRenderer.invoke(DIALOG_CHANNELS.workspacePickerClose),
    /** 导入 sheet 首次进入 busy 相位时长出进度块高度（主进程按 sheet 幂等） */
    workspacePickerResize: (payload: { height: number }): Promise<OkResult> =>
      ipcRenderer.invoke(DIALOG_CHANNELS.workspacePickerResize, payload),
    onChromeImportProgress: (callback: (progress: ChromeImportProgress) => void): (() => void) => {
      const handler = (_event: Electron.IpcRendererEvent, progress: ChromeImportProgress): void =>
        callback(progress)
      ipcRenderer.on(CHROME_IMPORT_PROGRESS_CHANNEL, handler)
      return () => ipcRenderer.removeListener(CHROME_IMPORT_PROGRESS_CHANNEL, handler)
    }
  }
}

// 只暴露白名单 api 桥，不再暴露 @electron-toolkit/preload 的 electronAPI
// （其含原始 ipcRenderer 与 process 对象，会让 renderer 绕过 api 白名单任意
// invoke 全部 IPC 通道——安全边界收口，renderer 一律经 window.api 通信）。
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.api = api
}
