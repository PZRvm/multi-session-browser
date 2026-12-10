import { useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '../../i18n'
import { Glyph, ICON_PATHS } from '../icons'
import TooltipSlot from './TooltipSlot'
import { ENGAGE_RADIUS_PX, EXT_PIN_PITCH, useExtPinReorder } from './useExtPinReorder'
import type { ExtPinReorderApi } from './useExtPinReorder'
import type { ExtensionsPanelControl } from './useExtensionsPanelWindow'
import type { ExtensionListItem } from '../../../../shared/extensions/management'

/**
 * 固定图标钮（插件固定专项 2026-11-13）：20px 图标钮（28px 槽距）+
 * 指针拖拽重排手势 + 点击开 popup。手势三态照搬 TabStrip（armed→reordering，
 * ENGAGE_RADIUS 过阈值分流）：未过阈值释放 = 点击开 popup（canOpen 核对 activeTab，
 * 无 tab no-op——Chrome 对齐：无 tab 仍可拖拽重排）；重排中释放 = 提交新序、Esc 放回；
 * suppressClick 吞拖拽后的随尾 click。位移渲染：拖动钮 translateX=dragOffsetX
 * （CSS 无过渡），邻居按 slotOffsets 滑移（CSS 过渡承担 Chrome 式让位动画）。
 */
function ExtPinButton({
  item,
  offset,
  isDragging,
  reorder,
  canOpen,
  onOpen,
  onReorderStart
}: {
  item: ExtensionListItem
  /** 内联 translateX（px）：拖动钮=跟手位移，邻居=槽位差 */
  offset: number
  isDragging: boolean
  reorder: ExtPinReorderApi
  canOpen: boolean
  onOpen: (item: ExtensionListItem, el: HTMLElement) => void
  onReorderStart?: () => void
}): React.JSX.Element {
  const gestureRef = useRef<{
    mode: 'idle' | 'armed' | 'reordering'
    pointerId: number
    originX: number
    originY: number
    downClientX: number
  }>({
    mode: 'idle',
    pointerId: -1,
    originX: 0,
    originY: 0,
    downClientX: 0
  })
  const suppressClickRef = useRef(false)
  const escRef = useRef<((e: KeyboardEvent) => void) | null>(null)
  useEffect(
    () => () => {
      if (escRef.current !== null) {
        document.removeEventListener('keydown', escRef.current, true)
        escRef.current = null
      }
    },
    []
  )
  const detachEsc = (): void => {
    if (escRef.current !== null) {
      document.removeEventListener('keydown', escRef.current, true)
      escRef.current = null
    }
  }
  const cancelGesture = (): void => {
    if (gestureRef.current.mode === 'reordering') {
      detachEsc()
      suppressClickRef.current = true
      reorder.cancel()
    }
    gestureRef.current.mode = 'idle'
  }

  return (
    <button
      type="button"
      className={`chrome-ext-pin${isDragging ? ' dragging' : ''}`}
      data-ext-pin-id={item.id}
      aria-label={item.name}
      style={offset ? { transform: `translateX(${offset}px)` } : undefined}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        const g = gestureRef.current
        if (g.mode !== 'idle') return
        g.mode = 'armed'
        g.pointerId = e.pointerId
        g.originX = e.screenX
        g.originY = e.screenY
        g.downClientX = e.clientX
        suppressClickRef.current = false
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          /* 窗内手势仍由元素自身事件覆盖 */
        }
      }}
      onPointerMove={(e) => {
        const g = gestureRef.current
        if (g.mode === 'idle' || e.pointerId !== g.pointerId) return
        if (g.mode === 'reordering') {
          // 换位增量平移跟手基准（保留抓取偏移——槽位差承接已过位移，拖动钮跨换位
          // 刚性跟随无对中跳动；基准重置版会在每次换位把图标重新对中指针 ≤14px）
          const delta = reorder.move(item.id, e.clientX)
          if (delta !== 0) g.downClientX += delta * EXT_PIN_PITCH
          reorder.setDragOffsetX(e.clientX - g.downClientX)
          return
        }
        const dx = e.screenX - g.originX
        const dy = e.screenY - g.originY
        if (dx * dx + dy * dy < ENGAGE_RADIUS_PX * ENGAGE_RADIUS_PX) return
        // 过阈值 → 栏内重排（仅胶囊内水平重排，不升级拖出）
        g.mode = 'reordering'
        onReorderStart?.()
        reorder.begin(item.id)
        const onEsc = (ev: KeyboardEvent): void => {
          if (ev.key !== 'Escape') return
          ev.preventDefault()
          ev.stopPropagation()
          detachEsc()
          suppressClickRef.current = true
          reorder.cancel()
        }
        escRef.current = onEsc
        document.addEventListener('keydown', onEsc, true)
      }}
      onPointerUp={(e) => {
        const g = gestureRef.current
        if (g.mode === 'idle' || e.pointerId !== g.pointerId) return
        if (g.mode === 'reordering') {
          detachEsc()
          suppressClickRef.current = true
          void reorder.commit()
          g.mode = 'idle'
        } else {
          g.mode = 'idle'
        }
      }}
      onPointerCancel={cancelGesture}
      onLostPointerCapture={cancelGesture}
      onClick={(e) => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false
          return
        }
        if (!canOpen) return
        onOpen(item, e.currentTarget)
      }}
    >
      {item.icon ? (
        <img
          className="chrome-ext-pin-icon"
          src={item.icon}
          alt=""
          width="16"
          height="16"
          draggable={false}
        />
      ) : (
        <Glyph paths={ICON_PATHS.puzzle} strokeWidth={1.6} />
      )}
    </button>
  )
}

