import { useCallback, useContext, useEffect } from 'react'
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom'

/**
 * While mounted, the browser's Back closes a panel that is not in the URL
 * instead of leaving the screen below it.
 */
export function CloseOnBack({ onClose }: { onClose: () => void }) {
  // Component tests run without a data router, where nothing can be held.
  const hasDataRouter = useContext(UNSAFE_DataRouterContext) !== null
  return hasDataRouter ? <BackBlocker onClose={onClose} /> : null
}

function BackBlocker({ onClose }: { onClose: () => void }) {
  const blocker = useBlocker(
    useCallback(({ historyAction }: { historyAction: string }) => historyAction === 'POP', [])
  )

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    blocker.reset()
    onClose()
  }, [blocker, onClose])

  return null
}
