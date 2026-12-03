/* eslint-disable @typescript-eslint/no-require-imports -- electron-builder 配置 */
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { load } = require('js-yaml')

const directory = process.env.MSB_SPARKLE_PREVIEW_DIRECTORY
const version = process.env.MSB_SPARKLE_PREVIEW_VERSION
const port = process.env.MSB_SPARKLE_PREVIEW_PORT
const id = process.env.MSB_SPARKLE_PREVIEW_ID
const key = process.env.SPARKLE_PUBLIC_ED_KEY
if (
  !directory ||
  !/^90\.0\.[12]$/.test(version ?? '') ||
  !/^[1-9]\d{0,4}$/.test(port ?? '') ||
  !/^[a-f0-9]{12}$/.test(id ?? '') ||
  !/^[A-Za-z0-9+/]{43}=$/.test(key ?? '')
) {
  throw new Error('缺少隔离 Sparkle 试用配置')
}
const config = load(readFileSync('electron-builder.yml', 'utf8'))
config.appId = `com.pzrvm.multisessionbrowser.sparkle-preview.${id}`
config.productName = '多会话浏览器 Sparkle 试用版'
config.extraMetadata = { name: 'multi-session-browser-sparkle-preview', version }
config.directories.output = join(directory, version)
config.publish = null
config.mac.identity = '-'
config.mac.hardenedRuntime = false
config.mac.extendInfo = {
  ...config.mac.extendInfo,
  LSMinimumSystemVersion: '13.0',
  SUFeedURL: `http://127.0.0.1:${port}/appcast-${process.arch}.xml`,
  SUPublicEDKey: key,
  SUEnableAutomaticChecks: false,
  SUAutomaticallyUpdate: false,
  SUAllowsAutomaticUpdates: false,
  SUShowReleaseNotes: true,
  NSAppTransportSecurity: { NSAllowsLocalNetworking: true }
}
module.exports = config
