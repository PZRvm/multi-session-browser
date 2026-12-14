// kit 正式发布前通过 ERK_KIT_CONFIG 显式加载，复用原打包配置。
// 升级依赖和工作流时把下列字段并入 release-kit.config.json。
import base from './release-kit.config.json' with { type: 'json' }
export default {
  ...base,
  releaseNotes: {
    ...base.releaseNotes,
    translations: [
      {
        locale: 'zh-CN',
        label: '简体中文 · 展开更新日志',
        file: 'book/changelogs/*/zh-CN/release-notes-v<version>.md'
      },
      {
        locale: 'zh-TW',
        label: '繁體中文 · 展開更新日誌',
        file: 'book/changelogs/*/zh-TW/release-notes-v<version>.md'
      }
    ]
  },
  release: {
    ...base.release,
    displayName: 'Multi Session Browser',
    bodyFooter: [
      'Downloads for macOS (Apple silicon and Intel) and Windows (x64). See SHA256SUMS.txt for SHA-256 checksums.',
      'macOS builds are ad hoc signed and are not notarized by Apple. Gatekeeper may restrict the first launch. Sparkle verifies updates with EdDSA. Windows installers are unsigned.',
      'CI checks the code, builds the app and packages the installers. Installation and full functional testing on physical devices are separate steps.'
    ].join('\n\n')
  }
}
