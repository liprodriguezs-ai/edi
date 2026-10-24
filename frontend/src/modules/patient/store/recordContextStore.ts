import { create } from 'zustand'

interface RecordContextState {
  /** Patient of the record screen open outside `/patient/:id` (e.g. a screening). */
  patientId: string | null
  /** The open record screen failed to load (e.g. its screening does not exist). */
  isUnavailable: boolean
  publish: (patientId: string) => void
  /** Clears the patient only if it is still the published one. */
  release: (patientId: string) => void
  setUnavailable: (isUnavailable: boolean) => void
}

/**
 * Patient published by full-page record screens whose URL does not carry it
 * (`/screening/:id/apply` knows it only after loading the screening). The
 * sidebar reads it to keep showing that patient's record menu. Pages publish
 * through `usePublishRecordPatient`, never by calling the store directly.
 */
export const useRecordContextStore = create<RecordContextState>((set) => ({
  patientId: null,
  isUnavailable: false,
  publish: (patientId) => set({ patientId }),
  release: (patientId) => set((state) => (state.patientId === patientId ? { patientId: null } : state)),
  setUnavailable: (isUnavailable) => set({ isUnavailable }),
}))
