import TabStrip from './browser/TabStrip'
import Toolbar from './browser/Toolbar'
import FindBar from './browser/FindBar'
import BrowserContentAnchor from './browser/BrowserContentAnchor'
import SplitView from './browser/SplitView'
import { UpdateEntry } from './UpdateEntry'
import { useBrowserShortcuts } from './browser/useBrowserShortcuts'
import { WORKSPACE_VIEW_ALL } from '../../../shared/sessions'
import { useBrowserStore } from '../stores/browser'
import { useSessionsStore } from '../stores/sessions'
import { useT } from '../i18n'

// 右侧浏览器框架：Tab 栏 + 工具栏 + 内容区三段组装；内容区由主进程 WebContentsView
// 按锚点矩形覆盖，shell 内不放页面可见内容；原生 DevTools 在该 WebContentsView
// 内部自行停靠和布局，renderer 不再创建第二套停靠占位。Chrome 框体（Tab 栏/工具栏）
// 常驻；零会话时锚点不挂载，分组视野的内容区留白。
// HTML 全屏（视频全屏等）期间壳层整体不渲染（Chrome 对齐）：三段均 flex 自然占位，
// 锚点随即扩满窗口、bounds 沿既有上报链路跟随，退出后随快照回落复原；单窗格路径
// 锚点永不卸载（卸载即上报零矩形收起原生层）。
// 分栏（2026-12-11 B3）：快照布局树根为分叉时改由 SplitView 按树递归渲染窗格组合
// （每窗格各自的标签栏/工具栏/卡片）；单叶布局维持既有单窗格结构不变（像素等价），
// 零会话同样走单窗格留白。更新入口自 TabStrip 迁出到框架右上角固定位（绝对定位
// 对齐 40px 顶栏带右端），多窗格下仍整窗一个。
function BrowserFrame(): React.JSX.Element {
  const t = useT()
  const sessionId = useBrowserStore((s) => s.sessionId)
  const htmlFullscreen = useBrowserStore((s) => s.htmlFullscreen)
  const layoutRootIsSplit = useBrowserStore((s) => s.layout.type === 'split')
  const showEmptyHint = useSessionsStore((s) => s.activeWorkspaceId === WORKSPACE_VIEW_ALL)
  useBrowserShortcuts()

  if (htmlFullscreen) {
    // 全屏期间壳层（标签栏/工具栏/查找栏）不渲染，画布容器带 data-fullscreen 扩满整窗；
    // 锚点保持挂载持续上报（多窗格布局下同样走这条单容器路径，主进程全屏槽位接管）
    return (
      <section className="browser-frame">
        <div className="canvas-panel" data-fullscreen>
          <div className="chrome-body">
            {sessionId === null ? (
              showEmptyHint && (
                <div
                  className="chrome-empty"
                  role="status"
                  aria-label={t('browser.frame.noSession')}
                >
                  <p className="chrome-empty-title">{t('browser.frame.noSession')}</p>
                  <p className="chrome-empty-hint">{t('browser.frame.noSessionHint')}</p>
                </div>
              )
            ) : (
              <BrowserContentAnchor />
            )}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="browser-frame">
      {/* 更新入口固定在 40px 顶栏带右端（原 TabStrip 右端迁出）：绝对定位不参与
          布局流，多窗格下悬浮于最右上窗格标签栏上方，避开其右内距避让线 */}
      <div className="frame-update-entry">
        <UpdateEntry />
      </div>
      {layoutRootIsSplit ? (
        /* 多窗格：SplitView 按布局树递归渲染（仅多叶挂载；矩形统一上报在组件内） */
        <SplitView />
      ) : (
        <>
          {/* 标签条在壳层 40px 顶栏带（顶栏融壳）；「工具栏 + 查找条 + 锚点」包进四周
              8px 的悬浮圆角面板容器（canvas-panel，2026-12-10 定稿） */}
          <TabStrip />
          <div className="canvas-panel">
            <Toolbar />
            <div className="chrome-body">
              {sessionId === null ? (
                showEmptyHint && (
                  <div
                    className="chrome-empty"
                    role="status"
                    aria-label={t('browser.frame.noSession')}
                  >
                    <p className="chrome-empty-title">{t('browser.frame.noSession')}</p>
                    <p className="chrome-empty-hint">{t('browser.frame.noSessionHint')}</p>
                  </div>
                )
              ) : (
                <>
                  {/* 查找栏停靠在锚点上方：挂载即压缩锚点，bounds 重报让位原生层（零新增
                      布局机制）；截图反馈条随反馈轮三迁原生子窗悬浮，不再挂载壳内 */}
                  <FindBar />
                  <BrowserContentAnchor />
                </>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  )
}

export default BrowserFrame
