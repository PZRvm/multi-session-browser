import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useT } from '../../i18n'
import { Glyph, ICON_PATHS } from '../icons'
import {
  EXTENSIONS_PANEL_SHADOW_MARGIN,
  EXTENSIONS_PANEL_WIDTH
} from '../../../../shared/extensionsPanel'
import { getLatestExtensionsPanelData, subscribeExtensionsPanelData } from './extensionsPanelData'

// 扩展面板子窗渲染端（原生子窗口化，2026-12-10 图标网格重构）：
// 纯展示零自治——宿主 shell 经 show 命令全量推送面板数据（items + arrowX），
// 本组件渲染顶部尖角、分区标题及 4 列图标瓷砖网格（末格固定 `+` 进入插件管理）。
// 点击图标直接调起对应插件并关闭面板。

export default function ExtensionsPanelWindow(): React.JSX.Element | null {
  const t = useT()
  const data = useSyncExternalStore(subscribeExtensionsPanelData, getLatestExtensionsPanelData)

  // Esc 关闭（面板收键盘——子窗 focusable:true 是 blur 关闭与 Esc 的共同前提）
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        void window.api.extensionsPanel.pick({ kind: 'close' }).catch(() => {})
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  // 阴影环带鼠标穿通（保留顶部尖角上方区域不误穿通）
  const passthroughRef = useRef(false)
  useEffect(() => {
    passthroughRef.current = false
  }, [data])
  useEffect(() => {
    const onMouseMove = (e: MouseEvent): void => {
      const m = EXTENSIONS_PANEL_SHADOW_MARGIN
      const inMargin =
        e.clientX < m ||
        e.clientX > window.innerWidth - m ||
        e.clientY < m - 8 ||
        e.clientY > window.innerHeight - m
      if (inMargin !== passthroughRef.current) {
        passthroughRef.current = inMargin
        void window.api.extensionsPanel.setMousePassthrough(inMargin).catch(() => {})
      }
    }
    window.addEventListener('mousemove', onMouseMove)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      if (passthroughRef.current) {
        passthroughRef.current = false
        void window.api.extensionsPanel.setMousePassthrough(false).catch(() => {})
      }
    }
  }, [])

  if (!data) return null
  const items = data.items
  const arrowX = data.arrowX ?? EXTENSIONS_PANEL_WIDTH / 2

  return (
    <div className="chrome-ext-panel" role="dialog" aria-label={t('browser.extpanel.aria')}>
      <span className="chrome-ext-panel-caret" style={{ left: arrowX }} aria-hidden="true" />
      <div className="chrome-ext-panel-title">{t('browser.extpanel.title')}</div>
      <div className="chrome-ext-panel-grid">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className="chrome-ext-panel-tile"
            disabled={!item.hasAction}
            aria-label={item.name}
            title={item.hasAction ? item.name : `${item.name} — ${t('browser.extpanel.noAction')}`}
            onClick={() => {
              void window.api.extensionsPanel.pick({ kind: 'open', id: item.id }).catch(() => {})
            }}
          >
            {item.icon ? (
              // 图标 28px（2026-12-14 去瓦片底框后放大：裸图标网格里 22px 偏小飘；
              // 与 app.css .chrome-ext-panel-tile img 同值）
              <img src={item.icon} alt="" width="28" height="28" draggable={false} />
            ) : (
              <Glyph paths={ICON_PATHS.puzzle} strokeWidth={1.6} />
            )}
          </button>
        ))}
        <button
          type="button"
          className="chrome-ext-panel-tile chrome-ext-panel-add"
          aria-label={t('browser.extpanel.manage')}
          title={t('browser.extpanel.manage')}
          onClick={() => {
            void window.api.extensionsPanel.pick({ kind: 'manage' }).catch(() => {})
          }}
        >
          <Glyph paths={ICON_PATHS.plus} strokeWidth={1.9} />
        </button>
      </div>
      {items.length === 0 && (
        <p className="chrome-ext-panel-empty">{t('browser.extpanel.empty')}</p>
      )}
    </div>
  )
}
