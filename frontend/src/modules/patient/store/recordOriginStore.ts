import { create } from 'zustand'

/** Screen the user was on before opening a record. */
export interface RecordOrigin {
  /** Path plus query. */
  to: string
  /** "Volver a …" wording. */
  label: string
  /** Short name of the screen, for the breadcrumb. */
  name: string
  /** Its history state (e.g. the list's search), handed back on return. */
  state: unknown
}

interface RecordOriginState {
  origin: RecordOrigin | null
  remember: (origin: RecordOrigin | null) => void
}

/** In memory only: a reload or a shared link falls back to the patient list. */
export const useRecordOriginStore = create<RecordOriginState>((set) => ({
  origin: null,
  remember: (origin) => set({ origin }),
}))
