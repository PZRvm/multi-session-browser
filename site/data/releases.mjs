export const SITE_ORIGIN = 'https://pzrvm.github.io'
export const BASE_PATH = '/multi-session-browser'
export const SITE_URL = `${SITE_ORIGIN}${BASE_PATH}`
export const REPO_URL = 'https://github.com/PZRvm/multi-session-browser'
export const RELEASES_URL = `${REPO_URL}/releases`
export const LATEST_RELEASE_URL = `${REPO_URL}/releases/latest`
export const INDEXNOW_KEY = '4f9c2a8e1b7d40369e5c8a2d1f7b3e90'

export const LATEST_VERSION = '1.3.13'
export const LATEST_DATE = '2026-12-30'
// Day the technical guides first went live; does not move with releases
export const GUIDES_PUBLISHED_DATE = '2026-12-15'
// Last day (UTC) any page content changed: sitemap lastmod, guide dateModified, visible Updated label
export const SITE_UPDATED_DATE = '2026-12-30'

export const RELEASE_ASSETS = [
  {
    key: 'mac-arm64',
    platform: {
      en: 'macOS (Apple Silicon)',
      'zh-CN': 'macOS (Apple Silicon)',
      'zh-TW': 'macOS (Apple Silicon)'
    },
    arch: 'arm64 · DMG',
    size: '134 MB',
    filename: `multi-session-browser-${LATEST_VERSION}-mac-arm64.dmg`,
    url: `${REPO_URL}/releases/download/v${LATEST_VERSION}/multi-session-browser-${LATEST_VERSION}-mac-arm64.dmg`,
    note: {
      en: 'M1 / M2 / M3 / M4 Macs · ad-hoc signed · Sparkle EdDSA updates',
      'zh-CN': 'M1 / M2 / M3 / M4 芯片 · ad-hoc 签名 · 内置 Sparkle EdDSA 更新',
      'zh-TW': 'M1 / M2 / M3 / M4 晶片 · ad-hoc 簽章 · 內建 Sparkle EdDSA 更新'
    }
  },
  {
    key: 'mac-x64',
    platform: {
      en: 'macOS (Intel)',
      'zh-CN': 'macOS (Intel)',
      'zh-TW': 'macOS (Intel)'
    },
    arch: 'x64 · DMG',
    size: '140 MB',
    filename: `multi-session-browser-${LATEST_VERSION}-mac-x64.dmg`,
    url: `${REPO_URL}/releases/download/v${LATEST_VERSION}/multi-session-browser-${LATEST_VERSION}-mac-x64.dmg`,
    note: {
      en: 'Intel Macs · ad-hoc signed · Sparkle EdDSA updates',
      'zh-CN': 'Intel 芯片 Mac · ad-hoc 签名 · 内置 Sparkle EdDSA 更新',
      'zh-TW': 'Intel 晶片 Mac · ad-hoc 簽章 · 內建 Sparkle EdDSA 更新'
    }
  },
  {
    key: 'win-x64',
    platform: {
      en: 'Windows (64-bit)',
      'zh-CN': 'Windows (64 位)',
      'zh-TW': 'Windows (64 位元)'
    },
    arch: 'x64 · NSIS Setup',
    size: '120 MB',
    filename: `multi-session-browser-${LATEST_VERSION}-win-x64-setup.exe`,
    url: `${REPO_URL}/releases/download/v${LATEST_VERSION}/multi-session-browser-${LATEST_VERSION}-win-x64-setup.exe`,
    note: {
      en: 'Windows 10 / 11 x64 · unsigned NSIS installer · electron-updater',
      'zh-CN': 'Windows 10 / 11 x64 · 未签名 NSIS 安装包 · electron-updater 更新',
      'zh-TW': 'Windows 10 / 11 x64 · 未簽章 NSIS 安裝檔 · electron-updater 更新'
    }
  },
  {
    key: 'sha256',
    platform: {
      en: 'SHA-256 Checksums',
      'zh-CN': 'SHA-256 校验文件',
      'zh-TW': 'SHA-256 校驗檔案'
    },
    arch: 'SHA256SUMS.txt',
    size: '1.5 KB',
    filename: 'SHA256SUMS.txt',
    url: `${REPO_URL}/releases/download/v${LATEST_VERSION}/SHA256SUMS.txt`,
    note: {
      en: 'Verify installer integrity after download',
      'zh-CN': '下载后可用于核对安装包完整校验值',
      'zh-TW': '下載後可用於核對安裝檔完整校驗值'
    }
  }
]

