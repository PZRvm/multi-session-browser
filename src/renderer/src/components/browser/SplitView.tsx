import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { SplitFork, SplitNode } from '../../../../shared/splitLayout'
import { isTopRow } from '../../../../shared/splitLayout'
import { useBrowserStore } from '../../stores/browser'
import { useT } from '../../i18n'
import BrowserContentAnchor, { SplitAnchorProvider } from './BrowserContentAnchor'
import FindBar from './FindBar'
import { topLeftPaneId, topRightPaneId } from './paneLayout'
import TabStrip from './TabStrip'
import Toolbar from './Toolbar'
import type { ExtensionsPanelControl } from './useExtensionsPanelWindow'

// 会话内分栏骨架（2026-12-11 计划 B3）：按布局树递归渲染窗格组合——每个窗格 =
// 标签栏（顶排 40px 融壳 / 下排 34px 紧凑）+ 悬浮卡片（Toolbar + chrome-body +
// FindBar + 锚点）。单叶布局不经本组件（BrowserFrame/IndependentWindowFrame 直接
// 渲染单窗格结构，保证像素等价）；本组件只在多叶布局挂载。
//
// 矩形上报（B2 载荷 { container, panes[] } 的多窗格形态）：容器 .pane-grid 上的
// ResizeObserver 统一观察全部窗格锚点（useRectObserver 的 rAF 节流模式），任一
// 变化即一次性上报 container = 窗格容器整体矩形、panes = 各锚点矩形；锚点自身
// 在窗格作用域下不再自报（见 BrowserContentAnchor）。卸载上报零容器收起原生层。
// 分界线本步仅视觉（hover 高亮照分屏交互稿），拖动逻辑 B4 接线。

const ZERO_RECT = { x: 0, y: 0, width: 0, height: 0 }

