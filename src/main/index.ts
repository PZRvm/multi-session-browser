import { registerUpdates } from './updates'
import { updatePolicy } from './updatePolicy'
import { createUpdateTestContext } from './updateTestContext'
import { isExtensionCaptureBusy } from './extensions/shims'
import { isExtensionSessionUnavailable } from './extensions/runtime/lifecycle'
import { isUpdatePreparing, isUpdateInstalling, trackUpdateWork } from './updatePreparation'
import { app, shell, BrowserWindow, Menu, webContents, dialog, session } from 'electron'
import { mkdirSync } from 'fs'
import { join } from 'path'
import { setImmediate as yieldToMain } from 'node:timers/promises'
import { electronApp, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { registerSessionIpc } from './sessions'
import { dialogIconForDarwin, registerDialogIpc } from './dialogs'
import {
  holdChromeImportPicker,
  reportChromeImportProgress,
  registerWorkspacePickerIpc,
  showUpdateDetailsWindow
} from './workspacePickerWindow'
import { registerBrowserIpc } from './browser/ipc'
import { registerToolbarTooltipIpc } from './browser/toolbarTooltip'
import { createTabDragController } from './browser/dragging'
import { createDragPreview } from './browser/dragPreview'
import { createDropHighlight, type DropHighlight } from './browser/dropHighlight'
import {
  createSessionBrowserRegistry,
  partitionFor,
  type SessionBrowserRegistry
} from './browser/registry'
import { createSessionProxyEngine } from './browser/proxy'
import { buildDefaultUserAgent } from './browser/userAgent'
import { createIndependentWindows, type IndependentWindows } from './browser/windows'
import { enableInstantNativeZoom } from './browser/nativeBottomCorners'
import { createOmniboxSuggestWindows, type OmniboxSuggestWindows } from './browser/omniboxSuggest'
import { createExtensionsPanelWindows, type ExtensionsPanelWindows } from './extensions/panel'
import { createSplitPickerWindows, type SplitPickerWindows } from './browser/splitPicker'
import { createFindBarWindows, type FindBarWindows } from './browser/findBarWindow'
import { registerExtensionShims } from './extensions/shims'
import {
  createCaptureFeedbackWindows,
  type CaptureFeedbackWindows
} from './browser/captureFeedbackWindow'
import {
  createCaptureEditorWindowController,
  type CaptureEditorWindowController
} from './browser/captureEditorWindow'
import { installShellInputGuard } from './inputGuard'
import { installWarningChannelFilter } from './warnings'
import { getForeignSnapshotVersion, loadSnapshot, SNAPSHOT_VERSION } from './store'
import {
  createAppearanceController,
  getAppearanceBackgroundColor,
  registerAppearanceIpc,
  registerMaterialWindow
} from './appearance'
import {
  createSettingsWindowController,
  registerSettingsIpc,
  type SettingsWindowController
} from './settingsWindow'
import {
  registerSettingsValueIpc,
  initHomepageCache,
  getHomepageUrl,
  getBootLanguage
} from './settings'
import { registerFactoryResetIpc } from './factoryReset'
import { registerChromeImportIpc } from './browser/chromeImport'
import { registerCaptureIpc } from './browser/capture'
import { registerRecordingIpc, routeBrowserLifecycleToRecording } from './browser/recording'
import collectorPageAsset from './browser/recording/capturePage.html?asset'
import { getCurrentLanguage, initMainProcessLanguage, onMainLanguageChanged, t } from './i18n'
import {
  SESSIONS_CHANNELS,
  type ProxyCheckResult,
  type SessionProxyConfig
} from '../shared/sessions'
import { getAppDisplayNameForOS } from '../shared/appDisplay'
import { BROWSER_CHANNELS, WINDOW_ID_MAIN, browserViewFallbackBackground } from '../shared/browser'
import { chromeOverlaySymbol, themeSolidShell, THEME_TOKENS } from '../shared/themeSystems'
import type { TFunc } from '../shared/i18n'
import { NATIVE_EDITING_CHANNELS, type NativeEditCommand } from '../shared/nativeEditing'

// 测试隔离（必须在 app ready 前执行）：设置 MSB_USER_DATA 环境变量时，应用的
// userData（sessions.json、Partitions 分区数据）整体指向该目录，开发期验证/冒烟
// 永不触碰用户真实数据。背景：2026-09-12 修复轮曾用过期备份还原用户 sessions.json
// 并误删分区目录（见 notes/process.md 执行决策记录「阶段 4 修复轮……数据事故记录」），
// 此后一切运行时验证强制走本隔离。
// 隔离功能验收站点：使用保留测试域，避免第三方插件主动忽略 localhost。
if (process.env['MSB_EXTENSIONS_SELFTEST'] === 'plugins' && !app.isPackaged) {
  app.commandLine.appendSwitch('host-resolver-rules', 'MAP msb-fixture.test 127.0.0.1')
  // 隐藏渲染进程全速运行（审查修复轮：扩展采集窗 show:false 内的取流/转码/下载链
  // 会被 Chromium 后台降级饿死——fetch/FileReader 事件投递停滞，录制收尾永久转圈）。
  // 采集窗是本产品的功能性隐藏窗（录屏编码），非后台杂务，保持与前台同等调度。
  app.commandLine.appendSwitch('disable-renderer-backgrounding')
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
}
declare const __UPDATE_TEST_BUILD__: boolean
const updateTestContext = createUpdateTestContext({
  enabled: __UPDATE_TEST_BUILD__ && process.platform === 'darwin',
  appData: app.getPath('appData'),
  executable: process.execPath,
  currentVersion: app.getVersion()
})
const restoredUpdateTestLaunch = process.env['MSB_USER_DATA'] ? null : updateTestContext.restore()
const isolatedUserData = process.env['MSB_USER_DATA'] || restoredUpdateTestLaunch?.userData
if (__UPDATE_TEST_BUILD__ && !isolatedUserData) {
  throw new Error('更新测试包必须设置 MSB_USER_DATA 隔离目录')
}
if (isolatedUserData) {
  const override = isolatedUserData
  try {
    mkdirSync(override, { recursive: true })
  } catch (error) {
    // fail-fast 保留（隔离目录不可用则无法保证"不触碰真实数据"），但带中文说明退出，
    // 不以原始堆栈裸崩（F4 定案）
    console.error(
      `[main] MSB_USER_DATA 目录创建失败（${override}），退出以保护真实用户数据:`,
      error
    )
    throw error
  }
  app.setPath('userData', override)
}

// 在任何 Session/窗口创建前固定网络 UA；app.setName 仍只负责产品展示名。
app.userAgentFallback = buildDefaultUserAgent(app.userAgentFallback, process.versions.chrome)

// Agent 无焦点调试通道（2026-11-12）：`npm run dev:agent` 经 electron-vite 的 `--`
// 把 --agent-debug 转发进主进程 argv。该模式服务 AI agent 调试：CDP 端口 9222 开给
// 外部调试客户端（chrome-devtools-mcp 等，MCP 配置见 ~/.zcode/cli/config.json 等
// 六处），主窗不显示不激活（showOnce 静默路径），agent 验证全走 CDP 截图/DOM/console，
// 不再反复重启应用抢夺用户前台焦点（绕开 electron/electron#30904 的「show 即激活」
// 框架默认行为）。argv 门控而非环境变量：三个平台 shell 语义一致，脚本零依赖
const isAgentDebug =
  process.argv.includes('--agent-debug') || !!restoredUpdateTestLaunch?.agentDebug
if (isAgentDebug) {
  // appendSwitch 须在 app ready 前执行才有生效窗口（Chromium 开关在命令行阶段读取）
  const port = process.env['MSB_AGENT_DEBUG_PORT'] ?? restoredUpdateTestLaunch?.debugPort ?? '9222'
  app.commandLine.appendSwitch('remote-debugging-port', port)
}

// warning 通道接管（须在任何窗口加载页面前安装——Electron 对失败主 frame 导航的
// 固定警告经此通道打印，拦截见 ./warnings.ts 头注）
installWarningChannelFilter()

// 模块级持有：createWindow 在窗口（重）建时需调用 attachToWindow 重挂当前激活会话的 view，
// 启动恢复亦经此引用（registry 在 app ready 内创建，此前为 null）
let registry: SessionBrowserRegistry | null = null
/** 宿主窗口解析单源（原为四份逐字重复的 getWindow lambda，C 组扫描项）：'main' 走
 * 主窗显式引用、独立窗走登记表现取，一律不缓存（macOS 关窗重建场景） */
function resolveHostWindow(windowId: string): BrowserWindow | null {
  return windowId === WINDOW_ID_MAIN
    ? mainWindow
    : (independentWindowsForAppearance?.getWindowById(windowId) ?? null)
}
// 主窗口显式引用（阶段 7—8）：多窗口后 getAllWindows()[0] 语义漂移——可能取到先建的
// 独立窗口；registry 的 getWindow('main')、ipc 定向推送、会话状态推送均经此引用。
// macOS 关窗期间自然为 null（closed 置空），重开由 activate → createWindow 回填
let mainWindow: BrowserWindow | null = null
// 外观控制器先于登记表创建，主题回调经此晚绑定引用同步独立窗WCO。
let independentWindowsForAppearance: IndependentWindows | null = null
// 建议子窗池（原生子窗口化专项）：宿主窗口 closed 级联销毁各自子窗——主窗 closed
// 钩子与独立窗 onWindowClosed 回调经此引用（whenReady 内创建，回调触发时必已就绪）
let suggestWindows: OmniboxSuggestWindows | null = null
let extensionsPanelWindows: ExtensionsPanelWindows | null = null
// 页内查找悬浮卡子窗池（2026-12-14 真悬浮专项）：宿主窗口 closed 级联销毁各自子窗
//（同建议子窗池）；whenReady 创建回填
let findBarWindows: FindBarWindows | null = null
// 分栏布局选择器子窗池（分栏 B7）：宿主窗口 closed 级联销毁各自子窗——主窗 closed
// 钩子与独立窗 onWindowClosed 调用（同建议子窗池）；whenReady 创建回填
let splitPickerWindows: SplitPickerWindows | null = null

// 截图反馈子窗池（快速截图专项反馈轮三）：宿主窗口 closed 级联销毁各自子窗——
// 主窗 closed 钩子与独立窗 onWindowClosed 调用（同建议子窗池）；whenReady 创建回填
let captureFeedbackWindows: CaptureFeedbackWindows | null = null
// 拖拽落点高亮覆盖层（分栏 B8，透明 WebContentsView「网页盖网页」载体）：随拖拽会话
// 挂/摘（dragging.ts 轮询驱动），宿主窗口 closed 级联 dispose（同建议子窗池接线）——
// 主窗 closed 钩子与独立窗 onWindowClosed 调用；whenReady 创建回填
let dragDropHighlight: DropHighlight | null = null
// 设置窗控制器（设置专项阶段一）：单例设置子窗的创建/聚焦/主窗级联——应用菜单
//「设置… ⌘,」直连 open()（模块级晚绑定：菜单安装先于控制器创建，click 触发必在
// 用户交互时、控制器已就绪），板头齿轮经设置域 open IPC 通道；主窗 closed 钩子经
// 此引用级联关闭设置窗（whenReady 内创建，此前为 null）
let settingsWindowController: SettingsWindowController | null = null
let checkForAppUpdates: ReturnType<typeof registerUpdates> | undefined
// 截图编辑子窗控制器（截图编辑器增量步骤 3）：单例编辑子窗的创建/聚焦/主窗级联——
// 宿主 open-editor IPC 与反馈条「编辑」钮两入口都在 registerCaptureIpc 内经此引用
// 触达（含编辑子窗专属通道的 sender 白名单判据）；主窗 closed 钩子级联关闭、退出前
// 清理（whenReady 内创建，此前为 null）
let captureEditorWindowController: CaptureEditorWindowController | null = null
// 启动快照的全量会话 id 缓存（独立代理专项步骤 2）：注入代理引擎作 login 反查兜底集
// （覆盖「会话存在但从未应用」的场景；运行期增量由 registry 的读盘应用点并入引擎）
let knownSessionIds: readonly string[] = []
const appearanceController = createAppearanceController({
  // 主题表面变化出口（2026-09-25 立项亮暗翻转；2026-10-30 chrome 表面主题化专项扩义
  // 为亮暗或主题色任一变化即通知，按对去重在控制器内）：registry 晚于外观控制器初始
  // 化（whenReady 内创建），启动窗口期空值静默跳过
  onThemeSurfaceChanged: (snapshot) => {
    // WebContentsView 兜底底色只随亮暗：页面画布中性底不随主题三系（2026-10-30
    // 专项裁定，DESIGN「兜底底色」条目；browserViewFallbackBackground 恒中性常量）
    registry?.applyFallbackBackground(browserViewFallbackBackground(snapshot.resolvedTheme))
    // 仅主窗和独立浏览窗使用WCO；其他子窗保留系统框，不能调用setTitleBarOverlay。
    if (process.platform !== 'win32') return
    const overlayWindows = [
      mainWindow,
      ...(independentWindowsForAppearance?.listAll().map((entry) => entry.win) ?? [])
    ]
    for (const win of overlayWindows) {
      if (!win || win.isDestroyed()) continue
      // 原生 API 边界调用包 try-catch（dock.setIcon 同款先例，审查 20261030135910
      // 中-1）：overlay 配色是纯视觉增益，失败仅中文告警——不得阻断主题切换（路径一
      // 经 setMode 上抛即 IPC 拒绝），更不得沿 nativeTheme updated 事件
      // 路径（handleNativeThemeUpdated → syncSnapshot → 本回调）以未捕获异常崩进程
      try {
        win.setTitleBarOverlay({
          color: themeSolidShell(snapshot.resolvedTheme),
          symbolColor: chromeOverlaySymbol(snapshot.resolvedTheme)
        })
      } catch (error) {
        console.warn('[main] WCO overlay 配色同步失败（不影响主题切换）:', error)
      }
    }
  }
})

function runNativeEditCommand(command: NativeEditCommand): void {
  const focused = webContents.getFocusedWebContents()
  if (!focused || focused.isDestroyed()) return
  const owner = BrowserWindow.fromWebContents(focused)
  let browserShell = false
  if (owner?.webContents === focused && registry) {
    try {
      registry.resolveSenderScope(focused)
      browserShell = true
    } catch {
      // 设置窗、选择窗等不是浏览器壳，保留其原生编辑。
    }
  }
  if (browserShell) focused.send(NATIVE_EDITING_CHANNELS.command, command)
  else focused[command]()
}

function openFindForFocusedPage(): void {
  if (!registry || isUpdatePreparing()) return
  const page = webContents.getFocusedWebContents()
  if (!page || page.isDestroyed()) return
  const owner = BrowserWindow.fromWebContents(page)
  if (!owner || owner.isDestroyed()) return
  const windowId = owner === mainWindow ? WINDOW_ID_MAIN : String(owner.id)
  if (registry.getActiveWebContents(windowId) !== page) return
  if (registry.getSnapshot(windowId).htmlFullscreen) return
  owner.webContents.focus()
  owner.webContents.send(BROWSER_CHANNELS.findRequest)
}

/**
 * 安装应用菜单（替代 Electron 默认英文菜单；阶段六参数化为 installAppMenu(t)——文案
 * 经 shared/i18n 字典 menu 命名空间取词，语言切换由 onMainLanguageChanged 回调重建，
 * 只换 label：结构、加速键与 click 晚绑定一律不动）。默认菜单的问题有二：
 * ① macOS 菜单栏恒显示（autoHideMenuBar 仅影响 Win/Linux），英文 File/Edit/View
 *   违反界面语言产品原则；② 默认 File/View 角色带 ⌘W（关窗）/⌘R（重载 shell）
 *   等加速键，与产品键位（⌘W 关 Tab、⌘R 刷页面）语义冲突，且菜单加速键优先于
 *   before-input-event——故直接裁掉 File/View 菜单，只保留 mac 文本编辑必需的
 *   Edit 角色与窗口管理项。
 */
function installAppMenu(t: TFunc): void {
  const appName = t('common.appName')
  const appMenu =
    process.platform === 'darwin'
      ? {
          label: appName,
          submenu: [
            { role: 'about' as const, label: t('menu.about', { name: appName }) },
            // 设置入口（设置专项阶段一）：macOS「偏好设置」惯例位——关于之后、服务
            // 分隔线之前，加速键 CmdOrCtrl+,；click 经模块级控制器晚绑定（菜单安装
            // 先于控制器创建，触发时必已就绪）。仅 darwin 加此项——Win/Linux 菜单栏
            // 默认隐藏（autoHideMenuBar），设置发现路径只有板头齿轮（PRD 3.8.1）
            {
              label: t('menu.settings'),
              accelerator: 'CmdOrCtrl+,',
              click: () => settingsWindowController?.open()
            },
            ...(updatePolicy.showHeaderEntry || updatePolicy.showSettingsEntry
              ? [
                  {
                    label: t('updates.check'),
                    click: (): void => {
                      if (!checkForAppUpdates) return
                      if (!mainWindow) createWindow()
                      void checkForAppUpdates().catch((error: unknown) =>
                        console.warn('应用菜单检查更新失败:', error)
                      )
                    }
                  }
                ]
              : []),
            { type: 'separator' as const },
            { role: 'services' as const, label: t('menu.services') },
            { type: 'separator' as const },
            { role: 'hide' as const, label: t('menu.hide', { name: appName }) },
            { role: 'hideOthers' as const, label: t('menu.hideOthers') },
            { role: 'unhide' as const, label: t('menu.unhide') },
            { type: 'separator' as const },
            { role: 'quit' as const, label: t('menu.quit', { name: appName }) }
          ]
        }
      : { label: appName, submenu: [{ role: 'quit' as const, label: t('menu.quitSimple') }] }
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      appMenu,
      {
        label: t('menu.edit'),
        submenu: [
          {
            id: 'native-edit-undo',
            label: t('menu.undo'),
            accelerator: 'CmdOrCtrl+Z',
            click: () => runNativeEditCommand('undo')
          },
          {
            id: 'native-edit-redo',
            label: t('menu.redo'),
            accelerator: process.platform === 'darwin' ? 'CmdOrCtrl+Shift+Z' : 'Ctrl+Y',
            click: () => runNativeEditCommand('redo')
          },
          // 网页未消费按键时 Electron 才回派给菜单。地址栏等壳层控件仍在 keydown 里开栏。
          ...(process.platform === 'darwin' ? ['Cmd+F', 'Ctrl+F'] : ['Ctrl+F']).map(
            (accelerator) => ({
              label: t('settings.shortcutActions.find'),
              accelerator,
              visible: false,
              acceleratorWorksWhenHidden: true,
              click: openFindForFocusedPage
            })
          ),
          { type: 'separator' },
          { role: 'cut', label: t('menu.cut') },
          { role: 'copy', label: t('menu.copy') },
          { role: 'paste', label: t('menu.paste') },
          { role: 'selectAll', label: t('menu.selectAll') }
        ]
      },
      {
        label: t('menu.window'),
        submenu: [
          { role: 'minimize', label: t('menu.minimize') },
          { role: 'zoom', label: t('menu.zoom') }
        ]
      }
    ])
  )
}

