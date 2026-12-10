import { isExtensionSessionRetired, isExtensionSessionUnavailable } from './runtime/lifecycle'
import { assertUpdateWritable, isUpdatePreparing, trackUpdateWork } from '../updatePreparation'
/**
 * 自研插件宿主 shim 的主进程侧（计划 20261112-自研插件宿主集成 M1/M2）：
 * electron-chrome-extensions 4.10.0 不提供 tabs.captureVisibleTab（产物 grep 0 命中），
 * 自研截图插件的 action 点击链死在 `chrome.tabs.captureVisibleTab is not a function`。
 * 本模块提供受控 IPC：preload 生成链注入的 shim（preload-guard.ts）经
 * 'msb-ext-shim-capture-visible-tab' 请求，主进程以宿主既有截图能力
 * （webContents.capturePage）返回 dataURL。
 *
 * 同因补 downloads.download 实装：库 preload 提供的是 noop 桩（invokeExtension2 noop
 * 标记，主进程 0 实现）。只实现插件用到的两形态：data: URL（截图编辑器导出）与
 * blob: URL（录屏 MP4 产物，offscreen 页 createObjectURL 所得）——blob 由主进程回调
 * 产生它的 offscreen 采集窗自行 fetch 转 dataURL 后写盘（主进程取不到渲染层 blob）。
 * 文件名白名单化后写入系统下载目录，重名自动加序号。
 *
 * M2 录屏线：库缺 tabCapture/offscreen/runtime.getContexts，且 Chromium 的
 * getUserMedia 'tab' 源是 Chrome 专属约束（Electron 只认 desktop 源/getDisplayMedia）。
 * 映射：popup 的 getMediaStreamId → 宿主一次性 token（绑定"popup 宿主窗激活 tab"）；
 * SW 的 offscreen.createDocument → 宿主隐藏采集窗加载扩展 offscreen.html（同 session，
 * session 级 guarded preload 自动生效）；offscreen 页的 getUserMedia(tab) 由 shim 改写为
 * getDisplayMedia，本模块在采集窗 session 挂 setDisplayMediaRequestHandler 按 token 授
 * 被录 tab 的 mainFrame（recording/captureView.ts 同款先例）。tab 音频无 Electron 等价物，
 * audio 请求降级为 false（计划约束：如实降级，不假装）。
 *
 * 双路接线（2026-11-12 修复轮，关键平台事实）：Electron35+ 的扩展 SW invoke 不进
 * ipcMain.handle——必须挂到每个 SW 实例的 ServiceWorkerMain.ipc（库 crx-msg 同款
 * running-status-changed→sw.ipc.handle 模式）；页面/renderer invoke 走 ipcMain。
 * 两路复用同一组 impl；session 为权威会话——ipcMain 路取 event.sender.session，
 * SW 路用接线时绑定的 session。
 *
 * 安全边界：来源识别分两路——扩展页面经 senderFrame URL 直接携带扩展标识（主 frame
 * 限定，不可伪造）；SW 经事件的 serviceWorker.scope 和 session 识别，验证扩展确已
 * 加载进绑定会话才受理。payload 的 extId 不参与授权；普通网页即使获得 IPC 传输
 * 或自报合法扩展 ID 也不能通过。
 */
import { app, BrowserWindow, clipboard, ClipboardItem, ipcMain, webContents } from 'electron'
import { extractBase64Body } from '../../shared/capture'
import { getCurrentLanguage } from '../i18n'
import type { SessionProxyEngine } from '../browser/proxy'
import { createManifestStore } from './install/manifest-store'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { writeFile } from 'node:fs/promises'
import type { Session, WebContents } from 'electron'

export const EXT_SHIM_CAPTURE_TAB = 'msb-ext-shim-capture-visible-tab'
export const EXT_SHIM_SCREENSHOT_COPY = 'msb-ext-shim-screenshot-copy'
export const EXT_SHIM_SCREENSHOT_RESULT = 'msb-ext-shim-screenshot-result'
export const EXT_SHIM_DOWNLOAD = 'msb-ext-shim-download'
export const EXT_SHIM_TAB_STREAM = 'msb-ext-shim-tab-stream'
export const EXT_SHIM_OFFSCREEN_CREATE = 'msb-ext-shim-offscreen-create'
export const EXT_SHIM_CONTEXTS = 'msb-ext-shim-contexts'
export const EXT_SHIM_PROXY = 'msb-ext-shim-proxy'
export const EXT_SHIM_PROXY_CHANGE = 'msb-ext-shim-proxy-change'
export const EXT_SHIM_PROXY_ERROR = 'msb-ext-shim-proxy-error'

