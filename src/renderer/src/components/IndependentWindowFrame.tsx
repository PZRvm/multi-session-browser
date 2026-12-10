import TabStrip from './browser/TabStrip'
import Toolbar from './browser/Toolbar'
import FindBar from './browser/FindBar'
import BrowserContentAnchor from './browser/BrowserContentAnchor'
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
function IndependentWindowFrame({
  extensionsPanel
}: {
  extensionsPanel: ExtensionsPanelControl
}): React.JSX.Element {
  const htmlFullscreen = useBrowserStore((s) => s.htmlFullscreen)
  useBrowserShortcuts()

  return (
    <section className={`browser-frame${windowTrafficControls ? ' independent-traffic' : ''}`}>
      {/* 标签条在壳层 40px 顶栏带（顶栏融壳）；「工具栏 + 查找条 + 锚点」包进四周
          8px 的悬浮圆角面板容器（canvas-panel，2026-12-10 定稿） */}
      {!htmlFullscreen && <TabStrip />}
      <div className="canvas-panel" data-fullscreen={htmlFullscreen || undefined}>
        {!htmlFullscreen && <Toolbar extensionsPanel={extensionsPanel} />}
        <div className="chrome-body">
          {/* 查找栏停靠在锚点上方：挂载即压缩锚点，bounds 重报让位原生层（零新增布局
              机制）；HTML 全屏期间不可达，全屏态不渲染兜底。截图反馈条随反馈轮三迁
              原生子窗悬浮（盖在网页上方、内容区零压缩），不再挂载壳内 */}
          {!htmlFullscreen && <FindBar />}
          <BrowserContentAnchor />
        </div>
      </div>
    </section>
  )
}

export default IndependentWindowFrame
