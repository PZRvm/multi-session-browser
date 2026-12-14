// Common namespace (en-US): typed against Dictionary['common'] derived from zh-CN —
// a missing or extra key here is a compile error (no-missing-translation gate)
import type { Dictionary } from '../../index'

export const common: Dictionary['common'] = {
  appName: 'Multi-session Test Browser',
  confirm: 'OK',
  cancel: 'Cancel',
  /** Read-only protection notice for future-version snapshots (2026-12-14 downgrade
   *  guard fix, shown once at startup from the main process) */
  snapshotForeign: {
    /** Dialog title (message line) */
    title: 'Session data loaded read-only',
    /** Body (detail line, {n} = on-disk snapshot version, {v} = highest version this
     *  app supports) */
    detail:
      'Your session data was written by a newer version of this app (snapshot v{n}; this app supports up to v{v}). Data is loaded read-only and will not be overwritten or cleared; changes are not saved for now and resume automatically once you upgrade the app.'
  },
  blankTabTitle: 'New Tab'
  // closePane 键族已随 2026-12-14 窗格关闭钮下线退役删除
}