export default function ExtensionActions({
  extensionsPanel,
  canOpen,
  onHintEnter,
  onHintLeave
}: {
  extensionsPanel: ExtensionsPanelControl
  canOpen: boolean
  onHintEnter?: (anchor: HTMLElement, label: string, keyText: string | null) => void
  onHintLeave?: () => void
}): React.JSX.Element {
  const t = useT()
  // 插件固定（Chrome 钉子交互，2026-11-13）：list 现取 + changed 广播订阅重取
  //（list 恒唯一数据源）；拖拽进行中抑制重取（dragActiveRef 镜像，防覆盖本地预览序）。
  // pinnedItems 按 pins 全序渲染（顺序即工具栏显示顺序），拖拽预览由 useExtPinReorder
  // 承担（槽位 transform 动画 + 回执后同帧落地），提交走 extensions:order-pinned
  const [extItems, setExtItems] = useState<ExtensionListItem[]>([])
  const [pinsOrder, setPinsOrder] = useState<string[]>([])
  const extReorder = useExtPinReorder(pinsOrder, setPinsOrder)
  useEffect(() => {
    // 拖拽结束后补拉，覆盖拖拽期间暂缓的语言变更。
    if (extReorder.reorderId !== null) return
    let alive = true
    let request = 0
    const pull = (): void => {
      const current = ++request
      window.api.extensions
        .list()
        .then((r) => {
          if (!alive || current !== request) return
          setExtItems(r.items)
          setPinsOrder(r.pins)
        })
        .catch(() => undefined)
    }
    pull()
    const off = window.api.extensions.onChanged(() => {
      // 拖拽进行中抑制重取（数据照推，提交回执后下一次广播幂等收敛）
      if (extReorder.dragActiveRef.current) return
      pull()
    })
    return () => {
      alive = false
      off()
    }
  }, [extReorder.dragActiveRef, extReorder.reorderId])
  /** 固定图标点击开 popup：现读按钮 rect 传锚点（openPopup 定位公式按 28px 钮调的，同构沿用） */
  const openPinnedPopup = (item: ExtensionListItem, el: HTMLElement): void => {
    const rect = el.getBoundingClientRect()
    void window.api.extensions
      .openPopup(item.id, { x: Math.round(rect.left), y: Math.round(rect.top) })
      .catch((error: unknown) => console.warn('打开插件弹窗失败:', error))
  }
  /** 固定图标渲染清单：items 按 pins 全序排（顺序即工具栏显示顺序） */
  const pinnedItems = useMemo(() => {
    const byId = new Map(extItems.map((i) => [i.id, i] as const))
    return pinsOrder
      .map((id) => byId.get(id))
      .filter((i): i is ExtensionListItem => i !== undefined)
  }, [extItems, pinsOrder])
  const label = t('browser.toolbar.extensions')
  const showHint = (anchor: HTMLElement, text: string, keyText: string | null): void => {
    if (extReorder.reorderId === null) onHintEnter?.(anchor, text, keyText)
  }

  return (
    <div className={`chrome-ext-bar${extReorder.settling ? ' chrome-ext-bar-settle' : ''}`}>
      {pinnedItems.length > 0 && (
        <div
          className="chrome-ext-pins"
          onScroll={onHintLeave}
          onWheel={(event) => {
            if (extReorder.reorderId === null && event.deltaX === 0) {
              event.currentTarget.scrollLeft += event.deltaY
            }
          }}
        >
          {pinnedItems.map((item) => (
            <TooltipSlot
              key={item.id}
              label={item.name}
              title={onHintEnter ? undefined : item.name}
              onEnter={showHint}
              onLeave={onHintLeave}
            >
              <ExtPinButton
                item={item}
                offset={
                  (extReorder.slotOffsets?.get(item.id) ?? 0) +
                  (extReorder.reorderId === item.id ? extReorder.dragOffsetX : 0)
                }
                isDragging={extReorder.reorderId === item.id}
                reorder={extReorder}
                canOpen={canOpen}
                onOpen={openPinnedPopup}
                onReorderStart={onHintLeave}
              />
            </TooltipSlot>
          ))}
        </div>
      )}
      <TooltipSlot
        label={label}
        title={onHintEnter ? undefined : label}
        onEnter={showHint}
        onLeave={onHintLeave}
      >
        <button
          type="button"
          aria-label={label}
          aria-expanded={extensionsPanel.presented}
          disabled={!canOpen}
          onMouseDown={extensionsPanel.onButtonMouseDown}
          onClick={extensionsPanel.onButtonClick}
        >
          <Glyph paths={ICON_PATHS.puzzle} strokeWidth={1.6} />
        </button>
      </TooltipSlot>
    </div>
  )
}
