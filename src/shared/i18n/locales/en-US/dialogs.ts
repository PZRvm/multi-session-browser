// Main-process native dialog namespace (en-US): titles/message/detail/buttons of
// dialog.showMessageBox — filled in stage 6 step 2 (camera permission dialogs first).
// Interpolation placeholders ({name}/{status}/{path}/{session}/{origin}) live in values.
import type { Dictionary } from '../../index'

export const dialogs: Dictionary['dialogs'] = {
  /** "Don't ask again" checkbox of destructive confirm dialogs (delete session / uninstall) */
  destructive: {
    dontRemind: "Don't ask again"
  },
  camera: {
    blockedTitle: 'Camera Permission Blocked by the System',
    blockedMessage: 'The system has not allowed {name} to use the camera',
    blockedDetail:
      'Current status: {status}\nGo to "{path}" to allow access, then restart the app and try again.',
    blockedPathMac: 'System Settings > Privacy & Security > Camera',
    blockedPathWindows:
      'Settings > Privacy & security > Camera, and turn on "Allow desktop apps to access your camera"',
    blockedButton: 'OK',
    requestTitle: 'Camera Access Request',
    requestMessage: 'Allow this site to use the camera?',
    requestDetail:
      'Session: {session}\nSite: {origin}\n\nOnly camera video is allowed; the microphone will not be accessed.',
    requestDeny: 'Deny',
    requestAllow: 'Allow'
  },
  extensions: {
    deleteBlockedMessage:
      'The session cannot be deleted. Stop recording and try again. If it still fails, quit the application completely and reopen it.',
    cleanupTitle: 'Session cleanup incomplete',
    cleanupMessage:
      'The session was removed from the list, but some data could not be cleaned up. Quit the application completely and check the data directory.',
    restartRequiredTitle: 'Extension initialization failed',
    restartRequiredMessage: 'Extensions in this session require an app restart',
    restartRequiredDetail:
      'Finish your current work, then quit and reopen the app. Web browsing can continue.',
    uninstallMessage: 'Remove extension "{name}"?',
    uninstallDetail: 'The extension and its data will be removed. This cannot be undone.',
    uninstallConfirm: 'Remove'
  }
}