export interface ExtensionShimsDeps {
  proxy?: SessionProxyEngine
  /** 库语义 windowId（BrowserWindow.id）→ 该窗口激活会话的网页；无窗口/无激活返回 null */
  resolveActivePage: (windowId: number | null) => WebContents | null
}

/** 采集窗登记：扩展ID → 隐藏窗与授流目标（重复 createDocument 按 Chrome 语义拒绝） */
interface OffscreenEntry {
  win: BrowserWindow
  target: WebContents
}
const offscreenByExtension = new Map<string, OffscreenEntry>()
/** tab-stream 与 offscreen-create 之间的一次性授流目标（同扩展先后两步握手） */
const pendingTargets = new Map<string, WebContents>()

/** 自研录屏持久状态覆盖 starting/recording/paused/finalizing；采集窗闲置不等于忙碌。
 * 未知扩展或查询失败保守拒绝重启，避免把未知状态当作空闲。 */
export async function isExtensionCaptureBusy(): Promise<boolean> {
  const checks = [...offscreenByExtension.values()].map(async ({ win }) => {
    if (win.isDestroyed()) return false
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        win.webContents.executeJavaScript(`(async () => {
          const { rec } = await chrome.storage.local.get('rec')
          return !rec || rec.state !== 'idle'
        })()`),
        new Promise<boolean>((resolve) => {
          timer = setTimeout(() => resolve(true), 2000)
        })
      ])
    } catch {
      return true
    } finally {
      clearTimeout(timer)
    }
  })
  return (await Promise.all(checks)).some(Boolean)
}

let shimDeps: ExtensionShimsDeps | undefined

/** 页面与 SW 均从 Electron 事件取权威身份，禁止回退到 payload 自报扩展 ID。 */
function resolveExtensionId(event: ShimEvent, session: Session | undefined): string | null {
  if (!session || isExtensionSessionUnavailable(session)) return null
  let source: string | undefined
  if ('serviceWorker' in event) {
    if (event.session !== session) return null
    source = event.serviceWorker.scope
  } else {
    if (event.sender.session !== session || event.senderFrame !== event.sender.mainFrame)
      return null
    source = event.senderFrame?.url
  }
  const id = /^chrome-extension:\/\/([a-p]{32})\//.exec(source ?? '')?.[1]
  return id && session?.extensions.getExtension(id) ? id : null
}

/** 各 shim 共享实现：ipcMain（页面/renderer）与 ServiceWorkerMain.ipc（SW）两路复用 */
type ShimEvent = Electron.IpcMainInvokeEvent | Electron.IpcMainServiceWorkerInvokeEvent
type ShimImpl = (event: ShimEvent, payload: unknown, session?: Session) => unknown

async function capturePagePng(
  page: WebContents,
  isCurrent = (): boolean => !page.isDestroyed()
): Promise<Uint8Array<ArrayBuffer>> {
  // 空图与 UnknownVizError 都可能表示新视图尚未合成首帧。
  const retryDelays = [0, 150, 200, 250, 300, 400]
  for (const [attempt, delay] of retryDelays.entries()) {
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay))
    if (!isCurrent()) throw new Error('NO_ACTIVE_TAB')
    const context = `[extensions] 网页截图（网页 ${page.id}，第 ${attempt + 1}/${retryDelays.length} 次）`
    try {
      const image = await page.capturePage(undefined, { stayHidden: true, stayAwake: true })
      if (!image.isEmpty()) return new Uint8Array(image.toPNG())
      console.warn(`${context}返回空图`)
    } catch (error) {
      console.warn(`${context}采集异常`, error)
    }
  }
  throw new Error('CAPTURE_FAILED')
}

