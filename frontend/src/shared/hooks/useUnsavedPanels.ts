import { useEffect } from 'react'
import { create } from 'zustand'

/** How many open side panels hold unsaved edits. */
const useUnsavedPanelStore = create<{ count: number }>(() => ({ count: 0 }))

/** Counts this panel while it has unsaved edits. */
export function useRegisterUnsavedPanel(hasEdits: boolean): void {
  useEffect(() => {
    if (!hasEdits) return
    useUnsavedPanelStore.setState(({ count }) => ({ count: count + 1 }))
    return () => useUnsavedPanelStore.setState(({ count }) => ({ count: count - 1 }))
  }, [hasEdits])
}

/** For what can navigate over an open panel (the ⌘K search): ask before leaving it. */
export const hasUnsavedPanels = (): boolean => useUnsavedPanelStore.getState().count > 0
