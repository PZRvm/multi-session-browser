/** 悬停气泡 span 槽（审查 20261030162931 低-4 收敛）：hover/focus 四件套接线单点
 *  维护，各钮只声明文案/键帽/场景 kind；span 为 flex 项紧包按钮（rect 与按钮等值），
 *  disabled 钮不派发鼠标事件且不可聚焦，槽承接 hover；React 焦点事件按 focusin/
 *  focusout 冒泡，内层 button 聚焦即达 span（承载与编排说明见组件内 showToolsPop 注释） */
export default function TooltipSlot({
  label,
  keyText = null,
  title,
  kind,
  onEnter,
  onLeave,
  children
}: {
  label: string
  keyText?: string | null
  title?: string
  kind?: 'pause-toggle' | 'reload-toggle'
  onEnter?: (
    anchor: HTMLElement,
    label: string,
    keyText: string | null,
    kind?: 'pause-toggle' | 'reload-toggle'
  ) => void
  onLeave?: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <span
      title={title}
      onMouseEnter={(e) => onEnter?.(e.currentTarget, label, keyText, kind)}
      onMouseLeave={onLeave}
      onFocus={(e) => onEnter?.(e.currentTarget, label, keyText, kind)}
      onBlur={onLeave}
    >
      {children}
    </span>
  )
}
