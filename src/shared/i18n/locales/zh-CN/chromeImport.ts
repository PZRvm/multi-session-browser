// Chrome 浏览数据导入命名空间（源语言 zh-CN）：会话行菜单项/导入对话框/冲突裁决/
// 结果反馈/主进程错误文案（chromeImport/index.ts handler 经 t() 抛错上浮）。
// 2026-09-30 导入专项新增；2026-10-28 站点数据专项扩四类型（Cookie/IndexedDB、
// 按类型/单位的冲突摘要与分状态结果文案）
export const chromeImport = {
  /** 会话行右键/⋮ 菜单项（SessionRow） */
  menu: {
    importChromeData: '导入 Chrome 数据…'
  },
  /** 导入对话框（原生 sheet 选择段，2026-12-28 重设计：无 profile 标签行） */
  dialog: {
    title: '导入 Chrome 数据',
    detecting: '正在检测本机 Chrome…',
    notDetected: '未检测到 Google Chrome',
    scopeHistory: '浏览历史（地址栏提示）',
    scopeLocalStorage: 'localStorage（站点数据）',
    scopeCookies: 'Cookie（登录态等）',
    scopeIndexedDB: 'IndexedDB（站点存储快照）',
    importBtn: '导入',
    checkingBtn: '核对中…',
    importing: '导入中…',
    cancellingBtn: '取消中…',
    cancelBtn: '取消',
    allowChromeFolder: '请选择 Chrome 用户资料目录（Google 文件夹中的 Chrome）。',
    allowChromeFolderButton: '授权此文件夹',
    loadFailed: '无法打开 Chrome 导入。请确认应用可以读取 Chrome 用户资料目录，然后重试。'
  },
  /** 进度块（核对段逐阶段不定格、写入段定格/阶段、取消段中性——2026-12-28 重设计） */
  progress: {
    checkingSnapshot: '正在读取 Chrome 快照…',
    checkingHistory: '正在核对浏览历史…',
    checkingLocalStorage: '正在核对 localStorage…',
    checkingCookies: '正在核对 Cookie…',
    checkingIndexedDb: '正在核对 IndexedDB…',
    checkingStorage: '核对站点 {done}/{total}',
    writingStorage: '写入站点 {done}/{total}',
    rollingBackStorage: '还原站点 {done}/{total}',
    writingCookies: '正在导入 Cookie',
    writingIndexedDb: '正在导入 IndexedDB',
    restoringSession: '正在恢复会话',
    cancelling: '正在取消导入，回滚已写入数据…'
  },
  conflict: {
    title: '发现导入冲突',
    baseDesc: '请选择本次导入所有冲突的处理方式。',
    lineRecords: '{scope}：{count} 条记录与当前会话不同（涉及 {sites} 个站点）',
    lineSites:
      '{scope}：{count} 个站点的存储快照与当前会话已有站点不同，整份替换将移除这些站点内目标专有数据',
    useChrome: '以 Chrome 为准',
    useSession: '以当前会话为准',
    confirmBtn: '确认导入'
  },
  /** 导入结果反馈（主进程按 execute 逐 scope 结果组装；分状态如实呈现，取消为
   *  2026-12-28 新增语义——中断后续写入，已写部分按类型还原并如实回报） */
  result: {
    cancelledTitle: '导入已取消',
    cancelledScope: '{scope} 已取消：已写入部分已还原',
    cancelledPartial: '{scope} 已取消：已导入 {added}，其余未写入',
    sessionRestoreFailed: '会话窗口恢复失败，导入结果如下',
    historyDone: '历史导入完成：新增 {added}，合并 {merged}，跳过 {skipped}',
    localStorageDone:
      'localStorage 导入完成：新增 {added}，合并 {merged}，冲突按裁决处置 {conflicts}，不支持 {unsupported}',
    cookiesDone:
      'Cookie 导入完成：新增 {added}，合并 {merged}，冲突按裁决处置 {conflicts}，不支持 {unsupported}，跳过 {skipped}',
    indexedDbDone:
      'IndexedDB 导入完成：导入站点 {added}，冲突按裁决处置 {conflicts}，不支持 {unsupported}，跳过 {skipped}',
    indexedDbUnsupported: 'IndexedDB 未导入：{count} 个站点的存储格式或版本无法核验或不兼容',
    partial: '{scope} 部分完成：成功 {added}，其余已还原或跳过（{skipped}）',
    unsupported: '{scope} 不支持：源数据格式或版本不受当前引擎支持',
    rollbackFailed:
      '{scope} 失败且还原未成功：目标可能停在部分写入状态，请人工核查（恢复备份已保留）',
    skipped: '{scope} 未导入',
    failed: '{scope} 导入失败：{error}',
    failedReason: '{scope} 导入失败：',
    reasonSourceVersionNewer: '源 IndexedDB 版本新于当前引擎支持',
    reasonAuth: '未能获得系统钥匙串授权解密',
    reasonTargetChanged: '目标会话数据已变化，请重新发起导入',
    reasonIo: '文件系统错误',
    reasonLocalStorageIo: '浏览器存储读写失败',
    reasonRollback: '失败还原未成功',
    reasonCancelled: '用户取消本次导入',
    reasonUnsupported: '不支持的数据格式'
  },
  /** 主进程错误（chromeImport/index.ts 抛错文案，跨 IPC 上浮 renderer 显示） */
  errors: {
    chromeLocked: 'Chrome 数据文件被占用，请关闭 Google Chrome 后重试',
    planExpired: '导入准备已过期，请重新发起导入',
    busy: '该会话正在导入中，请稍后再试',
    invalidParams: '导入参数非法',
    profileNotFound: '所选 Chrome Profile 不存在',
    noAccess: '没有读取所选资料的权限，请重新选择目录后重试',
    noSpace: '磁盘空间不足，请清理后重试',
    failed: '导入失败，请重试'
  }
}
