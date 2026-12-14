import { useCallback, useEffect, useRef, useState } from 'react'
import { ConfigProvider, theme } from 'antd'
import {
  ApiOutlined,
  GlobalOutlined,
  InfoCircleOutlined,
  OrderedListOutlined,
  SettingOutlined,
  WarningOutlined
} from '@ant-design/icons'
import { useAppearanceStore } from '../stores/appearance'
import { useI18nStore } from '../stores/i18n'
import { useSettingsStore } from '../stores/settings'
import { ANTD_LOCALES, useT } from '../i18n'
import { applyThemeTokens } from '../theme'
import type { DictKey } from '../../../shared/i18n'
import { PaneGeneral } from './settings/PaneGeneral'
import { PaneExtensions } from './settings/PaneExtensions'
import { PaneBrowsing } from './settings/PaneBrowsing'
import { PaneShortcuts } from './settings/PaneShortcuts'
import { PaneAbout } from './settings/PaneAbout'

// 设置窗侧栏双栏全量骨架（侧栏双栏重构定稿，契约见 DESIGN.md「设置窗口」条目）：
// 本组件是导航壳——侧栏五分类 + 版面切换 + 恢复出厂动作编排（2026-10-31 原生化：
// 主进程原生警告框确认 → settings:factory-reset 执行，渲染层两步弹层退役；
// 2026-12-14 用户裁决入口去页面化：危险区版面退役，侧栏左下角「恢复出厂」从导航
// 分类改动作钮，点击直接弹确认框——位置与形态不变，行为从「切页」变「弹框」）；五版面
// 内容在 ./settings/ 各版面组件（纯 UI 零功能，控件一律受控只读或纯本地瞬态，不写
// settings.json、不接真实版本号、不执行任何清理）。主题：壳体板面 token 经 CSS
// 媒体查询随 nativeTheme 翻转；antd 组件包 ConfigProvider（algorithm 随 appearance
// 只读镜像的 resolvedTheme，组件 token 走 CSS 变量融入板面）。窗口标题「设置」
// 由主进程管理。
//
// 主题色行已随阶段五入窗（PaneGeneral 色板行，形态契约见 DESIGN「设置窗口」条目）。

// 五分类导航词汇（侧栏双栏契约）：快捷键分类取列表语义图标（图标库无键盘图标，
// 库存认见开发计划）。恢复出厂曾是第六分类（danger 沉底版面），2026-12-14 去页面化
// 后只剩动作钮（见侧栏底部，形态沿用危险变体行样式）。分类名归 settings.categories
// 字典键（随界面语言取词），图标常量留模块级
type SettingsPaneId = 'general' | 'extensions' | 'browsing' | 'shortcuts' | 'about'

const SETTINGS_CATEGORIES: ReadonlyArray<{
  id: SettingsPaneId
  labelKey: DictKey
  icon: React.ReactNode
}> = [
  { id: 'general', labelKey: 'settings.categories.general', icon: <SettingOutlined /> },
  { id: 'extensions', labelKey: 'settings.categories.extensions', icon: <ApiOutlined /> },
  { id: 'browsing', labelKey: 'settings.categories.browsing', icon: <GlobalOutlined /> },
  { id: 'shortcuts', labelKey: 'settings.categories.shortcuts', icon: <OrderedListOutlined /> },
  { id: 'about', labelKey: 'settings.categories.about', icon: <InfoCircleOutlined /> }
]

// macOS 窗体 chrome（2026-09-20 二次裁决：原生标题条已去、窗口关闭用系统原生红灯
// ——自绘红点废弃，主进程 darwin 建窗才携带该 query）：renderer 不经 navigator 推
// 断平台（get-app-info platform 单源纪律），窗口形态单源 = 建窗 query——非 darwin
// 无此 query，零渲染差异。query 门控 darwin 形态 = 顶部拖拽带与让位（原生红灯由
// 系统绘制在拖拽带左端，页面只留占位）
const HIDDEN_TITLEBAR_CHROME =
  new URLSearchParams(window.location.search).get('chrome') === 'hidden-titlebar'

