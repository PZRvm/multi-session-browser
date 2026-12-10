// 设计 token 单源（macOS 通透空间感 UI 重构，2026-12-10 用户定稿）：单一设计系统
// 亮暗两态——「毛玻璃窗体 + 悬浮面板 + 安静侧栏」的 macOS 原生通透风格，数值取自
// macOS 系统色，与主窗口单页稿（book/docs/prototypes/macos-native-main-window.html
// 第八轮定稿）一致。
//
// 单源地位与对账关系：
// - 全部主题化 token 在此显式落值；app.css 的 :root / 暗色媒体查询块只是「无 JS 期
//   缺省值 + 对账基准」，运行时由 renderer 注入链（src/renderer/src/theme.ts）经
//   themeCssVariables 全量覆写。两处字面量改一处须同步另一处。
// - 主进程窗口底色经 themeWindowMaterial（macOS vibrancy 材质色）与
//   themeSolidShell（Windows/Linux 实色窗底 = --win 的 RGB）从本文件派生，主进程
//   不解析 CSS、不拼颜色字符串。
// - 主题色三选（琥珀/雾蓝/苔绿）已随 2026-12-10 裁决整套移除，外观只剩「跟随系统/
//   白天/黑夜」；建窗 query sys 注入契约随之退役（首帧亮暗由 renderer bootstrap
//   直接读 matchMedia，运行期变更经 appearance:changed 广播）。
//
// 扩展面板冻结值注记：扩展面板按 2026-12-10 用户裁决「与现状完全一致」，消费的
// --chrome-surface / --chrome-ink / --chrome-ink-dim / --chrome-line /
// --chrome-tab-active / --chrome-hover-veil 六个变量在 app.css 原样保留、取值冻结
// （雾蓝系表面族原值），不在本文件注入范围。

export interface ThemeModeTokens {
  /** 窗体材质 --win：顶栏带、侧栏、面板以外的全部（macOS 半透明材质色，叠 vibrancy
   *  透出壁纸；Windows/Linux 实色窗底取其 RGB，见 themeSolidShell） */
  win: string
  /** 工具栏、激活标签、查找条（同一实色） --bar */
  bar: string
  /** 网页画布、行内重命名框、设置详情面板 --content；页面视图兜底暗值与它同值 */
  content: string
  /** 不透明浮层：菜单、下拉、提示气泡 --sheet */
  sheet: string
  /** 浮层内的输入框、勾选框底 --sheet-field */
  sheetField: string
  /** 模态 sheet 的材质 --sheet-material，配 40px 背景模糊 */
  sheetMaterial: string
  /** sheet 里的胶囊按钮 --sheet-pill */
  sheetPill: string
  /** sheet 里的勾选框、分段控件底 --sheet-ctl */
  sheetCtl: string
  /** sheet 里选中的分段瓣 --sheet-on */
  sheetOn: string
  /** sheet 里的弹出式按钮 --sheet-pop */
  sheetPop: string
  /** 地址栏建议行的悬停与选中蒙版 --om-hover / --om-active（取现状值） */
  omHover: string
  omActive: string
  /** 主文字 --label */
  label: string
  /** 次级文字、图标钮默认色 --label-2 */
  label2: string
  /** 占位符、空态说明、分区标题 --label-3 */
  label3: string
  /** 禁用图标 --label-4 */
  label4: string
  /** 选中的会话行、设置分类行：色调填充、无描边 --sel */
  sel: string
  /** 会话行悬停 --row-hover */
  rowHover: string
  /** 图标钮、菜单行的悬停与按下 --hover / --pressed */
  hover: string
  pressed: string
  /** 地址栏底色 --field，聚焦时加深一档 --field-hover */
  field: string
  fieldHover: string
  /** 控件底：工作区选择器、更新钮、分段控件 --ctrl；hover/按下沿 -hover/-active */
  ctrl: string
  ctrlHover: string
  /** 控件按下/选中瓣 --ctrl-active */
  ctrlActive: string
  /** 未选中标签的悬停胶囊 --tab-hover */
  tabHover: string
  /** 未选中标签的标题与图标 --tab-text */
  tabText: string
  /** 标签关闭钮 --tab-x / --tab-x-on */
  tabX: string
  tabXOn: string
  /** 未选中标签之间的间隔线 --tab-sep */
  tabSep: string
  /** 工具栏与画布之间的发丝线 --bar-line */
  barLine: string
  /** 浮层内的分隔线 --line */
  line: string
  /** 默认动作、开关、选中瓣、更新角标、对勾 --accent（macOS 系统蓝） */
  accent: string
  /** 危险区、错误 --danger（app.css 全局常量对账，注入链不覆盖） */
  danger: string
  /** 录制信号 --rec */
  rec: string
  /** 会话身份色 8 色板 --id-0 … --id-7（落在行首字块上） */
  id: readonly [string, string, string, string, string, string, string, string]
  /** 面板的 .5px 外描边与内高光 --panel-edge / --panel-inner */
  panelEdge: string
  panelInner: string
  /** 主区域面板的投影 --panel-shadow：纵偏移不小于模糊半径，投影不上越顶边 */
  panelShadow: string
  /** 四周留白的独立面板（设置详情、截图编辑器）的整圈投影 --panel-shadow-float */
  panelShadowFloat: string
  /** 浮层投影 --pop-shadow */
  popShadow: string
  /** 窗口自身的描边 --win-edge / --win-inner */
  winEdge: string
  winInner: string
}

