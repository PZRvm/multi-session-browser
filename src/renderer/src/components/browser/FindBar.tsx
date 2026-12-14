import { useEffect, useRef, useState } from 'react'
import { FIND_TEXT_MAX } from '../../../../shared/browser'
import { useBrowserStore } from '../../stores/browser'

// 页内查找悬浮卡编排器（真悬浮专项 2026-12-14）：Chrome find-in-page 形态——原生子窗
// 承载全圆角胶囊卡浮于焦点窗格网页右上角（契约 shared/findBarWindow.ts，子窗渲染端
// FindBarWindow.tsx）。本组件是宿主 shell 侧编排器（窗格内零可见 DOM，仅渲染零尺寸
// 锚点标记）：findOpen 驱动 show/hide，锚点=本窗格真网页区（.chrome-content）实测 rect
//（ResizeObserver 跟随分界线拖动与窗口缩放），查询词/计数瞬态随 show 幂等全量推送；
// onInput/onAction 上报回调进 store。查找状态机唯一在 store。
function FindBar(): React.JSX.Element {
  const findOpen = useBrowserStore((s) => s.findOpen)
  const findQuery = useBrowserStore((s) => s.findQuery)
  const findOrdinal = useBrowserStore((s) => s.findOrdinal)
  const findMatches = useBrowserStore((s) => s.findMatches)
  const findResolved = useBrowserStore((s) => s.findResolved)
  const searchFind = useBrowserStore((s) => s.searchFind)
  const closeFind = useBrowserStore((s) => s.closeFind)
  const findNextStep = useBrowserStore((s) => s.findNextStep)
  const anchorRef = useRef<HTMLSpanElement>(null)
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null)
  // 收栏时渲染期同步拍空锚点（useExtensionsPanelWindow prevOpen 先例：无 effect 二段帧；
  // 也有意规避 react-hooks「effect 内同步 setState」级联渲染规则）
  const [prevOpen, setPrevOpen] = useState(findOpen)
  if (prevOpen !== findOpen) {
    setPrevOpen(findOpen)
    if (!findOpen) setAnchorRect(null)
  }

  // 锚点观测：开栏时现测本窗格真网页区（.chrome-content）rect，ResizeObserver 跟随尺寸/位置变化
  //（分界线拖动、窗口缩放）；窗格 canvas 不可达（异常）时收回开合态兜底
  useEffect(() => {
    if (!findOpen) {
      void window.api.findBar.hide().catch(() => {})
      return
    }
    // 锚点取真网页区（.chrome-content = WebContentsView 矩形，工具栏之下）——
    // .canvas-panel 含工具栏行，取它会叠在 URL 框上（2026-12-14 用户反馈修复）
    const canvas = anchorRef.current
      ?.closest('.pane-group')
      ?.querySelector('.canvas-panel .chrome-content')
    if (!canvas) {
      closeFind()
      return
    }
    const update = (): void => setAnchorRect(canvas.getBoundingClientRect())
    // observe() 规范即触发一次初始回调（异步），首测由 RO 完成不手动 setState
    const ro = new ResizeObserver(update)
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [findOpen, closeFind])

  // 开/更新查找卡（幂等全量：锚点+数据整包；canPresent=false 收回开合态——窗格太窄）
  useEffect(() => {
    if (!findOpen || !anchorRect) return
    void window.api.findBar
      .show({
        anchor: {
          x: Math.round(anchorRect.left),
          y: Math.round(anchorRect.top),
          width: Math.round(anchorRect.width),
          height: Math.round(anchorRect.height)
        },
        data: {
          query: findQuery,
          ordinal: findOrdinal,
          matches: findMatches,
          resolved: findResolved
        }
      })
      .then((r) => {
        if (!r.ok || !r.canPresent) closeFind()
      })
      .catch(() => {})
  }, [findOpen, anchorRect, findQuery, findOrdinal, findMatches, findResolved, closeFind])

  // 子窗上报消费（订阅随首挂常驻；焦点窗格切换=组件重挂=重订阅，语义不变）
  useEffect(() => {
    const offInput = window.api.findBar.onInput((p) => searchFind(p.text.slice(0, FIND_TEXT_MAX)))
    const offAction = window.api.findBar.onAction((p) => {
      if (p.kind === 'close') closeFind()
      else findNextStep(p.kind === 'next')
    })
    return () => {
      offInput()
      offAction()
    }
  }, [searchFind, closeFind, findNextStep])

  return (
    <span
      ref={anchorRef}
      style={{ position: 'absolute', width: 0, height: 0 }}
      aria-hidden="true"
    />
  )
}

export default FindBar
