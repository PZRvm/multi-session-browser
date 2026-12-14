// 通用命名空间（zh-TW 字典）：逐键受 Dictionary['common'] 类型约束（派生自 zh-CN 源
// 语言）——缺键/多键均编译失败（无缺译硬门禁）
import type { Dictionary } from '../../index'

export const common: Dictionary['common'] = {
  /** 产品名：macOS 应用菜单标签与关于版面共用 */
  appName: '多會話測試瀏覽器',
  confirm: '確認',
  cancel: '取消',
  /** 未来版本快照只读保护提示框（2026-12-14 降级保护修复，主进程启动弹一次） */
  snapshotForeign: {
    /** 彈框標題（message 行） */
    title: '會話資料已唯讀保護',
    /** 正文（detail 行，{n} = 盤面快照版本，{v} = 當前應用支援的最高版本） */
    detail:
      '偵測到會話資料來自更新版本的應用（快照版本 v{n}，當前應用最高支援 v{v}）。資料已按唯讀方式載入，不會被覆蓋或清空；改動暫不保存，升級應用後自動恢復。'
  },
  /** 空白 Tab 标题（主进程 manager 快照与 renderer TabStrip 兜底共用） */
  blankTabTitle: '新標籤頁'
  // closePane 键族已随 2026-12-14 窗格关闭钮下线退役删除
}
