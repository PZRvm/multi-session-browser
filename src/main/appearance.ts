import { app, BrowserWindow, ipcMain, nativeTheme } from 'electron'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { atomicWriteJson } from './fs-utils'
import { t } from './i18n'
import {
  APPEARANCE_CHANNELS,
  isAppearanceMode,
  type AppearanceMode,
  type AppearanceSnapshot,
  type ResolvedTheme
} from '../shared/appearance'
import { isRecord } from '../shared/guards'
import { themeSolidShell, themeWindowMaterial } from '../shared/themeSystems'

const PREFERENCES_VERSION = 1
// 透明浮层不能套用板面实色底；弱引用随窗口释放，不影响外观快照的全窗广播。
const transparentWindows = new WeakSet<BrowserWindow>()

export function preserveWindowTransparency(window: BrowserWindow): void {
  transparentWindows.add(window)
}

// macOS 材质窗登记（WeakSet，随窗口释放）：外观同步循环的半透明材质染色只写给
// 这些 vibrancy 窗——无边框工具窗（扩展 popup、shims 子窗、historyIconTools 等）
// 没有 vibrancy 材质，收到 76% 半透明底色会在实色期望下透出身后内容（issue
// 2026-12-10 子项 2）。未登记窗口在 macOS 不再被同步循环触碰；Windows/Linux 的
// 实色外壳全窗适用，保持既有行为
const materialWindows = new WeakSet<BrowserWindow>()

export function registerMaterialWindow(window: BrowserWindow): void {
  materialWindows.add(window)
}

// 窗口首帧背景色的单源在 src/shared/themeSystems.ts：macOS = themeWindowMaterial
//（vibrancy 材质之上的半透明染色，材质透出壁纸），Windows/Linux = themeSolidShell
//（--win 的 RGB 实色外壳）。app.css 的 :root / 暗色块保留缺省值与之对账，两处
// 字面量改一处须同步另一处。

interface StoredPreferences {
  version: typeof PREFERENCES_VERSION
  appearanceMode: AppearanceMode
}

export interface AppearanceController {
  init(): Promise<void>
  getSnapshot(): AppearanceSnapshot
  setMode(mode: AppearanceMode): Promise<AppearanceSnapshot>
  /** 恢复出厂（阶段七）：写回默认偏好并复位内存态与 nativeTheme，随写队列串行执行 */
  resetToDefaults(): Promise<AppearanceSnapshot>
}

function preferencesPath(): string {
  return join(app.getPath('userData'), 'preferences.json')
}

function snapshotEquals(left: AppearanceSnapshot, right: AppearanceSnapshot): boolean {
  return left.mode === right.mode && left.resolvedTheme === right.resolvedTheme
}

/** 窗口底色按平台派生：macOS 材质色、其余实色外壳（themeSystems 单源派生） */
function windowBackgroundFor(resolved: ResolvedTheme): string {
  return process.platform === 'darwin' ? themeWindowMaterial(resolved) : themeSolidShell(resolved)
}

/** 整文件级失败（读失败 / 坏 JSON / 非对象 / 未知 version）：回退默认 */
function warnInvalidPreferences(reason: string): void {
  console.warn(`[appearance] 外观偏好校验失败（${reason}），已回退默认（跟随系统）`)
}

/** 默认骨架（每次新对象：调用方持有返回值改写不得污染共享常量） */
function defaultPreferences(): StoredPreferences {
  return { version: PREFERENCES_VERSION, appearanceMode: 'system' }
}

/** 外观模式键读取：坏值只回退本键，对齐既有容错语义 */
function readAppearanceMode(data: Record<string, unknown>): AppearanceMode {
  if (isAppearanceMode(data.appearanceMode)) return data.appearanceMode
  console.warn('[appearance] appearanceMode 非法，已回退“跟随系统”')
  return 'system'
}

/** 旧 preferences.json 里的 themeColor 键：读到时忽略——2026-12-10 起外观只有
 *  亮暗两态，主题色三选已移除；键不回写、不告警，静默兼容存量文件 */
