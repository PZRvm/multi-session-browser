import { useEffect, useMemo, useRef, useState } from 'react'
import { useTabInsertIndicator } from './useTabInsertIndicator'
import { Glyph, ICON_PATHS, Spinner } from '../icons'
import type { BrowserTabState } from '../../../../shared/browser'
import { allowedSplitDirections } from '../../../../shared/splitLayout'
import { useAppearanceStore } from '../../stores/appearance'
import { currentFocusedPaneId, useBrowserStore, windowIdentity } from '../../stores/browser'
import { useT } from '../../i18n'
import { paneActiveTabId, paneIdsInReadingOrder } from './paneLayout'
import { useRectObserver } from './useRectObserver'
import { useTabReorder, type TabReorderApi } from './useTabReorder'
import { useClosePane } from './useClosePane'
import { useSplitPickerWindow } from './useSplitPickerWindow'

interface TabItemProps {
  tab: BrowserTabState
  active: boolean
  /** 仅剩 1 个 tab 时关闭钮禁用（主窗口作用域规则，见下方 lastOne 注释） */
  lastOne: boolean
  /** 栏内重排编排器（TabStrip 层单实例，TabItem 手势层调用） */
  reorderApi: TabReorderApi
  /** 本 Tab 是否处于栏内重排拖动中（.reordering 类 + 内联跟手位移的数据源） */
  reordering: boolean
  /** 重排跟手位移（px，内联 translateX；换位发生时由手势层重置归零） */
  dragOffsetX: number
}

/** 指针拖拽进入阈值（px）：按下后位移超过此半径才认定为拖拽，防点击误判 */
const DRAG_ENGAGE_RADIUS_PX = 5