const captureImpl: ShimImpl = async (event, raw, session) => {
  try {
    const payload = raw as { windowId?: unknown }
    if (!resolveExtensionId(event, session)) return { ok: false, error: 'UNAUTHORIZED' }
    const windowId =
      typeof payload?.windowId === 'number' && Number.isInteger(payload.windowId)
        ? payload.windowId
        : null
    const page = shimDeps?.resolveActivePage(windowId)
    if (!page) return { ok: false, error: 'NO_ACTIVE_TAB' }
    const png = await capturePagePng(page)
    return { ok: true, dataUrl: 'data:image/png;base64,' + Buffer.from(png).toString('base64') }
  } catch (error) {
    return { ok: false, error: String((error as Error).message ?? error).slice(0, 160) }
  }
}

interface ScreenshotAction {
  extensionId: string
  windowId: number
  page: WebContents
  isCurrent: () => boolean
  present: (params: URLSearchParams, blankPageFailed: boolean) => void
  taken: boolean
  outcome?: 'copied' | 'copy-failed' | 'capture-failed'
  blankPageFailed?: boolean
  order: number
}

const screenshotActions = new WeakMap<Session, Map<string, ScreenshotAction>>()
let screenshotOrder = 0
let lastCopiedScreenshot = 0
let screenshotClipboardQueue = Promise.resolve()

/** 一次性授权仅来自可信工具栏派发，能力限定到该扩展和当时选中的网页。 */
export function authorizeScreenshotAction(
  extensionId: string,
  windowId: number,
  page: WebContents,
  isCurrent: () => boolean,
  present: (params: URLSearchParams, blankPageFailed: boolean) => void
): string | undefined {
  const session = page.session
  const permissions = session.extensions.getExtension(extensionId)?.manifest.permissions
  if (!permissions?.includes('activeTab') || !permissions.includes('clipboardWrite'))
    return undefined
  const actions = screenshotActions.get(session) ?? new Map<string, ScreenshotAction>()
  const token = randomUUID()
  screenshotActions.set(session, actions)
  actions.set(token, {
    extensionId,
    windowId,
    page,
    isCurrent,
    present,
    taken: false,
    order: ++screenshotOrder
  })
  setTimeout(() => actions.delete(token), 10_000).unref()
  return token
}

const screenshotCopyImpl: ShimImpl = async (event, raw, session) => {
  if (!session || !('serviceWorker' in event)) return { ok: false, error: 'UNAUTHORIZED' }
  const extensionId = resolveExtensionId(event, session)
  const { token, tabId, windowId } = (raw ?? {}) as {
    token?: unknown
    tabId?: unknown
    windowId?: unknown
  }
  const actions = screenshotActions.get(session)
  const action = typeof token === 'string' ? actions?.get(token) : undefined
  if (
    !extensionId ||
    !action ||
    action.taken ||
    action.extensionId !== extensionId ||
    action.windowId !== windowId ||
    action.page.id !== tabId ||
    !session.extensions.getExtension(extensionId)?.manifest.permissions?.includes('clipboardWrite')
  )
    return { ok: false, error: 'UNAUTHORIZED' }
  action.taken = true
  const isCurrent = (): boolean =>
    !isExtensionSessionUnavailable(session) &&
    !action.page.isDestroyed() &&
    !!session.extensions.getExtension(extensionId) &&
    action.isCurrent()
  if (!isCurrent()) return { ok: false, error: 'NO_ACTIVE_TAB' }
  const startedOnBlankPage = action.page.getURL() === 'about:blank'
  try {
    const png = await capturePagePng(action.page, isCurrent)
    if (!isCurrent()) return { ok: false, error: 'NO_ACTIVE_TAB' }
    let copied = false
    const copy = screenshotClipboardQueue.then(async () => {
      if (action.order < lastCopiedScreenshot || !isCurrent()) return
      await clipboard.write([
        new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })
      ])
      lastCopiedScreenshot = action.order
      copied = true
    })
    screenshotClipboardQueue = copy.catch(() => undefined)
    await copy.catch(() => undefined)
    if (!isCurrent()) return { ok: false, error: 'NO_ACTIVE_TAB' }
    action.outcome = copied ? 'copied' : 'copy-failed'
    return {
      ok: true,
      copied,
      dataUrl: 'data:image/png;base64,' + Buffer.from(png).toString('base64')
    }
  } catch {
    if (!isCurrent()) return { ok: false, error: 'NO_ACTIVE_TAB' }
    action.blankPageFailed = startedOnBlankPage && action.page.getURL() === 'about:blank'
    action.outcome = 'capture-failed'
    return { ok: false, error: 'CAPTURE_FAILED' }
  }
}

