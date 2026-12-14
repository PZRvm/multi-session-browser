// Settings window namespace (en-US): sidebar categories, five panes, two-step
// confirm overlay (with localized confirm word). Typed against Dictionary['settings']
// derived from zh-CN — a missing or extra key here is a compile error
import type { Dictionary } from '../../index'

export const settings: Dictionary['settings'] = {
  languageRow: {
    label: 'Language',
    desc: 'Interface text language, applies immediately'
  },
  sidebar: {
    navLabel: 'Settings categories'
  },
  categories: {
    general: 'General',
    extensions: 'Extensions',
    browsing: 'Browsing',
    shortcuts: 'Shortcuts',
    about: 'About'
  },
  panes: {
    general: {
      title: 'General',
      desc: 'Appearance, theme color and language'
    },
    browsing: {
      title: 'Browsing'
    },
    shortcuts: {
      title: 'Shortcuts',
      desc: 'Keyboard shortcuts for the app and the browser area',
      fetchFailed: 'Failed to load app info'
    },
    about: {
      title: 'About'
    }
  },
  appearanceRow: {
    label: 'Appearance',
    desc: 'Light or dark mode for the app shell, native UI and DevTools',
    modeAria: 'Appearance mode'
  },

  homepageRow: {
    label: 'Homepage',
    desc: 'Default address for new tabs',
    placeholder: 'Leave empty to use the default start page',
    savingInFlight: 'Saving homepage setting',
    saveFailed: 'Failed to save homepage setting'
  },
  /** Toolbar button visibility rows (browsing pane): off = button not rendered, feature kept */
  captureButtonRow: {
    label: 'Show screenshot button',
    desc: 'When off, the browser toolbar hides the screenshot button; the feature stays available',
    saveFailed: 'Failed to save setting'
  },
  recorderButtonRow: {
    label: 'Show screen recording button',
    desc: 'When off, the browser toolbar hides the screen recording button; the feature stays available',
    saveFailed: 'Failed to save setting'
  },

  // closePaneRow 键族已随 2026-12-14 窗格关闭钮下线退役删除

  /** Confirmation preference rows (2026-12-14 "Don't ask again"): ticking the checkbox in the native dialog turns the matching switch off */
  confirmRows: {
    /** General pane */
    sessionDelete: {
      label: 'Confirm before deleting a session',
      desc: 'Show a confirmation dialog before deleting a session',
      saveFailed: 'Failed to save setting'
    },
    /** Extensions pane */
    extensionUninstall: {
      label: 'Confirm before removing',
      desc: 'Show a confirmation dialog before removing an extension',
      saveFailed: 'Failed to save setting'
    }
  },
  shortcutActions: {
    reload: 'Reload',
    newTab: 'New Tab',
    closeTab: 'Close Tab',
    focusAddress: 'Focus Address Bar',
    find: 'Find in Page',
    toggleDevtools: 'Toggle Developer Tools',
    closeDevtools: 'Close Developer Tools'
  },
  // The screenshotShortcutRow key family (screenshot shortcut customization row) was
  // removed with the 2026-10-29 screenshot-shortcut retirement
  about: {
    version: 'Version {v}',
    versionPending: 'Version …',
    versionFailed: 'Failed to get version',
    engines: 'Electron {e} · Chromium {c}',
    dataDir: {
      label: 'Data Directory',
      desc: 'Where sessions, partition data and preferences are stored on disk',
      action: 'Open'
    }
  },
  /** Factory-reset action button (2026-12-14 pane retirement): ellipsis = opens a confirmation dialog */
  dangerZone: {
    action: 'Factory Reset…'
  },

  // Factory reset confirmation (nativized 2026-10-31: consumed by the main-process
  // native warning box — title / consequence lines / confirm button; two-step overlay
  // keys retired with the renderer layer). resetFailed = inline danger-zone error line
  confirmReset: {
    step1Title: 'Factory Reset',
    consequenceSessions: 'All sessions and workspaces',
    consequencePartitionData:
      'All partition data (cookies, cache, LocalStorage, signed-in sessions)',
    consequenceSettings: 'All settings restored to defaults',
    confirmButton: 'Reset',
    resetFailed: 'Factory reset failed: {message}'
  },

  /** Extensions pane (2026-11-11): installed list / store ID install / CRX import / uninstall */
  extensions: {
    paneTitle: 'Extensions',
    paneDesc: 'Install Chrome extensions; they apply to every session immediately',
    storePlaceholder: 'Enter a Chrome Web Store extension ID (32 lowercase letters)',
    installStore: 'Install from store',
    importCrx: 'Import CRX file',
    badId: 'Invalid extension ID: expected 32 lowercase letters',
    installed: 'Extension installed and active in every session',
    duplicate: 'This extension version already exists; nothing was reinstalled',
    installFailed: 'Installation failed',
    uninstalled: 'Extension uninstalled',
    uninstallFailed: 'Uninstall failed',
    uninstall: 'Remove',
    uninstallAria: 'Remove extension {name}',
    empty: 'No extensions installed yet',
    loadedStat: 'Loaded in {n}/{m} sessions',
    hint: 'Install via store ID or import a local CRX2/CRX3 file; installs confirm once and apply to every session.',
    dropHint: 'Drag a .crx package onto this page to install',
    dropActiveHint: 'Drop to install this .crx extension',
    dropInvalid: 'Only .crx package files are supported',
    importFailed: 'Import failed: ',
    importDone: 'Extension imported',
    openStore: 'Open Chrome Web Store',
    source: {
      crx: 'Local file',
      store: 'Chrome Web Store',
      unpacked: 'Dev folder'
    }
  }
}
