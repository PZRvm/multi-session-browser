// 通用命名空间（zh-TW 字典）：逐键受 Dictionary['common'] 类型约束（派生自 zh-CN 源
// 语言）——缺键/多键均编译失败（无缺译硬门禁）
import type { Dictionary } from '../../index'

export const common: Dictionary['common'] = {
  /** 产品名：macOS 应用菜单标签与关于版面共用 */
  appName: '多會話測試瀏覽器',
  confirm: '確認',
  cancel: '取消',
  /** 空白 Tab 标题（主进程 manager 快照与 renderer TabStrip 兜底共用） */
  blankTabTitle: '新標籤頁',
  /** 关闭窗格处置选择框（2026-12-11 分栏 B5，主进程 showMessageBox 组装消费；取消键
   * 复用 common.cancel 不在此定义） */
  closePane: {
    /** 弹框标题（message 行） */
    title: '關閉窗格',
    /** 正文（detail 行，{n} = 窗格內分頁數，主进程插值） */
    detail: '要關閉的窗格裡有 {n} 個分頁。選擇它們的去向，或取消本次關閉。',
    /** 处置键：并入相邻窗格（标签并窗格移除） */
    merge: '併入相鄰窗格',
    /** 处置键：全部关闭（标签逐个走关闭拆除） */
    closeAll: '全部關閉',
    /** 复选框：勾选后所选处置落盘不再询问（选取消不记） */
    remember: '記住選擇，下次不再提示'
  }
}
