import { useEffect } from 'react'
import type { RefObject } from 'react'
import { currentFocusedPaneId } from '../../stores/browser'
import { useRectObserver } from './useRectObserver'

const ZERO_RECT = { x: 0, y: 0, width: 0, height: 0 }

/**
 * 内容锚点矩形采集：ResizeObserver 观察锚点，rAF 合并节流后上报主进程
 * （一帧内多次变化只发一次 IPC，覆盖窗口缩放与左栏分隔条拖动）；挂载即上报首帧。
 * 卸载时上报零矩形并断开观察，防止视图残留旧矩形形成错位。
 * 采集骨架共享自 useRectObserver（审查修复轮抽出）。
 * 分栏载荷（2026-12-11）：container = 锚点矩形（单窗格下即窗格容器整体），
 * panes = 焦点窗格单条矩形——paneId 从 store 热读取（现读现报）；多窗格逐锚点统一
 * 上报已由 SplitView 接管（B3），本 hook 的 enabled = false（窗格作用域锚点）时
 * 不观察、不挂卸载清理，上报权完全让渡。
 */
export function useBrowserBounds(ref: RefObject<HTMLDivElement | null>, enabled = true): void {
  // 卸载：上报零容器收起原生层（幂等；panes 空列表——零容器收起无需逐窗格列出）
  useEffect(() => {
    if (!enabled) return
    return () => {
      window.api.browser.setBounds({ container: ZERO_RECT, panes: [] }).catch(() => {})
    }
  }, [enabled])
  // 视口坐标即窗口内容坐标（DIP 与 CSS px 同值）；布局上报为尽力而为的
  // fire-and-forget 调用，失败静默，不阻塞渲染
  useRectObserver(ref, enabled, (rect) => {
    const paneId = currentFocusedPaneId()
    window.api.browser
      .setBounds({
        container: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        panes: paneId !== null ? [{ paneId, rect: { ...rect } }] : []
      })
      .catch(() => {})
  })
}
