import { createContext, useContext, useEffect } from 'react'

export interface ModalContextValue {
  /** Closes the panel, asking first when it has unsaved edits. */
  requestClose: () => void
  setFormDirty: (_isDirty: boolean) => void
}

export const ModalContext = createContext<ModalContextValue | null>(null)

/** For a form that lives inside a Modal it does not render: tells it about its edits. */
export function useReportModalDirty(isDirty: boolean): void {
  const setFormDirty = useContext(ModalContext)?.setFormDirty
  useEffect(() => {
    if (!setFormDirty) return
    setFormDirty(isDirty)
    return () => setFormDirty(false)
  }, [isDirty, setFormDirty])
}