export const THEME_TOKENS: Record<'light' | 'dark', ThemeModeTokens> = {
  light: {
    win: 'rgba(228, 231, 237, 0.76)',
    bar: '#f5f5f7',
    content: '#ffffff',
    sheet: '#f1f1f3',
    sheetField: '#ffffff',
    sheetMaterial: 'rgba(228, 228, 230, 0.93)',
    sheetPill: 'rgba(255, 255, 255, 0.52)',
    sheetCtl: 'rgba(255, 255, 255, 0.56)',
    sheetOn: 'rgba(0, 0, 0, 0.075)',
    sheetPop: 'rgba(0, 0, 0, 0.035)',
    omHover: 'rgba(0, 0, 0, 0.08)',
    omActive: 'rgba(0, 0, 0, 0.14)',
    label: 'rgba(0, 0, 0, 0.85)',
    label2: 'rgba(0, 0, 0, 0.5)',
    label3: 'rgba(0, 0, 0, 0.26)',
    label4: 'rgba(0, 0, 0, 0.14)',
    sel: 'rgba(0, 0, 0, 0.08)',
    rowHover: 'rgba(0, 0, 0, 0.045)',
    hover: 'rgba(0, 0, 0, 0.055)',
    pressed: 'rgba(0, 0, 0, 0.1)',
    field: 'rgba(0, 0, 0, 0.05)',
    fieldHover: 'rgba(0, 0, 0, 0.08)',
    ctrl: 'rgba(0, 0, 0, 0.052)',
    ctrlHover: 'rgba(0, 0, 0, 0.08)',
    ctrlActive: 'rgba(0, 0, 0, 0.115)',
    tabHover: 'rgba(255, 255, 255, 0.48)',
    tabText: 'rgba(0, 0, 0, 0.72)',
    tabX: 'rgba(0, 0, 0, 0.54)',
    tabXOn: 'rgba(0, 0, 0, 0.68)',
    tabSep: 'rgba(0, 0, 0, 0.18)',
    barLine: 'rgba(0, 0, 0, 0.1)',
    line: 'rgba(0, 0, 0, 0.08)',
    accent: '#007aff',
    danger: '#d70015',
    rec: '#ff3b30',
    id: ['#3478F6', '#30B0A6', '#4DAF55', '#E5A023', '#E8604C', '#D9598E', '#8E63D6', '#5590BE'],
    panelEdge: 'rgba(0, 0, 0, 0.14)',
    panelInner: 'rgba(255, 255, 255, 0.55)',
    panelShadow: '0 8px 8px rgba(0, 0, 0, 0.06), 0 14px 14px rgba(0, 0, 0, 0.10)',
    panelShadowFloat: '0 2px 8px rgba(0, 0, 0, 0.06), 0 10px 26px rgba(0, 0, 0, 0.10)',
    popShadow:
      '0 0 0 0.5px rgba(0, 0, 0, 0.16), 0 10px 30px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.08)',
    winEdge: 'rgba(0, 0, 0, 0.22)',
    winInner: 'rgba(255, 255, 255, 0.5)'
  },
  dark: {
    win: 'rgba(36, 36, 40, 0.76)',
    bar: '#36363a',
    content: '#1e1e1e',
    sheet: '#2b2b2d',
    sheetField: '#1b1b1d',
    sheetMaterial: 'rgba(40, 40, 42, 0.94)',
    sheetPill: 'rgba(255, 255, 255, 0.12)',
    sheetCtl: 'rgba(255, 255, 255, 0.11)',
    sheetOn: 'rgba(255, 255, 255, 0.18)',
    sheetPop: 'rgba(255, 255, 255, 0.07)',
    omHover: 'rgba(255, 255, 255, 0.08)',
    omActive: 'rgba(255, 255, 255, 0.20)',
    label: 'rgba(255, 255, 255, 0.86)',
    label2: 'rgba(255, 255, 255, 0.55)',
    label3: 'rgba(255, 255, 255, 0.26)',
    label4: 'rgba(255, 255, 255, 0.14)',
    sel: 'rgba(255, 255, 255, 0.10)',
    rowHover: 'rgba(255, 255, 255, 0.055)',
    hover: 'rgba(255, 255, 255, 0.07)',
    pressed: 'rgba(255, 255, 255, 0.12)',
    field: 'rgba(255, 255, 255, 0.08)',
    fieldHover: 'rgba(255, 255, 255, 0.12)',
    ctrl: 'rgba(255, 255, 255, 0.08)',
    ctrlHover: 'rgba(255, 255, 255, 0.12)',
    ctrlActive: 'rgba(255, 255, 255, 0.20)',
    tabHover: 'rgba(255, 255, 255, 0.095)',
    tabText: 'rgba(255, 255, 255, 0.78)',
    tabX: 'rgba(255, 255, 255, 0.64)',
    tabXOn: 'rgba(255, 255, 255, 0.82)',
    tabSep: 'rgba(255, 255, 255, 0.17)',
    barLine: 'rgba(0, 0, 0, 0.55)',
    line: 'rgba(255, 255, 255, 0.09)',
    accent: '#0a84ff',
    danger: '#ff6961',
    rec: '#ff453a',
    id: ['#5A95F8', '#4FC7BC', '#6BC66F', '#F0B444', '#F07A66', '#E879A6', '#A882EA', '#74A8D4'],
    panelEdge: 'rgba(0, 0, 0, 0.65)',
    panelInner: 'rgba(255, 255, 255, 0.11)',
    panelShadow: '0 8px 8px rgba(0, 0, 0, 0.34), 0 14px 14px rgba(0, 0, 0, 0.28)',
    panelShadowFloat: '0 2px 10px rgba(0, 0, 0, 0.34), 0 10px 28px rgba(0, 0, 0, 0.28)',
    popShadow:
      '0 0 0 0.5px rgba(0, 0, 0, 0.16), 0 10px 30px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.08)',
    winEdge: 'rgba(0, 0, 0, 0.7)',
    winInner: 'rgba(255, 255, 255, 0.16)'
  }
}

