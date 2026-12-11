// 设置窗命名空间（zh-TW 字典）：逐键受 Dictionary['settings'] 类型约束（派生自
// zh-CN 源语言）——缺键/多键均编译失败。用词按台湾惯例（一般/語言/首頁/預設/取得/
// 恢復出廠設定）；确认词「重置」为繁体通用词，精确匹配语义不变（PRD 26）
import type { Dictionary } from '../../index'

export const settings: Dictionary['settings'] = {
  /** 语言行（结构与键名冻结勿动） */
  languageRow: {
    label: '語言',
    desc: '介面文案語言，切換即時生效'
  },

  /** 侧栏（SettingsWindow） */
  sidebar: {
    /** nav 容器的 aria-label */
    navLabel: '設定分類'
  },

  /** 侧栏五分类名（键 = 版面 id；侧栏用短词、版面壳标题可长文，两组分用） */
  categories: {
    general: '一般',
    extensions: '擴充功能',
    browsing: '瀏覽',
    shortcuts: '快捷鍵',
    about: '關於',
    danger: '恢復出廠'
  },

  /** 各版面壳（SettingsPane 的标题与说明；说明可被失败文案临时替换的归各版面行组） */
  panes: {
    general: {
      title: '一般',
      desc: '外觀、主題色與語言'
    },
    browsing: {
      title: '瀏覽'
    },
    shortcuts: {
      title: '快捷鍵',
      desc: '應用與瀏覽器區的鍵位速查',
      /** get-app-info 拉取失败的降级说明（切换分类重挂载即重试） */
      fetchFailed: '應用資訊取得失敗'
    },
    about: {
      title: '關於'
    },
    danger: {
      title: '恢復出廠設定',
      desc: '高風險操作：刪除全部資料並重置設定'
    }
  },

  /** 通用版面：外观行（三态模式名在 sessions.appearanceGroup.modes，跨簇共享） */
  appearanceRow: {
    label: '外觀',
    desc: '應用殼、原生介面與 DevTools 的亮暗模式',
    /** Segmented 的 aria-label */
    modeAria: '外觀模式'
  },

  /** 浏览版面：主页行 */
  homepageRow: {
    label: '首頁',
    desc: '新增標籤頁的預設網址',
    placeholder: '留空使用預設起始頁',
    /** store 串行守卫的在途提示（行内 danger 红显） */
    savingInFlight: '正在儲存首頁設定',
    /** IPC 剥壳未命中时的兜底文案（正常路径显示主进程本地化消息） */
    saveFailed: '儲存首頁設定失敗'
  },
  /** 浏览版面：工具栏按钮显隐两行（插件专项收尾）：关 = 工具列不渲染按鈕，功能鏈路保留 */
  captureButtonRow: {
    label: '顯示截圖按鈕',
    desc: '關閉後瀏覽器工具列不顯示截圖按鈕，截圖功能保留',
    /** IPC 剥壳未命中时的兜底文案（正常路径显示主进程本地化消息） */
    saveFailed: '儲存設定失敗'
  },
  recorderButtonRow: {
    label: '顯示螢幕錄製按鈕',
    desc: '關閉後瀏覽器工具列不顯示螢幕錄製按鈕，錄製功能保留',
    /** IPC 剥壳未命中时的兜底文案（正常路径显示主进程本地化消息） */
    saveFailed: '儲存設定失敗'
  },

  /** 浏览版面：关闭窗格处置行（2026-12-11 分栏 B5）：选项词与弹框处置键同词，
   * 选项 ask = 恢复每次弹框询问 */
  closePaneRow: {
    label: '關閉窗格時',
    desc: '點「關閉窗格」按鈕時的處置方式',
    optionAsk: '每次詢問',
    optionCloseTabs: '全部關閉',
    optionMerge: '併入相鄰窗格',
    /** IPC 剥壳未命中时的兜底文案（正常路径显示主进程本地化消息） */
    saveFailed: '儲存設定失敗'
  },

  /** 快捷键版面：键位动作名（键 = BrowserShortcutId 的 camelCase 形） */
  shortcutActions: {
    reload: '重新整理',
    newTab: '新增標籤頁',
    closeTab: '關閉標籤頁',
    focusAddress: '聚焦網址列',
    find: '頁內尋找',
    toggleDevtools: '開啟或關閉開發人員工具',
    closeDevtools: '關閉開發人員工具'
  },

  // screenshotShortcutRow 键族（截图快捷键自定义行）已随 2026-10-29 截图快捷键退役删除

  /** 关于版面：签名区与数据目录行 */
  about: {
    version: '版本 {v}',
    versionPending: '版本 …',
    versionFailed: '版本取得失敗',
    engines: 'Electron {e} · Chromium {c}',
    dataDir: {
      label: '資料目錄',
      desc: '會話、分區資料與偏好的儲存位置',
      action: '開啟'
    }
  },

  /** 恢复出厂版面：危险区按钮与后果说明 */
  dangerZone: {
    action: '恢復出廠設定…',
    note: '刪除全部會話、工作區與瀏覽資料，恢復預設設定，不可撤銷'
  },

  /** 恢復出廠確認（2026-10-31 原生化：主進程原生警告框消費；兩步彈層鍵組隨渲染層退役刪除） */
  confirmReset: {
    step1Title: '恢復出廠設定',
    consequenceSessions: '全部會話與工作區',
    consequencePartitionData: '全部分區資料（Cookie、快取、LocalStorage、登入狀態）',
    consequenceSettings: '全部設定恢復預設',
    confirmButton: '確認重置',
    resetFailed: '恢復出廠失敗：{message}'
  },

  /** 外掛版面（2026-11-11 增量）：已裝清單 / 商店 ID 安裝 / 本地 CRX 匯入 / 解除安裝 */
  extensions: {
    paneTitle: '擴充功能',
    paneDesc: '安裝 Chrome 擴充功能，安裝後對全部工作階段生效',
    storePlaceholder: '輸入 Chrome 線上應用程式商店外掛 ID（32 位小寫字母）',
    installStore: '從商店安裝',
    importCrx: '匯入 CRX 檔案',
    badId: '外掛 ID 格式不正確：應為 32 位小寫字母',
    installed: '外掛已安裝，全部工作階段已生效',
    duplicate: '該版本外掛已存在，未重複安裝',
    installFailed: '安裝失敗',
    uninstalled: '外掛已解除安裝',
    uninstallFailed: '解除安裝失敗',
    uninstall: '解除安裝',
    uninstallAria: '解除安裝外掛 {name}',
    empty: '還沒有安裝任何外掛',
    loadedStat: '已載入 {n}/{m} 個工作階段',
    hint: '支援商店 ID 安裝與本地 CRX2/CRX3 匯入；安裝需確認，全部工作階段即時生效。',
    dropHint: '支援拖曳 .crx 安裝包到本頁直接匯入',
    dropActiveHint: '放開匯入該 .crx 外掛',
    dropInvalid: '僅支援 .crx 安裝包檔案',
    importFailed: '匯入失敗：',
    importDone: '外掛匯入成功',
    openStore: '開啟 Chrome 線上應用程式商店',
    source: {
      crx: '本地匯入',
      store: 'Chrome 商店',
      unpacked: '開發目錄'
    }
  }
}
