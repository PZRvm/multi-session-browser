import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { useBrowserStore } from '../../stores/browser'
import { derivePreset } from './paneLayout'

export interface SplitPickerControl {
  presented: boolean
  onButtonMouseDown: () => void
  onButtonClick: (event: MouseEvent<HTMLButtonElement>) => void
}

/**
 * 分栏布局选择器原生子窗编排 hook（分栏 B7；扩展面板编排 hook 同构——本模块单实例
 * 挂每窗格的分栏按钮上，开合驱动源是本 hook 的 open state）：
 * ①开面板：onButtonClick 翻 open → 现读按钮 rect 全量锚点 → 快照 layout 现算
 *   derivePreset → show 幂等全量（canPresent=false 时收回开合态不展示）；
 * ②收合：open 翻 false 即 hide；主进程 blur 关闭经 closed 推送收回开合态；
 * ③pick 消费（状态机唯一在本 shell，照 omniboxSuggest 的 picked 推送消费模式——
 *   picker 子窗自己不是命令发起方，applySplitPreset 按宿主 shell 的 sender 作用域
 *   路由）：pick → store.applySplitPreset(preset) → 收面板；dismiss → 仅收面板；
 * ④mousedown-toggle 竞态处理（learn「blur 先于 click 的重开竞态」Chrome 菜单语义）：
 *   面板开着时点击分栏按钮，mousedown 先使面板失焦关闭（blur → closed 推送 → open
 *   翻 false），随后到达的 click 若按当前态 toggle 会立即重开——onButtonMouseDown
 *   捕获「按下时面板是否已开」快照，该次点击只关不开。
 * 页面保持可见可交互（原生子窗承载，overlayDepth 不登记）。
 * 返回 presented：面板当前实际呈现态（按钮 .on 与 aria-expanded 用）。
 */
export function useSplitPickerWindow(): SplitPickerControl {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  // 面板实际呈现态（主进程 canPresent 裁定的镜像）
  const [presented, setPresented] = useState(false)
  const openRef = useRef(open)
  // 最新开合态镜像供 mousedown 快照读取（commit 后更新；事件回调读，不涉渲染期访问）
  useEffect(() => {
    openRef.current = open
  })

  // open 翻 false 即渲染期拍收回呈现态（无 effect 二段帧；扩展面板 hook 同款先例）
  const [prevOpen, setPrevOpen] = useState(open)
  if (prevOpen !== open) {
    setPrevOpen(open)
    if (!open) setPresented(false)
  }

  // 开面板：现读按钮 rect（打开瞬间的视口坐标）→ derivePreset 快照现算 → show 全量
  useEffect(() => {
    if (!open) return
    const trigger = triggerRef.current
    if (!trigger?.isConnected) {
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
        currentPreset: derivePreset(useBrowserStore.getState().layout)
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

  // pick 转发消费（订阅随首挂常驻）：pick → 应用预设（IPC 失败静默——命令失败只记
  // 日志的计划口径）；dismiss/closed → 仅收面板
  useEffect(() => {
    const offPicked = window.api.splitPicker.onPicked((payload) => {
      if (payload.kind === 'pick') {
        void useBrowserStore
          .getState()
          .applySplitPreset(payload.preset)
          .catch(() => undefined)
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
  // blur 关闭（open 已翻 false），随后 click 按快照跳过重开（只关不开）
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
    triggerRef.current = event.currentTarget
    setOpen(true)
  }

  return { presented, onButtonMouseDown, onButtonClick }
}