/**
 * 主题 token → CSS 变量映射（renderer 注入链逐条 setProperty 的唯一依据）。
 * 未收录的变量为全局常量、不随亮暗注入：--on-accent（强调色上的文字，恒白）、
 * --idle、--mask、--danger-veil、--scrollbar-thumb/-hover、--tab-insert、
 * 扩展面板冻结值族与 color-scheme（见 app.css）。
 */
export function themeCssVariables(resolved: 'light' | 'dark'): Record<string, string> {
  const t = THEME_TOKENS[resolved]
  return {
    '--win': t.win,
    '--bar': t.bar,
    '--content': t.content,
    '--sheet': t.sheet,
    '--sheet-field': t.sheetField,
    '--sheet-material': t.sheetMaterial,
    '--sheet-pill': t.sheetPill,
    '--sheet-ctl': t.sheetCtl,
    '--sheet-on': t.sheetOn,
    '--sheet-pop': t.sheetPop,
    '--om-hover': t.omHover,
    '--om-active': t.omActive,
    '--label': t.label,
    '--label-2': t.label2,
    '--label-3': t.label3,
    '--label-4': t.label4,
    '--sel': t.sel,
    '--row-hover': t.rowHover,
    '--hover': t.hover,
    '--pressed': t.pressed,
    '--field': t.field,
    '--field-hover': t.fieldHover,
    '--ctrl': t.ctrl,
    '--ctrl-hover': t.ctrlHover,
    '--ctrl-active': t.ctrlActive,
    '--tab-hover': t.tabHover,
    '--tab-text': t.tabText,
    '--tab-x': t.tabX,
    '--tab-x-on': t.tabXOn,
    '--tab-sep': t.tabSep,
    '--bar-line': t.barLine,
    '--line': t.line,
    '--accent': t.accent,
    '--danger': t.danger,
    '--rec': t.rec,
    '--id-0': t.id[0],
    '--id-1': t.id[1],
    '--id-2': t.id[2],
    '--id-3': t.id[3],
    '--id-4': t.id[4],
    '--id-5': t.id[5],
    '--id-6': t.id[6],
    '--id-7': t.id[7],
    '--panel-edge': t.panelEdge,
    '--panel-inner': t.panelInner,
    '--panel-shadow': t.panelShadow,
    '--panel-shadow-float': t.panelShadowFloat,
    '--pop-shadow': t.popShadow,
    '--win-edge': t.winEdge,
    '--win-inner': t.winInner
  }
}

/** macOS 窗口材质色（vibrancy 之上的半透明染色 = --win 同源同值） */
export function themeWindowMaterial(resolved: 'light' | 'dark'): string {
  return THEME_TOKENS[resolved].win
}

/** Windows/Linux 实色窗底：--win 的 RGB 去透明度（浅 #E4E7ED / 深 #242428） */
export function themeSolidShell(resolved: 'light' | 'dark'): string {
  const win = THEME_TOKENS[resolved].win
  const match = win.match(/rgba?\(([^)]+)\)/)
  if (!match) return win
  const [r, g, b] = match[1].split(',').map((part) => part.trim())
  return `rgb(${r}, ${g}, ${b})`
}

export function chromeOverlaySymbol(resolved: 'light' | 'dark'): string {
  return resolved === 'dark' ? '#e8eaed' : '#3c4043'
}
