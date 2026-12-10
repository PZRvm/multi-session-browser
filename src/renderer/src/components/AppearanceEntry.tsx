import { ConfigProvider, Dropdown } from 'antd'
import type { MenuProps } from 'antd'
import { useAppearanceStore } from '../stores/appearance'
import { useT } from '../i18n'
import { appearanceIcons, appearanceModeDictKeys } from './appearanceIcons'
import { APPEARANCE_MODES, isAppearanceMode } from '../../../shared/appearance'

// 外观入口（左栏底行右端，2026-12-10 定稿）：单图标钮 + 下拉菜单。三态共用一套图标
// 词汇（跟随系统=显示器、白天=太阳、黑夜=月亮，图标单源 appearanceIcons.tsx，三态名
// 字典键同文件携带）；菜单条目渲染期取词构建（i18n hooks 规则）。原「窄态图标+宽态
// 分段控件」双形态与 390 阈值随定稿退役——底行恒放得下单钮（风险 8 已核算）。
// 菜单/分段选项配色经 ConfigProvider 组件 token 走新 token 语义（trackBg --ctrl 等）

function AppearanceEntry(): React.JSX.Element {
  const t = useT()
  const appearanceMode = useAppearanceStore((s) => s.mode)
  const settingAppearance = useAppearanceStore((s) => s.setting)
  const setAppearanceMode = useAppearanceStore((s) => s.setMode)

  const appearanceMenuItems: MenuProps['items'] = APPEARANCE_MODES.map((mode) => ({
    key: mode,
    icon: appearanceIcons[mode],
    label: t(appearanceModeDictKeys[mode])
  }))

  const onAppearanceMenuClick: MenuProps['onClick'] = ({ key }) => {
    if (isAppearanceMode(key)) {
      void setAppearanceMode(key)
    }
  }

  return (
    <ConfigProvider
      theme={{
        components: {
          Dropdown: {
            borderRadiusXS: 6
          }
        }
      }}
    >
      <Dropdown
        menu={{
          items: appearanceMenuItems,
          // appearance-menu：浮层语系覆写（app.css）——--sheet 面 + 浮层投影 +
          // 选中态「蒙版底 + 600 字重」（antd 默认强调色浅底不进浮层）
          className: 'appearance-menu',
          onClick: onAppearanceMenuClick,
          selectable: true,
          selectedKeys: [appearanceMode]
        }}
        trigger={['click']}
        placement="bottom"
        getPopupContainer={(triggerNode) =>
          triggerNode.closest<HTMLElement>('.session-panel') ?? triggerNode.parentElement!
        }
        styles={{ root: { minWidth: 132 } }}
      >
        <button
          type="button"
          className="ghost icon"
          title={t('sessions.appearanceGroup.title', {
            mode: t(appearanceModeDictKeys[appearanceMode])
          })}
          aria-label={t('sessions.appearanceGroup.title', {
            mode: t(appearanceModeDictKeys[appearanceMode])
          })}
          disabled={settingAppearance}
        >
          {appearanceIcons[appearanceMode]}
        </button>
      </Dropdown>
    </ConfigProvider>
  )
}

export default AppearanceEntry
