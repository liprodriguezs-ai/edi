import { useEffect } from 'react'

let isUnloadAllowed = false
let activeWarnings = 0

/** Something on screen has edits not saved yet. */
export const hasUnsavedEdits = (): boolean => activeWarnings > 0

/** Leaving on purpose (the session is over): the browser must not ask. */
export function allowUnload(): void {
  isUnloadAllowed = true
}

/**
 * Asks the browser to confirm closing or reloading the tab while `active`
 * (e.g. edits not saved yet). The browser shows its own generic message.
 */
export function useWarnBeforeUnload(active: boolean): void {
  useEffect(() => {
    if (!active) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isUnloadAllowed) event.preventDefault()
    }
    activeWarnings += 1
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      activeWarnings -= 1
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [active])
}
