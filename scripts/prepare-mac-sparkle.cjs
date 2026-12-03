/* eslint-disable @typescript-eslint/explicit-function-return-type, @typescript-eslint/no-require-imports -- electron-builder 钩子 */
const { copyFileSync, mkdirSync, rmSync } = require('node:fs')
const { join } = require('node:path')
const { execFileSync } = require('node:child_process')
const { electronSparkle } = require('electron-sparkle/electron-builder')

exports.default = async function prepareMacSparkle(context) {
  if (context.electronPlatformName !== 'darwin') return
  const arch = { 1: 'x64', 3: 'arm64' }[context.arch]
  if (!arch) throw new Error('Sparkle 只支持 arm64 / x64')
  const name = context.packager.appInfo.name
  const preview = name === 'multi-session-browser-sparkle-preview'
  const test = preview || name === 'multi-session-browser-update-test'
  const port = preview ? process.env.MSB_SPARKLE_PREVIEW_PORT : '6185'
  if (preview && (!/^[1-9]\d{0,4}$/.test(port ?? '') || Number(port) > 65535)) {
    throw new Error('缺少有效的 Sparkle 试用端口')
  }
  const key = process.env.SPARKLE_PUBLIC_ED_KEY
  if (!key || !/^[A-Za-z0-9+/]{43}=$/.test(key)) throw new Error('缺少有效的 SPARKLE_PUBLIC_ED_KEY')
  const { buildSparkle, sparklePin } = await import('./build-sparkle.mjs')
  const app = join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`)
  const contents = join(app, 'Contents')
  const info = join(contents, 'Info.plist')
  const set = (name, type, value) => {
    try {
      execFileSync('/usr/libexec/PlistBuddy', ['-c', `Delete :${name}`, info], { stdio: 'pipe' })
    } catch (error) {
      if (!String(error.stderr).includes('Does Not Exist')) throw error
    }
    execFileSync('/usr/libexec/PlistBuddy', ['-c', `Add :${name} ${type} ${value}`, info])
  }
  set('LSMinimumSystemVersion', 'string', sparklePin.deploymentTarget)
  set('SUPublicEDKey', 'string', key)
  set(
    'SUFeedURL',
    'string',
    test
      ? `http://127.0.0.1:${port}/appcast-${arch}.xml`
      : `https://github.com/PZRvm/multi-session-browser/releases/latest/download/appcast-${arch}.xml`
  )
  set('SUEnableAutomaticChecks', 'bool', 'false')
  set('SUAutomaticallyUpdate', 'bool', 'false')
  set('SUAllowsAutomaticUpdates', 'bool', 'false')
  set('SUShowReleaseNotes', 'bool', 'true')
  set('SUEnableJavaScript', 'bool', 'false')
  if (test) {
    set('MSBSparkleTestBuild', 'bool', 'true')
    try {
      execFileSync('/usr/libexec/PlistBuddy', ['-c', 'Print :NSAppTransportSecurity', info], {
        stdio: 'pipe'
      })
    } catch {
      execFileSync('/usr/libexec/PlistBuddy', ['-c', 'Add :NSAppTransportSecurity dict', info])
    }
    set('NSAppTransportSecurity:NSAllowsLocalNetworking', 'bool', 'true')
  }
  const frameworks = join(contents, 'Frameworks')
  await electronSparkle(context)
  // 仅保留可等待宿主安装许可、可取消暂存更新的桥。
  rmSync(join(frameworks, 'electron_sparkle.node'))
  const resources = join(contents, 'Resources', 'sparkle')
  mkdirSync(resources, { recursive: true })
  copyFileSync(buildSparkle(arch, frameworks), join(resources, 'bridge.node'))
  if (!preview) await require('./patch-mac-display-names.js').default(context)
}
