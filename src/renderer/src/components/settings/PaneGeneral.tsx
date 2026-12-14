import { Segmented, Select } from 'antd'
import type { SegmentedProps } from 'antd'
import { Tooltip } from 'antd'
import { CheckOutlined } from '@ant-design/icons'
import { useState } from 'react'
import { useAppearanceStore, appearanceText } from '../../stores/appearance'
import { useI18nStore } from '../../stores/i18n'
import { useSettingsStore } from '../../stores/settings'
import { useT } from '../../i18n'
import { appearanceIcons } from '../appearanceIcons'
import { APPEARANCE_MODES, type AppearanceMode } from '../../../../shared/appearance'
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../../../../shared/i18n'
import { SettingsPane, SettingsRow, SettingsSwitchRow } from './SettingsParts'

// 通用版面：外观（图标三段，与首页板头同款形态）+ 语言（受控下拉，阶段六点亮）。
// 外观行受控交互（onChange 经 appearance.setMode，板头 ↔ 设置窗经主进程 changed
// 广播双向即时同步）；语言行受控经 i18n store setLanguage（DESIGN「设置窗口」语言段
// 定稿）。主题色行已随 2026-12-10 裁决（主题色三选移除，外观只剩亮暗）退役。
// 图标三段：label 槽位必须留空（antd 会生成带 marginInlineStart 的裸 span 兄弟包装
// 把图标挤出瓣心——板头先例），模式名藏于 icon 节点内供读屏；悬停经 Tooltip 出
// popover 提示瓣的模式名（2026-09-17 用户裁决；区别于板头的原生 title——设置行
// 空间充裕，popover 更醒目）。三态模式名经 appearanceText 随界面语言取词（跨簇共享
// 键 sessions.appearanceGroup.modes），故选项数组从模块级常量迁入组件体——语言切换
// 经 useT 订阅触发重渲染后按新语言重建

// 语言选项（阶段六 i18n）：自 SUPPORTED_LANGUAGES 注册表单源派生（新增语言零组件
// 改动）；label 为语言自名、不随界面语言翻译——英文界面下仍显示「中文（简体）」
//（macOS 语言选择惯例）
const languageOptions: Array<{ value: SupportedLanguage; label: string }> = SUPPORTED_LANGUAGES.map(
  (entry) => ({
    value: entry.code,
    label: entry.label
  })
)

export function PaneGeneral(): React.JSX.Element {
  const appearanceMode = useAppearanceStore((s) => s.mode)
  const language = useI18nStore((s) => s.language)
  const confirmSessionDelete = useSettingsStore((s) => s.confirmSessionDelete)
  const setFlag = useSettingsStore((s) => s.setFlag)
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const t = useT()

  // 「删除会话前确认」开关行提交（显隐两行的 commitButton 同构）：清错 → setFlag →
  // 失败行内红显（开关随镜像回弹）；success 清错
  const commitConfirmRow = (value: boolean): void => {
    setConfirmError(null)
    void setFlag(
      'confirmSessionDelete',
      value,
      'settings.confirmRows.sessionDelete.saveFailed'
    ).then((result) => {
      if (result.error) setConfirmError(result.error)
    })
  }

  // 外观三段选项（原模块级常量迁入组件体）：模式名经 appearanceText 按当前语言取词，
  // 语言切换时本组件经 useT/language 订阅重渲染，选项随重建即得新词
  const appearanceOptions: SegmentedProps['options'] = APPEARANCE_MODES.map((mode) => ({
    value: mode,
    icon: (
      <Tooltip title={appearanceText(mode)} mouseEnterDelay={0.2}>
        <span className="settings-appearance-seg-item">
          <span aria-hidden="true">{appearanceIcons[mode]}</span>
          <span className="visually-hidden">{appearanceText(mode)}</span>
        </span>
      </Tooltip>
    )
  }))

  return (
    <SettingsPane
      id="general"
      title={t('settings.panes.general.title')}
      desc={t('settings.panes.general.desc')}
    >
      <SettingsRow
        label={t('settings.appearanceRow.label')}
        desc={t('settings.appearanceRow.desc')}
        control={
          // 受控交互（阶段三点亮）：value 绑 appearance 镜像，onChange 经 setMode——
          // 与板头为同一设置双入口，任一侧切换经主进程广播即时同步；连点保护由
          // store 既有串行队列承担
          <Segmented
            className="settings-appearance-segmented"
            size="small"
            name="appearance-mode"
            aria-label={t('settings.appearanceRow.modeAria')}
            value={appearanceMode}
            options={appearanceOptions}
            onChange={(value) =>
              void useAppearanceStore.getState().setMode(value as AppearanceMode)
            }
          />
        }
      />
      {/* 删除会话前确认（2026-12-14「下次不再提示」）：受控开关绑 settings 镜像，
          在原生确认框勾「下次不再提示」经 changed 广播同步关闭 */}
      <SettingsSwitchRow
        label={t('settings.confirmRows.sessionDelete.label')}
        desc={confirmError ?? t('settings.confirmRows.sessionDelete.desc')}
        descTone={confirmError === null ? 'default' : 'danger'}
        checked={confirmSessionDelete}
        onChange={commitConfirmRow}
      />
      <SettingsRow
        label={t('settings.languageRow.label')}
        desc={t('settings.languageRow.desc')}
        control={
          // 受控下拉（阶段六点亮，DESIGN「设置窗口」语言段定稿）：value 绑 i18n 镜像，
          // onChange 经 store.setLanguage——同值短路零 IPC，成功以主进程返回快照权威
          // 回填（changed 全窗推送同步其余壳层），失败保持旧语言；选中项 CheckOutlined
          // 11px 次墨（optionRender 自定义，内容区零强调色）；触发器与弹层板面化样式
          // 见 app.css 的 .settings-language-* 类与 SettingsWindow 的 Select 组件 token
          <Select
            className="settings-language-select"
            aria-label={t('settings.languageRow.label')}
            value={language}
            options={languageOptions}
            onChange={(value) => void useI18nStore.getState().setLanguage(value)}
            optionRender={(option) => (
              <span className="settings-language-option">
                {option.data.label}
                {option.data.value === language ? (
                  <CheckOutlined className="settings-language-option-check" aria-hidden="true" />
                ) : null}
              </span>
            )}
            classNames={{ popup: { root: 'settings-language-dropdown' } }}
          />
        }
      />
    </SettingsPane>
  )
}