export default function SettingsWindow(): React.JSX.Element {
  const resolvedTheme = useAppearanceStore((s) => s.resolvedTheme)
  const appearanceInitialized = useAppearanceStore((s) => s.initialized)
  // 界面语言（阶段六 i18n）：语言镜像按选择器订阅，语言行切换即时翻转 antd 内置文案
  const language = useI18nStore((s) => s.language)
  // 壳层取词（侧栏分类名随语言；版面内文案归各版面组件自取）
  const t = useT()

  // 主题 token 重注：设置窗不经 App 包裹（main.tsx 分支独立渲染），需独立挂接——
  // 首帧与 OS 翻转归 theme.ts bootstrap；以 init 真值回填为门控（审查修复轮中 1，
  // 与 App.tsx 同款），未初始化期间占位初值不得覆盖 bootstrap 的首帧注入
  useEffect(() => {
    if (!appearanceInitialized) return
    applyThemeTokens(resolvedTheme)
  }, [appearanceInitialized, resolvedTheme])

  // 当前版面 id：组件本地瞬态（不落盘不进 IPC），默认「通用」，切换瞬切无动效
  // 初始版面：URL query pane 定位（工具栏面板「管理插件」深链），白名单校验
  const [pane, setPane] = useState<SettingsPaneId>(() => {
    const q = new URLSearchParams(window.location.search).get('pane')
    return SETTINGS_CATEGORIES.some((c) => c.id === q) ? (q as SettingsPaneId) : 'general'
  })
  // 恢复出厂执行链（2026-12-14 入口去页面化）：确认走主进程原生警告框（2026-10-31
  // 用户裁决原生化），执行仍归 settings:factory-reset（阶段七链路不变）；失败反馈
  // 改主进程原生产生框（PRD 4.10「操作结果反馈一律原生」裁决——版面退役后板面内联
  // 红行无承载面，settings:factory-reset handler 失败路径内联弹出），本组件不再持
  // resetError。成功零呈现，各版面默认态经既有 changed 广播自动回显。原生框
  // window-modal 天然防重入，resetInFlight 仅守卫确认后执行窗口期的极速连点
  const resetInFlight = useRef(false)
  const factoryReset = useSettingsStore((s) => s.factoryReset)
  const openConfirm = useCallback(async (): Promise<void> => {
    if (resetInFlight.current) return
    const result = await window.api.dialog.confirmDestructive({ kind: 'factory-reset' })
    if (!result.confirmed) return
    resetInFlight.current = true
    try {
      await factoryReset()
    } finally {
      resetInFlight.current = false
    }
  }, [factoryReset])

  const switchTrackOn = 'color-mix(in srgb, var(--label-2) 80%, var(--ctrl-active))'
  return (
    <ConfigProvider
      locale={ANTD_LOCALES[language]}
      theme={{
        algorithm: resolvedTheme === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm,
        // 基础尺寸和字体对齐 App，设置控件的配色由各组件 token 定义。
        token: {
          borderRadius: 6,
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif'
        },
        components: {
          Switch: {
            trackMinWidth: 36,
            handleShadow: '0 1px 2px rgba(0, 0, 0, 0.22)',
            colorTextQuaternary: 'var(--label-3)',
            colorTextTertiary: 'color-mix(in srgb, var(--label-3) 80%, var(--label-2))',
            colorPrimary: switchTrackOn,
            colorPrimaryHover: switchTrackOn,
            colorPrimaryBorder: 'var(--label-2)'
          },
          Segmented: {
            trackBg: 'var(--ctrl)',
            itemColor: 'var(--label-2)',
            itemHoverColor: 'var(--label)',
            itemHoverBg: 'var(--hover)',
            itemSelectedBg: 'var(--sheet-field)',
            itemSelectedColor: 'var(--label)',
            borderRadius: 4
          },
          // 语言行受控下拉（阶段六 i18n，DESIGN「设置窗口」语言段定稿）：Select 板面化
          // 组件 token——几何（26px 高 / 4px 圆角 / 13px 字）与描边色态全部走信息板语义
          // token（antd 6 outlined 变体的 border/hover/active/outline 直通消费，零硬编码
          // 色值）；描边 hover/激活转次墨、激活 outline 透明（压掉 antd 聚焦蓝描边与
          // 光晕——蓝不进板面）；触发器透明底融入板面（.settings-input 同惯例）、选项
          // 选中底透明（对勾即选中，色样同语言）、悬停走板面蒙版。其余细节（定宽、
          // 触发器字重、下箭头、弹层描边）在 app.css 的 .settings-language-select /
          // .settings-language-dropdown 类内实现
          Select: {
            controlHeight: 26,
            borderRadius: 4,
            fontSize: 13,
            colorText: 'var(--label)',
            colorBorder: 'var(--line)',
            hoverBorderColor: 'var(--label-2)',
            activeBorderColor: 'var(--label-2)',
            activeOutlineColor: 'transparent',
            selectorBg: 'transparent',
            optionSelectedBg: 'transparent',
            optionActiveBg: 'var(--hover)'
          }
        }
      }}
    >
      <div
        className={
          HIDDEN_TITLEBAR_CHROME
            ? 'settings-window settings-window-chrome-custom'
            : 'settings-window'
        }
        data-role="settings"
      >
        {HIDDEN_TITLEBAR_CHROME && (
          <>
            {/* 顶部拖拽带：原生标题条移除后窗口拖动由其承担（纯饰品，aria-hidden） */}
            <div className="settings-drag-strip" aria-hidden="true" />
            {/* 原生红灯由系统绘制在拖拽带左端（trafficLightPosition 定位），页面零元素 */}
          </>
        )}
        {/* 侧栏：分类导航（nav 语义，选中经 aria-current 驱动——视觉态与无障碍态单源）
            + 底部恢复出厂动作钮（动作语义不进导航）。外层容器 = .settings-sidebar，
            分类行与动作钮是它的直接 flex 子项 */}
        <div className="settings-sidebar">
          <nav aria-label={t('settings.sidebar.navLabel')}>
            {SETTINGS_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className="settings-side-cat"
                aria-current={pane === cat.id ? 'page' : undefined}
                onClick={() => setPane(cat.id)}
              >
                <span className="settings-side-cat-icon" aria-hidden="true">
                  {cat.icon}
                </span>
                <span>{t(cat.labelKey)}</span>
              </button>
            ))}
          </nav>
          {/* 恢复出厂动作钮：位置原 danger 分类沉底处，点击直接弹原生确认框（去页面化，
              2026-12-14 用户裁决） */}
          <button
            type="button"
            className="settings-side-cat settings-side-cat-danger settings-side-action"
            onClick={() => void openConfirm()}
          >
            <span className="settings-side-cat-icon" aria-hidden="true">
              <WarningOutlined />
            </span>
            <span>{t('settings.dangerZone.action')}</span>
          </button>
        </div>
        {/* 详情区：滚动职责独占（侧栏不滚动），版面切换瞬切无动效 */}
        <div className="settings-detail">
          {pane === 'general' && <PaneGeneral />}
          {pane === 'extensions' && <PaneExtensions />}
          {pane === 'browsing' && <PaneBrowsing />}
          {pane === 'shortcuts' && <PaneShortcuts />}
          {pane === 'about' && <PaneAbout />}
        </div>
      </div>
    </ConfigProvider>
  )
}
