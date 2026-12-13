import TabStrip from './browser/TabStrip'
import Toolbar from './browser/Toolbar'
import FindBar from './browser/FindBar'
import BrowserContentAnchor from './browser/BrowserContentAnchor'
import SplitView from './browser/SplitView'
import { UpdateEntry } from './UpdateEntry'
import { useBrowserShortcuts } from './browser/useBrowserShortcuts'
import type { ExtensionsPanelControl } from './browser/useExtensionsPanelWindow'
import { useBrowserStore, windowTrafficControls } from '../stores/browser'

// 独立窗口框架：与主窗口 BrowserFrame 同构的三段（Tab 栏 + 工具栏 + 内容区），无左栏
// 与分隔条；会话由主进程建窗时经 query 固定绑定，不存在零会话空态——内容锚点常驻，
// 空 Tab 期（init 未 resolve 或 0-Tab 瞬态）如实呈空白壳，浏览器区壳不消失。
// TabStrip/Toolbar 与快捷键（F12/ESC）原样复用、随本窗生效；快照守卫按 windowId
// 分流（stores/browser.ts），命令作用域由主进程按 sender 路由，本组件不做窗口特判。
// HTML 全屏（视频全屏等）期间壳层整体不渲染（与主窗口同规，Chrome 对齐），锚点
// 扩满窗口、bounds 沿既有上报链路跟随。
// 分栏（2026-12-11 B3）：布局树根为分叉时由 SplitView 递归渲染窗格组合；单叶维持
// 既有结构。更新入口与主窗同规迁到框架右上角固定位；「合并回主窗」钮只在最右上
// 窗格的工具栏（Toolbar 的 topRight 判定），macOS 三灯避让由左上角窗格标签栏承担。
function IndependentWindowFrame({
  extensionsPanel
}: {
  extensionsPanel: ExtensionsPanelControl
}): React.JSX.Element {
  const htmlFullscreen = useBrowserStore((s) => s.htmlFullscreen)
  const layoutRootIsSplit = useBrowserStore((s) => s.layout.type === 'split')
  useBrowserShortcuts()

  if (htmlFullscreen) {
    // 全屏期间壳层不渲染，画布容器带 data-fullscreen 扩满整窗；锚点保持挂载持续上报
    return (
      <section className={`browser-frame${windowTrafficControls ? ' independent-traffic' : ''}`}>
        <div className="canvas-panel" data-fullscreen>
          <div className="chrome-body">
            <BrowserContentAnchor />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className={`browser-frame${windowTrafficControls ? ' independent-traffic' : ''}`}>
      {/* 更新入口固定在 40px 顶栏带右端（原 TabStrip 右端迁出），多窗格下整窗一个 */}
      <div className="frame-update-entry">
        <UpdateEntry />
      </div>
      {layoutRootIsSplit ? (
        /* 多窗格：SplitView 按布局树递归渲染（扩展面板控件随每窗格工具栏保留） */
        <SplitView extensionsPanel={extensionsPanel} />
      ) : (
        <>
          {/* 标签条在壳层 40px 顶栏带（顶栏融壳）；「工具栏 + 查找条 + 锚点」包进四周
              8px 的悬浮圆角面板容器（canvas-panel，2026-12-10 定稿） */}
          <TabStrip />
          <div className="canvas-panel">
            <Toolbar extensionsPanel={extensionsPanel} />
            <div className="chrome-body">
              {/* 查找栏停靠在锚点上方：挂载即压缩锚点，bounds 重报让位原生层（零新增
                  布局机制）；截图反馈条随反馈轮三迁原生子窗悬浮，不再挂载壳内 */}
              <FindBar />
              <BrowserContentAnchor />
            </div>
          </div>
        </>
      )}
    </section>
  )
}

export default IndependentWindowFrame