const screenshotResultImpl: ShimImpl = (event, raw, session) => {
  if (!session || !('serviceWorker' in event)) return { ok: false, error: 'UNAUTHORIZED' }
  const extensionId = resolveExtensionId(event, session)
  const { token, captureId, status } = (raw ?? {}) as {
    token?: unknown
    captureId?: unknown
    status?: unknown
  }
  const actions = screenshotActions.get(session)
  const action = typeof token === 'string' ? actions?.get(token) : undefined
  if (!extensionId || !action?.taken || action.extensionId !== extensionId || !action.isCurrent())
    return { ok: false, error: 'UNAUTHORIZED' }
  // 结果状态以主进程的采集和写入回执为准，Worker 只补扩展快照 ID。
  const hasCapture = typeof captureId === 'string' && /^[a-f0-9-]{36}$/.test(captureId)
  const validStatus =
    action.outcome &&
    ((status === action.outcome &&
      (status === 'capture-failed' ? captureId === undefined : hasCapture)) ||
      (status === 'copied-no-actions' && action.outcome === 'copied' && captureId === undefined) ||
      (status === 'capture-failed' && action.outcome === 'copy-failed' && captureId === undefined))
  if (!validStatus || typeof status !== 'string') return { ok: false, error: 'INVALID_RESULT' }
  actions?.delete(token as string)
  const params = new URLSearchParams({ status, lang: getCurrentLanguage() })
  if (typeof captureId === 'string') params.set('captureId', captureId)
  action.present(
    params,
    action.blankPageFailed === true &&
      !action.page.isDestroyed() &&
      action.page.getURL() === 'about:blank'
  )
  return { ok: true }
}

const downloadImpl: ShimImpl = async (event, raw, session) => {
  try {
    const payload = raw as { url?: unknown; filename?: unknown; extId?: unknown }
    const extId = resolveExtensionId(event, session)
    if (!extId) return { ok: false, error: 'UNAUTHORIZED' }
    if (typeof payload?.url !== 'string') return { ok: false, error: 'INVALID_URL' }
    let dataUrl: string
    if (payload.url.startsWith('data:')) {
      if (!/^data:[^;,]+;base64,/.test(payload.url)) return { ok: false, error: 'UNSUPPORTED_URL' }
      dataUrl = payload.url
    } else if (payload.url.startsWith('blob:')) {
      dataUrl = await readBlobAsDataUrl(extId, payload.url)
    } else {
      return { ok: false, error: 'UNSUPPORTED_URL' }
    }
    const target = await writeDownloadFile(dataUrl, payload.filename)
    return { ok: true, id: Date.now(), path: target }
  } catch (error) {
    return { ok: false, error: String((error as Error).message ?? error).slice(0, 160) }
  }
}

// tab-stream：popup 上下文取被录目标的一次性 token。目标 = popup 宿主窗的激活
// 会话网页（openPopup 建窗 parent=宿主窗；库弹的 popup 同样有 parent）
const tabStreamImpl: ShimImpl = async (event, _raw, session) => {
  assertUpdateWritable()
  try {
    const extId = resolveExtensionId(event, session)
    if (!extId) return { ok: false, error: 'UNAUTHORIZED' }
    const popupWin = BrowserWindow.fromWebContents(
      (event as { sender: Electron.WebContents }).sender
    )
    const owner = popupWin?.getParentWindow()
    if (!owner || owner.isDestroyed()) return { ok: false, error: 'NO_OWNER_WINDOW' }
    const page = shimDeps?.resolveActivePage(owner.id)
    if (!page || page.isDestroyed()) return { ok: false, error: 'NO_ACTIVE_TAB' }
    pendingTargets.set(extId, page)
    return { ok: true, streamId: `msb-tab:${randomUUID()}` }
  } catch (error) {
    return { ok: false, error: String((error as Error).message ?? error).slice(0, 160) }
  }
}