function SplitView({
  extensionsPanel
}: {
  extensionsPanel?: ExtensionsPanelControl
}): React.JSX.Element {
  const t = useT()
  const layout = useBrowserStore((s) => s.layout)
  const focusedPaneId = useBrowserStore((s) => s.focusedPaneId)
  const gridRef = useRef<HTMLDivElement | null>(null)
  // 锚点登记处（paneId → 元素）：BrowserContentAnchor 在窗格作用域下经 effect 登记，
  // SplitView 统一观察。anchorPaneIds 是登记集合的镜像 state——集合变化（窗格增减）
  // 时重连观察器；元素尺寸变化由 ResizeObserver 本身覆盖。
  const anchorsRef = useRef(new Map<string, HTMLDivElement>())
  const [anchorPaneIds, setAnchorPaneIds] = useState<string[]>([])
  const registerAnchor = useCallback((paneId: string, el: HTMLDivElement | null): void => {
    const map = anchorsRef.current
    if (el !== null) {
      if (map.get(paneId) === el) return
      map.set(paneId, el)
    } else if (!map.has(paneId)) {
      return
    } else {
      map.delete(paneId)
    }
    // 集合内容未变（重复登记同窗格）不换引用，防 effect 链上 set → render → set 的
    // 重渲染循环；order 差异不影响（仅作观察器重连信号）
    setAnchorPaneIds((prev) => {
      const next = Array.from(map.keys())
      return prev.length === next.length && prev.every((id) => next.includes(id)) ? prev : next
    })
  }, [])
  // context value 记忆化：identity 恒定才能让锚点侧 effect（deps 含 registry）只在
  // 挂载时登记一次，不随 SplitView 每次渲染反复注册/注销
  const anchorRegistry = useMemo(() => ({ register: registerAnchor }), [registerAnchor])

  // 统一观察与上报：观察容器 + 全部已登记锚点，任一尺寸变化经 rAF 合并成一帧一次
  // 上报（与 useBrowserBounds 单锚点路径同款节流）；布局树变化（预设/比例经快照回落）
  // 也重连观察——比例变更先由 ResizeObserver 捕捉，树引用变化兜底结构切换。
  useEffect(() => {
    const grid = gridRef.current
    if (!grid) return
    let rafId = 0
    const report = (): void => {
      const container = grid.getBoundingClientRect()
      const panes = Array.from(anchorsRef.current.entries()).map(([paneId, el]) => {
        const rect = el.getBoundingClientRect()
        return {
          paneId,
          rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
        }
      })
      window.api.browser
        .setBounds({
          container: {
            x: container.x,
            y: container.y,
            width: container.width,
            height: container.height
          },
          panes
        })
        .catch(() => {})
    }
    const schedule = (): void => {
      if (rafId !== 0) return
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        report()
      })
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(grid)
    for (const el of anchorsRef.current.values()) observer.observe(el)
    schedule()
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [anchorPaneIds, layout])
  // 卸载上报零容器（幂等）：多窗格壳整体退场（切零会话/单叶/HTML 全屏）时收起原生层，
  // 随后单窗格路径的锚点重挂即重报
  useEffect(
    () => () => {
      window.api.browser.setBounds({ container: ZERO_RECT, panes: [] }).catch(() => {})
    },
    []
  )

  const topLeft = useMemo(() => topLeftPaneId(layout), [layout])
  const topRight = useMemo(() => topRightPaneId(layout), [layout])

  const renderPane = (paneId: string): React.JSX.Element | null => {
    // 空串是骨架占位叶，快照层不会出现；防御性跳过不渲染
    if (paneId === '') return null
    // 顶排判定复用 splitLayout.isTopRow：从根到叶路径上每个 vertical 分叉都走第一子；
    // 下排窗格（isTopRow 取反）用 34px 紧凑标签栏（.sub-row）
    let topRow = true
    try {
      topRow = isTopRow(layout, paneId)
    } catch {
      topRow = true
    }
    const focused = paneId === focusedPaneId
    const classes = [
      'pane-group',
      focused ? 'focused' : '',
      topRow ? '' : 'sub-row',
      paneId === topLeft ? 'pane-top-left' : '',
      paneId === topRight ? 'pane-top-right' : ''
    ]
      .filter(Boolean)
      .join(' ')
    return (
      <div className={classes} data-pane-id={paneId}>
        {/* 顶排窗格标签栏落壳层 40px 顶栏带（透明融壳）；下排紧凑栏同为 TabStrip，
            高度与内距由 .sub-row 变体接管 */}
        <TabStrip paneId={paneId} />
        {/* 卡片沿用 .canvas-panel 类与内部结构；外边距语义已转移到 .pane-grid */}
        <div className="canvas-panel">
          <Toolbar
            paneId={paneId}
            topRight={paneId === topRight}
            extensionsPanel={extensionsPanel}
          />
          <div className="chrome-body">
            {/* 查找栏只在焦点窗格渲染：findOpen 是窗口级瞬态，B2 语义下查找命令作用于
                焦点窗格激活标签 */}
            {focused && <FindBar />}
            <BrowserContentAnchor paneId={paneId} />
          </div>
        </div>
      </div>
    )
  }

  const renderNode = (node: SplitNode): React.JSX.Element | null => {
    if (node.type === 'pane') return renderPane(node.paneId)
    return (
      <SplitForkView
        fork={node}
        renderNode={renderNode}
        resizerLabel={t('browser.split.resizerAria')}
      />
    )
  }

  return (
    <SplitAnchorProvider value={anchorRegistry}>
      {/* 容器接管原 .canvas-panel 的外边距 0 8px 8px；多窗格卡片间的间距由分界线与
          紧凑标签栏带承担 */}
      <div className="pane-grid" ref={gridRef}>
        {renderNode(layout)}
      </div>
    </SplitAnchorProvider>
  )
}

/** 分叉节点：按 direction 横/纵排布两棵子树，中间插仅视觉的分界线（--ratio 供 CSS
 *  折算第一子树占比；data-node-id 供 B4 拖动接线取 nodeId）。 */
function SplitForkView({
  fork,
  renderNode,
  resizerLabel
}: {
  fork: SplitFork
  renderNode: (node: SplitNode) => React.JSX.Element | null
  resizerLabel: string
}): React.JSX.Element {
  const horizontal = fork.direction === 'horizontal'
  return (
    <div
      className="split-node"
      data-direction={fork.direction}
      data-node-id={fork.nodeId}
      style={{ '--ratio': fork.ratio } as CSSProperties}
    >
      {renderNode(fork.children[0])}
      <div
        className={`resizer ${horizontal ? 'col' : 'row'}`}
        role="separator"
        aria-orientation={horizontal ? 'vertical' : 'horizontal'}
        aria-label={resizerLabel}
      />
      {renderNode(fork.children[1])}
    </div>
  )
}

export default SplitView
