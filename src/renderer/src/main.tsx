import { useUpdatesStore } from './stores/updates'
import './assets/app.css'

import { Suspense, lazy, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import OmniboxSuggestWindow from './components/browser/OmniboxSuggestWindow'
import ExtensionsPanelWindow from './components/browser/ExtensionsPanelWindow'
import SplitPickerWindow from './components/browser/SplitPickerWindow'
import { EXTENSIONS_PANEL_WINDOW_ROLE } from '../../shared/extensionsPanel'
import { FIND_BAR_WINDOW_ROLE } from '../../shared/findBarWindow'
import { SPLIT_PICKER_WINDOW_ROLE } from '../../shared/splitPicker'
import { useAppearanceStore } from './stores/appearance'
import { useBrowserStore, windowIdentity } from './stores/browser'
import { bootstrapLanguage, useI18nStore } from './stores/i18n'
import { useSessionsStore } from './stores/sessions'
import { useSettingsStore } from './stores/settings'
import { bootstrapThemeTokens } from './theme'
import { SETTINGS_WINDOW_ROLE } from '../../shared/settings'
import { WORKSPACE_PICKER_WINDOW_ROLE } from '../../shared/dialog'
import { CAPTURE_EDITOR_WINDOW_ROLE, CAPTURE_FEEDBACK_WINDOW_ROLE } from '../../shared/capture'
import { attachCaptureFeedbackData } from './components/browser/captureFeedbackData'
import { attachExtensionsPanelData } from './components/browser/extensionsPanelData'
import { attachNativeEditing } from './nativeEditing'

// App 惰性加载（审查修复轮低 8）：子窗角色（?role=omnibox-suggest / ?role=settings）
// 只渲染轻量组件，不必加载 App 图（antd/组件全图随 App chunk 分流）；主窗与
// 独立窗首帧经 Suspense fallback=null 过渡，加载完成后照常绘制
const App = lazy(() => import('./App'))

// 设置窗壳体同款惰性分流（设置专项阶段一）：阶段一只有三组分组标题骨架
const SettingsWindow = lazy(() => import('./components/SettingsWindow'))

// 工作区选择模态框渲染端（原生 sheet 专项，?role=workspace-picker）：同款惰性分流
const WorkspacePickerWindow = lazy(() => import('./components/WorkspacePickerWindow'))

// 悬浮截图反馈条子窗渲染端（快速截图专项反馈轮三，?role=capture-feedback）：同建议
// 子窗形态的纯展示端
const CaptureFeedbackWindow = lazy(() => import('./components/browser/CaptureFeedbackWindow'))

// 扩展面板子窗渲染端（原生子窗口化，2026-12-10 图标网格重构）：零重依赖，直接同步引入避免首帧延时
// （数据由宿主 shell 经 show 全量推送，pick 经主进程转发）

// 截图编辑子窗渲染端（截图编辑器专项，?role=capture-editor）：独立 BrowserWindow
// （settings 窗单例先例）挂本 renderer 包进入该角色——编辑器本体（Konva Stage 工具
// 集与产出链，components/browser/captureEditor/）；react-konva/konva 随本懒加载
// chunk 分流，不进主包
const CaptureEditorWindow = lazy(() => import('./components/browser/captureEditor/EditorWindow'))

// 主题 token 首帧注入（设置专项阶段五）：首帧亮暗由 renderer bootstrap 直接读
// matchMedia 定值（建窗 query sys 契约已随主题色三选退役；运行期主题变更经
// appearance:changed 推送收敛）。求值期同步执行、先于 role 分流与 createRoot——
// 设置窗 / 建议子窗 / 主窗与独立窗分支全覆盖，首帧先于 React 提交
bootstrapThemeTokens()

// 平台窗体标记（建窗 query winc 转发为 body data 属性）：Windows（wco）的字距归零等
// 平台分流样式经 body[data-winc] 消费；macOS/Linux 无 winc 不落标记
const wincParam = new URLSearchParams(window.location.search).get('winc')
if (wincParam) document.body.dataset.winc = wincParam

// macOS 标记（sheet 圆角/材质等平台分流样式经 body[data-os] 消费）：建窗 query 无平台
// 信息的子窗（sheet 家族）经 navigator.platform 判定——Electron 渲染进程恒同步可用
if (navigator.platform.includes('Mac')) document.body.dataset.os = 'mac'

// 语言首帧注入（设置专项阶段六 i18n）：建窗 URL query 的 lang 是主进程建窗注入的
// 首帧初始值契约，求值期同步定 i18n 镜像初值——先于 role 分流与一切渲染，四角色
// 全覆盖；isSupportedLanguage 校验，非法/缺省忽略走默认中文，英文窗首帧不闪中文
bootstrapLanguage(new URLSearchParams(window.location.search).get('lang'))

const role = new URLSearchParams(window.location.search).get('role')

// 设置窗角色先行分流（设置专项阶段一，?role=settings）：单例设置子窗由主进程加载
// 本 renderer 包进入该角色。不初始化 sessions/browser store（无会话面板与浏览区）；
// 阶段二起初始化 appearance 只读镜像（设置窗外观行显示真实当前模式）。壳体主题仍走
// CSS 媒体查询：app.css 的暗色 token 经 prefers-color-scheme 随主进程 nativeTheme
// .themeSource 自动翻转（与建窗注入的 backgroundColor 同源对账）
if (role === SETTINGS_WINDOW_ROLE) {
  void useUpdatesStore.getState().init()
  document.body.dataset.role = SETTINGS_WINDOW_ROLE
  // 外观行只读镜像自阶段二初始化（兑现阶段一「阶段二再议」备注）：init 先订阅后拉取，
  // 有 in-flight 防重入与失败容错——失败不阻塞壳体渲染，保留 CSS 媒体查询主题；阶段三
  // 起设置窗同时消费与写入（外观行 onChange 经 setMode）
  void useAppearanceStore.getState().init()
  // 设置值域镜像自阶段四初始化（主页行受控值与写入）；失败不阻塞壳体渲染
  void useSettingsStore.getState().init()
  // 语言镜像自阶段六初始化（语言行受控值与写入 + ConfigProvider locale）：首帧语言
  // 已由 bootstrapLanguage 按 query 定值，init 只做 changed 订阅与真值校准；失败
  // 不阻塞壳体渲染
  void useI18nStore.getState().init()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Suspense fallback={null}>
        <SettingsWindow />
      </Suspense>
    </StrictMode>
  )
} else if (role === 'omnibox-suggest') {
  document.body.dataset.role = 'omnibox-suggest'
  // 语言镜像订阅（阶段六 i18n）：建议子窗是懒建复用池，语言切换不重建已存活子窗，
  // 文案更新只能靠 settings:changed 推送——仅 init i18n 镜像（失败不阻塞面板渲染）；
  // 不初始化 sessions/browser/settings 等其他 store 的现状保持不变
  void useI18nStore.getState().init()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <OmniboxSuggestWindow />
    </StrictMode>
  )
} else if (role === EXTENSIONS_PANEL_WINDOW_ROLE) {
  document.body.dataset.role = EXTENSIONS_PANEL_WINDOW_ROLE
  attachExtensionsPanelData()
  // 扩展面板子窗（原生子窗口化专项）：同建议子窗形态——仅 init i18n 镜像（懒建复用
  // 池，语言切换经 settings:changed 推送），不初始化其他 store（内容由主进程 data
  // 推送，纯展示零自治；pick 上报经主进程转发回宿主 shell）
  void useI18nStore.getState().init()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ExtensionsPanelWindow />
    </StrictMode>
  )
} else if (role === FIND_BAR_WINDOW_ROLE) {
  document.body.dataset.role = FIND_BAR_WINDOW_ROLE
  // 页内查找悬浮卡子窗（真悬浮专项）：同扩展面板子窗形态——仅 init i18n 镜像
  //（懒建复用池，语言切换经 settings:changed 推送），不初始化其他 store（查找
  // 状态机唯一在宿主 shell，子窗受控渲染 data 推送，输入/动作上报回 shell）
  void useI18nStore.getState().init()
  const FindBarWindow = lazy(() => import('./components/browser/FindBarWindow'))
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Suspense fallback={null}>
        <FindBarWindow />
      </Suspense>
    </StrictMode>
  )
} else if (role === SPLIT_PICKER_WINDOW_ROLE) {
  document.body.dataset.role = SPLIT_PICKER_WINDOW_ROLE
  // 分栏布局选择器子窗（分栏 B7）：同扩展面板子窗形态——仅 init i18n 镜像（懒建
  // 复用池，语言切换经 settings:changed 推送），不初始化其他 store（当前布局由宿主
  // shell 经 show 推送，纯展示零自治；pick 上报经主进程转发回宿主 shell 调
  // store.applySplitPreset）。data 订阅在 SplitPickerWindow 模块求值期同步建立
  //（组件零重依赖直接同步引入，无懒 chunk 时序窗）
  void useI18nStore.getState().init()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <SplitPickerWindow />
    </StrictMode>
  )
} else if (role === WORKSPACE_PICKER_WINDOW_ROLE) {
  document.body.dataset.role = WORKSPACE_PICKER_WINDOW_ROLE
  // 工作区选择模态框（原生 sheet 专项）：同建议子窗形态——仅 init i18n 镜像（一次性
  // 窗口秒级存活，语言切换经订阅兜底），不初始化 sessions/browser/settings store
  //（展示上下文由主进程经 payload 通道现取，页面零事实）
  void useI18nStore.getState().init()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Suspense fallback={null}>
        <WorkspacePickerWindow />
      </Suspense>
    </StrictMode>
  )
} else if (role === CAPTURE_FEEDBACK_WINDOW_ROLE) {
  document.body.dataset.role = CAPTURE_FEEDBACK_WINDOW_ROLE
  // 悬浮截图反馈条子窗（快速截图专项反馈轮三）：同建议子窗形态——仅 init i18n 镜像
  //（懒建复用池，语言切换经 settings:changed 推送），不初始化其他 store（内容由
  // 主进程 feedback-data 推送，纯展示零自治）。
  // feedback-data 订阅在**入口求值期**同步挂接（2026-10-14 首现丢失缺陷修复）：
  // 主进程在 dom-ready 冲洗 pendingData，而组件是 React.lazy 懒 chunk、求值晚于
  // dom-ready——订阅留在组件内首推必丢（时序依据见 captureFeedbackData.ts 头注）
  attachCaptureFeedbackData()
  void useI18nStore.getState().init()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Suspense fallback={null}>
        <CaptureFeedbackWindow />
      </Suspense>
    </StrictMode>
  )
} else if (role === CAPTURE_EDITOR_WINDOW_ROLE) {
  document.body.dataset.role = CAPTURE_EDITOR_WINDOW_ROLE
  // 截图编辑子窗：同建议子窗形态——仅 init i18n 镜像（语言切换经 settings:changed
  // 推送），不初始化 sessions/browser 等其他 store（图源由主进程 get-edit-image 拉取，
  // 编辑态窗内自持）
  void useI18nStore.getState().init()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Suspense fallback={null}>
        <CaptureEditorWindow />
      </Suspense>
    </StrictMode>
  )
} else {
  void useUpdatesStore.getState().init()
  const detachNativeEditing = attachNativeEditing()
  import.meta.hot?.dispose(detachNativeEditing)
  // 外观镜像独立初始化：失败时保留首帧的系统 media query 结果，不阻塞会话与浏览器恢复。
  // 独立窗口同走此链路（各窗实例自拉取），与主窗口主题保持一致。
  void useAppearanceStore.getState().init()
  // 设置值域镜像（阶段四，主页按钮消费）：与快照守卫无耦合，不进 sessions→browser
  // 串行链，与 browser.init 并行即可
  void useSettingsStore.getState().init()
  // 语言镜像（阶段六 i18n，主窗与独立窗共用此分支）：失败不阻塞会话与浏览器恢复，
  // 首帧语言已由 bootstrapLanguage 按 query 定值
  void useI18nStore.getState().init()

  if (windowIdentity.mode === 'main') {
    // 首帧前从主进程加载状态；init 内部有防重入守卫，StrictMode 下安全。
    // 顺序约束（阶段 4）：sessions.init 必须先行完成再 init browser——browser store 的快照
    // 守卫以 sessions 的 activeId 为准，而 browser:get-state（主进程同步 handler）几乎必然
    // 先于 sessions:list（异步读盘）resolve；并发触发会把启动期合法快照误判过期丢弃，
    // 右侧卡死在零会话空态（波次 4 检查点实测并修复的竞态）
    void useSessionsStore
      .getState()
      .init()
      .then(() => useBrowserStore.getState().init())
      .catch(() => undefined)
  } else {
    // 独立窗口不初始化 sessions store（无会话面板，作用域会话由建窗 query 绑定）：
    // browser 守卫按 windowId 比对、不依赖 activeId，上述串行约束不存在，直接 init
    void useBrowserStore.getState().init()
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Suspense fallback={null}>
        <App />
      </Suspense>
    </StrictMode>
  )
}
