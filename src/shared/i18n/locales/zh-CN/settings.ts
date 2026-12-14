// 设置窗命名空间（源语言 zh-CN）：侧栏五分类/五版面/两步确认弹层（含本地化确认词）。
// 语言行文案步骤 3 先行点亮；其余键归阶段六步骤 4 簇 C 填充。外观三态模式名不在本
// 命名空间——归 sessions.appearanceGroup.modes 跨簇共享键（板头与设置窗同词消费）
export const settings = {
  /** 语言行（步骤 3 点亮消费，结构与键名冻结勿动） */
  languageRow: {
    label: '语言',
    desc: '界面文案语言，切换即时生效'
  },

  /** 侧栏（SettingsWindow） */
  sidebar: {
    /** nav 容器的 aria-label */
    navLabel: '设置分类'
  },

  /** 侧栏五分类名（键 = 版面 id；侧栏用短词、版面壳标题可长文，两组分用） */
  categories: {
    general: '通用',
    extensions: '插件',
    browsing: '浏览',
    shortcuts: '快捷键',
    about: '关于'
  },

  /** 各版面壳（SettingsPane 的标题与说明；说明可被失败文案临时替换的归各版面行组） */
  panes: {
    general: {
      title: '通用',
      desc: '外观、主题色与语言'
    },
    browsing: {
      title: '浏览'
    },
    shortcuts: {
      title: '快捷键',
      desc: '应用与浏览器区的键位速查',
      /** get-app-info 拉取失败的降级说明（切换分类重挂载即重试） */
      fetchFailed: '应用信息获取失败'
    },
    about: {
      title: '关于'
    }
  },

  /** 通用版面：外观行（三态模式名在 sessions.appearanceGroup.modes，跨簇共享不在此定义） */
  appearanceRow: {
    label: '外观',
    desc: '应用壳、原生界面与 DevTools 的亮暗模式',
    /** Segmented 的 aria-label */
    modeAria: '外观模式'
  },

  /** 浏览版面：主页行（主进程守卫拒绝消息归 errors 命名空间随拒绝上浮，此处只放
   * renderer 侧自产文案） */
  homepageRow: {
    label: '主页',
    desc: '新建标签页的默认地址',
    placeholder: '留空使用默认起始页',
    /** store 串行守卫的在途提示（行内 danger 红显） */
    savingInFlight: '正在保存主页设置',
    /** IPC 剥壳未命中时的兜底文案（正常路径显示主进程本地化消息） */
    saveFailed: '保存主页设置失败'
  },
  /** 浏览版面：工具栏按钮显隐两行（插件专项收尾）：关 = 工具栏不渲染按钮，功能链路保留 */
  captureButtonRow: {
    label: '显示截图按钮',
    desc: '关闭后浏览器工具栏不显示截图按钮，截图功能保留',
    /** IPC 剥壳未命中时的兜底文案（正常路径显示主进程本地化消息） */
    saveFailed: '保存设置失败'
  },
  recorderButtonRow: {
    label: '显示录屏按钮',
    desc: '关闭后浏览器工具栏不显示录屏按钮，录屏功能保留',
    /** IPC 剥壳未命中时的兜底文案（正常路径显示主进程本地化消息） */
    saveFailed: '保存设置失败'
  },
  // closePaneRow 键族（关闭窗格处置行）已随 2026-12-14 窗格关闭钮下线退役删除

  /** 快捷键版面：键位动作名（与簇 B 的 browser 命名空间同词独立定义，键路径互不影响；
   * 键 = BrowserShortcutId 的 camelCase 形，与 shared/browserShortcuts 单源对位） */
  shortcutActions: {
    reload: '刷新',
    newTab: '新建标签页',
    closeTab: '关闭标签页',
    focusAddress: '聚焦地址栏',
    find: '页内查找',
    toggleDevtools: '打开或关闭开发者工具',
    closeDevtools: '关闭开发者工具'
  },

  // screenshotShortcutRow 键族（截图快捷键自定义行）已随 2026-10-29 截图快捷键退役删除

  /** 关于版面：签名区与数据目录行（数据目录打开失败的完整文案由主进程
   * errors.openDataDirFailed 构造期拼装随拒绝上浮，renderer 只剥壳呈现不重复拼装） */
  about: {
    version: '版本 {v}',
    versionPending: '版本 …',
    versionFailed: '版本获取失败',
    engines: 'Electron {e} · Chromium {c}',
    dataDir: {
      label: '数据目录',
      desc: '会话、分区数据与偏好的落盘位置',
      action: '打开'
    }
  },

  /** 恢复出厂动作钮文案（2026-12-14 去页面化：版面退役，只剩侧栏左下角动作钮；
   * 省略号=点击后还有确认对话框，Chrome 惯例） */
  dangerZone: {
    action: '恢复出厂设置…'
  },

  /** 恢复出厂确认（2026-10-31 原生化：主进程原生警告框消费——step1Title 标题、
   * consequence* 后果三条按行拼入正文、confirmButton 确认钮文案；原两步弹层键组
   * 〔dialogAria/next/step2Title/confirmWord/resetting〕随渲染层退役删除）；
   * resetFailed = 危险区内联失败行（{message} 取主进程上浮的中文错误） */
  confirmReset: {
    step1Title: '恢复出厂设置',
    consequenceSessions: '全部会话与工作区',
    consequencePartitionData: '全部分区数据（Cookie、缓存、LocalStorage、登录态）',
    consequenceSettings: '全部设置恢复默认',
    confirmButton: '确认重置',
    resetFailed: '恢复出厂失败：{message}'
  },

  /** 确认偏好开关行（2026-12-14「下次不再提示」）：通用页「删除会话前确认」、
   * 插件页「卸载前确认」；勾选确认框的「下次不再提示」即关闭对应开关 */
  confirmRows: {
    sessionDelete: {
      label: '删除会话前确认',
      desc: '删除会话前弹出确认框；关闭后删除立即执行',
      /** IPC 剥壳未命中时的兜底文案（正常路径显示主进程本地化消息） */
      saveFailed: '保存设置失败'
    },
    extensionUninstall: {
      label: '卸载前确认',
      desc: '卸载插件前弹出确认框；关闭后卸载立即执行',
      saveFailed: '保存设置失败'
    }
  },

  /** 插件版面（2026-11-11 增量）：已装列表 / 商店 ID 安装 / 本地 CRX 导入 / 卸载 */
  extensions: {
    paneTitle: '插件',
    paneDesc: '安装 Chrome 插件，安装后对全部会话生效',
    storePlaceholder: '输入 Chrome 商店插件 ID（32 位小写字母）',
    installStore: '从商店安装',
    importCrx: '导入 CRX 文件',
    badId: '插件 ID 格式不正确：应为 32 位小写字母',
    installed: '插件已安装，全部会话已生效',
    duplicate: '该版本插件已存在，未重复安装',
    installFailed: '安装失败',
    uninstalled: '插件已卸载',
    uninstallFailed: '卸载失败',
    uninstall: '卸载',
    uninstallAria: '卸载插件 {name}',
    empty: '还没有安装任何插件',
    loadedStat: '已加载 {n}/{m} 个会话',
    hint: '支持商店 ID 安装与本地 CRX2/CRX3 导入；安装需确认，全部会话即时生效。',
    dropHint: '支持拖拽 .crx 安装包到本页直接导入',
    dropActiveHint: '松手导入该 .crx 插件',
    dropInvalid: '仅支持 .crx 安装包文件',
    importFailed: '导入失败：',
    importDone: '插件导入成功',
    openStore: '打开 Chrome 商店',
    source: {
      crx: '本地导入',
      store: 'Chrome 商店',
      unpacked: '开发目录'
    }
  }
}
