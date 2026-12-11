import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { useT } from '../../i18n'
import { useBrowserStore } from '../../stores/browser'
import { allowedSplitDirections } from '../../../../shared/splitLayout'
import type { SplitNode } from '../../../../shared/splitLayout'
import type { SplitPickerOption } from '../../../../shared/splitPicker'

export interface SplitPickerControl {
  presented: boolean
  onButtonMouseDown: () => void
  onButtonClick: (event: MouseEvent<HTMLButtonElement>) => void
}

/**
 * 按发起窗格的可拆方向现算选择器选项（2026-12-12 规则收窄，show 载荷单源）：
 * - 单窗格路径（paneId undefined，布局根叶）或根叶窗格 → 三预设（左右/上下/四宫格）；
 * - 深度 1 窗格 → 单个方向选项（父分叉方向的垂直向）；
 * - 不可拆（深度 ≥2 / 叶满 4）→ 空集（按钮本就不渲染，此处防御不 open）。
 * 找不到窗格（布局漂移竞态）按空集收口。label 经 labelFor 现取已本地化文案
 *（预设与方向选项同一取词口径，载荷下发后子窗直渲不取词）。
 */
function pickerOptions(
  layout: SplitNode,
  paneId: string | undefined,
  labelFor: (key: 'twoColumns' | 'twoRows' | 'quad' | 'splitHorizontal' | 'splitVertical') => string
): SplitPickerOption[] {
  const directions = (): Array<'horizontal' | 'vertical'> => {
    if (paneId === undefined) {
      // 单窗格路径：布局根叶判定——单叶恒可拆（双向往预设列表）
      return layout.type === 'pane' ? ['horizontal', 'vertical'] : []
    }
    try {
      return allowedSplitDirections(layout, paneId)
    } catch {
      return []
    }
  }
  const allowed = directions()
  if (allowed.length === 0) return []
  if (allowed.length === 2) {
    return [
      { key: 'two-columns', label: labelFor('twoColumns'), preset: 'two-columns' },
      { key: 'two-rows', label: labelFor('twoRows'), preset: 'two-rows' },
      { key: 'quad', label: labelFor('quad'), preset: 'quad' }
    ]
  }
  return allowed.map((direction) => ({
    key: 'direction',
    label: labelFor(direction === 'horizontal' ? 'splitHorizontal' : 'splitVertical'),
    direction
  }))
}

/**
 * 分栏布局选择器原生子窗编排 hook（分栏 B7；2026-12-12 规则收窄为「按发起窗格的可拆
 * 方向列选项」，扩展面板编排 hook 同构——本模块单实例挂每窗格的分栏按钮上，开合驱动
 * 源是本 hook 的 open state）：
 * ①开面板：onButtonClick 翻 open → 现读按钮 rect 全量锚点 → 快照 layout 按发起窗格
 *   现算 options（label 经 t 本地化后随载荷下发）→ show 幂等全量（canPresent=false
 *   时收回开合态不展示）；
 * ②收合：open 翻 false 即 hide；主进程 blur 关闭经 closed 推送收回开合态；
 * ③pick 消费（状态机唯一在本 shell，照 omniboxSuggest 的 picked 推送消费模式——
 *   picker 子窗自己不是命令发起方，命令按宿主 shell 的 sender 作用域路由）：pick →
 *   按 key 对账 show 时的 options——preset 存在 → store.applySplitPreset(preset)，
 *   否则 store.splitPane(paneId, direction) → 收面板；dismiss → 仅收面板；
 * ④mousedown-toggle 竞态处理（learn「blur 先于 click 的重开竞态」Chrome 菜单语义）：
 *   面板开着时点击分栏按钮，mousedown 先使面板失焦关闭（blur → closed 推送 → open
 *   翻 false），随后到达的 click 若按当前态 toggle 会立即重开——onButtonMouseDown
 *   捕获「按下时面板是否已开」快照，该次点击只关不开。
 * 页面保持可见可交互（原生子窗承载，overlayDepth 不登记）。
 * 返回 presented：面板当前实际呈现态（按钮 .on 与 aria-expanded 用）。
 */