// 单个 tab（独立组件）。阶段 9 修订：拖拽手势由 HTML5 DnD（draggable +
// dragstart/dragend）改为指针捕获自绘——原生拖放在窗外释放时，松手位置下方的
// 窗口未「接受投放」，macOS 会先播放系统级拖影飞回原位的动画，随后我们的异步
// 裁决才把 Tab 搬走，叠加成「先回原位再跳走」的两段视觉（用户实测反馈）。指针
// 捕获自绘后没有 OS 拖影，松手即裁决；跨窗命中本就由主进程光标轮询承担，不依赖
// HTML5 拖放事件（dropEffect 裁决不采用的冒烟定案继续有效）。拖拽三态视觉
// （源半透明 / 悬停高亮 / 拒绝回弹）挂 chrome-tab 类系，样式见 app.css。
// 指针手势四态（2026-09-18 重排专项由三态扩展）：idle → armed（已按下未过阈值，
// 仍是点击候选）→ 过阈值按位移方向分流——水平主导且光标在栏矩形内 → reordering
//（栏内重排，本地预览序 + 释放全序提交，拖离栏矩形升级 dragging）；垂直主导 →
// dragging（既有 tear-off 拖出，主进程轮询裁决）。reordering 不回落 dragging、
// dragging 不降级 reordering（升级前已提交位移，反向转换会破坏两段提交一致性）。
function TabItem({
  tab,
  active,
  lastOne,
  reorderApi,
  reordering,
  dragOffsetX
}: TabItemProps): React.JSX.Element {
  const t = useT()
  const switchTab = useBrowserStore((s) => s.switchTab)
  const closeTab = useBrowserStore((s) => s.closeTab)
  const dragStart = useBrowserStore((s) => s.dragStart)
  const dragEnd = useBrowserStore((s) => s.dragEnd)
  const dragging = useBrowserStore((s) => s.draggingTabId === tab.id)
  const [rejected, setRejected] = useState(false)
  // 指针手势状态机与 Esc 放回监听、回弹兜底计时器均经 ref 持有：释放可能在组件
  // 卸载后不可达（Tab 已被主进程移除，React 合成事件不派发到脱离文档的节点），
  // 卸载清理（下方 useEffect return）须能独立于事件流安全收尾；拖拽中卸载的
  // 清态由 store.applySnapshot 自愈与主进程 60s 过期兜底
  const gestureRef = useRef<{
    mode: 'idle' | 'armed' | 'dragging' | 'reordering'
    pointerId: number
    originX: number
    originY: number
    /** 按下点 client 坐标：虚影抓取偏移的精确锚定源（engageDrag 时的指针已离开按下点 5px+） */
    downClientX: number
    downClientY: number
    lastX: number
    lastY: number
  }>({
    mode: 'idle',
    pointerId: -1,
    originX: 0,
    originY: 0,
    downClientX: 0,
    downClientY: 0,
    lastX: 0,
    lastY: 0
  })
  const escCancelRef = useRef<((e: KeyboardEvent) => void) | null>(null)
  const rejectTimerRef = useRef<number | null>(null)
  // 吞掉拖拽结束的随尾 click：pointerup 后浏览器仍会派发 click（HTML5 原生拖拽
  // 会压制它，自绘手势不会）——若不吞，Tab 拖走后紧随的 click 会对已移出作用域
  // 的 Tab 报「标签页不存在」，源窗内小拖释放（stayed）也会误激活被拖 Tab，
  // 点击语义混入拖拽语义。消费一次即复位；新一轮 pointerdown 先清残留
  //（click 未随拖拽派发的罕见路径，如 pointercancel 后无 click）
  const suppressClickRef = useRef(false)

  useEffect(() => {
    const gesture = gestureRef.current
    return () => {
      if (escCancelRef.current !== null) {
        document.removeEventListener('keydown', escCancelRef.current, true)
        escCancelRef.current = null
      }
      if (rejectTimerRef.current !== null) {
        window.clearTimeout(rejectTimerRef.current)
        rejectTimerRef.current = null
      }
      gesture.mode = 'idle'
    }
  }, [])

  /** 拖拽收尾（pointerup / 取消 / Esc 放回共用）：摘 Esc 监听 → 复位手势态 → 上报落点取裁决 */
  const finishDrag = (screenX: number, screenY: number, canceled = false): void => {
    const g = gestureRef.current
    if (g.mode !== 'dragging') return
    g.mode = 'idle'
    suppressClickRef.current = true
    if (escCancelRef.current !== null) {
      document.removeEventListener('keydown', escCancelRef.current, true)
      escCancelRef.current = null
    }
    // 落点为屏幕坐标（DIP，与主进程窗口 bounds 同系）；本地拖拽态清理由
    // store.dragEnd 的 finally 兜底（含 IPC 失败路径）
    void dragEnd(tab.id, screenX, screenY, canceled).then((outcome) => {
      if (outcome === 'rejected') {
        // 异会话释放被拒：源 Tab 原位回弹（右侧唯一允许的位移动效）；
        // animationend 移除动画类，计时器兜底动画事件缺席的场景（如合成测试）
        setRejected(true)
        if (rejectTimerRef.current !== null) window.clearTimeout(rejectTimerRef.current)
        rejectTimerRef.current = window.setTimeout(() => setRejected(false), 400)
      }
    })
  }

  const title = tab.title || t('common.blankTabTitle')

  /**
   * 位移过阈值，正式进入拖拽：上报主进程开轮询（携带虚影描述）+ 挂 Esc 放回。
   * 参数取元素引用而非事件对象——重排升级拖出经异步提交 settle 后才进本函数，
   * React 合成事件的 currentTarget 在异步段已置 null，元素引用仍有效
   */
  const engageDrag = (el: HTMLDivElement): void => {
    gestureRef.current.mode = 'dragging'
    // 虚影描述：卡片度量与按下点在卡内偏移（主进程预览窗按「光标 - 偏移」锚定跟随，
    // 与真实抓取手感一致）、标题/favicon、当前解析主题（亮暗与壳一致）
    const rect = el.getBoundingClientRect()
    const g = gestureRef.current
    dragStart(tab.id, {
      width: rect.width,
      height: rect.height,
      // 抓取偏移取按下点而非本次 move 事件（此刻指针已偏离按下点 5px+，用 move 会
      // 让虚影锚点整体偏移同样距离）
      grabX: g.downClientX - rect.x,
      grabY: g.downClientY - rect.y,
      title,
      faviconUrl: tab.loading ? null : (tab.faviconUrl ?? null),
      theme: useAppearanceStore.getState().resolvedTheme
    })
    // Esc 放回（Chrome 对齐）：拖拽中 Esc 语义 = 取消并放回源窗。capture 阶段挂
    // document 抢在 window 级 close-devtools 快捷键之前吞键（拖拽中不该关
    // DevTools）；落点取源窗口内部坐标，保证主进程裁决为 stayed 零副作用
    const onEsc = (ev: KeyboardEvent): void => {
      if (ev.key !== 'Escape') return
      ev.preventDefault()
      ev.stopPropagation()
      // canceled 显式携带（阶段 10 修订）：坐标假想点在源窗与他窗重叠时会误命中他窗
      finishDrag(window.screenX + 100, window.screenY + 100, true)
    }
    escCancelRef.current = onEsc
    document.addEventListener('keydown', onEsc, true)
  }

  /** 摘当前 Esc 监听（重排与拖出两态共用同一挂载位） */
  const detachEsc = (): void => {
    if (escCancelRef.current !== null) {
      document.removeEventListener('keydown', escCancelRef.current, true)
      escCancelRef.current = null
    }
  }

  /** 栏内重排收尾（栏内释放）：复位手势态 + 吞随尾 click + 提交预览序（无位移短路） */
  const finishReorder = (): void => {
    const g = gestureRef.current
    if (g.mode !== 'reordering') return
    g.mode = 'idle'
    suppressClickRef.current = true
    detachEsc()
    void reorderApi.commit()
  }

  /**
   * 重排升级 tear-off（拖离 Tab 栏矩形）：先提交已发生位移（主进程序与新窗 tear-off
   * 起点一致，契约见 useTabReorder 头注），提交 settle 后再走既有拖出链路（虚影/
   * 轮询/四态裁决照旧）；拖出链接管后续手势，本函数不再回写 reordering 状态
   */
  const upgradeToDragOut = (e: React.PointerEvent<HTMLDivElement>): void => {
    const g = gestureRef.current
    if (g.mode !== 'reordering') return
    detachEsc()
    const el = e.currentTarget
    void reorderApi.commitIfMoved().then(() => {
      if (gestureRef.current.mode !== 'reordering') return
      engageDrag(el)
    })
  }

  /**
   * 意图分流判定为栏内重排后的进入动作（与 engageDrag 对称）：置第四态、初始化
   * 编排器与跟手位移、挂 Esc 放回（capture 阶段吞键，重排中不让位 close-devtools）
   */
  const beginReorder = (e: React.PointerEvent<HTMLDivElement>): void => {
    const g = gestureRef.current
    g.mode = 'reordering'
    reorderApi.begin(tab.id)
    reorderApi.setDragOffsetX(e.clientX - g.downClientX)
    const onReorderEsc = (ev: KeyboardEvent): void => {
      if (ev.key !== 'Escape') return
      ev.preventDefault()
      ev.stopPropagation()
      // Esc 放回原位：清本地预览序零 IPC（快照未动即原序），吞随尾 click
      if (gestureRef.current.mode !== 'reordering') return
      gestureRef.current.mode = 'idle'
      suppressClickRef.current = true
      detachEsc()
      reorderApi.cancel()
    }
    escCancelRef.current = onReorderEsc
    document.addEventListener('keydown', onReorderEsc, true)
  }

  /** 重排拖动中：光标离开本窗格栏矩形（四方向都算，±4px 容差防边缘抖动）升级拖出；
   *  栏内则换位判定 + 跟手（分栏 B8：并排窗格下横向拖向邻窗格标签栏也要升级——主进程
   *  悬停按窗格标签栏命中，纵向-only 判定会把横向拖动困在栏内重排） */
  const handleReorderMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    const bar = e.currentTarget.closest('.chrome-tabs')
    const rect = bar?.getBoundingClientRect()
    if (
      rect &&
      (e.clientX < rect.left - 4 ||
        e.clientX > rect.right + 4 ||
        e.clientY < rect.top - 4 ||
        e.clientY > rect.bottom + 4)
    ) {
      upgradeToDragOut(e)
      return
    }
    const moved = reorderApi.move(tab.id, e.clientX)
    // 换位发生即重置跟手基准（hook 契约：跨换位累积偏移会叠加错位，吸附新槽再跟手）
    if (moved) gestureRef.current.downClientX = e.clientX
    reorderApi.setDragOffsetX(e.clientX - gestureRef.current.downClientX)
  }

  return (
    <div
      role="tab"
      tabIndex={0}
      aria-selected={active}
      title={title}
      data-tab-id={tab.id}
      className={`chrome-tab${active ? ' active' : ''}${dragging ? ' dragging' : ''}${
        reordering ? ' reordering' : ''
      }${rejected ? ' drag-rejected' : ''}`}
      style={reordering ? { transform: `translateX(${dragOffsetX}px)` } : undefined}
      onClick={() => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false
          return
        }
        switchTab(tab.id)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          switchTab(tab.id)
        }
      }}
      onPointerDown={(e) => {
        // 仅主键、且落点不在关闭钮上（关闭钮自有点击语义）；已有手势进行中忽略；
        // 新手势开启即清上一轮吞 click 残留（click 未随拖拽派发的罕见路径）
        if (e.button !== 0) return
        if ((e.target as HTMLElement).closest('.chrome-tab-close')) return
        suppressClickRef.current = false
        const g = gestureRef.current
        if (g.mode !== 'idle') return
        g.mode = 'armed'
        g.pointerId = e.pointerId
        g.originX = e.screenX
        g.originY = e.screenY
        g.downClientX = e.clientX
        g.downClientY = e.clientY
        g.lastX = e.screenX
        g.lastY = e.screenY
        // 指针捕获：按住期间 pointermove/up 持续送达本元素（含光标移出窗口），
        // 这是替代 HTML5 DnD 跨窗送达的关键；极端平台态捕获失败则降级窗内手势
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          /* 窗内拖拽仍由元素自身 move/up 事件覆盖 */
        }
      }}
      onPointerMove={(e) => {
        const g = gestureRef.current
        if (g.mode === 'idle' || e.pointerId !== g.pointerId) return
        g.lastX = e.screenX
        g.lastY = e.screenY
        // 重排拖动中：栏矩形判定 + 中点换位 + 跟手位移（见 handleReorderMove）
        if (g.mode === 'reordering') {
          handleReorderMove(e)
          return
        }
        if (g.mode !== 'armed') return
        const dx = e.screenX - g.originX
        const dy = e.screenY - g.originY
        if (dx * dx + dy * dy < DRAG_ENGAGE_RADIUS_PX * DRAG_ENGAGE_RADIUS_PX) return
        // 意图分流（2026-09-18 重排专项）：过阈值瞬间水平主导且光标仍在 Tab 栏
        // 矩形内 → 栏内重排（beginReorder 含 Esc 放回挂载）；否则进入既有 tear-off
        // 拖出。此后两态各自单向升级/保持，不回落（升级契约见 handleReorderMove
        // 与 hook 头注）
        if (Math.abs(dx) > Math.abs(dy)) {
          const bar = e.currentTarget.closest('.chrome-tabs')
          const rect = bar?.getBoundingClientRect()
          if (rect && e.clientY >= rect.top && e.clientY <= rect.bottom) {
            beginReorder(e)
            return
          }
        }
        engageDrag(e.currentTarget)
      }}
      onPointerUp={(e) => {
        const g = gestureRef.current
        if (g.mode === 'idle' || e.pointerId !== g.pointerId) return
        if (g.mode === 'dragging') finishDrag(e.screenX, e.screenY)
        else if (g.mode === 'reordering') finishReorder()
        else g.mode = 'idle'
      }}
      onPointerCancel={(e) => {
        // 系统接管（如应用切换/触控抬笔）：按最后已知坐标收尾，等同释放裁决
        const g = gestureRef.current
        if (g.mode === 'idle' || e.pointerId !== g.pointerId) return
        if (g.mode === 'dragging') finishDrag(g.lastX, g.lastY)
        else if (g.mode === 'reordering') finishReorder()
        else g.mode = 'idle'
      }}
      onLostPointerCapture={(e) => {
        // 兜底：up/cancel 之外的异常失捕按最后坐标收尾，不悬挂半透明态；正常路径
        // up/cancel 已把 mode 复位为 idle，此处自然跳过。
        // 栏内重排的隐式失捕例外（2026-09-18 用户实测修复）：React 按预览序移动
        // children 时，被拖 Tab 自身的 DOM 节点会被 remove + insert——往右移位时
        // React 的最小移动策略（oldIndex 递增者不动、乱序者移动）恰好总命中被拖
        // 节点，浏览器随之隐式释放指针捕获；这不是手势终止信号，对同一元素重新
        // 捕获即恢复事件流（往左移位时移动的是其他 Tab 的节点，捕获不受影响，
        // 故症状单向）。仅当重捕获抛错（指针已失效，如恰逢松开）才按释放收尾。
        // 拖出态（dragging）无 DOM 重排不触发隐式失捕，维持原兜底语义
        const g = gestureRef.current
        if (e.pointerId !== g.pointerId) return
        if (g.mode === 'reordering') {
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
            return
          } catch {
            finishReorder()
            return
          }
        }
        if (g.mode === 'dragging') finishDrag(g.lastX, g.lastY)
        else if (g.mode === 'armed') g.mode = 'idle'
      }}
      onAnimationEnd={(e) => {
        // animationend 会冒泡（favicon 旋转等子动画）：只认本元素回弹动画的结束
        if (e.target !== e.currentTarget) return
        if (rejectTimerRef.current !== null) {
          window.clearTimeout(rejectTimerRef.current)
          rejectTimerRef.current = null
        }
        setRejected(false)
      }}
    >
      {tab.loading ? (
        <Spinner className="chrome-tab-favicon" />
      ) : tab.faviconUrl ? (
        // favicon 禁止自身成为拖拽源（img 原生可拖会劫持手势），保证整 Tab 拖拽一致
        <img className="chrome-tab-favicon" src={tab.faviconUrl} alt="" draggable={false} />
      ) : null}
      <span className="chrome-tab-title">{title}</span>
      <button
        type="button"
        className="chrome-tab-close"
        aria-label={t('browser.tabs.closeWith', { title })}
        disabled={lastOne}
        // 关闭钮显式不可拖（阻断继承自 Tab 的拖拽源），点击与键盘激活不受手势扰动
        draggable={false}
        onClick={(e) => {
          e.stopPropagation()
          closeTab(tab.id)
        }}
        // 键盘激活（Enter/Space）不冒泡到父级 tab：父级 onKeyDown 会
        // preventDefault 吞掉按钮原生激活，导致键盘永远关不掉标签页
        onKeyDown={(e) => e.stopPropagation()}
      >
        <Glyph paths={ICON_PATHS.x} strokeWidth={1.9} />
      </button>
    </div>
  )
}

