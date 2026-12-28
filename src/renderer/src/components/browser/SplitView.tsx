import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SplitFork, SplitNode } from '../../../../shared/splitLayout'
import { isBottomRow, isTopRow } from '../../../../shared/splitLayout'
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
//
// 焦点时序（2026-12-11 B4）：窗格根节点 onPointerDownCapture 先抢焦点——非焦点
// 窗格的任何按下（标签栏/工具栏/网页卡片区）在 capture 阶段先发 focus-pane，随后
// 才轮到目标元素自己的 pointerdown/click（点标签的 switchTab 等命令 IPC 与之同源
// 有序，到达主进程时窗口激活标签已是该窗格的）；同窗格重复按下读 store 现值短路
// 零 IPC。网页区点击聚焦走主进程 webContents focus 事件（B2 随快照下发），.focused
// 类完全由 store 的 focusedPaneId 驱动，渲染层不抢网页区。
//
// 分界线拖动（B4）：resizer 指针捕获自绘——pointerdown 记起点与 store layout 中该
// nodeId 的现值比例，pointermove 本地即时写 CSS --ratio（ref 直改 style 的本地瞬时
// 态，不进 React 状态树，钳制 0.25–0.75）；pointerup 一次提交 setSplitRatio，快照
// 回填后本地值作废以快照为准（提交失败时快照未动，同样按快照现值校平回滚）。Esc
// 取消恢复快照值。相邻窗格最小尺寸即钳制值，无需额外测量。

const ZERO_RECT = { x: 0, y: 0, width: 0, height: 0 }

/** 分叉比例钳制界（计划边界：主进程同值钳制，渲染层本地拖拽预览先行同界） */
const RATIO_MIN = 0.25
const RATIO_MAX = 0.75

/** 从布局树找 nodeId 分叉的现值比例（树里没有该分叉返回 null） */
function forkRatioInLayout(tree: SplitNode, nodeId: string): number | null {
  if (tree.type !== 'split') return null
  if (tree.nodeId === nodeId) return tree.ratio
  return forkRatioInLayout(tree.children[0], nodeId) ?? forkRatioInLayout(tree.children[1], nodeId)
}

/** 窗格根的按下抢焦点（B4 焦点时序，capture 阶段先于子元素全部手势）：同窗格
 *  重复按下读 store 现值短路零 IPC */
function focusPaneOnPointerDown(paneId: string): void {
  const state = useBrowserStore.getState()
  if (state.focusedPaneId === paneId) return
  void state.focusPane(paneId)
}

function SplitView({
  extensionsPanel
}: {
  extensionsPanel?: ExtensionsPanelControl
}): React.JSX.Element {
  const t = useT()
  const layout = useBrowserStore((s) => s.layout)
  const focusedPaneId = useBrowserStore((s) => s.focusedPaneId)
  const sessionId = useBrowserStore((s) => s.sessionId)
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
    // sessionId 入依赖（2026-12-12 顶栏闪失 bug）：多↔多会话切换时壳层 DOM 复用、
    // 锚点矩形不变，ResizeObserver 不再触发——切换必须主动重报一次，否则新激活
    // manager 以自身陈旧缓存挂入后无人纠正
  }, [anchorPaneIds, layout, sessionId])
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
    // 下排窗格（isTopRow 取反）用 34px 紧凑标签栏（.sub-row）。贴底排判定（2026-12-28
    // 分界线到底修复）：isBottomRow = 每个 vertical 分叉都走最后子（horizontal 左右
    // 贯通不影响）——贴底窗格卡片收 8px 底距（悬浮留白），分界线经 .pane-grid 贴底
    // 天然贯穿到窗口最底边
    let topRow = true
    let bottomRow = true
    try {
      topRow = isTopRow(layout, paneId)
      bottomRow = isBottomRow(layout, paneId)
    } catch {
      topRow = true
    }
    const focused = paneId === focusedPaneId
    const classes = [
      'pane-group',
      focused ? 'focused' : '',
      topRow ? '' : 'sub-row',
      bottomRow ? 'bottom-row' : '',
      paneId === topLeft ? 'pane-top-left' : '',
      paneId === topRight ? 'pane-top-right' : ''
    ]
      .filter(Boolean)
      .join(' ')
    return (
      <div
        className={classes}
        data-pane-id={paneId}
        // B4 焦点时序：capture 阶段先抢焦点（含标签栏/工具栏/卡片内一切按下），再放行
        // 子元素手势；点标签的 switchTab 不变——activate 主进程侧也对齐焦点，渲染层
        // 先发 focus-pane 保证两条 IPC 同源有序
        onPointerDownCapture={() => focusPaneOnPointerDown(paneId)}
      >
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
      {/* 容器接管原 .canvas-panel 的外边距 0 8px（底边距已随 2026-12-28 修复退役：
          分界线与窗格直达窗口最底边）；多窗格卡片间的间距由分界线与
          紧凑标签栏带承担 */}
      <div className="pane-grid" ref={gridRef}>
        {renderNode(layout)}
      </div>
    </SplitAnchorProvider>
  )
}

