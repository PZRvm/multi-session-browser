// 右侧浏览器区命名空间（源语言 zh-CN）：Tab 条/工具栏/页内查找栏/地址栏建议面板/
// 浏览器框架空态。阶段六步骤 4 簇 B 填充（快捷键动作无 UI 可见描述，不入本域）
export const browser = {
  devtools: {
    windowTitle: '开发者工具 - {url}',
    failed: '开发者工具布局初始化失败，请关闭后重试'
  },
  /** Tab 条（TabStrip）：Tab 列表 aria 与新建/关闭钮 */
  tabs: {
    /** Tab 栏（role=tablist）的 aria-label */
    listAria: '浏览器标签页',
    /** 新建标签页按钮 aria-label */
    newTab: '新建标签页',
    /** Tab 关闭钮 aria-label，{title} 为 Tab 标题（空标题兜底 common.blankTabTitle） */
    closeWith: '关闭标签页：{title}',
    /** tab 右键原生菜单（2026-12-14 交互调整）：主进程 Menu.popup 组装的菜单项文案 */
    menu: {
      close: '关闭当前标签页',
      closeAll: '关闭所有标签页',
      closeRight: '关闭右侧标签页'
    }
  },
  /** 工具栏（Toolbar）：导航四键 + 地址栏 + 截图/录屏钮 + DevTools 开关 */
  toolbar: {
    searchWith: '搜索 {engine}',
    engines: {
      baidu: '百度',
      bing: '必应',
      google: 'Google',
      duckduckgo: 'DuckDuckGo',
      brave: 'Brave Search',
      ecosia: 'Ecosia',
      yahoo: 'Yahoo',
      sogou: '搜狗',
      so360: '360 搜索'
    },
    mergeToMain: '合并回主窗口',
    mergeFailed: '未能合并窗口，请重试',
    back: '后退',
    forward: '前进',
    reload: '刷新',
    stop: '停止加载',
    // home（主页钮文案）已随工具栏主页按钮 2026-10-30 退役删除
    /** 地址栏 placeholder */
    addressPlaceholder: '输入网址或搜索',
    addressSearchLabel: '输入网址或使用 Google 搜索',
    /** 导航失败行内提示（地址栏 title，边框短暂转红） */
    addressInvalid: '无效的网址',
    /** 截图钮 aria-label 与悬停 Tooltip 文案（同一词，快捷键提示待自定义键位落地后并入） */
    screenshot: '截图',
    /** 录屏钮 aria-label 与悬停 Tooltip 文案（同一词） */
    record: '录屏',
    /** DevTools 开关的可见文案与 aria-label（同一词） */
    devtools: '开发者工具',
    extensions: '扩展程序',
    /** DevTools 未开启时的开关 title */
    devtoolsOpenTitle: '打开开发者工具（F12）',
    /** DevTools 已开启时的开关 title */
    devtoolsCloseTitle: '关闭开发者工具（Esc）'
  },
  /** 快速截图反馈条（浏览器区 inline 非浮层，快速截图专项） */
  capture: {
    /** 截图成功反馈（已复制到剪贴板） */
    copied: '已复制到剪贴板',
    /** 反馈条「下载」次动作钮（最近一次截图落盘下载目录） */
    download: '下载',
    /** 反馈条关闭钮 aria-label 与 title（同一词，点击即收起反馈条） */
    close: '关闭',
    /** 下载成功反馈（{path} 为落盘绝对路径） */
    saved: '已保存：{path}',
    /** store 层兜底失败文案（主进程已本地化的具体错误优先） */
    failed: '截图失败，请重试',
    /** 反馈条「编辑」入口钮（最右端，打开截图编辑子窗） */
    edit: '编辑'
  },
  capturePlugin: {
    blankPageFailed: '空白标签页没有可用的截图画面。打开网页后再试。',
    title: '截图结果',
    copyFailed: '截图已捕获，但未能复制到剪贴板',
    copyUnavailable: '当前版本不支持后台复制图片',
    copiedNoActions: '已复制到剪贴板，截图无法载入',
    expired: '截图不存在或已过期',
    downloading: '正在下载…',
    downloaded: '图片已下载',
    downloadFailed: '下载失败，请重试',
    openingEditor: '正在打开编辑器…',
    editorTitle: '截图编辑器'
  },
  /** 截图编辑子窗（独立窗，微信式标注六工具 + 复制/下载产出） */
  captureEditor: {
    loadFailed: '截图编辑器加载失败，请重试',
    /** 取图期间空态文案 */
    loading: '正在载入截图…',
    /** 工具 aria-label 与 title（同一词；brush 画笔为反馈轮一新增） */
    tools: {
      rectangle: '矩形',
      ellipse: '椭圆',
      arrow: '箭头',
      brush: '画笔',
      mosaic: '马赛克',
      text: '文字',
      crop: '裁剪'
    },
    /** 马赛克双模式切换钮 aria-label（反馈轮一：画笔涂抹/选区框选） */
    mosaicBrush: '画笔模式',
    mosaicRect: '选区模式',
    /** 粗细三档名（马赛克激活时语义为块径档，aria 用） */
    strokeThin: '细',
    strokeMedium: '中',
    strokeThick: '粗',
    /** 文本字号档选择器 aria-label */
    fontSize: '字号',
    fontLarge: '大',
    fontMedium: '中',
    fontSmall: '小',
    /** 撤销/重做 */
    undo: '撤销',
    redo: '重做',
    /** 窗内产出钮 aria-label 与 title（同一词） */
    copy: '复制到剪贴板',
    download: '下载',
    /** 复制成功窗内 inline 反馈 */
    copied: '已复制',
    /** 下载成功窗内 inline 反馈（{file} 为落盘文件名） */
    saved: '已保存：{file}',
    /** 兜底失败文案（主进程已本地化的具体错误优先） */
    failed: '编辑失败，请重试',
    /** 裁剪选区确认/取消钮 */
    cropConfirm: '确认',
    cropCancel: '取消',
    /** 工具条容器（role=toolbar）aria-label（步骤 5/6 增补） */
    toolbarAria: '截图工具',
    /** 档位选择组（role=group）aria-label：粗细/块径语义随工具切换（步骤 5/6 增补） */
    weightAria: '粗细',
    /** 色板组（role=group）aria-label（步骤 5/6 增补） */
    paletteAria: '颜色',
    /** 色板六色 aria-label（微信系六色，与 editorConstants COLOR_PALETTE 同序；步骤 5/6 增补） */
    colors: {
      red: '红色',
      orange: '橙黄色',
      green: '绿色',
      blue: '蓝色',
      white: '白色',
      black: '黑色'
    }
  },
  /** 页内查找栏（FindBar） */
  find: {
    /** 查找输入框 placeholder 与 aria-label（同一词） */
    placeholder: '在网页中查找',
    /** 关闭钮 aria-label */
    close: '关闭查找栏',
    /** 关闭钮 title（带快捷键提示） */
    closeTitle: '关闭查找栏（Esc）',
    /** 上一处钮 title（带快捷键提示） */
    prevTitle: '上一处（Shift+Enter）',
    /** 下一处钮 title（带快捷键提示） */
    nextTitle: '下一处（Enter）'
  },
  /** 地址栏历史建议面板（OmniboxSuggestPanel：主窗内嵌与建议子窗两渲染端共用） */
  omniboxSuggest: {
    /** 建议面板（role=listbox）的 aria-label */
    listAria: '历史记录建议'
  },
  /** 浏览器框架（BrowserFrame 零会话空态；独立窗无空态不消费） */
  frame: {
    /** 空态标题与 role=status 的 aria-label（同一词） */
    noSession: '尚无会话',
    /** 空态引导文案 */
    noSessionHint: '在左侧新建或选择会话，开始隔离浏览'
  },
  /** 页面加载失败错误卡（manager 注入 view 的自绘错误页，2026-10-20 交互修复专项） */
  pageError: {
    /** 兜底标题：错误码未映射到可读原因时显示（原码恒在技术细节行并列展示） */
    title: '无法访问此网站',
    /** 重新加载钮（重试失败的原导航） */
    retry: '重新加载',
    /** 错误码 → 可读原因（映射单源 shared/browser.ts pageErrorReasonKey） */
    reasons: {
      dns: '找不到该网站的服务器地址',
      refused: '网站拒绝了连接请求',
      timeout: '网站响应超时',
      reset: '连接被中途重置',
      offline: '当前没有网络连接',
      proxy: '无法连接到代理服务器',
      cert: '网站的安全证书存在问题',
      empty: '网站返回了空响应',
      fileNotFound: '本地文件不存在或无法读取'
    }
  },
  /** 主窗 shell 分隔条（App.tsx，左栏与浏览器区之间） */
  divider: {
    /** role=separator 的 aria-label */
    adjustWidth: '调整面板宽度'
  },
  /** 会话内分栏（SplitView，2026-12-11 分栏专项；B3 仅分界线可及名） */
  split: {
    /** 分界线（role=separator）aria-label（拖动调整比例） */
    resizerAria: '调整分栏比例',
    /** 分栏按钮 aria-label（B7，各窗格标签栏行内新建钮右侧恒渲染——单窗格即入口） */
    splitButtonAria: '分栏布局'
  },
  /** 分栏布局选择器子窗（B7 原生子窗承载；选项一行网格；2026-12-12 规则收窄：按发起窗格可拆方向列选项，无当前勾选态，三栏预设已移除） */
  splitPicker: {
    /** 面板标题（role=dialog 的 aria-label 与标题行可见文案，同一词） */
    title: '分栏布局',
    /** 预设选项文案（单窗格可拆时的三预设；单屏预设已随规则收窄移除） */
    twoColumns: '左右',
    twoRows: '上下',
    quad: '四宫格',
    /** 方向选项文案（已分栏窗格按可拆方向列单项；horizontal = 左右分栏） */
    splitHorizontal: '左右分栏',
    /** 方向选项文案（已分栏窗格按可拆方向列单项；vertical = 上下分栏） */
    splitVertical: '上下分栏'
  },

  extpanel: {
    aria: '扩展程序面板',
    title: '扩展程序',
    empty: '还没有安装任何插件，到设置的插件页安装',
    noAction: '该插件没有弹窗界面',
    manage: '管理插件'
  }
}