// offscreen-create：SW 上下文建宿主隐藏采集窗加载扩展 offscreen.html
const offscreenCreateImpl: ShimImpl = async (event, raw, session) => {
  assertUpdateWritable()
  try {
    const payload = raw as { url?: unknown; extId?: unknown }
    const extId = resolveExtensionId(event, session)
    if (!extId) return { ok: false, error: 'UNAUTHORIZED' }
    if (offscreenByExtension.has(extId)) return { ok: false, error: 'ALREADY_EXISTS' }
    const rel = typeof payload?.url === 'string' ? payload.url.replace(/^\/+/, '') : ''
    if (!/^([a-zA-Z0-9._-]+\/)*[a-zA-Z0-9._-]+\.html$/.test(rel)) {
      return { ok: false, error: 'INVALID_URL' }
    }
    const target = pendingTargets.get(extId)
    if (!target || target.isDestroyed()) return { ok: false, error: 'NO_PENDING_TARGET' }
    pendingTargets.delete(extId)
    const bound =
      session ?? (event as { sender?: { session?: Session } }).sender?.session ?? undefined
    if (!bound) return { ok: false, error: 'NO_SESSION' }
    const win = new BrowserWindow({
      // 隐藏采集窗：取 blob 的 FileReader 卡死已改为 arrayBuffer+btoa 绕开（不再依赖
      // 可见窗事件投递）；backgroundThrottling:false 保全速，应用级还有禁渲染降级开关
      show: false,
      frame: false,
      skipTaskbar: true,
      focusable: false,
      resizable: false,
      webPreferences: {
        session: bound,
        nodeIntegration: false,
        contextIsolation: true,
        backgroundThrottling: false
      }
    })
    offscreenByExtension.set(extId, { win, target })
    const detach = (): void => {
      if (offscreenByExtension.get(extId)?.win === win) offscreenByExtension.delete(extId)
      // 采集窗关闭即摘授流 handler（session 上可能挂过宿主自录 handler 的场景
      // 由其自己的挂/摘生命周期管理，见 captureView.ts；本 handler 只管自己）
      try {
        bound.setDisplayMediaRequestHandler(null)
      } catch {
        /* 应用退出期 session 已释放 */
      }
    }
    win.once('closed', detach)
    // 授流（captureView.ts 先例）：只认本采集窗顶层 frame 的 getDisplayMedia 请求，
    // 授被录 tab 的 mainFrame；其余请求方一律空回调拒绝
    bound.setDisplayMediaRequestHandler((request, callback) => {
      if (isUpdatePreparing()) {
        callback({})
        return
      }
      const fromSelf =
        request.frame !== null &&
        request.frame === request.frame.top &&
        request.frame.url.startsWith(`chrome-extension://${extId}/`)
      if (fromSelf && !target.isDestroyed()) {
        // audio 传同一 WebFrameMain：Electron 捕获该 frame 所属 webContents 的音频
        // （= tab 音频等价物，无平台限制；loopback 才是 Windows-only）——录屏由此
        // 带上当前标签页声音（2026-11-13 翻案：此前"无等价物"的降级判断过时）
        // enableLocalEcho: true——录制期间被录页面本地播放不静音（捕获的是
        // webContents 音频非麦克风，无回声风险；默认 false 会把页面声音闷掉）
        callback({
          video: target.mainFrame ?? undefined,
          audio: target.mainFrame,
          enableLocalEcho: true
        })
      } else {
        callback({})
      }
    })
    await win.loadURL(`chrome-extension://${extId}/${rel}`)
    return { ok: true }
  } catch (error) {
    return { ok: false, error: String((error as Error).message ?? error).slice(0, 160) }
  }
}

// contexts：模拟 OFFSCREEN_DOCUMENT 存在性（宿主采集窗登记态即事实源）。
// 覆盖原生 getContexts：原生签名不收无参调用且不识宿主采集窗，录屏 ensureOffscreen
// 依赖宿主登记态判定是否已建采集窗。
const contextsImpl: ShimImpl = (event, _raw, session) => {
  const extId = resolveExtensionId(event, session)
  if (!extId) return { ok: false, error: 'UNAUTHORIZED' }
  const entry = offscreenByExtension.get(extId)
  const contexts = entry ? [{ contextType: 'OFFSCREEN_DOCUMENT' }] : []
  return { ok: true, contexts }
}

