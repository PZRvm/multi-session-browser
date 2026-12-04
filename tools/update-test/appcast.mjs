/* eslint-disable @typescript-eslint/explicit-function-return-type -- 隔离的试用工具 */
// 隔离试用工具共用的 appcast 签发与校验。签名与格式都以 electron-release-kit 为准，
// 这里只保留工具原来的调用形式 (目录, 包名, 版本, 架构, { base, notes })，
// 并把 appcast 里的 GitHub 地址改写为本地更新源。试用工具的本地服务器只按文件名
// 提供文件，所以 kit 的 `download/v<version>/` 一层也要去掉。
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  prepareSparkleSdk,
  renderAppcast,
  signArchive,
  validateArchive as validateKitArchive
} from 'electron-release-kit/sparkle'

const repository = { owner: 'PZRvm', repo: 'multi-session-browser' }
const releaseBase = `https://github.com/${repository.owner}/${repository.repo}/releases`
const toLocal = (text, version, base) =>
  text.replaceAll(`${releaseBase}/download/v${version}`, base).replaceAll(releaseBase, base)
// 与 electron-release-kit 写进应用 Info.plist 的更新策略一致。
const policy = {
  SUEnableAutomaticChecks: false,
  SUAutomaticallyUpdate: false,
  SUAllowsAutomaticUpdates: false,
  SUShowReleaseNotes: true,
  SUEnableJavaScript: false
}
const minimumSystemVersion = '13.0'

export function validateArchive(file, version, arch, base) {
  return validateKitArchive(file, {
    version,
    arch,
    minimumSystemVersion,
    sparkle: {
      feedUrl: `${base}/appcast-${arch}.xml`,
      publicKey: process.env.SPARKLE_PUBLIC_ED_KEY,
      policy
    }
  })
}

export function generateAppcast(directory, name, version, arch, { base, notes }) {
  const archive = join(directory, `${name}-${version}-mac-${arch}.zip`)
  validateArchive(archive, version, arch, base)
  const signature = signArchive(archive, prepareSparkleSdk({ projectDir: process.cwd() }))
  const text = renderAppcast({
    baseName: name,
    productName: '多会话浏览器',
    version,
    arch,
    length: readFileSync(archive).length,
    signature,
    date: new Date().toUTCString(),
    repository,
    minimumSystemVersion
  })
  const appcast = toLocal(text, version, base)
  writeFileSync(join(directory, `release-notes-v${version}.md`), notes)
  writeFileSync(join(directory, `appcast-${arch}.xml`), appcast)
  return appcast
}
