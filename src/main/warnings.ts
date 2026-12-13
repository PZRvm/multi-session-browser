// 主进程 warning 通道接管（2026-09-20 拦截导航失败报错专项）：Electron C++ 层
//（WebContents::DidFinishNavigation）对任何主 frame 失败导航——含本应用 loadURL 与
// 页内链接点击两条路径——都会在派发 did-fail-load 之前无条件 EmitWarning
//（「Failed to load URL: …」，ERR_ABORTED 被其跳过），该警告经 Node process.emitWarning
// 通道以 type='electron' 进入 'warning' 事件，而默认 stderr 打印器是 bootstrap 预挂的
// 'warning' 监听器、与用户监听器并存（2026-09-20 最小实验实证：挂监听后双份打印），
// 故应用层不存在单点静默 API。唯一拦截面 = 接管整个通道：摘除预挂打印器，按需吞掉
// 导航失败类，其余警告以近似默认格式补打。失效模式：Electron 未来若绕过 warning
// 通道直写 stderr，过滤失效退回原噪音，无功能损害。
//
// 被吞的警告不丢信息：失败加载的日志面在 browser/manager.ts 挂的 did-fail-load 单点
//（主 frame 且非 ERR_ABORTED 才记，覆盖 loadURL 与页内链点击两条路径），本模块只负责
// 消噪不承担记录。

const NAV_FAILURE_PREFIX = 'Failed to load URL:'

// 扩展加载告警（2026-12-13 用户报告刷屏）：Electron 扩展加载器对 manifest 里本构建
// 未收录的权限逐条发 ExtensionLoadWarning（如 downloads/tabCapture——API 本身有实现
// 且不因权限未授予而失效，实测录屏/截图正常落盘），经 warning 通道进本过滤器后原样
// 补打成多行。未知权限按未授予处理、不阻断加载，属已知无害类：折叠为单行紧凑日志，
// 信号保留。含其他类型子告警（manifest 结构等）不折叠，保持完整原文。
const EXTENSION_LOAD_PREFIX = 'Warnings loading extension at '

export function installWarningChannelFilter(): void {
  process.removeAllListeners('warning')
  process.on('warning', (warning) => {
    if (warning.name === 'electron' && warning.message.startsWith(NAV_FAILURE_PREFIX)) return
    if (warning.name === 'ExtensionLoadWarning') {
      const compact = compactExtensionLoadWarning(warning.message)
      if (compact !== null) {
        console.error(compact)
        return
      }
    }
    // 其余警告保持可见：近 Node 默认格式单行（堆栈提示行对诊断无增量，不补）
    console.error(`(node:${process.pid}) ${warning.name}: ${warning.message}`)
  })
}

/** 全部子告警都是「Permission 'x' is unknown」时折叠为单行；否则返回 null 保持原文。 */
function compactExtensionLoadWarning(message: string): string | null {
  if (!message.startsWith(EXTENSION_LOAD_PREFIX)) return null
  const nl = message.indexOf('\n')
  const firstLine = nl === -1 ? message : message.slice(0, nl)
  const segments = firstLine
    .slice(EXTENSION_LOAD_PREFIX.length)
    .replace(/:$/, '') // 头行路径自带尾冒号（"…at <path>:"），摘掉避免输出双冒号
    .split('/')
    .filter(Boolean)
  const base =
    segments.length >= 2 && segments[segments.length - 2].endsWith('.partitions')
      ? `${segments[segments.length - 2]}/${segments[segments.length - 1]}`
      : (segments[segments.length - 1] ?? firstLine)
  const permissions: string[] = []
  for (const line of message.split('\n').slice(1)) {
    if (!line.trim()) continue // 末尾换行产生的空段不参与判定
    const match = /^\s*Permission '(.+)' is unknown\.$/.exec(line)
    if (!match) return null
    permissions.push(match[1])
  }
  if (permissions.length === 0) return null
  return `[extensions] 未知权限已忽略（不阻断加载）: ${base}: ${permissions.join(', ')}`
}
