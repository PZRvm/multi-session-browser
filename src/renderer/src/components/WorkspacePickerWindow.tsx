import { UpdateDetailsSheet } from './UpdateDetailsSheet'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { type WorkspacePickerContext } from '../../../shared/dialog'
import appIcon from '../../../../resources/icon.png'
import importLogo from '../../../../resources/logo-transparent-256.png'
import { chromeConflictLine, chromeImportScopeLabelKey } from '../../../shared/chromeImport'
import type {
  ChromeImportPolicy,
  ChromeImportProgress,
  ChromeImportScope
} from '../../../shared/chromeImport'
import {
  normalizeProxyConfig,
  WORKSPACE_NAME_MAX,
  type ProxyProtocol,
  type SessionProxyConfig
} from '../../../shared/sessions'
import { useT } from '../i18n'

/** 独立代理草稿（session-proxy 形态）：port 为 string 输入态（提交/检测时转 number 过校验） */
interface ProxyDraft {
  protocol: ProxyProtocol
  host: string
  port: string
  username: string
  password: string
}

/** 出口 IP 检测结论四态（结果行固定占位防高度跳变）：idle = 未检测 */
type ProxyCheckState =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'ok'; ip: string }
  | { state: 'fail'; reason: 'unreachable' | 'auth' | 'fetch' }

/** 「移出（未分组）」哨兵值（弹出式按钮 option value；pick(null) 等价） */
const MOVE_OUT_SENTINEL = '__move_out__'

/**
 * 工作区模态框渲染端（第五角色 ?role=workspace-picker，原生 sheet；PRD 4.11）：
 * 纯受控零自治——展示上下文由主进程从权威快照现取（WorkspacePickerContext），
 * 挂载即经 payload 通道拉取，按 kind 分支渲染。选择场景（workspace-move-single /
 * batch）：点选行经 pick 通道回传 workspaceId（null = 移出未分组），当前归属行呈
 * 「当前所在」禁用态，键盘焦点 = veil 底（与切换框键盘高亮同族，取代被滚动容器
 * 裁剪的全局琥珀 focus ring）。重命名场景（workspace-rename，2026-09-21 增量）：
 * Input 预填现名挂载即聚焦全选，Enter/保存提交（trim 空不提交、保存钮禁用——
 * UI 面；主进程守卫 trim 非空 + 长度上限是契约面），取消钮/Esc 关窗由主进程
 * closed 钩子按取消收敛（取消 ≠ 提交两条路径严格分离）。独立代理场景
 *（session-proxy，2026-10-15 增量）：协议/地址/端口/账号/密码表单预填现值
 *（currentProxy），「检测」钮按草稿归一值直调 sessions:check-proxy 探测出口 IP
 *（探测通道化，不经 sheet 结论），保存（携归一值）/清除（携 null）经 pick 结论
 * 返回后由 sessions:set-proxy 通道闭环；表单纵向度量与 SHEET_FORM_* 常量同源
 * 配对。文案消费既有字典键
 * （选择 sessions.moveModal.*、重命名 sessions.workspaceSwitcher.renameModalTitle
 * 等，i18n 零新增）；列表封顶高度由 shared 度量常量合成（与主进程建窗高度同源
 * 配对）；亮暗随 CSS 媒体查询
 */
/** 导入内容类型显示名（键名经 shared 单源映射 chromeImportScopeLabelKey，与主进程
 *  结果框同源——审查 20261028170000 低-4） */
function scopeLabel(t: ReturnType<typeof useT>, scope: ChromeImportScope): string {
  return t(chromeImportScopeLabelKey(scope))
}

