/**
 * 插件管理共享通道与类型（设置窗插件页 ↔ 主进程 management.ts）。
 * 安装结果统一信封：ok=false 时 error 为主进程可读短码或截断消息。
 */
export const EXTENSIONS_CHANNELS = {
  list: 'extensions:list',
  installStore: 'extensions:install-store',
  importCrx: 'extensions:import-crx',
  uninstall: 'extensions:uninstall',
  openPopup: 'extensions:open-popup',
  manage: 'extensions:manage',
  /** 主进程 → 全窗广播（零载荷）：安装集变更，消费者重取 list（list 恒唯一数据源） */
  changed: 'extensions:changed',
  /** 设置窗打开 Chrome 商店：宿主导航激活会话当前标签（设置窗无会话作用域，不能直走 browser:navigate） */
  openStore: 'extensions:open-store',
  /** 拖拽 CRX 落插件页自动导入：renderer 经 webUtils 取 File 落盘路径后调本通道 */
  importCrxPath: 'extensions:import-crx-path'
} as const

export interface ExtensionListItem {
  id: string
  name: string
  version: string
  /** 来源：crx / store / unpacked */
  source: string
  /** 图标 dataURL（解包目录读取，缺省 undefined 用占位） */
  icon?: string
  /** 有 action（可从工具栏弹窗打开）；无 action 插件点击仅派发 onClicked */
  hasAction?: boolean
  /** 已加载分区数 / 已记录分区数（协议v1 分区结果） */
  loadedPartitions: number
  totalPartitions: number
}

/** list 通道返回值：items 为安装清单序（设置窗/面板展示序）；原 pins 固定全序已随
 * 2026-12-10 固定功能退役删除（2026-12-14 通道清理） */
export interface ExtensionListResult {
  items: ExtensionListItem[]
}

export interface InstallResult {
  ok: boolean
  error?: string
  duplicate?: boolean
}

export interface UninstallResult {
  ok: boolean
  error?: string
}
