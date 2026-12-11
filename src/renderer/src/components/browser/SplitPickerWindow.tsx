import { useEffect, useRef, useState } from 'react'
import { useT } from '../../i18n'
import { Glyph, ICON_PATHS } from '../icons'
import { SPLIT_PICKER_SHADOW_MARGIN } from '../../../../shared/splitPicker'
import type { SplitPickerDataPayload } from '../../../../shared/splitPicker'
import type { SplitPreset } from '../../../../shared/splitLayout'

// 分栏布局选择器子窗渲染端（分栏 B7，原生子窗承载）：纯展示零自治——宿主 shell 经
// show 命令全量推送当前布局（currentPreset），本组件渲染五项一行网格（原型稿
// .layout-grid/.layout-opt/.layout-ico 同构：单屏/左右/上下/三栏/四宫格）与当前项
// 打勾；点击项 → pick({kind:'pick', preset}) 上报，Esc → pick({kind:'dismiss'})，
// 主进程转发回宿主 shell（applySplitPreset 命令唯一由宿主 shell 发起）。
// 就绪时序（learn 记录的「推送先于订阅」竞态，OmniboxSuggestWindow 同款修复）：data
// 订阅在模块求值期同步建立——先于首帧 paint 与主进程 dom-ready 后的数据冲洗，推送
// 到达早于 React 挂载时暂存 latest，挂载即取初值。主题随 nativeTheme themeSource
// 驱动的 prefers-color-scheme 自动亮暗；满窗定位由 app.css 的 body[data-role] 作用
// 域承担（窗口边界即面板边界，宽高由主进程按契约常量确定性计算）。

let latest: SplitPickerDataPayload | null = null
const listeners = new Set<(payload: SplitPickerDataPayload) => void>()

const unsubscribeData = window.api.splitPicker.onData((payload) => {
  latest = payload
  for (const notify of listeners) notify(payload)
})

// HMR 热更新该模块时退订并清空监听集，防旧模块实例的订阅残留在 ipcRenderer 上
//（OmniboxSuggestWindow 同款先例）
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    unsubscribeData()
    listeners.clear()
  })
}

function subscribe(notify: (payload: SplitPickerDataPayload) => void): () => void {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
  }
}

/** 五项展示序与缩略图标形态（原型稿 openSplitPopover 的 layouts 数组同序同形） */
const PRESET_ITEMS: ReadonlyArray<{
  preset: SplitPreset
  labelKey:
    | 'browser.splitPicker.single'
    | 'browser.splitPicker.twoColumns'
    | 'browser.splitPicker.twoRows'
    | 'browser.splitPicker.three'
    | 'browser.splitPicker.quad'
  iconClass: 'is-single' | 'is-columns' | 'is-rows' | 'is-three' | 'is-quad'
  cellCount: 1 | 2 | 2 | 3 | 4
}> = [
  {
    preset: 'single',
    labelKey: 'browser.splitPicker.single',
    iconClass: 'is-single',
    cellCount: 1
  },
  {
    preset: 'two-columns',
    labelKey: 'browser.splitPicker.twoColumns',
    iconClass: 'is-columns',
    cellCount: 2
  },
  {
    preset: 'two-rows',
    labelKey: 'browser.splitPicker.twoRows',
    iconClass: 'is-rows',
    cellCount: 2
  },
  { preset: 'three', labelKey: 'browser.splitPicker.three', iconClass: 'is-three', cellCount: 3 },
  { preset: 'quad', labelKey: 'browser.splitPicker.quad', iconClass: 'is-quad', cellCount: 4 }
]

export default function SplitPickerWindow(): React.JSX.Element | null {
  const t = useT()
  // 初值取模块级暂存：推送可能早于组件挂载到达（dom-ready 先 flush 再显窗）
  const [data, setData] = useState<SplitPickerDataPayload | null>(latest)

  useEffect(() => subscribe(setData), [])

  // Esc 纯关闭（dismiss 语义，见契约 pick 载荷注释）：子窗 focusable 收键盘，
  // extensionsPanel 的 Esc→pick kind 'close' 同款路径
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        void window.api.splitPicker.pick({ kind: 'dismiss' }).catch(() => {})
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  // 阴影环带鼠标穿通（扩展面板同款）：光标落在环带（纯阴影像素）时整窗
  // setIgnoreMouseEvents(forward)——环带点击穿透回宿主页面（穿透点击使宿主夺焦 →
  // 子窗 blur → 关闭，「点别处关闭」语义闭环）；forward 使忽略态下 mousemove 仍达
  // 本页，光标回到面板实域即切回接收态（主进程复显另有重置兜底）
  const passthroughRef = useRef(false)
  useEffect(() => {
    const onMouseMove = (e: MouseEvent): void => {
      const m = SPLIT_PICKER_SHADOW_MARGIN
      const inMargin =
        e.clientX < m ||
        e.clientX > window.innerWidth - m ||
        e.clientY < m ||
        e.clientY > window.innerHeight - m
      if (inMargin !== passthroughRef.current) {
        passthroughRef.current = inMargin
        void window.api.splitPicker.setMousePassthrough(inMargin).catch(() => {})
      }
    }
    window.addEventListener('mousemove', onMouseMove)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      if (passthroughRef.current) {
        passthroughRef.current = false
        void window.api.splitPicker.setMousePassthrough(false).catch(() => {})
      }
    }
  }, [])

  // 子窗显窗前必有数据推送（dom-ready 先 flush 再显窗），空态仅为防御
  if (!data) return null

  return (
    <div className="split-picker" role="dialog" aria-label={t('browser.splitPicker.title')}>
      <div className="split-picker-title">{t('browser.splitPicker.title')}</div>
      <div className="split-picker-grid">
        {PRESET_ITEMS.map((item) => {
          const current = data.currentPreset === item.preset
          return (
            <button
              key={item.preset}
              type="button"
              className={`split-picker-opt${current ? ' on' : ''}`}
              aria-pressed={current}
              onClick={() => {
                void window.api.splitPicker
                  .pick({ kind: 'pick', preset: item.preset })
                  .catch(() => {})
              }}
            >
              <span className={`split-picker-ico ${item.iconClass}`} aria-hidden="true">
                {Array.from({ length: item.cellCount }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
              <span className="split-picker-label">{t(item.labelKey)}</span>
              {/* 当前项打勾（B7 验证项）：右上角对勾徽标，不挤压缩略图标 */}
              {current && (
                <Glyph paths={ICON_PATHS.check} strokeWidth={2.6} className="split-picker-check" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
