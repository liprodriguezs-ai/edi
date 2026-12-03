import { UnsavedChangesDialog } from '@/shared/components/ConfirmDialog'
import { someFormLoses, takeNavigationAllowance, topPanel } from '@/shared/components/navigationHolds'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useBlocker, type BlockerFunction } from 'react-router-dom'

/**
 * Mounted once, inside the router. Back closes the panel on top; leaving a form
 * with unsaved edits asks first.
 */
export function NavigationHolder() {
  const isClosingPanelRef = useRef(false)
  const isLeavingRef = useRef(false)
  const [isAsking, setIsAsking] = useState(false)
  const shouldBlock = useCallback<BlockerFunction>((args) => {
    if (takeNavigationAllowance()) return false
    isClosingPanelRef.current = args.historyAction === 'POP' && topPanel() !== undefined
    const isLosingEdits = !isClosingPanelRef.current && someFormLoses(args)
    setIsAsking(isLosingEdits)
    return isClosingPanelRef.current || isLosingEdits
  }, [])
  const blocker = useBlocker(shouldBlock)

  useEffect(() => {
    if (blocker.state !== 'blocked' || !isClosingPanelRef.current) return
    blocker.reset()
    topPanel()?.onBack()
  }, [blocker])

  return (
    <UnsavedChangesDialog
      isOpen={isAsking && blocker.state === 'blocked'}
      onLeave={() => {
        // Confirming also closes the dialog, which reports a "stay" right after.
        isLeavingRef.current = true
        blocker.proceed?.()
      }}
      onStay={() => {
        if (isLeavingRef.current) isLeavingRef.current = false
        else blocker.reset?.()
      }}
    />
  )
}