/** blob: URL → dataURL：回调产生它的 offscreen 采集窗自行 fetch（主进程取不到渲染层 blob） */
async function readBlobAsDataUrl(extId: string, url: string): Promise<string> {
  const entry = offscreenByExtension.get(extId)
  if (!entry || entry.win.isDestroyed()) throw new Error('NO_OFFSCREEN')
  if (!url.startsWith(`blob:chrome-extension://${extId}/`)) throw new Error('INVALID_URL')
  if (!url.includes(';base64,') && !url.startsWith('blob:')) {
    throw new Error('UNSUPPORTED_URL')
  }
  const dataUrl = await entry.win.webContents.executeJavaScript(
    `(async () => {
  const resp = await fetch(${JSON.stringify(url)})
  if (!resp.ok) throw new Error('FETCH_FAILED')
  const blob = await resp.blob()
  // FileReader.readAsDataURL 在扩展页 + executeJavaScript 上下文会挂死（onloadstart
  // 后 onload 永不投递，实测多轮）——绕开：arrayBuffer（同上下文实测可用）+ 分块 btoa
  const buf = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  const CHUNK = 0x8000
  for (let i = 0; i < buf.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, buf.subarray(i, Math.min(i + CHUNK, buf.length)))
  }
  const dataUrl = 'data:' + (blob.type || 'application/octet-stream') + ';base64,' + btoa(binary)
  return dataUrl
})()`,
    true
  )
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    throw new Error('UNSUPPORTED_URL')
  }
  return dataUrl
}

/** dataURL → 系统下载目录文件：文件名白名单化，重名自动加序号 */
async function writeDownloadFile(dataUrl: string, filename: unknown): Promise<string> {
  const safe =
    typeof filename === 'string'
      ? filename.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '')
      : ''
  const base = safe.length > 0 && safe !== '.' && safe !== '..' ? safe : 'extension-download'
  const dir = app.getPath('downloads')
  let target = join(dir, base)
  let seq = 1
  // 重名加序号（存在性探测循环，低频路径可接受）
  while (true) {
    try {
      // 分隔符必须按 ';base64,' 标记定位（shared 单源 extractBase64Body）——
      // 首个逗号会把 MIME codecs 参数混进主体致产物全坏（历史缺陷 1aff676）
      const body = extractBase64Body(dataUrl)
      if (body === null) throw new Error('UNSUPPORTED_URL')
      await writeFile(target, Buffer.from(body, 'base64'), { flag: 'wx' })
      return target
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      const dot = base.lastIndexOf('.')
      const stem = dot > 0 ? base.slice(0, dot) : base
      const ext = dot > 0 ? base.slice(dot) : ''
      target = join(dir, `${stem}-${seq}${ext}`)
      seq += 1
      if (seq > 999) throw new Error('NAME_EXHAUSTED')
    }
  }
}

const proxyRequests = new WeakMap<Session, number>()
const proxyImpl: ShimImpl = async (event, raw, session) => {
  let counted = false
  try {
    const extensionId = resolveExtensionId(event, session)
    if (!extensionId || !session || !shimDeps?.proxy) throw new Error('UNAUTHORIZED')
    const extension = session.extensions.getExtension(extensionId)
    if (!extension?.manifest.permissions?.includes('proxy'))
      throw new Error('PROXY_PERMISSION_REQUIRED')
    if ((proxyRequests.get(session) ?? 0) >= 32) throw new Error('PROXY_BUSY')
    if (Buffer.byteLength(JSON.stringify(raw ?? {})) > 1100 * 1024)
      throw new Error('PROXY_PAYLOAD_TOO_LARGE')
    proxyRequests.set(session, (proxyRequests.get(session) ?? 0) + 1)
    counted = true
    const payload = raw as { operation?: unknown; details?: unknown }
    if (!payload || !['get', 'set', 'clear'].includes(String(payload.operation)))
      throw new Error('INVALID_PROXY_OPERATION')
    if (payload.operation !== 'get') assertUpdateWritable()
    // 安装 generation 由宿主清单读取，不接受调用方自报优先权。
    const installId = /([a-p]{32})\.partitions[/\\]/.exec(extension.path)?.[1]
    const manifest = await createManifestStore(
      join(app.getPath('userData'), 'extensions/installed.json')
    ).read()
    if (payload.operation !== 'get') assertUpdateWritable()
    const priority = manifest.installs.find((record) => record.id === installId)?.generation ?? 0
    if (isExtensionSessionUnavailable(session)) throw new Error('EXTENSION_SESSION_RETIRED')
    const result = await trackUpdateWork(
      shimDeps.proxy.extensionProxy(
        session,
        extensionId,
        String(payload.operation),
        payload.details,
        priority
      )
    )
    return { ok: true, details: result }
  } catch (error) {
    return { ok: false, error: String((error as Error).message ?? error).slice(0, 160) }
  } finally {
    if (counted && session)
      proxyRequests.set(session, Math.max(0, (proxyRequests.get(session) ?? 1) - 1))
  }
}

