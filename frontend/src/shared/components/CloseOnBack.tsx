import { usePanelHold } from '@/shared/components/navigationHolds'

/**
 * While mounted, the browser's Back closes a panel that is not in the URL
 * instead of leaving the screen below it.
 */
export function CloseOnBack({ onClose }: { onClose: () => void }) {
  usePanelHold(true, onClose)
  return null
}