// 分栏按钮（分栏 B7；2026-12-12 规则收窄为按窗格可拆性显隐）：该窗格
// allowedSplitDirections 非空才渲染——单窗格路径（paneId undefined）恒渲染（它是进入
// 分栏的入口）；深度 ≥2（已是 1/4）或叶满 4 的窗格不再提供分栏入口。独立组件使
// useSplitPickerWindow 的开合态只随本钮挂载；编排（开合 / mousedown-toggle 竞态 /
// pick 消费）全在 useSplitPickerWindow（paneId 随钮传入，选项按发起窗格现算），本
// 组件只管视觉。stopPropagation 防触发外层拖拽/焦点链（SplitView 窗格根的 focusPane
// capture 先行不受影响——capture 阶段早于本钮的 bubble 处理）。
function PaneSplitButton({ paneId }: { paneId?: string }): React.JSX.Element {
  const t = useT()
  const sessionId = useBrowserStore((s) => s.sessionId)
  const { presented, onButtonMouseDown, onButtonClick } = useSplitPickerWindow(paneId)
  return (
    <button
      type="button"
      className={`chrome-splitpane${presented ? ' on' : ''}`}
      aria-label={t('browser.split.splitButtonAria')}
      aria-expanded={presented}
      disabled={sessionId === null}
      onPointerDown={(e) => {
        e.stopPropagation()
        onButtonMouseDown()
      }}
      onClick={(e) => {
        e.stopPropagation()
        onButtonClick(e)
      }}
    >
      <Glyph paths={ICON_PATHS.splitPane} strokeWidth={1.65} />
    </button>
  )
}