function sendProxyEvent(
  target: Session,
  extensionId: string,
  channel: string,
  payload: unknown
): void {
  for (const wc of webContents.getAllWebContents()) {
    if (
      !wc.isDestroyed() &&
      wc.session === target &&
      wc.getURL().startsWith(`chrome-extension://${extensionId}/`)
    )
      wc.send(channel, payload)
  }
  for (const worker of Object.values(target.serviceWorkers.getAllRunning())) {
    const sw = target.serviceWorkers.getWorkerFromVersionID(worker.versionId)
    if (sw?.scope.startsWith(`chrome-extension://${extensionId}/`)) sw.send(channel, payload)
  }
}

async function publishProxyChange(target: Session): Promise<void> {
  if (isExtensionSessionRetired(target) || !shimDeps?.proxy) return
  for (const extension of target.extensions.getAllExtensions()) {
    if (!extension.manifest.permissions?.includes('proxy')) continue
    const details = await shimDeps.proxy.extensionProxy(target, extension.id, 'get', {}, 0)
    if (isExtensionSessionRetired(target)) return
    sendProxyEvent(target, extension.id, EXT_SHIM_PROXY_CHANGE, details)
  }
}

/** 页面/renderer 路：ipcMain.handle，权威会话取自 event.sender.session */
export function registerExtensionShims(deps: ExtensionShimsDeps): void {
  shimDeps = deps
  deps.proxy?.onExtensionProxyError((target, error) => {
    if (isExtensionSessionRetired(target)) return
    for (const extension of target.extensions.getAllExtensions())
      if (extension.manifest.permissions?.includes('proxy'))
        sendProxyEvent(target, extension.id, EXT_SHIM_PROXY_ERROR, {
          fatal: false,
          error,
          details: 'Proxy request failed'
        })
  })
  deps.proxy?.onExtensionProxyChanged((target) => {
    void publishProxyChange(target).catch(() => undefined)
  })
  ipcMain.handle(EXT_SHIM_PROXY, (event, payload) =>
    proxyImpl(event, payload, event.sender.session)
  )
  ipcMain.handle(EXT_SHIM_CAPTURE_TAB, (event, payload) =>
    captureImpl(event, payload, event.sender?.session)
  )
  ipcMain.handle(EXT_SHIM_DOWNLOAD, (event, payload) =>
    downloadImpl(event, payload, event.sender?.session)
  )
  ipcMain.handle(EXT_SHIM_TAB_STREAM, (event, payload) =>
    tabStreamImpl(event, payload, event.sender?.session)
  )
  ipcMain.handle(EXT_SHIM_OFFSCREEN_CREATE, (event, payload) =>
    offscreenCreateImpl(event, payload, event.sender?.session)
  )
  ipcMain.handle(EXT_SHIM_CONTEXTS, (event, payload) =>
    contextsImpl(event, payload, event.sender?.session)
  )
}

const SW_SHIM_CHANNELS: Array<[string, ShimImpl]> = [
  [EXT_SHIM_PROXY, proxyImpl],
  [EXT_SHIM_CAPTURE_TAB, captureImpl],
  [EXT_SHIM_SCREENSHOT_COPY, screenshotCopyImpl],
  [EXT_SHIM_SCREENSHOT_RESULT, screenshotResultImpl],
  [EXT_SHIM_DOWNLOAD, downloadImpl],
  [EXT_SHIM_TAB_STREAM, tabStreamImpl],
  [EXT_SHIM_OFFSCREEN_CREATE, offscreenCreateImpl],
  [EXT_SHIM_CONTEXTS, contextsImpl]
]

