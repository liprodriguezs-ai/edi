import { sessionStore } from '@/shared/auth/sessionStore'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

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
  /** Whose origin it is. */
  owner: string | null
  remember: (origin: RecordOrigin | null) => void
}

/** The signed-in user in their organization; null without a session. */
export function sessionOwner(): string | null {
  const { user, tenant } = sessionStore.getState().profile ?? {}
  return user ? `${user.id}:${tenant?.id ?? ''}` : null
}

/** Kept per tab, so it survives a reload; a shared link falls back to the patient list. */
export const useRecordOriginStore = create<RecordOriginState>()(
  persist(
    (set) => ({
      origin: null,
      owner: null,
      remember: (origin) => set({ origin, owner: sessionOwner() }),
    }),
    { name: 'edi:record-origin', storage: createJSONStorage(() => window.sessionStorage) }
  )
)