// 关闭窗格钮（分栏 B5b）：只在多窗格布局的窗格作用域下渲染（独立组件使 useClosePane
// 的 busy 态只随本钮挂载；单窗格路径与独立窗口单窗格不渲染——单窗格无「窗格处置」
// 语义）。编排（读偏好 / ask 选择框 / close-pane / remember 写偏好）全在 useClosePane，
// 本组件只管视觉与防连点。stopPropagation 防触发外层拖拽/焦点链。
function PaneCloseButton({ paneId }: { paneId: string }): React.JSX.Element {
  const t = useT()
  const { close, busy } = useClosePane(paneId)
  return (
    <button
      type="button"
      className="chrome-closepane"
      aria-label={t('browser.split.closePaneAria')}
      aria-busy={busy}
      disabled={busy}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        close()
      }}
    >
      <Glyph paths={ICON_PATHS.x} strokeWidth={1.9} />
    </button>
  )
}

// Tab 栏：渲染主进程推送的真实 tab 列表；store 初始为空（init 未 resolve 前）只显示新建按钮，
// 零会话（快照 sessionId === null）时新建按钮禁用（主进程命令守卫同拒「未选择会话」）。
// 0-Tab 组合（sessionId 非 null 且 tabs 空，移出唯一 Tab 后可达）：列表区天然为空、
// 新建钮可用，不伪造占位 Tab；工具栏禁用链由 !activeTab 自然覆盖。
// 分栏（2026-12-11 B3）：传入 paneId 即只渲染该窗格的标签，激活位取快照 layout 叶的
// activeTabId（每窗格标签栏高亮的唯一来源）；不传（单窗格路径）保持窗口级判定不变。
function TabStrip({ paneId }: { paneId?: string }): React.JSX.Element {
  const t = useT()
  const allTabs = useBrowserStore((s) => s.tabs)
  const activeTabId = useBrowserStore((s) => s.activeTabId)
  const layout = useBrowserStore((s) => s.layout)
  const sessionId = useBrowserStore((s) => s.sessionId)
  const newTab = useBrowserStore((s) => s.newTab)
  // 窗格作用域：过滤本窗格标签；激活位从 layout 叶热取（单窗格回退窗口级 activeTabId）
  const tabs = useMemo(
    () => (paneId !== undefined ? allTabs.filter((tab) => tab.paneId === paneId) : allTabs),
    [allTabs, paneId]
  )
  const scopedActiveTabId = paneId !== undefined ? paneActiveTabId(layout, paneId) : activeTabId
  // 窗格总数（分栏 B5b）：关闭窗格钮的渲染条件——仅多窗格布局（>1）才有窗格处置语义
  const paneCount = useMemo(() => paneIdsInReadingOrder(layout).length, [layout])
  // 分栏钮显隐（2026-12-12 规则收窄）：该窗格 allowedSplitDirections 非空才渲染——
  // 单窗格路径按布局根叶判定（单叶恒可拆）；找不到窗格（布局漂移竞态）按不可拆隐藏
  const canSplit = useMemo(() => {
    if (paneId === undefined) return layout.type === 'pane'
    try {
      return allowedSplitDirections(layout, paneId).length > 0
    } catch {
      return false
    }
  }, [layout, paneId])
  // 栏内重排编排（2026-09-18）：单实例挂本层，本地预览序存在时以预览序渲染
  //（拖动 Tab 实时让位）；提交即全序覆盖回快照真相。悬停指示器与重排互斥
  //（跨窗拖拽 vs 本地手势），共用容器 ref 无冲突
  const reorder = useTabReorder(tabs)
  const renderTabs = reorder.previewTabs ?? tabs
  // 同会话拖拽悬停落点（阶段 9；2026-09-25 修订后悬停判定收窄到本窗 Tab 栏矩形——
  // 主进程 hoverWindowAt 按 Tab 栏命中）：store 已把悬停推送归一化为「本窗口 id 或
  // null」，命中即整条 Tab 栏高亮——可落的是 Tab 栏本身（Chrome 对齐），栏是 app
  // 在窗顶的自有可视面
  const dragTarget = useBrowserStore((s) => s.hoverWindowId === windowIdentity.windowId)

  // 拖拽插入指示器（阶段 10）：悬停落点本窗时按光标对各 Tab 中点判定插入位
  //（中点判定与 useTabReorder.move 同源：彼为相邻单步换位、此为全量 index 定位——
  // 形态差异是两手势语义使然，勿合并）
  // （0..tabs.length）。指示器是单元素绝对定位位移——不进列表流、不推挤 Tab、
  // pointer-events 关闭不参与手势命中；位置更新经 store 直订阅驱动，16ms 悬停
  // 推送不进 React 渲染通道；插入位变化才上报 dragInsert hint（尽力而为，失败
  // 静默丢弃，主进程末位回退兜底）
  const tabsElRef = useRef<HTMLDivElement | null>(null)
  // Tab 序列裁切层（审查 20261030135910 低-3 修复）：插入位测量基准随结构下沉到本层
  const listElRef = useRef<HTMLDivElement | null>(null)
  const insertElRef = useRef<HTMLDivElement | null>(null)
  // Tab 栏矩形上报（拖出裁决修订）：ResizeObserver + rAF 节流（useRectObserver 骨架，
  // 与内容锚点上报同款），主进程据此缓存本窗 Tab 栏视口矩形做「Tab 栏命中」裁决。
  // 卸载（HTML 全屏壳层隐藏等）上报零矩形清除——栏不在则栏上不命中，防陈旧矩形
  // 让不可见栏参与裁决。fire-and-forget，失败静默（尽力而为布局通道）。
  // 分栏（2026-12-11）：paneId 传窗格 id（各栏各报各的），不传时维持 store 热读取
  // 焦点窗格的单窗格口径；矩形按窗格各量各报已随 B3 落地
  useRectObserver(tabsElRef, true, (rect) => {
    window.api.browser
      .reportTabstripRect({
        paneId: paneId ?? currentFocusedPaneId() ?? '',
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height
      })
      .catch(() => {})
  })
  useEffect(() => {
    return () => {
      // 卸载清条目：主进程按零尺寸删除缓存（上报失败静默——窗口销毁路径主进程自会
      // 因候选集排除该窗而不查询）
      window.api.browser
        .reportTabstripRect({
          paneId: paneId ?? currentFocusedPaneId() ?? '',
          x: 0,
          y: 0,
          width: 0,
          height: 0
        })
        .catch(() => {})
    }
  }, [paneId])
  useTabInsertIndicator(listElRef, insertElRef)

  // 「最后留一」仅是主窗口作用域规则（主进程同 no-op，此处只管视觉与可点性）；
  // 独立窗口允许关闭最后一个 Tab——关掉即销毁窗口（契约：阶段 7—8 计划第 3 节点 5），
  // tear-off 不受最后留一限制（主窗口可至 0 Tab，阶段 9 拖拽手势可达）。
  // 分栏（2026-12-11 B3）：判定用全窗标签数（store 的 tabs），与单窗格语义一致——
  // 多窗格下某窗格只剩一个标签仍可关（关闭即移除该窗格），主窗整窗只剩一个才禁
  const lastOne = windowIdentity.mode === 'main' && allTabs.length <= 1

  return (
    <div ref={tabsElRef} className={`chrome-tabs${dragTarget ? ' drag-target' : ''}`}>
      {/* Tab 序列裁切层（审查 20261030135910 低-3 修复）：窄窗 + 多 Tab 时 Tab 压至
          内容下限（favicon + 关闭钮）后仍溢出，溢出尾段会钻进右上角 WCO 按钮区——
          Tab 序列收进本独立裁切容器（横向滚动 + 纵轮转横滚，Chrome tabstrip 同构），
          新建钮留外层恒显于避让线内。重排/拖出判定的 closest('.chrome-tabs') 与
          栏矩形上报（tabsElRef 仍指外层）不受影响 */}
      <div
        className="chrome-tabs-list"
        role="tablist"
        aria-label={t('browser.tabs.listAria')}
        ref={listElRef}
        onWheel={(e) => {
          // 纵轮转横滚（Chrome tabstrip 同款）；栏属壳层无页面滚动语义，无需吞默认
          if (e.deltaY !== 0) e.currentTarget.scrollLeft += e.deltaY
        }}
      >
        {renderTabs.map((tab) => (
          <TabItem
            key={tab.id}
            tab={tab}
            active={tab.id === scopedActiveTabId}
            lastOne={lastOne}
            reorderApi={reorder}
            reordering={reorder.reorderTabId === tab.id}
            dragOffsetX={reorder.reorderTabId === tab.id ? reorder.dragOffsetX : 0}
          />
        ))}
        {/* 插入指示竖线：纯视觉元素（不进可达树），显隐与位置由上方 effect 写入 */}
        <div className="chrome-tab-insert" ref={insertElRef} hidden aria-hidden="true" />
      </div>
      <button
        type="button"
        className="chrome-newtab"
        aria-label={t('browser.tabs.newTab')}
        disabled={sessionId === null}
        onClick={() => newTab()}
      >
        <Glyph paths={ICON_PATHS.plus} strokeWidth={1.9} />
      </button>
      {/* 分栏按钮（分栏 B7；2026-12-12 收窄为按窗格可拆性显隐）：新建钮右侧——单窗格
          与可拆窗格渲染（进入分栏的入口；原型稿 .group-acts「分屏钮在左、关闭钮在右」
          并排序）；不可拆窗格（深度 ≥2 / 叶满 4）不渲染 */}
      {canSplit && <PaneSplitButton paneId={paneId} />}
      {/* 关闭窗格钮（分栏 B5b）：分栏钮右侧，仅多窗格布局渲染（paneCount > 1；
          单窗格与独立窗口单窗格无窗格处置语义不渲染） */}
      {paneId !== undefined && paneCount > 1 && <PaneCloseButton paneId={paneId} />}
      {/* 更新入口已随分栏骨架（2026-12-11 B3）迁出到 browser-frame 右上角固定位：
          多窗格时各窗格标签栏共享整窗右上角的一个更新入口，不再逐栏渲染 */}
    </div>
  )
}

export default TabStrip