function stripLegacyThemeColor(data: Record<string, unknown>): Record<string, unknown> {
  const rest: Record<string, unknown> = { ...data }
  delete rest['themeColor']
  return rest
}

async function loadPreferences(): Promise<StoredPreferences> {
  let raw: string
  try {
    raw = await readFile(preferencesPath(), 'utf-8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return defaultPreferences()
    console.warn('[appearance] 读取外观偏好失败，已回退默认（跟随系统）:', error)
    return defaultPreferences()
  }

  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    warnInvalidPreferences('文件不是合法 JSON')
    return defaultPreferences()
  }

  if (!isRecord(data)) {
    warnInvalidPreferences('根节点不是对象')
    return defaultPreferences()
  }
  if (data.version !== PREFERENCES_VERSION) {
    warnInvalidPreferences(`version 不认识: ${JSON.stringify(data.version)}`)
    return defaultPreferences()
  }

  // version 通过后剥离遗留 themeColor 键再逐键构造
  const cleaned = stripLegacyThemeColor(data)
  return {
    version: PREFERENCES_VERSION,
    appearanceMode: readAppearanceMode(cleaned)
  }
}

async function savePreferences(preferences: StoredPreferences): Promise<void> {
  // 原子写走 fs-utils.atomicWriteJson 单源（store.ts / settings.ts / history.ts
  // 同族先例；tmp+rename 与失败清理语义一致，父目录自动递归创建）
  await atomicWriteJson(preferencesPath(), preferences)
}

class NativeAppearanceController implements AppearanceController {
  private mode: AppearanceMode = 'system'
  private lastPublishedSnapshot: AppearanceSnapshot | null = null
  /** 主题表面变化主进程侧出口（亮暗翻转即通知）：index.ts 桥接 registry 同步
   *  存量 WebContentsView 兜底底色与 win32 主窗 WCO overlay 配色 */
  private readonly onThemeSurfaceChanged?: (snapshot: AppearanceSnapshot) => void
  /** 上次已通知的亮暗（去重：init 首发一次，其后仅亮暗真变化时发；mode 变化
   *  不翻转亮暗时不触发——表面派生只消费亮暗一元） */
  private lastNotifiedSurface: ResolvedTheme | null = null
  // setMode 的持久化串行队列：并发写偏好依序落盘，队列吞错只保序不吞调用方结果
  private writeQueue: Promise<unknown> = Promise.resolve()
  private isListening = false

  constructor(onThemeSurfaceChanged?: (snapshot: AppearanceSnapshot) => void) {
    this.onThemeSurfaceChanged = onThemeSurfaceChanged
  }

  async init(): Promise<void> {
    try {
      const preferences = await loadPreferences()
      this.mode = preferences.appearanceMode
      nativeTheme.themeSource = this.mode
    } catch (error) {
      this.mode = 'system'
      console.warn('[appearance] 初始化外观失败，已回退默认并继续启动:', error)
      try {
        nativeTheme.themeSource = 'system'
      } catch (fallbackError) {
        console.warn('[appearance] 应用“跟随系统”回退失败，将继续启动:', fallbackError)
      }
    }

    this.syncSnapshot(false)
    if (!this.isListening) {
      nativeTheme.on('updated', this.handleNativeThemeUpdated)
      this.isListening = true
    }
  }

  getSnapshot(): AppearanceSnapshot {
    return {
      mode: this.mode,
      resolvedTheme: nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
    }
  }

  setMode(mode: AppearanceMode): Promise<AppearanceSnapshot> {
    if (!isAppearanceMode(mode)) {
      return Promise.reject(new Error(t('errors.invalidAppearanceParams')))
    }

    const run = async (): Promise<AppearanceSnapshot> => {
      if (mode === this.mode) return this.getSnapshot()

      // 持久化串行队列内落盘；主题色随域收缩不再落键
      await savePreferences({
        version: PREFERENCES_VERSION,
        appearanceMode: mode
      })
      this.mode = mode
      nativeTheme.themeSource = mode
      // Electron 会为 themeSource 变化发送 updated；这里复用同一同步入口作兜底，
      // 同步事件与后续异步事件都会被完整 snapshot 去重
      this.syncSnapshot(true)
      return this.getSnapshot()
    }

    const result = this.writeQueue.then(run, run)
    this.writeQueue = result.catch(() => undefined)
    return result
  }

