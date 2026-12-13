import { createContext, useContext, useEffect, useRef } from 'react'
import { useBrowserBounds } from './useBrowserBounds'

// 内容锚点：锚点存在期间持续上报矩形（ResizeObserver + rAF 节流，见 useBrowserBounds），
// 主进程 WebContentsView 按该矩形覆盖，shell 内不放页面可见内容。渲染层弹层已全部
// 原生化（AGENTS 裁决），历史上报暂停机制（ui store overlayDepth）随登记面清零退役。
// 主窗口（BrowserFrame）与独立窗口（IndependentWindowFrame）共用同一锚点（L2 定案抽取）。
// 分栏（2026-12-11 B3）：传入 paneId 且处于 SplitView 管辖（上下文有登记处）时不再
// 自行上报——矩形统一由 SplitView 的容器级 ResizeObserver 一次性按
// { container, panes[] } 上报（每窗格锚点各量各的）；单窗格路径（不传 paneId）保持
// 自报不变，保证像素等价。

/** SplitView 提供的锚点登记处：窗格 id → 锚点元素（SplitView 统一观察与上报）。 */
export interface SplitAnchorRegistry {
  register: (paneId: string, el: HTMLDivElement | null) => void
}

const SplitAnchorContext = createContext<SplitAnchorRegistry | null>(null)

/** SplitView 用：向窗格内锚点下发登记处（组件树上的唯一提供方）。 */
export const SplitAnchorProvider = SplitAnchorContext.Provider

function BrowserContentAnchor({ paneId }: { paneId?: string }): React.JSX.Element {
  const registry = useContext(SplitAnchorContext)
  const contentRef = useRef<HTMLDivElement>(null)
  // 窗格作用域（SplitView 管辖）时交出上报权；无登记处（单窗格路径直接挂载）保持自报
  const managed = paneId !== undefined && registry !== null
  useEffect(() => {
    if (!managed || registry === null || paneId === undefined) return
    registry.register(paneId, contentRef.current)
    return () => registry.register(paneId, null)
  }, [managed, registry, paneId])
  useBrowserBounds(contentRef, !managed)
  return <div ref={contentRef} className="chrome-content" data-pane-id={paneId} />
}

export default BrowserContentAnchor