/**
 * SW 路（Electron35+ 扩展 SW invoke 不进 ipcMain——走 ServiceWorkerMain.ipc 逐实例
 * 注册；库 crx-msg 同款模式）：监听 running-status-changed，SW 'starting' 时在该
 * SW 实例的 ipc 上挂同构 handler，session 用接线时绑定的本会话。runtime 挂载时对
 * 每会话调用一次。扩展 ID 直接取自 sw.scope（平台权威）注入 payload——SW 隔离
 * preload 世界里 chrome.runtime.id 不可得，调用方自报不可用。SW 空闲终止后重启
 * 会再发 'starting'（ipc 注册表随实例重置，必须重挂——不做版本去重），重复注册由 catch 兜底。
 */
const sessionShimCleanup = new WeakMap<Session, () => void>()

export function registerSessionShimIpc(session: Session): void {
  if (isExtensionSessionUnavailable(session)) return
  const wired = new Set<Electron.ServiceWorkerMain>()
  try {
    const wire = (sw: Electron.ServiceWorkerMain | undefined): void => {
      if (!sw?.ipc || isExtensionSessionUnavailable(session)) return
      wired.add(sw)
      const scopeId = /^chrome-extension:\/\/([a-p]{32})\//.exec(sw.scope)?.[1]
      if (!scopeId) return
      for (const [channel, impl] of SW_SHIM_CHANNELS) {
        try {
          sw.ipc.handle(channel, (event, payload) => {
            const withId = { ...((payload ?? {}) as object), extId: scopeId }
            return impl(event, withId, session)
          })
        } catch {
          /* 重复注册等异常：SW shim 缺席即可，不阻塞宿主 */
        }
      }
    }
    // 兜底：分区恢复时扩展与 SW 随分区持久化、可能早于本轮接线启动——枚举存活 SW 补挂
    try {
      for (const info of Object.values(session.serviceWorkers.getAllRunning())) {
        wire(session.serviceWorkers.getWorkerFromVersionID(info.versionId))
      }
    } catch {
      /* 枚举不可用（旧 Electron）：仅事件路生效 */
    }
    const onRunning = (details: Electron.ServiceWorkersRunningStatusChangedEventParams): void => {
      if (details.runningStatus !== 'starting') return
      wire(session.serviceWorkers.getWorkerFromVersionID(details.versionId))
    }
    session.serviceWorkers.on('running-status-changed', onRunning)
    sessionShimCleanup.set(session, () => {
      session.serviceWorkers.off('running-status-changed', onRunning)
      for (const worker of wired)
        for (const [channel] of SW_SHIM_CHANNELS) {
          try {
            worker.ipc.removeHandler(channel)
          } catch {
            /* Worker 可能已经退出 */
          }
        }
      wired.clear()
    })
  } catch {
    /* serviceWorkers emitter 不可用（旧 Electron）：SW shim 缺席，页面路不受影响 */
  }
}

/** 活跃或状态未知的录制拒绝删除，避免销毁尚未保存的媒体。 */
export async function assertSessionCaptureIdle(session: Session): Promise<void> {
  for (const { win } of offscreenByExtension.values()) {
    if (win.isDestroyed() || win.webContents.session !== session) continue
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const idle = await Promise.race([
        win.webContents.executeJavaScript(
          "chrome.storage.local.get('rec').then(x => x.rec?.state === 'idle')"
        ),
        new Promise<boolean>((resolve) => {
          timer = setTimeout(() => resolve(false), 2000)
        })
      ])
      if (!idle) throw new Error('EXTENSION_CAPTURE_BUSY')
    } finally {
      clearTimeout(timer)
    }
  }
}

export function disposeSessionShims(session: Session): void {
  screenshotActions.get(session)?.clear()
  screenshotActions.delete(session)
  sessionShimCleanup.get(session)?.()
  sessionShimCleanup.delete(session)
  for (const [id, target] of pendingTargets) {
    if (target.isDestroyed() || target.session === session) pendingTargets.delete(id)
  }
  for (const [id, entry] of offscreenByExtension) {
    if (!entry.win.isDestroyed() && entry.win.webContents.session === session) {
      entry.win.destroy()
      offscreenByExtension.delete(id)
    }
  }
}
