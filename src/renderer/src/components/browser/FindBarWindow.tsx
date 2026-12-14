import { CloseOutlined } from '@ant-design/icons'
import { useEffect, useRef, useState } from 'react'
import { Glyph, ICON_PATHS } from '../icons'
import type { FindBarDataPayload } from '../../../../shared/findBarWindow'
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

  useEffect(() => {
    const l = (d: FindBarDataPayload): void => setData(d)
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  }, [])

  // 显窗即聚焦并全选（Chrome 同款——直接输入即替换重搜）
  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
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
        value={data.query}
        onChange={(e) =>
          void window.api.findBar.reportInput({ text: e.target.value.slice(0, 256) })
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