export default function WorkspacePickerWindow(): React.JSX.Element {
  const t = useT()
  const [context, setContext] = useState<WorkspacePickerContext | null>(null)
  // payload 拉取失败（无在途请求/来源不被信任/通道异常）：不伪造选项，仅呈现空态
  const [loadFailed, setLoadFailed] = useState(false)
  // 重命名草稿（预填现名，上下文到位时初始化；纯 sheet 本地瞬态）
  const [draft, setDraft] = useState('')
  // 导入场景草稿（2026-09-30 反馈轮原生化；profile 默认取枚举首个，上下文到位时同点初始化）
  const [profileDir, setProfileDir] = useState('')
  const [scopesDraft, setScopesDraft] = useState<ChromeImportScope[]>(['history', 'localStorage'])
  const [policyDraft, setPolicyDraft] = useState<ChromeImportPolicy>('chrome')
  /**
   * 导入相位机（2026-12-28 重设计，取代原 importing 布尔）：select 提交即 checking /
   * conflict 提交即 importing，进度事件校正（checking* 五阶段 → checking、cancelling →
   * cancelling、其余 → importing）；cancelling 后两钮全锁（回滚中不可再干预），
   * checking/importing 仅「取消」可点
   */
  const [importPhase, setImportPhase] = useState<'idle' | 'checking' | 'importing' | 'cancelling'>(
    'idle'
  )
  const [importProgress, setImportProgress] = useState<ChromeImportProgress | null>(null)
  // 进度事件同步校正相位（事件回调内 setState，非 effect 体）：核对段五阶段 → checking、
  // cancelling → cancelling、其余（done/total 与 writing*/restoring）→ importing；
  // cancelling 后锁定不再回翻（回滚中写入事件仍会迟到）
  useEffect(
    () =>
      window.api.dialog.onChromeImportProgress((progress) => {
        setImportProgress(progress)
        setImportPhase((prev) => {
          if (prev === 'idle' || prev === 'cancelling') return prev
          if (progress.stage === 'cancelling') return 'cancelling'
          if (!('done' in progress) && progress.stage.startsWith('checking')) return 'checking'
          return 'importing'
        })
      }),
    []
  )
  const importBusy = importPhase !== 'idle'
  const progressDeterminate =
    importProgress !== null && 'done' in importProgress && importProgress.total > 0
  // 进度块文字：进度事件优先；事件未达时按相位垫底（checking → 快照核对、cancelling →
  // 取消回滚），importing 无垫底文案（首事件前扫掠条独立表达）
  const progressText =
    importProgress && importBusy
      ? 'done' in importProgress
        ? t(`chromeImport.progress.${importProgress.stage}`, {
            done: importProgress.done,
            total: importProgress.total
          })
        : t(`chromeImport.progress.${importProgress.stage}`)
      : importPhase === 'checking'
        ? t('chromeImport.progress.checkingSnapshot')
        : importPhase === 'cancelling'
          ? t('chromeImport.progress.cancelling')
          : ''
  const progressPct =
    progressDeterminate && importProgress && 'done' in importProgress
      ? `${Math.min(100, Math.round((importProgress.done / importProgress.total) * 100))}%`
      : ''
  const progressFillStyle =
    progressDeterminate && importProgress && 'done' in importProgress
      ? { width: `${Math.min(100, (importProgress.done / importProgress.total) * 100)}%` }
      : undefined
  const progressFillClass =
    importPhase === 'cancelling'
      ? ' sweep sweep-neutral'
      : progressDeterminate || !importBusy
        ? ''
        : ' sweep'
  // 进度块只在 busy 相位渲染（用户反馈 2026-12-28：待机不强占高度，窗口初始更矮；
  // 相位切换带来的高度变化由下方自适应兜底按实测收敛，不再一次性长高）
  // 导入两 kind 窗口高度自适应（2026-12-28 二轮，用户裁决「去掉滚动条自适应高度」）：
  // 布局 height:auto + min-height:100vh——本体高度即真实内容高度（视口富余时等于视口，
  // 富余由冲突页头部吸收、按钮钉底）；ResizeObserver 监听本体（相位切换/文案折行都
  // 表现为本体尺寸变化），变化即回报目标高度，主进程照设（等值幂等）。只挂导入两
  // kind，其余 sheet 维持公式定高
  const importBodyRef = useRef<HTMLDivElement | null>(null)
  const isImportSheet =
    context?.kind === 'chrome-import-select' || context?.kind === 'chrome-import-conflict'
  useLayoutEffect(() => {
    const body = importBodyRef.current
    if (!isImportSheet || !body) return
    const fit = (): void => {
      const target = Math.ceil(body.getBoundingClientRect().height)
      if (target >= 150 && target <= 800 && target !== window.innerHeight) {
        void window.api.dialog.workspacePickerResize({ height: target }).catch(() => undefined)
      }
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(body)
    return () => observer.disconnect()
  }, [isImportSheet, context])
  const progressBlock = importBusy ? (
    <div className="picker-progress" role="status">
      <div className="picker-progress-row">
        <span className="picker-progress-label">{progressText}</span>
        {progressPct !== '' && <span className="picker-progress-pct">{progressPct}</span>}
      </div>
      <div className="picker-progress-track">
        <i
          className={`picker-progress-fill${progressFillClass}`}
          style={progressFillStyle}
          aria-hidden
        />
      </div>
    </div>
  ) : null
  // 独立代理草稿（2026-10-15 增量）：预填现值随载荷一次性落定（同重命名草稿
  // 先例，纯 sheet 本地瞬态，不经 effect 同步）；port 用 string 输入态
  const [proxyDraft, setProxyDraft] = useState<ProxyDraft>({
    protocol: 'http',
    host: '',
    port: '',
    username: '',
    password: ''
  })
  // 出口 IP 检测结论四态（结果行固定占位）；草稿变更即回占位（旧结论对新草稿失真）
  const [checkState, setCheckState] = useState<ProxyCheckState>({ state: 'idle' })
  const renameInputRef = useRef<HTMLInputElement | null>(null)
  const proxyHostRef = useRef<HTMLInputElement | null>(null)
  // 移动目标弹出式按钮草稿（2026-12-10 系统 sheet 形态）：载荷到达后由 effect 初始化
  // 为首个可选目标（首个非当前归属项，无则移出哨兵）
  const [moveDraft, setMoveDraft] = useState<string>(MOVE_OUT_SENTINEL)

  useEffect(() => {
    let disposed = false
    window.api.dialog
      .workspacePickerPayload()
      .then((payload) => {
        if (disposed) return
        // 上下文与重命名草稿（预填现名）同点初始化——草稿是纯 sheet 本地瞬态，
        // 随载荷一次性落定，不经 effect 同步（react-hooks/set-state-in-effect 禁区）
        if (payload) {
          setContext(payload)
          // 移动草稿同点初始化（草稿是纯 sheet 本地瞬态，随载荷一次性落定）：首个非
          // 当前归属项，无则「移出（未分组）」哨兵
          if (payload.kind === 'workspace-move-single') {
            setMoveDraft(payload.options.find((o) => !o.current)?.id ?? MOVE_OUT_SENTINEL)
          }
          if (payload.currentName !== undefined) setDraft(payload.currentName)
          if (payload.chromeProfiles !== undefined) {
            setProfileDir(payload.chromeProfiles[0]?.dir ?? '')
          }
          if (payload.chromeScopes !== undefined && payload.chromeScopes.length > 0) {
            // 可用类型集同点初始化勾选（默认全选；2026-10-28 四类型——主进程按引擎
            // 就绪度给出，未就绪类型不出现）
            setScopesDraft(payload.chromeScopes)
          }
          if (payload.kind === 'session-proxy' && payload.currentProxy) {
            const current = payload.currentProxy
            setProxyDraft({
              protocol: current.protocol,
              host: current.host,
              port: String(current.port),
              username: current.username,
              password: current.password
            })
          }
        } else {
          setLoadFailed(true)
        }
      })
      .catch(() => {
        if (!disposed) setLoadFailed(true)
      })
    return () => {
      disposed = true
    }
  }, [])

  const isRename = context?.kind === 'workspace-rename'
  const isProxySheet = context?.kind === 'session-proxy'

  // 聚焦分流：重命名聚焦输入框并全选（改一个字即整词替换的最低成本路径）；
  // 独立代理聚焦地址框（最常编辑位，不全选——预填值通常是完整地址）；重命名聚焦
  // 输入框全选；移动场景的弹出式按钮聚焦系统原生处理（无 DOM 焦点承载，不抢）
  useEffect(() => {
    if (isRename) {
      renameInputRef.current?.focus()
      renameInputRef.current?.select()
    } else if (isProxySheet) {
      proxyHostRef.current?.focus()
    }
  }, [context, isRename, isProxySheet])

  // 重命名提交：UI 面 trim 空禁提交；主进程命中即关窗，连点窗口期的二次提交被
  // requestId/pending 守卫静默忽略
  const submitRename = (): void => {
    if (!context) return
    const name = draft.trim()
    if (!name) return
    void window.api.dialog
      .workspacePickerPick({ requestId: context.requestId, name })
      .catch(() => undefined)
  }

  const pick = (workspaceId: string | null): void => {
    if (!context) return
    // 主进程命中即关窗；连点窗口期的二次提交被 requestId/pending 守卫静默忽略
    void window.api.dialog
      .workspacePickerPick({ requestId: context.requestId, workspaceId })
      .catch(() => undefined)
  }

  // 导入选择提交（chrome-import-select）：profile + 内容勾选整包回传（keepOpen 转加载
  // 态），主进程闭集守卫后收敛 chrome-import-picked；勾选空为 UI 面禁提交。
  // 提交即转 checking 相位——dry-run 核对先行（2026-12-28 重设计）
  const submitImport = (): void => {
    if (!context || importBusy || profileDir === '' || scopesDraft.length === 0) return
    setImportPhase('checking')
    void window.api.dialog
      .workspacePickerPick({
        requestId: context.requestId,
        profileDir,
        scopes: scopesDraft,
        keepOpen: true
      })
      .catch(() => undefined)
  }

  // 导入冲突裁决提交（chrome-import-conflict）：policy 回传（keepOpen 同上转加载态，
  // 直接进 importing——execute 消费暂存写入）
  const submitPolicy = (): void => {
    if (!context || importBusy) return
    setImportPhase('importing')
    void window.api.dialog
      .workspacePickerPick({ requestId: context.requestId, policy: policyDraft, keepOpen: true })
      .catch(() => undefined)
  }

  // 取消（2026-12-28 重设计，用户裁决：立即中断并回滚）：checking → cancel('dry-run')
  // 中止只读探测并关窗（零数据写入、无失败弹框）；importing → cancel('execute') 中断
  // 写入走类型内回滚（storage 精确还原 / Cookie rollbackWrites / IndexedDB 单站还原），
  // sheet 保持取消中展示直到主进程收尾关窗 + 结果框；idle → 直接关窗（无在途可取消）。
  // 相位键控由主进程按 sessionId 生效（select 页相位可能已越过 dry-run，键单一事实）
  const cancelRun = useCallback((): void => {
    if (!context) return
    if (importPhase === 'idle') {
      window.close()
      return
    }
    if (importPhase === 'cancelling') return
    const isDryRun = importPhase === 'checking'
    setImportPhase('cancelling')
    void window.api.chromeImport
      .cancel({
        sessionId: context.importSessionId ?? '',
        phase: isDryRun ? 'dry-run' : 'execute'
      })
      .catch(() => undefined)
      .finally(() => {
        // 核对取消：主进程置位即中止（无结果框），sheet 就地关闭
        if (isDryRun && !window.closed) window.close()
      })
  }, [context, importPhase])

  const toggleScope = (scope: ChromeImportScope, checked: boolean): void => {
    if (importBusy) return
    setScopesDraft((prev) =>
      checked
        ? [...prev.filter((item) => item !== scope), scope].sort()
        : prev.filter((item) => item !== scope)
    )
  }

  // 草稿归一值（与主进程守卫同源 normalizeProxyConfig 单源）：null = 本地校验未过
  //（保存/检测钮禁用的 UI 面判据；主进程守卫是契约面）；port 草稿在此转 number 校验
  const normalizedProxy = useMemo(
    () =>
      normalizeProxyConfig({
        protocol: proxyDraft.protocol,
        host: proxyDraft.host,
        port: Number(proxyDraft.port),
        username: proxyDraft.username,
        password: proxyDraft.password
      }),
    [proxyDraft]
  )

  // 检测序号（审查中 3）：草稿每次变更自增，检测回调只认发起时的序号——检测中
  // （最长 8s）继续编辑时，旧草稿的迟到结论（含出口 IP）不得覆盖新草稿的占位态
  const checkSeqRef = useRef(0)

  // 草稿变更：合并补丁并把检测结论收敛回占位——旧结论对新草稿失真，不滞留误导
  const updateProxyDraft = (patch: Partial<ProxyDraft>): void => {
    checkSeqRef.current += 1
    setProxyDraft((prev) => ({ ...prev, ...patch }))
    setCheckState({ state: 'idle' })
  }

  // 出口 IP 检测（不经 sheet 结论）：按草稿归一值经 check-proxy 通道对该会话分区
  // 探测（探测目标经上下文 targetSessionId）；通道异常按探测失败（fetch 态）收敛，
  // 不伪造成功
  const runProxyCheck = (): void => {
    if (!context?.targetSessionId || !normalizedProxy || checkState.state === 'checking') return
    const seq = ++checkSeqRef.current
    setCheckState({ state: 'checking' })
    void window.api.sessions
      .checkProxy({ id: context.targetSessionId, proxy: normalizedProxy })
      .then((result) => {
        if (seq !== checkSeqRef.current) return // 草稿已变更：迟到结论作废
        setCheckState(
          result.ok ? { state: 'ok', ip: result.ip } : { state: 'fail', reason: result.reason }
        )
      })
      .catch(() => {
        if (seq !== checkSeqRef.current) return
        setCheckState({ state: 'fail', reason: 'fetch' })
      })
  }

  // 保存（携草稿归一值）/ 清除（携 null = 清除回直连，合法提交）：主进程命中即关
  // 窗，连点窗口期的二次提交被 requestId/pending 守卫静默忽略
  const submitProxy = (proxy: SessionProxyConfig | null): void => {
    if (!context) return
    if (proxy !== null && !normalizedProxy) return
    void window.api.dialog
      .workspacePickerPick({ requestId: context.requestId, proxy })
      .catch(() => undefined)
  }

  // Esc：idle = 关窗；busy 相位（checking/importing）= 等价「取消」钮（中止/中断回滚）；
  // cancelling = 忽略（回滚不可再干预）。中途强关会让反馈失去载体，故统一收进取消语义
  useEffect(() => {
    const onKeydown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        cancelRun()
      }
    }
    window.addEventListener('keydown', onKeydown)
    return () => window.removeEventListener('keydown', onKeydown)
  }, [cancelRun])

  // payload 拉取失败（无在途请求/来源不被信任/通道异常，正常路径不可达）：无法
  // 区分场景语义，渲染最小兜底——不展示可能误导的选择类标题与空态文案，仅保留
  // 「取消」钮供鼠标关闭（Esc 同效），防御面
  if (loadFailed) {
    // 兜底不标 role="dialog"——场景语义不可知、无中性可读名称可配（读屏播报无名
    // 对话框不友好），取消钮自具名即可达（审查修复轮复审低 1）
    return (
      <div className="picker-body">
        <div className="picker-foot">
          <button type="button" className="picker-btn" onClick={() => window.close()}>
            {t('common.cancel')}
          </button>
        </div>
      </div>
    )
  }

  if (context?.kind === 'app-update') return <UpdateDetailsSheet context={context} />

  const title = context
    ? isRename
      ? t('sessions.workspaceSwitcher.renameModalTitle')
      : context.kind === 'chrome-import-select' || context.kind === 'chrome-import-conflict'
        ? t('chromeImport.dialog.title')
        : isProxySheet
          ? t('sessions.sessionProxy.sheetTitle', { name: context.sessionName ?? '' })
          : t('sessions.moveModal.title', { name: context.sessionName ?? '' })
    : t('sessions.moveModal.titleFallback')

  // 导入选择形态（chrome-import-select，2026-12-28 重设计）：居中头部（光晕）+
  // profile 下拉 + 内容勾选 + 进度块 + 取消/导入；未检测到 Chrome 呈提示 + 仅取消钮
  //（5.2 交互定案）。度量与 SHEET_IMPORT_* 常量同源
  if (context?.kind === 'chrome-import-select') {
    const detected = context.chromeDetected ?? false
    const primaryLabel =
      importPhase === 'checking'
        ? t('chromeImport.dialog.checkingBtn')
        : importPhase === 'importing'
          ? t('chromeImport.dialog.importing')
          : importPhase === 'cancelling'
            ? t('chromeImport.dialog.cancellingBtn')
            : t('chromeImport.dialog.importBtn')
    return (
      <div
        ref={importBodyRef}
        className="picker-body picker-body--import"
        role="dialog"
        aria-label={title}
      >
        <header className="picker-head">
          <div className="picker-head-ico">
            <img
              className="sheet-icon"
              src={importLogo}
              alt=""
              aria-hidden="true"
              draggable={false}
            />
          </div>
          <h1 className="picker-title">{title}</h1>
        </header>
        {detected ? (
          <div className="picker-form">
            <div className="picker-select-wrap">
              <select
                id="chrome-import-profile"
                className="picker-input"
                value={profileDir}
                disabled={importBusy}
                onChange={(e) => setProfileDir(e.target.value)}
              >
                {(context.chromeProfiles ?? []).map((profile) => (
                  <option key={profile.dir} value={profile.dir}>
                    {profile.dir === profile.name
                      ? profile.name
                      : `${profile.name}（${profile.dir}）`}
                  </option>
                ))}
              </select>
              <span className="picker-select-chevron" aria-hidden />
            </div>
            <div className="picker-check-row">
              {(context.chromeScopes ?? []).map((scope) => (
                <label key={scope} className="picker-check">
                  <input
                    type="checkbox"
                    checked={scopesDraft.includes(scope)}
                    disabled={importBusy}
                    onChange={(e) => toggleScope(scope, e.target.checked)}
                  />
                  {scopeLabel(t, scope)}
                </label>
              ))}
            </div>
            {progressBlock}
            <div className="picker-foot">
              <button
                type="button"
                className="picker-btn"
                disabled={importPhase === 'cancelling'}
                onClick={cancelRun}
              >
                {t('chromeImport.dialog.cancelBtn')}
              </button>
              <button
                type="button"
                className="picker-btn picker-btn-primary"
                disabled={importBusy || scopesDraft.length === 0}
                onClick={submitImport}
              >
                {primaryLabel}
              </button>
            </div>
          </div>
        ) : (
          <div className="picker-form">
            <p className="picker-empty">{t('chromeImport.dialog.notDetected')}</p>
            <div className="picker-foot">
              <button type="button" className="picker-btn" onClick={() => window.close()}>
                {t('chromeImport.dialog.cancelBtn')}
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  // 导入冲突裁决形态（chrome-import-conflict，2026-12-28 重设计）：居中头部（光晕 +
  // 警示角标）+ 冲突摘要收微明度面块 + 会话级一次二选一 + 进度块。摘要为
  // 主进程按 planId 从暂存现取的按类型/单位权威数组（2026-10-28 四类型）
  if (context?.kind === 'chrome-import-conflict') {
    const primaryLabel =
      importPhase === 'importing'
        ? t('chromeImport.dialog.importing')
        : importPhase === 'cancelling'
          ? t('chromeImport.dialog.cancellingBtn')
          : t('chromeImport.conflict.confirmBtn')
    return (
      <div
        ref={importBodyRef}
        className="picker-body picker-body--import picker-body--conflict"
        role="dialog"
        aria-label={t('chromeImport.conflict.title')}
      >
        <header className="picker-head">
          <div className="picker-head-ico">
            <img
              className="sheet-icon"
              src={importLogo}
              alt=""
              aria-hidden="true"
              draggable={false}
            />
            <span className="picker-head-badge" aria-hidden>
              <svg viewBox="0 0 24 24">
                <path d="M12 5v8" />
                <path d="M12 17.5v.5" />
              </svg>
            </span>
          </div>
          <h1 className="picker-title">{t('chromeImport.conflict.title')}</h1>
          <p className="picker-conflict-desc">{t('chromeImport.conflict.baseDesc')}</p>
          <div className="picker-conflicts">
            {(context.chromeConflictScopes ?? []).map((item) => (
              <p key={item.scope} className="picker-conflict-line">
                {chromeConflictLine(item, t)}
              </p>
            ))}
          </div>
        </header>
        <div className="picker-form">
          <div
            className="picker-check-row"
            role="radiogroup"
            aria-label={t('chromeImport.conflict.title')}
          >
            <label className="picker-check">
              <input
                type="radio"
                name="chrome-import-policy"
                checked={policyDraft === 'chrome'}
                disabled={importBusy}
                onChange={() => setPolicyDraft('chrome')}
              />
              {t('chromeImport.conflict.useChrome')}
            </label>
            <label className="picker-check">
              <input
                type="radio"
                name="chrome-import-policy"
                checked={policyDraft === 'session'}
                disabled={importBusy}
                onChange={() => setPolicyDraft('session')}
              />
              {t('chromeImport.conflict.useSession')}
            </label>
          </div>
          {progressBlock}
          <div className="picker-foot">
            <button
              type="button"
              className="picker-btn"
              disabled={importPhase === 'cancelling'}
              onClick={cancelRun}
            >
              {t('chromeImport.dialog.cancelBtn')}
            </button>
            <button
              type="button"
              className="picker-btn picker-btn-primary"
              disabled={importBusy}
              onClick={submitPolicy}
            >
              {primaryLabel}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // 重命名形态：头部 + 输入行 + 按钮行（度量常量与 app.css picker-form 段同源配对）
  if (isRename) {
    const trimmed = draft.trim()
    return (
      <div className="picker-body" role="dialog" aria-label={title}>
        <header className="picker-head">
          <img className="sheet-icon" src={appIcon} alt="" aria-hidden="true" draggable={false} />
          <h1 className="picker-title">{title}</h1>
        </header>
        <div className="picker-form">
          <input
            ref={renameInputRef}
            className="picker-input"
            value={draft}
            maxLength={WORKSPACE_NAME_MAX}
            aria-label={t('sessions.workspaceSwitcher.nameAria')}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                submitRename()
              }
            }}
          />
          <div className="picker-foot">
            <button type="button" className="picker-btn" onClick={() => window.close()}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="picker-btn picker-btn-primary"
              disabled={!trimmed}
              onClick={submitRename}
            >
              {t('sessions.workspaceSwitcher.saveText')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // 独立代理形态（session-proxy）：标签右对齐 + 控件左对齐的两列表单（协议分段 /
  // 代理服务器地址 / 端口 / 账号 / 密码 / 检测结果）+ 底部检测、清除代理、取消与保存；
  // 纵向度量与 shared/dialog.ts SHEET_FORM_* 常量同源配对；检测按草稿归一值直调 check-proxy
  //（不经 sheet 结论）；清除钮仅已配置时可用（pick null = 清除）；结果行固定 18px 占位
  if (context?.kind === 'session-proxy') {
    const checking = checkState.state === 'checking'
    const resultText =
      checkState.state === 'checking'
        ? t('sessions.sessionProxy.checking')
        : checkState.state === 'ok'
          ? t('sessions.sessionProxy.checkOk', { ip: checkState.ip })
          : checkState.state === 'fail'
            ? checkState.reason === 'unreachable'
              ? t('sessions.sessionProxy.checkUnreachable')
              : checkState.reason === 'auth'
                ? t('sessions.sessionProxy.checkAuth')
                : t('sessions.sessionProxy.checkFetch')
            : ''
    const resultClass =
      checkState.state === 'ok'
        ? 'picker-proxy-result is-ok'
        : checkState.state === 'fail'
          ? 'picker-proxy-result is-fail'
          : 'picker-proxy-result'
    return (
      <div
        className="picker-body picker-body--form picker-body--proxy"
        role="dialog"
        aria-label={title}
      >
        <header className="picker-head">
          <h1 className="picker-title">{title}</h1>
        </header>
        <div className="picker-proxy-rows">
          <span className="picker-proxy-label" id="proxy-protocol-label">
            {t('sessions.sessionProxy.protocolLabel')}
          </span>
          <div className="picker-proxy-seg" role="group" aria-labelledby="proxy-protocol-label">
            <button
              type="button"
              className="picker-proxy-seg-btn"
              aria-pressed={proxyDraft.protocol === 'http'}
              onClick={() => updateProxyDraft({ protocol: 'http' })}
            >
              {t('sessions.sessionProxy.protocolHttp')}
            </button>
            <button
              type="button"
              className="picker-proxy-seg-btn"
              aria-pressed={proxyDraft.protocol === 'socks5'}
              onClick={() => updateProxyDraft({ protocol: 'socks5' })}
            >
              {t('sessions.sessionProxy.protocolSocks5')}
            </button>
          </div>

          <label className="picker-proxy-label" htmlFor="proxy-host">
            {t('sessions.sessionProxy.hostLabel')}
          </label>
          <input
            id="proxy-host"
            ref={proxyHostRef}
            className="picker-input picker-proxy-field"
            type="text"
            autoComplete="off"
            value={proxyDraft.host}
            placeholder={t('sessions.sessionProxy.hostPlaceholder')}
            onChange={(e) => updateProxyDraft({ host: e.target.value })}
          />

          <label className="picker-proxy-label" htmlFor="proxy-port">
            {t('sessions.sessionProxy.portLabel')}
          </label>
          <input
            id="proxy-port"
            className="picker-input picker-proxy-port"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={proxyDraft.port}
            placeholder={t('sessions.sessionProxy.portLabel')}
            onChange={(e) => updateProxyDraft({ port: e.target.value.replace(/[^0-9]/g, '') })}
          />

          <label className="picker-proxy-label" htmlFor="proxy-username">
            {t('sessions.sessionProxy.usernameLabel')}
          </label>
          <input
            id="proxy-username"
            className="picker-input picker-proxy-field"
            type="text"
            autoComplete="off"
            value={proxyDraft.username}
            placeholder={t('sessions.sessionProxy.usernamePlaceholder')}
            onChange={(e) => updateProxyDraft({ username: e.target.value })}
          />

          <label className="picker-proxy-label" htmlFor="proxy-password">
            {t('sessions.sessionProxy.passwordLabel')}
          </label>
          <input
            id="proxy-password"
            className="picker-input picker-proxy-field"
            type="password"
            autoComplete="new-password"
            value={proxyDraft.password}
            placeholder={t('sessions.sessionProxy.passwordPlaceholder')}
            onChange={(e) => updateProxyDraft({ password: e.target.value })}
          />

          <p className={resultClass} role="status" title={resultText || undefined}>
            <span className="picker-proxy-result-text">{resultText}</span>
          </p>
        </div>
        <div className="picker-foot">
          <button
            type="button"
            className="picker-btn"
            disabled={checking || !normalizedProxy}
            onClick={runProxyCheck}
          >
            {checking
              ? t('sessions.sessionProxy.checking')
              : t('sessions.sessionProxy.checkButton')}
          </button>
          <button
            type="button"
            className="picker-btn"
            disabled={context.currentProxy == null}
            onClick={() => submitProxy(null)}
          >
            {t('sessions.sessionProxy.clear')}
          </button>
          <button type="button" className="picker-btn" onClick={() => window.close()}>
            {t('sessions.sessionProxy.cancel')}
          </button>
          <button
            type="button"
            className="picker-btn picker-btn-primary"
            disabled={!normalizedProxy}
            onClick={() => submitProxy(normalizedProxy)}
          >
            {t('sessions.sessionProxy.save')}
          </button>
        </div>
      </div>
    )
  }

  // 移动到工作区（2026-12-10 系统 sheet 形态）：目标列表改弹出式按钮（PRD 验收 31
  // 表述随迁）；当前归属项置灰并标「当前所在」，末项「移出（未分组）」；没有工作区
  // 时附件区只显示「尚无工作区」提示句 + 仅取消钮（按钮区已含固定段）
  const hasAnyRow = (context?.options.length ?? 0) > 0 || (context?.showMoveOut ?? false)
  return (
    <div className="picker-body picker-body--move" role="dialog" aria-label={title}>
      <header className="picker-head">
        <img className="sheet-icon" src={appIcon} alt="" aria-hidden="true" draggable={false} />
        <h1 className="picker-title">{title}</h1>
      </header>
      {context && hasAnyRow ? (
        <>
          <div className="picker-form">
            <div className="picker-select-wrap">
              <select
                className="picker-input"
                aria-label={t('sessions.moveModal.targetLabel')}
                value={moveDraft}
                onChange={(e) => setMoveDraft(e.target.value)}
              >
                {context.options.map((option) => (
                  <option key={option.id} value={option.id} disabled={option.current}>
                    {option.name}
                    {option.current ? ` · ${t('sessions.moveModal.currentTag')}` : ''}
                  </option>
                ))}
                {context.showMoveOut && (
                  <option value={MOVE_OUT_SENTINEL}>{t('sessions.moveModal.moveOut')}</option>
                )}
              </select>
              <span className="picker-select-chevron" aria-hidden />
            </div>
          </div>
          <div className="picker-foot">
            <button type="button" className="picker-btn" onClick={() => window.close()}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="picker-btn picker-btn-primary"
              onClick={() => {
                if (moveDraft === MOVE_OUT_SENTINEL) pick(null)
                else pick(moveDraft)
              }}
            >
              {t('sessions.moveModal.submitBtn')}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="picker-empty">{t('sessions.moveModal.emptyNone')}</p>
          <div className="picker-foot">
            <button type="button" className="picker-btn" onClick={() => window.close()}>
              {t('common.cancel')}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
