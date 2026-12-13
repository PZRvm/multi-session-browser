import { useEffect } from 'react'
import type { RefObject } from 'react'
import { currentFocusedPaneId, useBrowserStore, windowIdentity } from '../../stores/browser'

/** 跨窗口拖拽的插入指示器：直订阅悬停瞬态，避免16ms推送触发React重渲染。 */
export function useTabInsertIndicator(
  listElRef: RefObject<HTMLDivElement | null>,
  insertElRef: RefObject<HTMLDivElement | null>
): void {
  useEffect(() => {
    // 插入位测量基准 = Tab 序列裁切层（低-3 修复结构下沉：Tab 的直系父级由本栏改为此
    // 层，':scope > .chrome-tab' 随之；层无 padding/margin，barX 与原值同位）
    const container = listElRef.current
    const indicator = insertElRef.current
    if (!container || !indicator) return
    // 上次已上报的插入位：仅变化时发 IPC；隐藏即复位——再悬停即使同位也须重报
    //（主进程在落点切换时已清 hint）
    let reportedIndex: number | null = null
    const hide = (): void => {
      indicator.hidden = true
      reportedIndex = null
    }
    // 本窗格 paneId（分栏 B8）：多窗格结构从 pane-group 的 data-pane-id 上溯（SplitView
    // 渲染契约）；单窗格路径无该祖先，回退焦点窗格热读取（单叶布局 = 唯一窗格）
    const ownPaneId = (): string =>
      container.closest('[data-pane-id]')?.getAttribute('data-pane-id') ??
      currentFocusedPaneId() ??
      ''
    const unsubscribe = useBrowserStore.subscribe((state, prev) => {
      // 悬停瞬态字段全未变（快照等其他 set）时跳过测量
      if (
        state.hoverWindowId === prev.hoverWindowId &&
        state.dragCursorX === prev.dragCursorX &&
        state.dragCursorY === prev.dragCursorY &&
        state.dragHoverTabId === prev.dragHoverTabId
      ) {
        return
      }
      const cursorX = state.dragCursorX
      const cursorY = state.dragCursorY
      const dragTabId = state.dragHoverTabId
      const hovering = state.hoverWindowId === windowIdentity.windowId
      if (!hovering || cursorX === null || cursorY === null || dragTabId === null) {
        if (reportedIndex !== null) hide()
        return
      }
      // 窗格自守卫（分栏 B8）：光标须落在本窗格列表矩形内——主进程解析命中的窗格
      // 标签栏才计算插入位并上报 hint；同窗其他窗格的指示器实例（每窗格一个实例，
      // 全部订阅同一悬停瞬态）静默隐藏，杜绝跨窗格 hint 竞争与错窗格 paneId 上报。
      // 光标坐标为窗口内容坐标（DIP，与 getBoundingClientRect 同基线）
      const containerRect = container.getBoundingClientRect()
      const insideOwnPane =
        cursorX >= containerRect.left &&
        cursorX <= containerRect.right &&
        cursorY >= containerRect.top &&
        cursorY <= containerRect.bottom
      if (!insideOwnPane) {
        if (reportedIndex !== null) hide()
        return
      }
      const tabEls = container.querySelectorAll<HTMLElement>(':scope > .chrome-tab')
      // 0-Tab 目标窗无锚可依：不指示不上报（末位 = 0 位，主进程回退同结果）
      if (tabEls.length === 0) {
        if (reportedIndex !== null) hide()
        return
      }
      // 中点判定：光标落在首个中点之前的 Tab 前；越过全部中点即末位
      const rects = Array.from(tabEls, (el) => el.getBoundingClientRect())
      let index = rects.length
      for (let i = 0; i < rects.length; i++) {
        if (cursorX < rects[i].left + rects[i].width / 2) {
          index = i
          break
        }
      }
      if (index === reportedIndex) return
      reportedIndex = index
      // 竖线落邻接 Tab 边界中点（两端外移半间隙）；容器无 border，border box 原点即
      // 定位原点
      const halfGap = 2
      const barX = container.getBoundingClientRect().left
      const boundary =
        index === 0
          ? rects[0].left - halfGap
          : index === rects.length
            ? rects[rects.length - 1].right + halfGap
            : (rects[index - 1].right + rects[index].left) / 2
      indicator.hidden = false
      indicator.style.left = `${boundary - barX}px`
      // 分栏（2026-12-11）：载荷带本窗格 paneId（拖到别的窗格标签栏，由那个窗格的
      // 指示器计算并上报，主进程 dragEnd 标签栏裁决按 windowId+paneId 双匹配消费）
      window.api.browser
        .dragInsert({ tabId: dragTabId, paneId: ownPaneId(), index })
        .catch(() => {})
    })
    return () => {
      unsubscribe()
      // 卸载清指示器（DOM 随组件销毁，此处复位隐藏态兜底）
      indicator.hidden = true
    }
  }, [listElRef, insertElRef])
}
