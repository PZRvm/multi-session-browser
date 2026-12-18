import { CloseOutlined } from '@ant-design/icons'
import { useEffect, useRef, useState } from 'react'
import { Glyph, ICON_PATHS } from '../icons'
import type { FindBarDataPayload } from '../../../../shared/findBarWindow'
import { FIND_BAR_SHADOW_MARGIN } from '../../../../shared/findBarWindow'
import { useT } from '../../i18n'

// 页内查找悬浮卡子窗渲染端（真悬浮专项 2026-12-14；同日 Chrome 直出改版）：
// 原生子窗承载 Chrome find-in-page 形态——圆角矩形卡（--content 面 + 深投影，
// 高 44 与 shared FIND_BAR_CARD_HEIGHT 同源对账），浮于焦点窗格网页右上角。
// 布局 Chrome 直出：无边框输入 | 计数 n/m | 分隔线 | 上一处/下一处（fwd 箭头
// CSS 旋转 ±90°，线性集无独立上下箭头）| 关闭。查找状态机唯一在宿主 shell：
// query/计数来自 onData 推送（受控），输入/动作经 reportInput/reportAction 上报。
// data 订阅在模块求值期同步挂接（captureFeedbackData 同款教训：主进程 dom-ready
// flush 早于懒 chunk 求值，订阅留组件内首推必丢）
let latest: FindBarDataPayload = { query: '', ordinal: 0, matches: 0, resolved: false }
const listeners = new Set<(d: FindBarDataPayload) => void>()
window.api.findBar.onData((d) => {
  latest = d
  listeners.forEach((l) => l(d))
})

function FindBarWindow(): React.JSX.Element {
  const [data, setData] = useState<FindBarDataPayload>(latest)
  const inputRef = useRef<HTMLInputElement>(null)
  const t = useT()

  // 阴影环带鼠标穿通（issue 2026-12-14 环带吞点击修复，扩展面板同款）：子窗矩形 =
  // 卡片外扩 24px 阴影环带，环带透明但会吞网页点击——指针落在环带内即切换穿通态，
  // 回到卡片实域切回接收（forward:true 让穿通态下 mousemove 仍达本页）
  const passthroughRef = useRef(false)
  useEffect(() => {
    const M = FIND_BAR_SHADOW_MARGIN
    const onMouseMove = (e: MouseEvent): void => {
      const inMargin =
        e.clientX < M ||
        e.clientX > window.innerWidth - M ||
        e.clientY < M ||
        e.clientY > window.innerHeight - M
      if (inMargin !== passthroughRef.current) {
        passthroughRef.current = inMargin
        void window.api.findBar.setMousePassthrough(inMargin).catch(() => {})
      }
    }
    window.addEventListener('mousemove', onMouseMove)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      if (passthroughRef.current) {
        passthroughRef.current = false
        void window.api.findBar.setMousePassthrough(false).catch(() => {})
      }
    }
  }, [])

  useEffect(() => {
    const l = (d: FindBarDataPayload): void => setData(d)
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  }, [])

  // 输入非受控回写：外部 query 仅在输入框未聚焦且值不同时落 DOM（重开恢复上次
  // 关键词场景）；聚焦中不回写——不与输入法组合态/光标位置打架（IME 安全）
  useEffect(() => {
    const input = inputRef.current
    if (!input || document.activeElement === input || input.value === data.query) return
    input.value = data.query
  }, [data])

  // 子窗夺焦（show 开卡/重开复用窗）即聚焦并全选输入框（Chrome 同款——直接输入
  // 即替换重搜；复用窗不重挂组件，靠 webContents focus 事件驱动）
  useEffect(() => {
    const onFocus = (): void => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
    window.addEventListener('focus', onFocus)
    // 首次显窗可能早于组件挂载，此时补上输入框聚焦。
    if (document.hasFocus()) onFocus()
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  // 首个回执前不计红（输入期留白，结果确认后才显 n/m 与 0/0 红显）——原停靠条 L6 同款
  const noMatch = data.resolved && data.query.length > 0 && data.matches === 0

  return (
    <div className="findbar-card">
      <input
        ref={inputRef}
        className="findbar-input"
        type="text"
        placeholder={t('browser.find.placeholder')}
        aria-label={t('browser.find.placeholder')}
        autoComplete="off"
        spellCheck={false}
        // 非受控输入（IME 安全）：本地即时保留，上报异步回传 shell；清空后外部
        // query='' 不回写聚焦中的输入框，焦点不丢（findStop refocus=false 配套）
        defaultValue={latest.query}
        onInput={(e) =>
          void window.api.findBar.reportInput({ text: e.currentTarget.value.slice(0, 256) })
        }
        onKeyDown={(e) => {
          // 输入法组合态的按键属于候选操作（shell 停靠条同款守卫）
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Enter') {
            e.preventDefault()
            void window.api.findBar.reportAction({ kind: e.shiftKey ? 'prev' : 'next' })
          } else if (e.key === 'Escape') {
            e.preventDefault()
            void window.api.findBar.reportAction({ kind: 'close' })
          }
        }}
      />
      <span className={noMatch ? 'findbar-count is-missing' : 'findbar-count'} aria-live="polite">
        {data.query.length > 0 && data.resolved ? `${data.ordinal}/${data.matches}` : ''}
      </span>
      <span className="findbar-divider" aria-hidden="true" />
      <button
        type="button"
        className="findbar-btn"
        title={t('browser.find.prevTitle')}
        aria-label={t('browser.find.prevTitle')}
        onClick={() => void window.api.findBar.reportAction({ kind: 'prev' })}
      >
        <Glyph paths={ICON_PATHS.fwd} strokeWidth={2} className="findbar-chev findbar-chev-up" />
      </button>
      <button
        type="button"
        className="findbar-btn"
        title={t('browser.find.nextTitle')}
        aria-label={t('browser.find.nextTitle')}
        onClick={() => void window.api.findBar.reportAction({ kind: 'next' })}
      >
        <Glyph paths={ICON_PATHS.fwd} strokeWidth={2} className="findbar-chev findbar-chev-down" />
      </button>
      <button
        type="button"
        className="findbar-btn"
        title={t('browser.find.closeTitle')}
        aria-label={t('browser.find.close')}
        onClick={() => void window.api.findBar.reportAction({ kind: 'close' })}
      >
        <CloseOutlined />
      </button>
    </div>
  )
}

export default FindBarWindow
