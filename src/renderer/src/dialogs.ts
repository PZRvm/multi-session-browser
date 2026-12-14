// renderer 侧破坏性确认薄封装（契约见 shared/dialog.ts，PRD 4.10）：统一各调用
// 点（SessionRow 删除会话 / WorkspaceSwitcher 删除工作区处置）的异常语义——invoke
// 异常（守卫拒绝/通道失败）按取消处理并留 warn 日志，调用方只消费结论对象/三态。
// 文案由主进程经语言态组装，载荷只带数据参数
import { useSettingsStore } from './stores/settings'
import type {
  ConfirmDestructivePayload,
  ConfirmDestructiveResult,
  ConfirmWorkspaceDeletePayload,
  ShowWorkspacePickerPayload,
  WorkspaceDeleteChoice,
  WorkspacePickerResult
} from '../../shared/dialog'

/**
 * 破坏性确认（2026-12-14 返回值改结论对象）：confirmed 仅当用户按下确认按钮；
 * suppressNext = 确认且勾选「下次不再提示」。取消/Esc/关闭/调用失败一律
 * { confirmed: false, suppressNext: false }。是否落盘偏好由调用方编排——删除会话
 * 走 confirmSessionDelete（本文件），恢复出厂不消费 suppressNext。
 */
export async function confirmDestructive(
  payload: ConfirmDestructivePayload
): Promise<ConfirmDestructiveResult> {
  const cancelled: ConfirmDestructiveResult = { confirmed: false, suppressNext: false }
  try {
    return await window.api.dialog.confirmDestructive(payload)
  } catch (error) {
    console.warn('破坏性确认框调用失败', payload.kind, error)
    return cancelled
  }
}

/**
 * 删除会话确认编排（2026-12-14「下次不再提示」）：「删除会话前确认」开关关闭时
 * 直接放行不弹框；弹框确认且勾选时先落盘关偏好再放行——镜像未初始化取默认
 * true（仍确认），落盘失败只留日志不阻断删除（下次仍确认，方向安全）
 */
export async function confirmSessionDelete(name: string): Promise<boolean> {
  const { confirmSessionDelete: needConfirm } = useSettingsStore.getState()
  if (!needConfirm) return true
  const result = await confirmDestructive({ kind: 'session-delete', name })
  if (result.suppressNext) {
    try {
      await window.api.settings.setConfirmSessionDelete({ confirmSessionDelete: false })
    } catch (error) {
      console.error('保存「删除会话不再提示」偏好失败（不影响本次删除）', error)
    }
  }
  return result.confirmed
}

/**
 * 删除工作区会话处置三选薄封装（PRD 4.10，2026-09-24 增量）：invoke 异常按取消
 * 处理留 warn，调用方只消费三态结论（delete-all/keep-sessions/cancel）
 */
export async function confirmWorkspaceDelete(
  payload: ConfirmWorkspaceDeletePayload
): Promise<WorkspaceDeleteChoice> {
  try {
    return await window.api.dialog.confirmWorkspaceDelete(payload)
  } catch (error) {
    console.warn('删除工作区会话处置弹窗调用失败', error)
    return 'cancel'
  }
}

/** 工作区选择模态框薄封装（PRD 4.11，2026-09-21 增量）：invoke 异常按取消处理留 warn，调用方只消费二值结论 */
export async function showWorkspacePicker(
  payload: ShowWorkspacePickerPayload
): Promise<WorkspacePickerResult> {
  try {
    return await window.api.dialog.showWorkspacePicker(payload)
  } catch (error) {
    console.warn('工作区选择模态框调用失败', payload.kind, error)
    return { status: 'cancelled' }
  }
}

/**
 * keepOpen 加载态 sheet 显式关闭薄封装（反馈轮三，2026-09-30）：导入编排在
 * dry-run/execute 完成点调用；invoke 异常按无操作处理留 warn（sheet 已关/主窗
 * 缺席时主进程本就 no-op）
 */
export async function closeWorkspacePicker(): Promise<void> {
  try {
    await window.api.dialog.workspacePickerClose()
  } catch (error) {
    console.warn('导入加载态 sheet 关闭调用失败', error)
  }
}
