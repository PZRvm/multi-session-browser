// Common namespace (en-US): typed against Dictionary['common'] derived from zh-CN —
// a missing or extra key here is a compile error (no-missing-translation gate)
import type { Dictionary } from '../../index'

export const common: Dictionary['common'] = {
  appName: 'Multi-session Test Browser',
  confirm: 'OK',
  cancel: 'Cancel',
  blankTabTitle: 'New Tab',
  /** Close-pane disposal dialog (split-view B5, 2026-12-11): consumed by the main
   * process showMessageBox assembly; the cancel button reuses common.cancel */
  closePane: {
    /** Dialog title (message line) */
    title: 'Close Pane',
    /** Body (detail line, {n} = tab count in the pane, interpolated by the main process) */
    detail: 'The pane you are closing has {n} tabs. Choose where they go, or cancel.',
    /** Disposal button: merge into the adjacent pane (tabs move, pane removed) */
    merge: 'Merge into adjacent pane',
    /** Disposal button: close all (tabs go through tab-close teardown) */
    closeAll: 'Close all',
    /** Checkbox: remember the chosen disposal and stop asking (a cancelled choice is not recorded) */
    remember: 'Remember my choice and don’t ask again'
  }
}