function createWindow(): void {
  // 建窗外观现取一份快照：背景色随亮暗派生（macOS 材质色 / Windows·Linux 实色外壳，
  // 见 shared/themeSystems.ts）；macOS 关窗重开（activate → createWindow）时取到的
  // 是当前偏好而非启动时旧值
  const appearance = appearanceController.getSnapshot()
  // 主窗标题 = OS 展示名（2026-09-18 用户裁决：Dock/任务栏 hover 名随操作系统语言
  // 取短名，契约见 shared/appDisplay.ts；Windows 任务栏 hover 显示的即窗口标题）。
  // 拦截 page-title-updated 防 index.html <title>（应用内产品名）覆写——设置窗同款
  //（settingsWindow.ts），独立窗口标题=会话名不受影响（PRD 验收 13）
  const displayTitle = getAppDisplayNameForOS(app.getLocale())
  // Create the browser window.
  // macOS 窗体 chrome（2026-09-20 用户二次裁决：去原生标题条与页内标题，但窗口控制
  // 调用 mac 原生三灯——自绘圆点方案废弃）：darwin 用 titleBarStyle hidden 去标题条，
  // 保留原生三灯并经 trafficLightPosition 定位到左侧板头行左端（x 与板头内边距对齐，
  // y=12与独立窗一致，保持与标签内容对齐；顶栏已统一36px，变更须连同
  // app.css .board-head和.chrome-tabs复核，
  // review 20260920161302 低-3 留痕；侧边栏收起态的三灯整组隐藏联动已随 2026-10-23
  // 收起功能退役删除，三灯恒显）；
  // renderer 板头左端留 spacer 占位（winc=traffic 建窗 query 门控，仅 darwin 携带）；
  // win32 主窗携 winc=wco（WCO 无标题栏形态标记——renderer 板头品牌 icon 门控消费，
  // 2026-10-30 无底图标专项；与darwin traffic同query值域互斥，Linux不带）。
  // 窗口拖动由板头与 Tab 栏空白区 app-region: drag 承担（无门控恒生效——去栏平台
  // 自动升级为主拖拽带，零改动）。
  // Windows WCO（2026-10-30 专项，调研 notes/think-report/20261030130138 / DESIGN
  // 主窗窗体条目）：win32 同去系统标题条，窗口控制改 Windows 原生 overlay 按钮
  //（最小化/最大化/关闭，Win11 Snap Layouts 可用）浮于窗口右上角；overlay height
  // 与顶区对齐契约（40px 顶栏带）强耦，改值须连校；
  // 配色单源 themeSystems（实色——Electron #48193 透明色 hover 渲染 bug）：底随
  // themeSolidShell（--win 的 RGB 外壳色）随亮暗翻转，经 onThemeSurfaceChanged 桥接
  // setTitleBarOverlay 同步，建窗初值此处现取；renderer 侧 Tab 栏以
  // env(titlebar-area-width) 避让（app.css，fallback 天然平台门控），无 query。
  // Linux 保持系统框原形态
  const darwin = process.platform === 'darwin'
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1080,
    minHeight: 680,
    show: false,
    autoHideMenuBar: true,
    title: displayTitle,
    backgroundColor: getAppearanceBackgroundColor(appearance.resolvedTheme),
    // macOS 通透窗体（2026-12-10 定稿）：vibrancy 材质透出壁纸，窗底色 = 半透明
    // 材质染色（--win）；visualEffectState active = 窗口失焦材质不变。档位经真机
    // 对比在 sidebar/under-window/hud 三档中定（Phase 4 验证通道）
    ...(darwin
      ? {
          vibrancy: 'under-window' as const,
          visualEffectState: 'active' as const,
          titleBarStyle: 'hidden' as const,
          trafficLightPosition: { x: 14, y: 14 }
        }
      : {}),
    ...(process.platform === 'win32'
      ? {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: {
            height: 40,
            color: themeSolidShell(appearance.resolvedTheme),
            symbolColor: chromeOverlaySymbol(appearance.resolvedTheme)
          }
        }
      : {}),
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      // agent 调试模式：关闭渲染节流，主窗隐藏后页面仍持续出帧，CDP 截图/DOM 检查
      // 才有新帧可用（正常模式不动——后台节流是隐藏窗省资源的默认行为）
      ...(isAgentDebug ? { backgroundThrottling: false } : {})
    }
  })
  enableInstantNativeZoom(win)
  win.on('page-title-updated', (event) => event.preventDefault())
  // 回填主窗口显式引用（多窗口后此引用是 'main' 作用域的唯一身份判据）
  mainWindow = win

  // 显示兜底（Electron #42409，2026-10-30 WCO 专项引入）：show:false +
  // titleBarOverlay + 打包 loadFile 下 ready-to-show 有概率不触发（窗口永不显示），
  // 39.x 未修、43.7.4+ 含修复——升级后本兜底可移除（DESIGN 主窗窗体条目登记）。
  // did-finish-load 同样触发显示，先到先显；shown 标志保幂等（每次导航都会
  // did-finish-load，重复 show 抢前台）。三平台统一启用：无 overlay 窗口两事件
  // 均正常到达，行为不变，保持一处逻辑不分叉
  let shown = false
  // 触发源留痕（审查 20261030135910 低-2）：两事件竞达、首个触发者记日志——
  // 双事件皆未达（加载彻底失败等极端路径）时窗口不显示，正常路径的可观测性
  // 让该场景可从日志侧排查定位
  const showOnce = (via: string): void => {
    if (shown || win.isDestroyed()) return
    shown = true
    // agent 调试模式：主窗保持隐藏——不 show 不 showInactive，窗口存在、页面照常
    // 渲染（渲染连续性由下方 webPreferences.backgroundThrottling:false 保障），agent
    // 验证全走 CDP。已知风险：隐藏窗 CDP 截图可能黑帧（Chromium fromSurface 依赖可见
    // surface），首次使用须实测；若黑帧退一档改 showInactive()（显示但不激活，遮挡换
    // 取截图可靠）
    if (isAgentDebug) {
      console.log(`[main] agent 调试模式：主窗保持隐藏，不激活不抢焦点（经 ${via}）`)
      return
    }
    console.log(`[main] 主窗显示（经 ${via}）`)
    win.show()
  }
  win.on('ready-to-show', () => showOnce('ready-to-show'))
  win.webContents.on('did-finish-load', () => showOnce('did-finish-load'))

  win.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // 防误刷新守卫（AGENTS.md 坑点闭环，实现与完整说明在 inputGuard.ts——独立窗口同规则
  // 共用，L1 定案抽取）：F12 已归产品语义（唤起会话 DevTools），本层不做 F12/ESC 处理
  //（页面侧在 manager 的 before-input-event，shell 侧在 renderer keydown）
  installShellInputGuard(win.webContents)
  registerMaterialWindow(win)

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  // query lang = 建窗时刻语言（阶段六首帧语言注入，防英文用户首帧中文闪变；运行期
  // 变更经 settings:changed 广播）。主题首帧由 renderer bootstrap 读 matchMedia，
  // 不再走 query（建窗 query sys 契约随主题色移除退役）
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    // dev 路径与其余三处建窗同为 URLSearchParams 形态（审查修复轮低 6，防御式一致）
    const query = new URLSearchParams({
      lang: getCurrentLanguage(),
      ...(darwin ? { winc: 'traffic' } : {}),
      ...(process.platform === 'win32' ? { winc: 'wco' } : {})
    })
    win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}?${query.toString()}`)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), {
      query: {
        lang: getCurrentLanguage(),
        ...(darwin ? { winc: 'traffic' } : {}),
        ...(process.platform === 'win32' ? { winc: 'wco' } : {})
      }
    })
  }

  // 主窗口销毁（macOS 关窗）即置空显式引用：getWindow('main')/定向推送此后自然跳过；
  // 重开由 activate → createWindow 重建并回填。建议子窗与截图反馈子窗随之销毁
  //（挂池摘监听），设置窗（若有）一并级联关闭（单例控制器内自清引用，重开主窗后
  // 可再次开窗）
  // close（可取消的关闭意图）堆栈日志（issue 2026-12-14 agent 重建根因未查的待办：
  // 重现时抓调用方——JS 调用栈能看到调用者，原生关闭只有事件派发帧）；closed 才是
  // 已关闭。无常驻性能成本（事件只在关闭时触发一次）
  win.on('close', () => {
    console.warn('[main] 主窗收到 close（关闭意图）,堆栈:', new Error('close').stack)
  })
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
    suggestWindows?.dispose(WINDOW_ID_MAIN)
    extensionsPanelWindows?.dispose(WINDOW_ID_MAIN)
    splitPickerWindows?.dispose(WINDOW_ID_MAIN)
    findBarWindows?.dispose(WINDOW_ID_MAIN)
    captureFeedbackWindows?.dispose(WINDOW_ID_MAIN)
    // 落点高亮覆盖层级联 dispose（分栏 B8）：关页面清条目，重开主窗后下次悬停重建
    dragDropHighlight?.disposeWindow(WINDOW_ID_MAIN)
    settingsWindowController?.dispose()
    // 全部编辑窗一并级联关闭（controller 内自清引用，重开主窗后可再次开窗）
    captureEditorWindowController?.dispose()
  })

  // macOS 关窗重开场景：重挂当前激活会话的 view 到新窗口（注册表路由到激活 manager；
  // 首次创建窗口时尚无激活会话，注册表内自然 no-op）
  registry?.attachToWindow()
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
/** 毫秒等待（退出防丢的写盘等待上限用；模块级纯计时器） */
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const SESSION_DELETE_BATCH_SIZE = 8

async function runSessionDeletionBatches<T>(
  items: readonly T[],
  run: (item: T) => Promise<void>,
  continueOnError = false
): Promise<void> {
  let failure: PromiseRejectedResult | undefined
  for (let offset = 0; offset < items.length; offset += SESSION_DELETE_BATCH_SIZE) {
    await yieldToMain()
    const batch = items.slice(offset, offset + SESSION_DELETE_BATCH_SIZE)
    const results = await Promise.allSettled(batch.map(run))
    failure ??= results.find((result) => result.status === 'rejected')
    if (failure && !continueOnError) break
  }
  if (failure) throw failure.reason
}

app.on('browser-window-created', (_event, win) => {
  win.on('close', (event) => {
    if (isUpdatePreparing() && !isUpdateInstalling()) event.preventDefault()
  })
})

app.whenReady().then(async () => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.pzrvm.multisessionbrowser')
  // OS 展示名（2026-09-18 用户裁决）：app.name 随操作系统语言取短名——Windows 任务
  // 栏归属名/关于面板等系统面消费；macOS dev 态 Dock 名来自未打包二进制不可运行期
  // 改（打包后由 electron-builder 元数据 + 本地化 InfoPlist.strings 生效），契约见
  // shared/appDisplay.ts
  app.setName(getAppDisplayNameForOS(app.getLocale()))

  // macOS dock 图标：dev 模式跑的是裸 Electron 二进制（bundle 内为默认图标，打包产物
  // 的 icns 不参与），运行时显式设置让 dev 与打包态一致；非 darwin 无此 API（窗口
  // 图标由上方 linux 的 icon 选项 / Windows 的 exe 资源承担）
  if (process.platform === 'darwin' && app.dock) {
    try {
      app.dock.setIcon(icon)
    } catch (error) {
      console.warn('[main] 设置 dock 图标失败（不影响功能）:', error)
    }
  }

  // 外观偏好必须在首个窗口创建前完成加载并应用。appearance.init 内部会将任何
  // 读取、校验或应用异常回退为“跟随系统”，不会阻断既有会话恢复与窗口创建。
  await appearanceController.init()

  // 主页与语言同步缓存先于窗口创建与会话恢复填充（新建标签页/会话首 Tab 的默认地址
  // 源 + 主进程语言 boot 初值，PRD 3.8.2 修订）：读失败在 loadSettings 内已回退默认
  // 骨架，不阻塞启动
  await initHomepageCache()

  // 主进程语言态 boot（阶段六）：getBootLanguage（settings 语言缓存）是唯一初值来源，
  // 必须在 initHomepageCache 之后（缓存已填充）、装菜单与建窗之前——菜单语言即启动
  // 语言；语言切换经下方回调重建菜单（只换 label，结构/加速键/晚绑定不动）
  initMainProcessLanguage(getBootLanguage())
  onMainLanguageChanged(() => installAppMenu(t))

  // 应用菜单：先于窗口创建安装，mac 菜单栏首帧即为当前语言且无冲突加速键
  installAppMenu(t)

  // 独立窗口登记表先建（其回调经模块级 registry 晚绑定触达——创建期 registry 尚为
  // null，回调只会在用户交互（tear-off 建窗）后触发）：ready-to-show 挂 view（防
  // 白屏）、closed 级联销毁该窗口作用域 Tab
  const independentWindows = createIndependentWindows({
    getBackgroundColor: () => {
      const appearance = appearanceController.getSnapshot()
      return getAppearanceBackgroundColor(appearance.resolvedTheme)
    },
    getResolvedTheme: () => appearanceController.getSnapshot().resolvedTheme,
    onWindowReady: (sessionId: string, windowId: string): void => {
      registry?.onIndependentWindowReady(sessionId, windowId)
    },
    onWindowClosed: (sessionId: string, windowId: string): void => {
      suggestWindows?.dispose(windowId)
      extensionsPanelWindows?.dispose(windowId)
      splitPickerWindows?.dispose(windowId)
      findBarWindows?.dispose(windowId)
      captureFeedbackWindows?.dispose(windowId)
      // 落点高亮覆盖层级联 dispose（分栏 B8）：关页面清条目，防销毁窗口的覆盖页面泄漏
      dragDropHighlight?.disposeWindow(windowId)
      // TabStrip 矩形缓存按窗清扫（分栏审查低-3）：残留条目在命中集遍历中不可达
      // 但占内存，随窗口级联清空
      tabDragController?.clearTabstripRectsForWindow(windowId)
      registry?.onIndependentWindowClosed(sessionId, windowId)
    }
  })
  independentWindowsForAppearance = independentWindows

  // 建议子窗池（原生子窗口化专项）：每宿主窗口至多一个透明无框子窗承载地址栏建议
  //（懒创建/隐藏复用/宿主 move-resize 跟随），宿主窗口解析与 registry 同源
  suggestWindows = createOmniboxSuggestWindows({
    getWindow: resolveHostWindow
  })

  // 扩展面板子窗池（原生子窗口化，白屏根除专项）：拼图菜单面板原生子窗承载（页面
  // 保持可见，overlayDepth 不再登记），机制同建议子窗池（懒创建/隐藏复用/宿主
  // move-resize 跟随/closed 级联）；分歧 focusable+blur 关闭与 preferred-size 自适应
  // 见 extensions/panel.ts 头注
  extensionsPanelWindows = createExtensionsPanelWindows({
    getWindow: resolveHostWindow
  })

  // 分栏布局选择器子窗池（分栏 B7）：布局选择器原生子窗承载（盖在网页上方，宿主
  // 内容区零压缩），机制同扩展面板池（focusable + blur 关闭/懒创建/隐藏复用/宿主
  // move-resize 跟随/closed 级联）；分歧定高定位见 browser/splitPicker.ts 头注
  splitPickerWindows = createSplitPickerWindows({
    getWindow: resolveHostWindow
  })

  // 页内查找悬浮卡子窗池（2026-12-14 真悬浮专项）：Chrome find-in-page 悬浮卡原生子窗
  // 承载（盖在焦点窗格网页右上角，宿主内容区零压缩），机制同扩展面板池（懒创建/
  // 隐藏复用/宿主 move-resize 跟随/closed 级联）；分歧无 blur 关闭与固定尺寸见
  // browser/findBarWindow.ts 头注
  findBarWindows = createFindBarWindows({
    getWindow: resolveHostWindow
  })

  // 截图反馈子窗池（快速截图专项反馈轮三）：悬浮反馈条原生子窗承载（盖在网页上方，
  // 宿主内容区零压缩），机制同建议子窗池（懒创建/隐藏复用/宿主 move-resize 跟随/
  // closed 级联）
  captureFeedbackWindows = createCaptureFeedbackWindows({
    getWindow: resolveHostWindow
  })

  // 设置窗控制器（设置专项阶段一）：单例设置子窗——应用菜单「设置… ⌘,」直连
  // open()，板头齿轮经设置域 open IPC 通道（下方注册区接线）；建窗背景色与 sys query
  // 随外观主题现取（主窗同款注入），后续主题翻转由 appearance 广播链自动覆盖（getAllWindows
  // 逐窗 setBackgroundColor，设置窗创建后即纳入），无需本控制器额外接线
  settingsWindowController = createSettingsWindowController({
    getMainWindow: () => mainWindow,
    getResolvedTheme: () => appearanceController.getSnapshot().resolvedTheme
  })

  // 截图编辑子窗控制器（截图编辑器增量步骤 3）：单例编辑子窗——宿主 open-editor IPC
  // 与反馈条「编辑」钮双入口在 registerCaptureIpc 内触达（下方注册区接线）；建窗
  // 背景色与 sys query 随外观主题现取（设置窗同款注入），后续主题翻转由 appearance
  // 广播链自动覆盖（getAllWindows 逐窗 setBackgroundColor），无需本控制器额外接线
  captureEditorWindowController = createCaptureEditorWindowController({
    getMainWindow: () => mainWindow,
    getResolvedTheme: () => appearanceController.getSnapshot().resolvedTheme
  })

  // 会话浏览器注册表：每会话一个独立分区（persist:sess-<id>）的 TabManager，命令按
  // 来源窗口作用域路由（ipc.ts 经 resolveSenderScope 解析后委托），会话运行状态
  //（idle/loading）在注册表内聚合；宿主窗口解析：'main' → 主窗口显式引用，独立窗口
  // → 登记表现取（一律不缓存，macOS 关窗重建场景）
  // 录制中锚定窗 holder（F''）：registry 构造在录制域之前，经可变引用回填——
  // manager 弹层收起按录制态分派「移出屏幕」应用矩形
  const recordedWindowIdHolder: { get: () => string | null } = { get: () => null }
  // 会话代理引擎（独立代理专项步骤 2，browser/proxy.ts）：分区串经 registry 的
  // partitionFor 单源注入（引擎不自拼分区字面量）；idsProvider 提供启动快照 id 集
  // 作反查兜底。registry（应用/清登记）与 sessions 两通道（onProxyChanged /
  // checkProxyExitIp）及下方 app 级 login 认证共用同一实例
  const engine = createSessionProxyEngine({
    partitionFor,
    isSessionUsable: (target) => !isExtensionSessionUnavailable(target),
    extensionProxyFile: join(app.getPath('userData'), 'extensions/proxy-settings.json'),
    idsProvider: () => knownSessionIds
  })
  const created = createSessionBrowserRegistry({
    getWindow: resolveHostWindow,
    windows: independentWindows,
    prepareExtensions: async (partition, target) => {
      const { resumeDevExtensions } = await import('./extensions/dev-entry')
      const result = await resumeDevExtensions(partition, target)
      await engine.syncExtensionProxy(target)
      return result
    },
    suspendExtensions: async (partition, target) => {
      const { suspendDevExtensions } = await import('./extensions/dev-entry')
      await suspendDevExtensions(partition, target)
      await engine.syncExtensionProxy(target, false)
    },
    terminateExtensions: async (partition, target) => {
      const { terminateDevExtensions } = await import('./extensions/dev-entry')
      await terminateDevExtensions(partition, target)
    },
    ensureMainWindow: () => {
      if (!mainWindow || mainWindow.isDestroyed()) createWindow()
      return mainWindow!
    },
    onMergeSessionsChanged: (snapshot) => {
      mainWindow?.webContents.send(SESSIONS_CHANNELS.changed, snapshot)
    },
    // 落盘锚点推送出口（会话行副标题 pageTitle/lastUrl 的即时刷新链，副标题推送
    // 缺口修复）：去抖落盘成功后定向主窗窄载荷；主窗销毁中静默（before-quit 冲刷
    // 路径窗口可能已关）
    onSessionAnchorMutated: (update) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(SESSIONS_CHANNELS.anchorChanged, update)
      }
    },
    getHomepageUrl,
    // WebContentsView 兜底底色现取（外观快照派生 chrome surface 族，单源 shared/browser.ts）
    getFallbackBackground: () =>
      browserViewFallbackBackground(appearanceController.getSnapshot().resolvedTheme),
    // 解析主题现取（错误卡配色派生，2026-10-20 交互修复专项；设置窗/截图编辑窗同款注入先例）
    getResolvedTheme: () => appearanceController.getSnapshot().resolvedTheme,
    proxy: engine,
    getRecordingWindowId: () => recordedWindowIdHolder.get()
  })
  registry = created

  // 拖拽会话控制器（阶段 9）：光标轮询/同会话窗口命中/悬停推送/裁决/60s 过期
  // 兜底。迁移原语经 registry 薄接口包装注入（控制器不拼分区串、不碰持久化、不直接
  // 持有页面视图）；isTabInScope 谓词取自作用域快照——manager 摘除后快照为
  // 空态，天然覆盖「会话 manager 仍在注册表」的 dragEnd 重验判据。虚影窗（阶段 9
  // 修订追加：透明置顶预览窗随光标跟随）随拖拽会话生命周期由控制器统一驱动。
  // 分栏 B8（2026-12-11）：getPaneContentRects 转发 registry.getPaneRects（窗格内容
  // 矩形命中与满 4 叶预判；2026-12-12 规则收窄起逐项携带 zones = allowedDropZones，
  // 不可拆窗格的四向落区由控制器按 center 移入收口）、splitTabToPane 转发 registry
  // 同名拆分迁移、dropHighlight 透明覆盖层承担网页区落点高亮（模块级引用供 closed
  // 级联 dispose）
  const dropHighlight = createDropHighlight()
  dragDropHighlight = dropHighlight
  const tabDragController = createTabDragController({
    getMainWindow: (): BrowserWindow | null => mainWindow,
    windows: independentWindows,
    getActiveSessionId: (): string | null => created.getActiveSessionId(),
    isTabInScope: (tabId: string, windowId: string): boolean =>
      created.getSnapshot(windowId).tabs.some((tab) => tab.id === tabId),
    moveTabToWindow: (
      tabId: string,
      sourceWindowId: string,
      targetWindowId: string,
      insertIndex?: number,
      targetPaneId?: string
    ): void => {
      created.moveTabToWindow(tabId, sourceWindowId, targetWindowId, insertIndex, targetPaneId)
    },
    splitTabToPane: (
      tabId: string,
      sourceWindowId: string,
      targetWindowId: string,
      targetPaneId: string,
      zone
    ): void => {
      created.splitTabToPane(tabId, sourceWindowId, targetWindowId, targetPaneId, zone)
    },
    getPaneContentRects: (windowId: string) => created.getPaneRects(windowId),
    dropHighlight,
    tearOffAt: (tabId: string, sourceWindowId: string, at: { x: number; y: number }) =>
      created.tearOffTab(tabId, sourceWindowId, at).then(() => undefined),
    preview: createDragPreview()
  })

  // IPC handlers 须在窗口创建前就绪（renderer 首帧即可调用）：浏览器命令经 ipc.ts 路由
  // 注册表；会话侧编排回调在此注入（签名按计划第 3 节契约点 3/4 冻结，内联声明）——
  // 切换会话即切换浏览器（视图交换保活），删除先级联切换再异步销毁清分区；
  // 阶段 5 增量：克隆分区复制（close-then-copy）、批量关闭选中（一次切到级联激活 +
  // 逐会话销毁——2026-10-23 批量模式退役后由工作区删除「删除全部会话」处置触发）；
  // batch-open-url 编排已随批量退役删除
  registerBrowserIpc(created, {
    getMainWindow: () => mainWindow,
    windows: independentWindows,
    dragController: tabDragController,
    suggestWindows,
    extensionsPanelWindows,
    splitPickerWindows,
    findBarWindows
  })
  registerToolbarTooltipIpc(created)
  registerAppearanceIpc(appearanceController)
  registerSettingsIpc(settingsWindowController, { getMainWindow: () => mainWindow })
  // 窗口壳域（shell.ts）已随 2026-10-23 侧边栏收起态退役整体删除
  // 设置值域四通道（阶段四 get/changed/set-homepage + 阶段六 set-language）：无 sender
  // 白名单（对齐外观域先例，入参值守卫承担），changed 经 getAllWindows 全推；
  // set-language 成功链在 settings.ts 内闭环（落盘 + 语言缓存 + 主进程语言态——菜单
  // 重建/设置窗标题经 onMainLanguageChanged 装配回调触发，见上方注册点）
  registerSettingsValueIpc()
  // 恢复出厂通道（设置专项阶段七）：sender 白名单 = 设置窗；编排链在 factoryReset.ts——
  // 单临界区清会话/工作区元数据 → 先切后毁（onBatchDeleted 先例）→ 逐会话既有销毁链 →
  // 偏好重置（外观 + 设置，主进程语言态回默认在前者链内）→ sessions:changed 推送清空
  // 快照（主窗列表归零的跨窗事实通道，引用现取，无窗静默跳过）
  registerFactoryResetIpc({
    getSettingsWindow: () => settingsWindowController?.getSettingsWindow() ?? null,
    switchToNoSession: () => {
      try {
        created.switchSession(null)
      } catch (error) {
        console.warn('[main] 恢复出厂切换到空会话失败:', error)
      }
    },
    destroySession: (id: string) => created.destroySession(id),
    resetAppearancePreferences: () => appearanceController.resetToDefaults(),
    pushSessionsChanged: (snapshot) => {
      mainWindow?.webContents.send(SESSIONS_CHANNELS.changed, snapshot)
    }
  })
  let batchDeletionCleanup: Promise<void> = Promise.resolve()

  function showSessionCleanupFailure(): void {
    void dialog
      .showMessageBox({
        type: 'error',
        title: t('dialogs.extensions.cleanupTitle'),
        message: t('dialogs.extensions.cleanupMessage'),
        buttons: [t('common.confirm')]
      })
      .catch(() => undefined)
  }

  async function destroyDeletedSession(id: string): Promise<void> {
    try {
      await trackUpdateWork(created.destroySession(id))
    } catch (error) {
      console.warn(`[main] 销毁会话 ${id} 失败:`, error)
      throw error
    }
  }
  registerSessionIpc({
    beforeDelete: async (ids) => {
      try {
        const { terminateDevExtensions } = await import('./extensions/dev-entry')
        const { assertSessionCaptureIdle } = await import('./extensions/shims')
        const targets: Array<{ partition: string; target: Electron.Session }> = []
        await runSessionDeletionBatches(ids, async (id) => {
          const partition = partitionFor(id)
          const target = session.fromPartition(partition)
          targets.push({ partition, target })
          await assertSessionCaptureIdle(target)
        })
        await runSessionDeletionBatches(targets, ({ partition, target }) =>
          terminateDevExtensions(partition, target)
        )
      } catch (error) {
        void dialog
          .showMessageBox({
            type: 'error',
            title: t('dialogs.extensions.cleanupTitle'),
            message: t('dialogs.extensions.deleteBlockedMessage'),
            buttons: [t('common.confirm')]
          })
          .catch(() => undefined)
        throw error
      }
    },
    getMainWindow: () => mainWindow,
    onActiveChanged: (id: string | null): void => {
      created.switchSession(id)
    },
    onDeleted: async (id: string, nextActiveId: string | null): Promise<void> => {
      // 先切后毁：切换即时响应 UI，销毁（含清分区数据）异步收尾。
      // switchSession 包 catch（R3 定案）：切换抛错（如级联落到的 next id 被判非法）
      // 不得跳过销毁——否则盘已删净而分区残留。destroy 的 catch 兜底：销毁链含
      // partitionFor 读入口校验等抛错路径，fire-and-forget 不接 catch 会成未处理拒绝
      try {
        created.switchSession(nextActiveId)
      } catch (error) {
        console.warn(`[main] 删除后级联切换到 ${nextActiveId} 失败:`, error)
      }
      try {
        await destroyDeletedSession(id)
      } catch (error) {
        showSessionCleanupFailure()
        throw error
      }
    },
    // rename 落盘成功后同步该会话全部独立窗口标题（窗口标题与会话名严格同源；
    // clamp 后的实际落盘名由 sessions.ts 传入，无 renderer 侧乐观标题）
    onRenamed: (id: string, name: string): void => {
      independentWindows.setTitleForSession(id, name)
    },
    // 克隆：分区数据复制全在 registry 内完成（关闭源 webContents 收尾活库 → 排除缓存
    // 目录递归复制 → 失败清目标残留上抛）；失败上抛即不落元数据，renderer 乐观态回滚
    clonePartition: (srcId: string, dstId: string): Promise<void> =>
      created.clonePartition(srcId, dstId),
    // 克隆恢复集取 settle 时点缓存（阶段 10）：closeSession 冲刷前置后 persistence 缓存
    // 即「关闭发起时刻的完整归并集」，clone 元数据复制不重读盘（关窗级联窗口期的落盘
    // 重写不再影响克隆产物）
    getRestoreSet: (srcId: string) => created.getRestoreSet(srcId),
    // 快照已推送。先级联切换，再由同一队列分批销毁会话，限制同时关闭的页面与分区数。
    onBatchDeleted: (ids: string[], nextActiveId: string | null): Promise<void> => {
      try {
        created.switchSession(nextActiveId)
      } catch (error) {
        console.warn(`[main] 批量删除后级联切换到 ${nextActiveId} 失败:`, error)
      }
      const cleanup = batchDeletionCleanup.then(() =>
        runSessionDeletionBatches(ids, destroyDeletedSession, true)
      )
      batchDeletionCleanup = cleanup.catch(showSessionCleanupFailure)
      return cleanup
    },
    // 独立代理增量（步骤 2）：set-proxy 落盘成功后按落盘值应用到该会话分区（引擎幂等，
    // proxy 传 null = 清除回直连）；handler 侧 await + 告警，失败由激活链兜底补应用
    onProxyChanged: (id: string, proxy: SessionProxyConfig | null): Promise<void> =>
      engine.applySessionProxy(id, proxy),
    // 独立代理增量（步骤 2）：check-proxy 按草稿值经该会话分区探测出口 IP（引擎内
    // 临时应用草稿值、结束恢复原状，不落盘不动生效配置）
    checkProxyExitIp: (id: string, proxy: SessionProxyConfig): Promise<ProxyCheckResult> =>
      engine.probeExitIpForId(id, proxy)
  })
  // Chrome 浏览数据导入（导入专项 20260930133553 步骤 5）：枚举 profile / dry-run 只读
  // 探测并暂存 / execute 经 registry 静默窗口写入目标分区；分区路径取自 registry 单源
  //（partitionFor/partitionDir 守卫不旁路），暂存与单飞在模块内自持
  registerChromeImportIpc({
    registry: created,
    getPartitionDir: (sessionId) => created.getPartitionDir(sessionId),
    getMainWindow: () => mainWindow,
    holdPicker: holdChromeImportPicker,
    // dry-run 核对段进度直达 managed sheet（2026-12-28 重设计：核对阶段不再干等）
    reportProgress: reportChromeImportProgress
  })
  // 快速截图（快速截图专项 20261009232146 步骤 5）：capture 截来源窗口作用域激活
  // Tab 入剪贴板 + save-last 最近一次截图落盘下载目录（captureId 单槽对账）。原页面
  // 聚焦态快捷键的 capture:request 定向推已随 2026-10-29 截图快捷键退役删除。
  // 编辑器增量（2026-10-14 步骤 3）：编辑子窗控制器一并
  // 注入——open-editor 开窗 / 反馈条 edit 动作直连 / get-edit-image 等三通道 sender
  // 白名单判据（控制器创建先于本注册，非空断言对齐上方 captureFeedbackWindows!）
  registerCaptureIpc({
    registry: created,
    feedbackWindows: captureFeedbackWindows!,
    editorWindow: captureEditorWindowController!
  })
  // 录屏域（录屏线 A' 架构，计划 20261009231903 步骤 5，两线合并融合）：四 UI 通道 +
  // 采集器桥 + 生命周期订阅；采集器 preload 为多入口产物（electron.vite.config.ts），
  // 采集页 ?asset 导入。会话名经 loadSnapshot 现取（begin 低频动作，读盘可接受）。
  // getRecordedWindowId 经可变 holder 回填（registry 构造在先、录制域在后，F''）
  const recordingHooks = registerRecordingIpc({
    registry: created,
    getMainWindow: () => mainWindow,
    collectorPreloadPath: join(__dirname, '../preload/capturePreload.js'),
    collectorPagePath: collectorPageAsset,
    getSessionName: (id) => loadSnapshot().then((s) => s.sessions.find((x) => x.id === id)?.name),
    t,
    tmpDir: join(app.getPath('userData'), 'recording-tmp')
  })
  checkForAppUpdates = registerUpdates({
    windows: () =>
      [
        mainWindow,
        settingsWindowController?.getSettingsWindow(),
        ...independentWindows.listAll().map((entry) => entry.win)
      ].filter((win): win is BrowserWindow => !!win && !win.isDestroyed()),
    busy: async () => recordingHooks.isBusy() || (await isExtensionCaptureBusy()),
    save: () => created.prepareUpdate(),
    resume: () => created.resumeUpdate(),
    prepareRelaunch: (version) =>
      updateTestContext.prepare(version, {
        userData: app.getPath('userData'),
        agentDebug: isAgentDebug,
        debugPort:
          process.env['MSB_AGENT_DEBUG_PORT'] ?? restoredUpdateTestLaunch?.debugPort ?? '9222'
      }),
    cancelRelaunch: () => updateTestContext.clear(),
    showDetails: (owner, state) =>
      showUpdateDetailsWindow(owner, state, {
        getResolvedTheme: () => appearanceController.getSnapshot().resolvedTheme
      })
  })
  routeBrowserLifecycleToRecording(created, recordingHooks)
  recordedWindowIdHolder.get = recordingHooks.getRecordedWindowId
  // 破坏性确认框（PRD 4.10）：删除会话/批量关闭/删除工作区的二次确认弹主进程原生
  // 对话框，弹框期间页面视图保持可见；本通道只确认不执行，删除仍由上方 sessions/
  // workspaces 通道闭环（契约见 shared/dialog.ts）。confirmClosePane 的 sender 校验
  // 谓词装配注入已随 2026-12-14 窗格关闭钮下线退役（该通道删除，谓词保留供后续
  // 弹框通道复用）
  registerDialogIpc()
  // 工作区选择模态框（PRD 4.11，2026-09-21）：「移动到工作区」（单条 + 批量）目标
  // 选择弹主进程模态子窗口（macOS 原生 sheet，冒烟实证窗口模态阻塞 + 页面可见），
  // 展示上下文由权威快照现取；只返回选择结果，移动仍由 workspaces 既有通道闭环。
  // 建窗主题/语言注入与设置窗同源（appearanceController 现取）
  registerWorkspacePickerIpc({
    getMainWindow: () => mainWindow,
    getResolvedTheme: () => appearanceController.getSnapshot().resolvedTheme
  })

  if (process.env['MSB_EXTENSIONS_SELFTEST'] !== '1') createWindow()

  // 代理认证供给（独立代理专项步骤 2，PRD 4.14）：仅接管代理认证（authInfo.isProxy，
  // 非代理认证不 preventDefault，走 Electron 默认取消）；按 webContents.session 对象
  // 身份反查所属会话（fromPartition 同分区同实例），命中且凭据表有条目才供给；未命中
  // （非本应用会话分区/会话未配凭据）放行默认取消并留痕。告警只打会话与原因，
  // 凭据不落日志
  app.on('login', (event, webContents, _details, authInfo, callback) => {
    if (!authInfo.isProxy || !webContents) return
    const sessionId = engine.findSessionIdBySession(webContents.session)
    const credentials = sessionId !== null ? engine.getCredentials(sessionId) : null
    if (sessionId !== null && credentials !== null) {
      event.preventDefault()
      callback(credentials.username, credentials.password)
      return
    }
    console.warn(
      `[main] 代理认证未供给凭据（${
        sessionId === null ? '来源非本应用会话分区' : `会话 ${sessionId} 未配置代理凭据`
      }），按默认取消处理`
    )
  })

  // 插件随 registry 激活链在首个网页创建前挂载，无需轮询启动时的会话快照。
  import('./extensions/dev-entry')
    .then(({ setShellWindow }) => {
      if (mainWindow && !mainWindow.isDestroyed()) setShellWindow(mainWindow)
    })
    .catch(() => undefined)
  if (process.env['MSB_EXTENSIONS_SELFTEST'] === '1' && !app.isPackaged) {
    void import('./extensions/dev-entry')
      .then(({ runDarkPopupSelfTest }) =>
        runDarkPopupSelfTest('/tmp/msb-selftest/dark/eimadpbcbfnmbkopoojfekhnkhdbieeh-4.9.135')
      )
      .catch((error: unknown) => console.error('SELFTEST_ERROR', error))
  }
  const approveRuntimePermissions = async (
    extension: { id: string; name?: string },
    permissions: { origins?: string[]; permissions?: string[] }
  ): Promise<boolean> => {
    const { dialog } = await import('electron')
    const parent = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
    const detail = [
      permissions.origins?.length ? '网站权限：' + permissions.origins.join('、') : '',
      permissions.permissions?.length ? 'API 权限：' + permissions.permissions.join('、') : ''
    ]
      .filter(Boolean)
      .join('\n')
    const r = await (parent
      ? dialog.showMessageBox(parent, {
          type: 'question',
          title: '插件权限请求',
          message: `允许「${extension.name ?? extension.id}」使用以下权限？`,
          detail: detail || '（无详细权限说明）',
          buttons: ['拒绝', '允许'],
          defaultId: 0,
          cancelId: 0
        })
      : dialog.showMessageBox({
          type: 'question',
          title: '插件权限请求',
          message: `允许「${extension.name ?? extension.id}」使用以下权限？`,
          detail: detail || '（无详细权限说明）',
          buttons: ['拒绝', '允许'],
          defaultId: 0,
          cancelId: 0
        }))
    return r.response === 1
  }
  await import('./extensions/management')
    .then(({ registerExtensionsManagement }) =>
      registerExtensionsManagement({
        getStoreTheme: () => THEME_TOKENS[appearanceController.getSnapshot().resolvedTheme],
        forgetUnloadedExtensionProxies: (ids) => engine.forgetUnloadedExtensionProxies(ids),
        removeExtensionProxy: (target, id) => engine.removeExtensionProxy(target, id),
        getMainWindow: () => (mainWindow && !mainWindow.isDestroyed() ? mainWindow : null),
        openSettings: (pane) => settingsWindowController?.open(pane),
        openInActiveSession: (url) => {
          // 设置窗无会话作用域：宿主代为导航激活会话当前标签（商店入口）
          const wc = created.getActiveWebContents(WINDOW_ID_MAIN)
          if (wc) {
            void wc.loadURL(url).catch(() => {})
            settingsWindowController?.dispose()
          }
        },
        getPopupTarget: (sender) => {
          const scope = created.resolveSenderScope(sender)
          if (!scope.sessionId) return null
          const wc = created.getActiveWebContents(scope.windowId)
          const win = BrowserWindow.fromWebContents(sender)
          return wc && win ? { wc, win, partition: partitionFor(scope.sessionId) } : null
        },
        onPopupTargetChanged: (callback) => created.onSnapshotChanged(callback),
        approveRuntimePermissions
      })
    )
    .catch(() => undefined)

  // 自研插件宿主 shim（计划 20261112 M1）：库缺 tabs.captureVisibleTab，截图插件
  // 点击链经 preload 生成链注入的 shim 走此通道。库 windowId = BrowserWindow.id，
  // 映射宿主 scope 后取激活会话网页截图。
  registerExtensionShims({
    proxy: engine,
    resolveActivePage: (windowId) => {
      let scope: string | undefined
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.id === windowId) {
        scope = WINDOW_ID_MAIN
      } else if (windowId !== null) {
        const hit = BrowserWindow.fromId(windowId)
        for (const entry of independentWindows.listAll()) {
          if (entry.win === hit) scope = entry.windowId
        }
      }
      return created.getActiveWebContents(scope)
    }
  })

  // 启动恢复（PRD 3.1.4）：读盘取上次激活会话交注册表恢复（init 内部会再读一次盘缓存
  // 各会话 lastUrl，属既定设计）；无持久化激活会话即保持零会话空态。用户操作先于恢复
  // 到达时 registry 的 initHandled 守卫已兜底（见 registry.ts 注释）。浏览器 Tab 结构
  // 不持久化，重启每会话回到单 Tab。全量会话 id 同步缓存进引擎反查兜底集（独立代理）
  void loadSnapshot()
    .then((snapshot) => {
      knownSessionIds = snapshot.sessions.map((item) => item.id)
      registry?.init(snapshot.activeId)
      // 未来版本快照只读保护提示（2026-12-14 降级保护修复）：盘面版本高于当前支持
      // 时弹原生提示框告知只读保护与升级建议——数据不被隔离重置，改动不落盘
      //（事故立案 notes/issue/2026-12/2026-12-14-旧版读到未来快照隔离重置.md）
      const foreign = getForeignSnapshotVersion()
      if (foreign !== null && mainWindow && !mainWindow.isDestroyed()) {
        void dialog
          .showMessageBox(mainWindow, {
            type: 'warning',
            icon: dialogIconForDarwin(),
            message: t('common.snapshotForeign.title'),
            detail: t('common.snapshotForeign.detail', { n: foreign, v: SNAPSHOT_VERSION }),
            buttons: [t('common.confirm')],
            noLink: true
          })
          .catch(() => {})
      }
    })
    .catch(() => undefined)

  // 性能探针（性能与不变量第二轮）：MSB_PERF_SELFTEST=1 且非打包态动态导入
  // tools/perf/probe.mjs，进程内计时启动/切换/开标签，按 PERF 行输出后退出。
  // 参照 MSB_BROWSER_ENV_SELFTEST / MSB_EXTENSIONS_SELFTEST 先例，只观察不改行为。
  if (process.env['MSB_PERF_SELFTEST'] === '1' && !app.isPackaged) {
    const { pathToFileURL } = await import('node:url')
    const probe = await import(
      /* @vite-ignore */ pathToFileURL(join(app.getAppPath(), 'tools/perf/probe.mjs')).href
    )
    await probe.run({ registry: created }).catch((error: unknown) => {
      console.error('PERF_PROBE_ERROR', error)
      app.exit(1)
    })
  }

  // 隔离环境验收只在开发态显式启用，所有数据与结果写入 MSB_USER_DATA。
  if (process.env['MSB_BROWSER_ENV_SELFTEST'] === '1' && !app.isPackaged) {
    const { pathToFileURL } = await import('node:url')
    const probe = await import(
      /* @vite-ignore */ pathToFileURL(
        join(app.getAppPath(), 'tools/browser-environment/production.mjs')
      ).href
    )
    void probe
      .run({ registry: created, mainWindow, ...(await import('./extensions/dev-entry')) })
      .catch((error: unknown) => {
        console.error('BROWSER_ENV_ERROR', error)
        app.exit(1)
      })
  }

  if (process.env['MSB_EXTENSIONS_SELFTEST'] === 'plugins' && !app.isPackaged) {
    const { pathToFileURL } = await import('node:url')
    const probe = await import(
      /* @vite-ignore */ pathToFileURL(
        join(app.getAppPath(), 'tools/extension-preflight/production-plugins.mjs')
      ).href
    )
    void probe
      .run({
        registry: created,
        mainWindow,
        ...(await import('./extensions/dev-entry')),
        ...(await import('./store'))
      })
      .catch((error: unknown) => {
        console.error('PLUGINS_ERROR', error)
        app.exit(1)
      })
  }

  // 退出前冲刷上报去抖的待写值（pageTitle/lastUrl/tabs）并关全部独立窗口。
  // 时序（阶段 10 翻转）：先冲刷（含封笔）后关窗——旧序「先关窗后冲刷」的前提
  // 「上报只绑 'main' 作用域快照，关窗级联不触发上报」已随归并收口失效：归并后独立窗
  // Tab 参与落盘，先关窗会让级联清空触发归并收缩、在去抖窗口内抢写缩水列表（独立窗
  // Tab 退出丢失）；先冲刷此刻独立窗全部存活、捕获完整归并集，冲刷后封笔（sealed），
  // 级联的收缩重算不再安排任何写盘。
  // 退出防丢（阶段 10 修复轮 2）：冲刷的写盘是异步链，直接放行会在写落定前退进程——
  // 撕出/导航后 500ms 去抖窗口内退出丢最后一次改动（实例实证）。preventDefault 拦下
  // 首次退出，等全部在途写盘落定（1s 上限防 fs 挂死阻塞退出）再关窗真正退出；信号退出
  // （SIGTERM——终止 dev 实例的常规形态）不触发 before-quit，统一转 app.quit() 走本链
  let quitFlushStarted = false
  let quitFlushSettled = false
  const quitThroughFlush = (): void => {
    // 在途去重：冲刷未落定期间的重复退出请求一律吞掉——放行判据是「已落定」而非
    // 「已启动」（审查 A：连按 Cmd+Q/连发 SIGTERM 的第二次若按启动标志放行，会截断
    // 在途写盘），落定后的统一 quit 才是唯一放行出口
    if (quitFlushStarted) return
    quitFlushStarted = true
    // 批量删除的列表可以先更新，普通退出也要等分区清理落定。
    void (async () => {
      let cleanup: Promise<void>
      do {
        cleanup = batchDeletionCleanup
        await cleanup
      } while (cleanup !== batchDeletionCleanup)
      await Promise.race([registry?.flushPendingReports() ?? Promise.resolve(), sleep(1000)])
    })()
      .catch(() => undefined)
      .then(() => {
        quitFlushSettled = true
        independentWindows.closeAll()
        // 编辑窗显式关闭（截图编辑器增量步骤 3）：主窗 closed 级联在 app.quit 关全部
        // 窗口时同样触达，此处先行一步——编辑态不持久化（用户裁决关窗即弃），无需等
        // 待，只求退出路径不留孤儿窗
        captureEditorWindowController?.dispose()
        app.quit()
      })
  }
  app.on('before-quit', (event) => {
    if (event.defaultPrevented) return
    if (isUpdateInstalling()) return
    if (isUpdatePreparing()) {
      event.preventDefault()
      return
    }
    if (quitFlushSettled) return // 冲刷落定后的真正退出，放行
    event.preventDefault()
    quitThroughFlush()
  })
  process.on('SIGTERM', () => {
    app.quit()
  })

  app.on('activate', function () {
    // agent 重建排查（issue 2026-12-14 待办：区分重建触发方）：dock 点击/重激活走这里
    console.log('[main] app activate（Dock/重激活）')
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    // 判据用主窗口显式引用而非 getAllWindows()：独立窗口存活时后者非空，会漏重建主窗口
    if (!mainWindow) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