/** 分叉节点：按 direction 横/纵排布两棵子树，中间插分界线（第一子树占比经
 *  applyRatio 直接写成具体 flex-basis，见其注释；data-node-id 供拖动接线取 nodeId）。
 *  拖动（B4）：指针捕获自绘，move 本地直写瞬时态（ref 改 style，不进状态树），
 *  up 一次提交。 */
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
  const forkRef = useRef<HTMLDivElement | null>(null)
  const resizerRef = useRef<HTMLDivElement | null>(null)
  // 拖拽手势态与 Esc 取消监听经 ref 持有：收尾可能发生在组件卸载后不可达（布局
  // 切换快照摘除本分叉），卸载清理须能独立于事件流安全复位
  const escRef = useRef<((e: KeyboardEvent) => void) | null>(null)
  const dragRef = useRef<{
    pointerId: number
    nodeId: string
    horizontal: boolean
    /** pointerdown 时刻快照现值比例（store layout 热读），取消恢复与提交终值基准 */
    snapshotRatio: number
    originX: number
    originY: number
    /** 分叉容器轴向尺寸（拖动期间的换算分母，拖拽中容器尺寸不变） */
    axisSpan: number
    /** 最近一次本地应用的钳制后比例（pointerup 的提交终值，不从 DOM 回读） */
    lastRatio: number
  } | null>(null)
  /**
   * 把比例写成第一子树的具体 flex-basis（2026-12-12 验收修复）。不经 CSS 变量：
   * `flex-basis: calc(var(--ratio) * 100% - 4px)` 在自定义属性被脚本改写后，
   * Chromium 不保证重新求值该 calc（实测拖 80px 后 --ratio 已到 0.599、
   * flex-basis 仍停在 50%）；且 React 管的 style 在被脚本直接改写后会认为
   * 「值未变」而跳过写入。直接写计算后的长度值，两个坑都绕开
   */
  const applyRatio = (ratio: number): void => {
    const first = forkRef.current?.firstElementChild
    if (first instanceof HTMLElement) first.style.flexBasis = `${ratio * 100}%`
  }
  useEffect(
    () => () => {
      if (escRef.current !== null) {
        document.removeEventListener('keydown', escRef.current, true)
        escRef.current = null
      }
      dragRef.current = null
    },
    []
  )
  // 快照比例 → flex-basis 同步：非拖动路径（重启恢复、切会话、拖拽拆分改树）都
  // 经此落到布局。拖动进行中由手势直写，跳过以免把手写的瞬时值冲回快照值
  useEffect(() => {
    if (dragRef.current !== null) return
    applyRatio(fork.ratio)
  })

  const detachEsc = (): void => {
    if (escRef.current !== null) {
      document.removeEventListener('keydown', escRef.current, true)
      escRef.current = null
    }
  }
  /** 拖动收尾：摘 Esc → 清 .dragging → 复位手势态 → 释放捕获（Esc 中途取消时指针
   *  仍按下，须显式释放；up/cancel 已隐式释放则此处抛错吞掉）。commitRatio=null =
   *  Esc/pointercancel 取消：恢复快照值零 IPC；否则一次提交 setSplitRatio */
  const endDrag = (commitRatio: number | null): void => {
    detachEsc()
    resizerRef.current?.classList.remove('dragging')
    const drag = dragRef.current
    dragRef.current = null
    if (!drag) return
    try {
      resizerRef.current?.releasePointerCapture(drag.pointerId)
    } catch {
      /* 指针已随 up/cancel 隐式释放 */
    }
    if (commitRatio === null) {
      // Esc/pointercancel：恢复快照值零 IPC
      applyRatio(drag.snapshotRatio)
      return
    }
    // 提交：瞬时值已是终值（不闪）。失败时快照未动，按 store 快照现值校平回滚
    void useBrowserStore
      .getState()
      .setSplitRatio(drag.nodeId, commitRatio)
      .then(() => {
        const ratio = forkRatioInLayout(useBrowserStore.getState().layout, drag.nodeId)
        if (ratio !== null && Math.abs(ratio - commitRatio) > Number.EPSILON) applyRatio(ratio)
      })
      .catch(() => {
        // 分栏审查低-1：提交失败（守卫拒绝/写树失败）按 store 快照现值校平回滚，
        // 不留拖出钳制值悬在布局上
        const ratio = forkRatioInLayout(useBrowserStore.getState().layout, drag.nodeId)
        if (ratio !== null) applyRatio(ratio)
      })
  }

  return (
    <div
      ref={forkRef}
      className="split-node"
      data-direction={fork.direction}
      data-node-id={fork.nodeId}
    >
      {renderNode(fork.children[0])}
      <div
        ref={resizerRef}
        className={`resizer ${horizontal ? 'col' : 'row'}`}
        role="separator"
        aria-orientation={horizontal ? 'vertical' : 'horizontal'}
        aria-label={resizerLabel}
        onPointerDown={(e) => {
          // 仅主键；已有拖拽进行中忽略（捕获自绘单会话约束）
          if (e.button !== 0 || dragRef.current !== null) return
          const el = e.currentTarget
          const parent = el.parentElement
          const rect = parent?.getBoundingClientRect()
          const span = horizontal ? rect?.width : rect?.height
          if (span === undefined || span <= 0) return
          // 起点比例从 store layout 热读现值（props 仅为渲染基线）
          const snapshotRatio =
            forkRatioInLayout(useBrowserStore.getState().layout, fork.nodeId) ?? fork.ratio
          dragRef.current = {
            pointerId: e.pointerId,
            nodeId: fork.nodeId,
            horizontal,
            snapshotRatio,
            lastRatio: snapshotRatio,
            originX: e.clientX,
            originY: e.clientY,
            axisSpan: span
          }
          el.classList.add('dragging')
          // 指针捕获：按住期间 move/up 持续送达本元素（现有 TabItem 手势同款模式，
          // 窗口内捕获；极端平台态捕获失败降级窗内元素自身事件流）
          try {
            el.setPointerCapture(e.pointerId)
          } catch {
            /* 降级：move/up 仍由元素自身监听覆盖 */
          }
          // Esc 取消（capture 阶段吞键，照 TabItem 手势先例）：恢复快照值零 IPC
          const onEsc = (ev: KeyboardEvent): void => {
            if (ev.key !== 'Escape') return
            ev.preventDefault()
            ev.stopPropagation()
            if (dragRef.current === null) return
            endDrag(null)
          }
          escRef.current = onEsc
          document.addEventListener('keydown', onEsc, true)
        }}
        onPointerMove={(e) => {
          const drag = dragRef.current
          if (!drag || e.pointerId !== drag.pointerId) return
          const delta = drag.horizontal ? e.clientX - drag.originX : e.clientY - drag.originY
          const raw = drag.snapshotRatio + delta / drag.axisSpan
          // 本地瞬时态直写 flex-basis（钳制 0.25–0.75 即相邻窗格最小尺寸），不走状态树
          drag.lastRatio = Math.min(RATIO_MAX, Math.max(RATIO_MIN, raw))
          applyRatio(drag.lastRatio)
        }}
        onPointerUp={(e) => {
          const drag = dragRef.current
          if (!drag || e.pointerId !== drag.pointerId) return
          // 终值取手势态里最近一次钳制后的比例（未 move 过即快照值）
          endDrag(drag.lastRatio)
        }}
        onPointerCancel={(e) => {
          const drag = dragRef.current
          if (!drag || e.pointerId !== drag.pointerId) return
          // 系统接管（应用切换等）：等同 Esc 取消恢复快照值
          endDrag(null)
        }}
        onLostPointerCapture={(e) => {
          // 异常失捕兜底（正常 up/cancel 已复位手势态，此处自然跳过）：按取消收尾
          // 不悬挂半程本地态
          const drag = dragRef.current
          if (!drag || e.pointerId !== drag.pointerId) return
          endDrag(null)
        }}
      />
      {renderNode(fork.children[1])}
    </div>
  )
}

export default SplitView
