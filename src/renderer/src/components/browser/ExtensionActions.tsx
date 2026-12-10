import { useT } from '../../i18n'
import { ExtensionsIcon } from '../icons'
import TooltipSlot from './TooltipSlot'
import type { ExtensionsPanelControl } from './useExtensionsPanelWindow'

export default function ExtensionActions({
  extensionsPanel,
  canOpen,
  onHintEnter,
  onHintLeave
}: {
  extensionsPanel: ExtensionsPanelControl
  canOpen: boolean
  onHintEnter?: (anchor: HTMLElement, label: string, keyText: string | null) => void
  onHintLeave?: () => void
}): React.JSX.Element {
  const t = useT()
  const label = t('browser.toolbar.extensions')

  return (
    <TooltipSlot
      label={label}
      title={onHintEnter ? undefined : label}
      onEnter={onHintEnter}
      onLeave={onHintLeave}
    >
      <button
        type="button"
        className="chrome-ext-trigger"
        aria-label={label}
        aria-expanded={extensionsPanel.presented}
        disabled={!canOpen}
        onMouseDown={extensionsPanel.onButtonMouseDown}
        onClick={extensionsPanel.onButtonClick}
      >
        <ExtensionsIcon />
      </button>
    </TooltipSlot>
  )
}