export function useSplitPickerWindow(paneId?: string): SplitPickerControl {
  const t = useT()
  const sessionId = useBrowserStore((s) => s.sessionId)
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  // 面板实际呈现态（主进程 canPresent 裁定的镜像）
  const [presented, setPresented] = useState(false)
  const openRef = useRef(open)
  // 最新开合态镜像供 mousedown 快照读取（commit 后更新；事件回调读，不涉渲染期访问）
  useEffect(() => {
    openRef.current = open
  })
  // 发起窗格与 show 时的 options 镜像：pick 消费按 key 对账用（订阅挂载一次，经
  // ref 现读最新值；options 在每次 open 时刷新）
  const paneIdRef = useRef(paneId)
  const optionsRef = useRef<SplitPickerOption[]>([])
  useEffect(() => {
    paneIdRef.current = paneId
  }, [paneId])

  // open 翻 false 即渲染期拍收回呈现态（无 effect 二段帧；扩展面板 hook 同款先例）
  const [prevOpen, setPrevOpen] = useState(open)
  if (prevOpen !== open) {
    setPrevOpen(open)
    if (!open) setPresented(false)
  }

  // 开面板：点击时已现算 options（见 onButtonClick 前置检查），此处只读 rect 全量
  // 锚点 → show 幂等全量。options 空集（不可拆窗格防御路径）不会到达本 effect
  useEffect(() => {
    if (!open) return
    const options = optionsRef.current
    const trigger = triggerRef.current
    if (options.length === 0 || !trigger?.isConnected) {
      setOpen(false)
      return
    }
    const rect = trigger.getBoundingClientRect()
    void window.api.splitPicker
      .show({
        anchor: {
          x: Math.round(rect.left),
          y: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height)
        },
        options
      })
      .then((result) => {
        // 主进程裁定不可呈现（工作区下方空间不足）：收回开合态不展示
        if (!result || !result.ok || !result.canPresent) {
          setOpen(false)
          return
        }
        setPresented(true)
      })
      .catch(() => {
        setOpen(false)
      })
  }, [open])

  // 收面板：open 翻 false 即 hide（closed 推送驱动的关闭也经 setOpen 汇入本 effect）
  useEffect(() => {
    if (!open) void window.api.splitPicker.hide().catch(() => {})
  }, [open])

  // pick 转发消费（订阅随首挂常驻）：pick → 按 key 对账 options 应用（preset →
  // applySplitPreset；direction → splitPane（IPC 失败静默——命令失败只记日志的计划
  // 口径））；dismiss/closed → 仅收面板
  useEffect(() => {
    const offPicked = window.api.splitPicker.onPicked((payload) => {
      if (payload.kind === 'pick') {
        const option = optionsRef.current.find((item) => item.key === payload.key)
        const store = useBrowserStore.getState()
        if (option?.preset !== undefined) {
          void store.applySplitPreset(option.preset).catch(() => undefined)
        } else if (option?.direction !== undefined && paneIdRef.current !== undefined) {
          void store.splitPane(paneIdRef.current, option.direction).catch(() => undefined)
        }
      }
      setOpen(false)
    })
    const offClosed = window.api.splitPicker.onClosed(() => {
      setOpen(false)
    })
    return () => {
      offPicked()
      offClosed()
    }
  }, [])

  // mousedown-toggle：捕获「按下时面板是否已开」——面板开着时 mousedown 先触发
  // blur 关闭（open 已翻 false），随后 click 按快照跳过重开（只关不开）。
  // open 前置检查（2026-12-12 收窄防御）：按可拆性现算 options——空集（不可拆窗格，
  // 按钮显隐已收口，此处兜底）或零会话（按钮禁用态同口径）不 open
  const wasOpenRef = useRef(false)
  const onButtonMouseDown = (): void => {
    wasOpenRef.current = openRef.current
  }
  const onButtonClick = (event: MouseEvent<HTMLButtonElement>): void => {
    const wasOpen = event.detail > 0 && wasOpenRef.current
    wasOpenRef.current = false
    if (wasOpen || openRef.current) {
      setOpen(false)
      return
    }
    const options = pickerOptions(useBrowserStore.getState().layout, paneIdRef.current, (key) =>
      t(`browser.splitPicker.${key}`)
    )
    if (sessionId === null || options.length === 0) return
    optionsRef.current = options
    triggerRef.current = event.currentTarget
    setOpen(true)
  }

  return { presented, onButtonMouseDown, onButtonClick }
}