export const CHANGELOG_VERSIONS = [
  {
    version: '1.3.13',
    date: '2026-12-30',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.13.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.13.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.13.md'
  },
  {
    version: '1.3.12',
    date: '2026-12-29',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.12.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.12.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.12.md'
  },
  {
    version: '1.3.11',
    date: '2026-12-28',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.11.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.11.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.11.md'
  },
  {
    version: '1.3.10',
    date: '2026-12-28',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.10.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.10.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.10.md'
  },
  {
    version: '1.3.9',
    date: '2026-12-22',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.9.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.9.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.9.md'
  },
  {
    version: '1.3.8',
    date: '2026-12-22',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.8.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.8.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.8.md'
  },
  {
    version: '1.3.7',
    date: '2026-12-18',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.7.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.7.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.7.md'
  },
  {
    version: '1.3.6',
    date: '2026-12-18',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.6.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.6.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.6.md'
  },
  {
    version: '1.3.5',
    date: '2026-12-18',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.5.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.5.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.5.md'
  },
  {
    version: '1.3.4',
    date: '2026-12-16',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.4.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.4.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.4.md'
  },
  {
    version: '1.3.3',
    date: '2026-12-15',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.3.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.3.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.3.md'
  },
  {
    version: '1.3.2',
    date: '2026-12-14',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.2.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.2.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.2.md'
  },
  {
    version: '1.3.1',
    date: '2026-12-14',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.1.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.1.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.1.md'
  },
  {
    version: '1.3.0',
    date: '2026-12-14',
    enFile: 'book/changelogs/2026-12/release-notes-v1.3.0.md',
    zhCnFile: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.0.md',
    zhTwFile: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.0.md'
  },
  {
    version: '1.2.1',
    date: '2026-12-14',
    summary: {
      en: 'Fixed dragged tab ghost clipping, added downgrade data guard, and refined split-pane divider lines.',
      'zh-CN': '修复拖出标签虚影裁切，新增降级数据保护，并将分栏分界线调整为贯穿整条的 2px 中性细线。',
      'zh-TW': '修復拖出分頁虛影裁切，新增降級資料保護，並將分欄分界線調整為貫穿整條的 2px 中性細線。'
    }
  },
  {
    version: '1.2.0',
    date: '2026-12-13',
    summary: {
      en: 'Added 1–4 pane in-session split view with horizontal/vertical/quad layouts, drag-to-split targets, and per-session persistence.',
      'zh-CN': '上线会话内 1–4 窗格分栏功能，支持左右/上下/四宫格拆分、拖拽标签落区拆分及分栏布局持久化恢复。',
      'zh-TW': '上線會話內 1–4 窗格分欄功能，支援左右/上下/四宮格拆分、拖曳分頁落區拆分及分欄佈局持久化恢復。'
    }
  },
  {
    version: '1.1.0',
    date: '2026-11-11',
    summary: {
      en: 'Introduced Chrome extensions (CRX / Web Store), omnibox inline history autocomplete with 9 search engines, and toolbar toggle preferences.',
      'zh-CN': '引入 Chrome 扩展安装与隔离运行、地址栏历史行内补全与多引擎搜索、以及工具栏快捷按钮显隐配置。',
      'zh-TW': '引入 Chrome 擴充功能安裝與隔離執行、網址列歷史行內補全與多引擎搜尋，以及工具列快捷按鈕顯隱設定。'
    }
  },
  {
    version: '1.0.0',
    date: '2026-11-03',
    summary: {
      en: 'Initial open-source release: isolated persistent partitions, session sidebar, F12 session-bound DevTools, workspaces, detached windows, per-session proxies, and Chrome data import.',
      'zh-CN': '首个开源正式版：每会话独立持久化分区、会话侧栏、F12 专属 DevTools、工作区、独立窗口、单会话代理与 Chrome 数据导入。',
      'zh-TW': '首個開源正式版：每會話獨立持久化分區、會話側欄、F12 專屬 DevTools、工作區、獨立視窗、單會話代理與 Chrome 資料匯入。'
    }
  }
]
