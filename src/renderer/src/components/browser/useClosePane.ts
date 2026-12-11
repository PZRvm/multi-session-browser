import { useCallback, useRef, useState } from 'react'
import { useBrowserStore } from '../../stores/browser'
import { useSettingsStore } from '../../stores/settings'

/**
 * 关闭窗格编排 hook（2026-12-11 分栏 B5b，计划 Phase 2「关闭窗格」）：读设置镜像
 * closePaneAction 分流——非 'ask' 直接发 browser:close-pane；'ask' 先弹原生选择框
 * （dialog:confirm-close-pane，主进程「只确认不执行」），choice=cancel 直接结束
 * （remember 恒 false 不落偏好，主进程契约）；否则按结论 closePane，remember=true
 * 时再发 settings:set-close-pane-action 写偏好——写盘失败只记日志不影响已完成的
 * 关闭（计划口径「写盘失败只记日志，下次仍然询问」）。选择框 invoke 失败（通道
 * 异常等，仅竞态可达）按取消结算不处置。
 *
 * busy 态覆盖 ask 往返全程（选择框 + 关闭命令 + 偏好写盘）：按钮禁用防连点；
 * in-flight 守卫用 ref 兜底（busy state 传播滞后于同步重入）。窗格在选择框存续
 * 期间被别的途径移除时，随后的 close-pane 由主进程 no-op（不弹错误框），本 hook
 * 无需自守卫。
 */
export function useClosePane(paneId: string): { close: () => void; busy: boolean } {
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)

  const close = useCallback((): void => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    void (async () => {
      try {
        const action = useSettingsStore.getState().closePaneAction
        if (action !== 'ask') {
          await useBrowserStore.getState().closePane(paneId, action)
          return
        }
        const count = useBrowserStore.getState().tabs.filter((tab) => tab.paneId === paneId).length
        let result: Awaited<ReturnType<typeof window.api.dialog.confirmClosePane>>
        try {
          result = await window.api.dialog.confirmClosePane({ count })
        } catch (error) {
          console.warn('关闭窗格选择框失败，按取消结算:', error)
          return
        }
        // 取消直接结束：无论 remember（主进程契约 cancel 时 remember 恒 false）
        if (result.choice === 'cancel') return
        await useBrowserStore.getState().closePane(paneId, result.choice)
        if (result.remember) {
          // 记住选择：写盘失败只记日志，不影响已完成的关闭；错误键复用设置行
          // 既有兜底文案键（正常路径显示主进程本地化消息，此处仅落日志）
          const writeResult = await useSettingsStore
            .getState()
            .setClosePaneAction(result.choice, 'settings.closePaneRow.saveFailed')
          if (writeResult.error !== undefined)
            console.warn('记住关闭窗格处置失败:', writeResult.error)
        }
      } finally {
        busyRef.current = false
        setBusy(false)
      }
    })()
  }, [paneId])

  return { close, busy }
}
