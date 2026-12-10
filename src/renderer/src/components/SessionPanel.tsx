import { useCallback, useMemo, useState } from 'react'
import { App, ConfigProvider, theme } from 'antd'
import AppearanceEntry from './AppearanceEntry'
import { Glyph, ICON_PATHS } from './icons'
import { windowTrafficControls, windowBrandMark, useBrowserStore } from '../stores/browser'
import brandMark from '../../../../resources/logo-transparent-256.png'
import SessionRow from './SessionRow'
import WorkspaceSwitcher from './WorkspaceSwitcher'
import { useSessionDragReorder } from './useSessionDragReorder'
import { useT } from '../i18n'
import { closeWorkspacePicker, showWorkspacePicker } from '../dialogs'
import { WORKSPACE_VIEW_ALL, WORKSPACE_VIEW_UNGROUPED } from '../../../shared/sessions'
import type { ChromeImportPolicy } from '../../../shared/chromeImport'
import { THEME_TOKENS } from '../../../shared/themeSystems'
import { useAppearanceStore } from '../stores/appearance'
import { useSessionsStore } from '../stores/sessions'
import type { SessionItem } from '../stores/sessions'
import type { ExtensionsPanelControl } from './browser/useExtensionsPanelWindow'

function SessionPanel({
  extensionsPanel
}: {
  extensionsPanel: ExtensionsPanelControl
}): React.JSX.Element {
  const t = useT()
  const resolvedTheme = useAppearanceStore((s) => s.resolvedTheme)
  // 侧栏顶行功能键作用于主窗激活 Tab，两个扩展入口共用原生面板。
  const goBack = useBrowserStore((s) => s.goBack)
  const goForward = useBrowserStore((s) => s.goForward)
  const activeTab = useBrowserStore((s) => s.tabs.find((tab) => tab.id === s.activeTabId))
  const sessions = useSessionsStore((s) => s.sessions)
  const workspaces = useSessionsStore((s) => s.workspaces)
  const activeWorkspaceId = useSessionsStore((s) => s.activeWorkspaceId)
  const addSession = useSessionsStore((s) => s.addSession)
  const cloneSession = useSessionsStore((s) => s.cloneSession)
  const reorderSessions = useSessionsStore((s) => s.reorderSessions)
  const moveSessionToWorkspace = useSessionsStore((s) => s.moveSessionToWorkspace)
  const setSessionProxy = useSessionsStore((s) => s.setSessionProxy)
  const refetchHistory = useBrowserStore((s) => s.refetchHistory)
  const { message } = App.useApp()

  // 克隆反馈为面板本地 UI 态（不进 store、不进主进程）：克隆中的行 id。
  // 批量模式（勾选集/URL 弹层/反馈条）已于 2026-10-23 随批量多选功能整体退役删除
  const [cloningIds, setCloningIds] = useState<Set<string>>(new Set())

  // 工作区视野：'all' 全量，'ungrouped' 仅未分组（2026-09-21 增量），否则按归属
  // 过滤（store 仍持全量——拖拽全序与级联判定都以全量为准，视野只是渲染过滤，PRD 4.8）
  const viewIsAll = activeWorkspaceId === WORKSPACE_VIEW_ALL
  const viewIsUngrouped = activeWorkspaceId === WORKSPACE_VIEW_UNGROUPED
  const visibleSessions = useMemo(
    () =>
      viewIsAll
        ? sessions
        : viewIsUngrouped
          ? sessions.filter((s) => s.workspaceId === null)
          : sessions.filter((s) => s.workspaceId === activeWorkspaceId),
    [sessions, viewIsAll, viewIsUngrouped, activeWorkspaceId]
  )
  // 新建/克隆落点：当前视野对应的工作区（'all' 与 'ungrouped' 视野 = 未分组 null，
  // PRD 3.1.5）
  const membership = viewIsAll || viewIsUngrouped ? null : activeWorkspaceId
  const wsNameById = useMemo(() => new Map(workspaces.map((w) => [w.id, w.name])), [workspaces])

  // 拖拽排序手势整体在 useSessionDragReorder（瞬态本地持有，不进 store/IPC/落盘）。
  // 入参恒为全量 sessions：drop 全序合成天然保持不可见会话原相对位置（工作区视野
  // 内只重排可见子序列）；失败反馈走整单拒绝不静默惯例
  const { listHandlers, rowProps } = useSessionDragReorder(sessions, reorderSessions, () =>
    message.error(t('sessions.panel.reorderFailed'))
  )

  // 克隆含分区复制可能数秒：以 store.cloneSession 的函数体为耗时边界，
  // 前后置位/复位 cloningIds（Set 支持并发克隆互不覆盖指示），该行状态字临时显示「克隆中…」
  const handleClone = useCallback(
    async (id: string): Promise<void> => {
      setCloningIds((prev) => new Set(prev).add(id))
      try {
        await cloneSession(id, membership)
      } finally {
        setCloningIds((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
      }
    },
    [membership, cloneSession, setCloningIds]
  )

  // 移动到工作区（原生模态框，PRD 4.11，2026-09-21 迁移）：入口不再弹渲染层 Modal，
  // 经 dialog 域 show 通道弹主进程模态子窗口（macOS 原生 sheet）——模态由窗口系统
  // 承担、页面视图保持可见，不经 overlay 悬挂登记。只选择不执行：picked 后经既有
  // workspaces:move-session 闭环；cancelled（Esc/关窗/建窗失败）零副作用；执行失败
  // 行内反馈（一次性模态，可从入口再次发起）
  const openMoveModal = useCallback(
    (session: SessionItem): void => {
      void showWorkspacePicker({ kind: 'workspace-move-single', sessionId: session.id }).then(
        async (result) => {
          if (result.status !== 'picked') return
          const ok = await moveSessionToWorkspace(session.id, result.workspaceId)
          if (!ok) message.error(t('sessions.panel.moveFailed'))
        }
      )
    },
    [moveSessionToWorkspace, message, t]
  )

  // 代理设置（独立代理专项 2026-10-15，PRD 4.11/4.14）：原生 sheet 只出结论，
  // 保存/清除经既有 sessions:set-proxy 通道闭环（确认与执行两段解耦同 openMoveModal）；
  // 失败反馈走主进程原生信息框（set-proxy handler 失败点内联弹出，chromeImport
  // 完成点先例）。renderer 只消化结论：成功以返回快照
  // 更新镜像（徽标随动），false（invoke 失败）时主进程已弹框、此处静默
  const openProxySettings = useCallback(
    (session: SessionItem): void => {
      void showWorkspacePicker({ kind: 'session-proxy', sessionId: session.id }).then(
        async (result) => {
          if (result.status !== 'session-proxy-submitted') return
          await setSessionProxy(session.id, result.proxy)
        }
      )
    },
    [setSessionProxy]
  )

  // 批量移动编排（openBatchMoveModal/pickBatchMoveTarget）已于 2026-10-23 随批量
  // 多选功能退役删除（单条移动入口 openMoveModal 保留）

  // 导入 Chrome 数据编排（反馈轮原生化；2026-10-28 四类型契约迁移）：结论经原生 sheet
  // （picker 通道）两段闭环——select（profile + 勾选）→ dry-run → 无冲突直接 execute；
  // 有冲突二次弹 conflict sheet 裁决（摘要由主进程按 planId 从暂存现取，此处只传
  // planId 不自报计数）→ execute（统一 policy）。取消/失败路径发 cancel 清尚未执行的
  // 暂存（幂等）。结果/错误的原生框由主进程完成点弹出（chromeImport/index.ts 内联
  // showMessageBox），此处只消化拒绝与驱动历史镜像重拉。确认与执行两段解耦同
  // showWorkspacePicker 先例（移动/重命名的执行均走既有通道）
  const openImportChrome = (session: SessionItem): void => {
    void (async () => {
      const picked = await showWorkspacePicker({
        kind: 'chrome-import-select',
        sessionId: session.id
      })
      if (picked.status !== 'chrome-import-picked') return
      let planId: string | null = null
      try {
        const plan = await window.api.chromeImport.dryRun({
          sessionId: session.id,
          profileDir: picked.profileDir,
          scopes: picked.scopes
        })
        planId = plan.planId
        let policy: ChromeImportPolicy = 'session'
        if (plan.scopes.some((item) => item.conflicts > 0)) {
          // 只有切换至冲突裁决时才提前关掉选择窗口。执行期间保持原生模态。
          await closeWorkspacePicker()
          const verdict = await showWorkspacePicker({
            kind: 'chrome-import-conflict',
            sessionId: session.id,
            planId: plan.planId
          })
          if (verdict.status !== 'chrome-import-policy') {
            // 用户放弃裁决：清暂存（快照/资源即时释放，不等 TTL）
            void window.api.chromeImport.cancel({ planId: plan.planId }).catch(() => {})
            return
          }
          policy = verdict.policy
        }
        const result = await window.api.chromeImport.execute({ planId: plan.planId, policy })
        // 导入不经 recordVisit 链路（无逐条推送），完成后重拉镜像使建议即时可用；
        // 原生结果框已由主进程弹出
        if (result.results.some((item) => item.scope === 'history' && item.status === 'done')) {
          refetchHistory(session.id)
        }
      } catch {
        // dry-run/execute 失败的原生错误框已由主进程失败点弹出，此处消化拒绝、清
        // 尚未执行的暂存并关掉可能残留的加载态 sheet
        if (planId !== null) {
          void window.api.chromeImport.cancel({ planId }).catch(() => {})
        }
        await closeWorkspacePicker()
      }
    })()
  }

  // 打开测试地址弹层与批量关闭确认（openUrlModal/confirmUrl/confirmCloseSelected）
  // 已于 2026-10-23 随批量多选功能退役删除——「打开测试地址」渲染层 modal 例外随之归零

  // 会话行映射（收起态行渲染已随 2026-10-23 侧边栏收起退役删除，恒为展开形态）
  const renderRows = (): React.JSX.Element[] =>
    visibleSessions.map((session) => (
      <SessionRow
        key={session.id}
        session={session}
        cloning={cloningIds.has(session.id)}
        wsTag={
          viewIsAll && workspaces.length > 0
            ? session.workspaceId !== null
              ? (wsNameById.get(session.workspaceId) ?? t('sessions.shared.ungrouped'))
              : t('sessions.shared.ungrouped')
            : null
        }
        {...rowProps(session)}
        onClone={handleClone}
        onMove={openMoveModal}
        onProxySettings={openProxySettings}
        onImportChrome={openImportChrome}
      />
    ))

  return (
    <ConfigProvider
      theme={{
        algorithm: resolvedTheme === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          // 与 App 根 ConfigProvider 同源：主色经同一 store 镜像取 token 单源
          colorPrimary: THEME_TOKENS[resolvedTheme].accent,
          colorInfo: THEME_TOKENS[resolvedTheme].accent,
          borderRadius: 6,
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif'
        }
      }}
    >
      <aside className="session-panel">
        <header className="sb-top">
          {/* macOS 主窗（winc=traffic 门控）：原生标题条已去，左上角为系统原生三灯
              （trafficLightPosition 定位，主进程 index.ts），此处仅留占位防内容顶入
              灯区；其余平台保持页内标题现状（Windows 原生标题栏并存为既有设计）。
              侧边栏收起态（含自绘关闭点）已于 2026-10-23 用户裁决整体退役删除 */}
          {windowTrafficControls ? (
            <span className="traffic-spacer" aria-hidden="true" />
          ) : (
            <span className="board-title">
              {/* Windows 主窗（winc=wco 门控，2026-10-30 无底图标专项）：WCO 去标题栏
                  后左上角空缺，标题前置 16px 去底品牌图形补窗标锚点（与关于页同一资产
                  的 256px 导数 resources/logo-transparent-256.png——1024 源稿盒滤波
                  降采样，electron-vite renderer 资产全量内联下控体积；源稿仅存档）；
                  纯装饰不进可达树，draggable 阻断 img 原生拖拽源（Tab favicon 同款
                  先例）；独立窗/Linux 无 winc 不渲染 */}
              {windowBrandMark ? (
                <img
                  className="board-title-icon"
                  src={brandMark}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                />
              ) : null}
              <span className="board-title-text">{t('common.appName')}</span>
            </span>
          )}
          <span className="sb-actions">
            {/* 顶栏带功能键：后退/前进作用于主窗激活 Tab，禁用态随 canGoBack/Forward */}
            <button
              type="button"
              className="sb-btn"
              aria-label={t('browser.toolbar.back')}
              disabled={!activeTab?.canGoBack}
              onClick={() => goBack()}
            >
              <Glyph paths={ICON_PATHS.back} strokeWidth={2.1} />
            </button>
            <button
              type="button"
              className="sb-btn"
              aria-label={t('browser.toolbar.forward')}
              disabled={!activeTab?.canGoForward}
              onClick={() => goForward()}
            >
              <Glyph paths={ICON_PATHS.fwd} strokeWidth={2.1} />
            </button>
            <button
              type="button"
              className="sb-btn"
              aria-label={t('browser.toolbar.extensions')}
              aria-expanded={extensionsPanel.presented}
              disabled={!activeTab}
              onMouseDown={extensionsPanel.onButtonMouseDown}
              onClick={extensionsPanel.onButtonClick}
            >
              <Glyph paths={ICON_PATHS.puzzle} strokeWidth={1.6} />
            </button>
          </span>
        </header>
        <div className="sb-head">
          <WorkspaceSwitcher />
        </div>
        {sessions.length === 0 ? (
          <div className="session-empty">
            <p className="session-empty-title">{t('sessions.panel.emptyAll.title')}</p>
            <p className="session-empty-desc">{t('sessions.panel.emptyAll.desc')}</p>
          </div>
        ) : visibleSessions.length === 0 ? (
          // 工作区/未分组视野空态：全局有会话但当前视野没有（板脚新建仍可用，落本
          // 视野——未分组视野的落点即未分组，审查低 4 文案分流）
          <div className="session-empty">
            <p className="session-empty-title">
              {viewIsUngrouped
                ? t('sessions.panel.emptyUngrouped.title')
                : t('sessions.panel.emptyWorkspace.title')}
            </p>
            <p className="session-empty-desc">
              {viewIsUngrouped
                ? t('sessions.panel.emptyUngrouped.desc')
                : t('sessions.panel.emptyWorkspace.desc')}
            </p>
          </div>
        ) : (
          <ul className="session-list" {...listHandlers}>
            {renderRows()}
          </ul>
        )}
        <footer className="sb-foot">
          <button
            type="button"
            className="ghost"
            onClick={() => {
              void addSession(membership)
            }}
          >
            <Glyph paths={ICON_PATHS.pluscircle} strokeWidth={1.6} />
            <span>{t('sessions.panel.newSession')}</span>
          </button>
          <span className="grow" />
          <AppearanceEntry />
          {/* 设置齿轮（设置专项阶段一）：入口移左栏底行右端（2026-12-10 定稿）；开窗/
              聚焦单例由主进程裁决（重复点击聚焦既有窗） */}
          <button
            type="button"
            className="ghost icon"
            title={t('sessions.panel.settings')}
            aria-label={t('sessions.panel.settings')}
            onClick={() => {
              window.api.settings.open().catch((error: unknown) => {
                console.warn('打开设置窗口失败:', error)
              })
            }}
          >
            <Glyph paths={ICON_PATHS.gear} strokeWidth={1.6} />
          </button>
        </footer>
      </aside>
    </ConfigProvider>
  )
}

export default SessionPanel
