// Common namespace (en-US): typed against Dictionary['common'] derived from zh-CN —
// a missing or extra key here is a compile error (no-missing-translation gate)
import type { Dictionary } from '../../index'

export const common: Dictionary['common'] = {
  appName: 'Multi-session Test Browser',
  confirm: 'OK',
  cancel: 'Cancel',
  blankTabTitle: 'New Tab'
  // closePane 键族已随 2026-12-14 窗格关闭钮下线退役删除
}