  /**
   * 恢复出厂重置（阶段七，factoryReset 编排调用）：写回默认偏好（跟随系统）并复位
   * 内存态与 nativeTheme.themeSource，经 syncSnapshot(true) 走既有收尾——全窗
   * setBackgroundColor 循环 + changed 去重广播；与 setMode 同队列串行，失败原样上抛
   * 由编排层如实中止；不设同值短路——重置语义下同值重写无害且保持「执行过」的落盘事实
   */
  resetToDefaults(): Promise<AppearanceSnapshot> {
    const run = async (): Promise<AppearanceSnapshot> => {
      const defaults = defaultPreferences()
      await savePreferences(defaults)
      this.mode = defaults.appearanceMode
      nativeTheme.themeSource = this.mode
      this.syncSnapshot(true)
      return this.getSnapshot()
    }

    const result = this.writeQueue.then(run, run)
    this.writeQueue = result.catch(() => undefined)
    return result
  }

  private readonly handleNativeThemeUpdated = (): void => {
    this.syncSnapshot(true)
  }

  private syncSnapshot(shouldBroadcast: boolean): void {
    const snapshot = this.getSnapshot()
    const changed =
      this.lastPublishedSnapshot === null || !snapshotEquals(snapshot, this.lastPublishedSnapshot)

    for (const window of BrowserWindow.getAllWindows()) {
      if (transparentWindows.has(window)) continue
      // macOS：半透明材质染色只写给登记的材质窗（无材质的无边框工具窗不再被触碰，
      // issue 2026-12-10 子项 2）；Windows/Linux 实色外壳全窗同步不变
      if (process.platform === 'darwin' && !materialWindows.has(window)) continue
      window.setBackgroundColor(windowBackgroundFor(snapshot.resolvedTheme))
    }

    if (shouldBroadcast && changed) {
      for (const window of BrowserWindow.getAllWindows()) {
        if (!window.webContents.isDestroyed()) {
          window.webContents.send(APPEARANCE_CHANNELS.changed, snapshot)
        }
      }
    }

    this.lastPublishedSnapshot = snapshot

    // 表面出口按亮暗去重（原「亮暗 × 主题色」对去重随主题色域收缩降维）
    if (
      this.onThemeSurfaceChanged &&
      (this.lastNotifiedSurface === null || this.lastNotifiedSurface !== snapshot.resolvedTheme)
    ) {
      this.lastNotifiedSurface = snapshot.resolvedTheme
      this.onThemeSurfaceChanged(snapshot)
    }
  }
}

export function createAppearanceController(deps?: {
  /** 主题表面变化回调（亮暗变化，含 init 首次，按亮暗去重在控制器内）：
   *  主进程侧出口——index.ts 桥接 registry.applyFallbackBackground（只随亮暗）与
   *  win32 主窗 WCO overlay 配色同步（随亮暗） */
  onThemeSurfaceChanged?: (snapshot: AppearanceSnapshot) => void
}): AppearanceController {
  return new NativeAppearanceController(deps?.onThemeSurfaceChanged)
}

export function getAppearanceBackgroundColor(resolved: ResolvedTheme): string {
  return windowBackgroundFor(resolved)
}

export function registerAppearanceIpc(controller: AppearanceController): void {
  ipcMain.handle(APPEARANCE_CHANNELS.getState, (): AppearanceSnapshot => controller.getSnapshot())
  ipcMain.handle(
    APPEARANCE_CHANNELS.setMode,
    (_event, payload: unknown): Promise<AppearanceSnapshot> => {
      if (!isRecord(payload) || !isAppearanceMode(payload.mode)) {
        return Promise.reject(new Error(t('errors.invalidAppearanceParams')))
      }
      return controller.setMode(payload.mode)
    }
  )
}
