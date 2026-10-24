import { useEffect } from 'react'
import { matchPath, useLocation } from 'react-router-dom'

import {
  DEFAULT_RECORD_SECTION,
  isRecordSection,
  NEW_TEST_CHOSEN,
  NEW_TEST_PARAM,
  type RecordSection,
} from '@/modules/patient/recordSections'
import { useRecordContextStore } from '@/modules/patient/store/recordContextStore'

/**
 * Screens that belong to the patient record: while one is open, the app
 * sidebar shows the record menu instead of the app menu.
 *
 * - The record itself carries the patient in its URL and picks the section
 *   with `?tab=`.
 * - Any other screen declares the menu option it lives under, and publishes
 *   its patient with `usePublishRecordPatient` once it knows it.
 *
 * To add a full-page flow inside the record: add its route here and call
 * `usePublishRecordPatient(patientId)` in its page. Prefer a record panel
 * (`recordPanels.ts`) for forms and details that fit in a Sheet.
 */
const RECORD_HOME_PATH = '/patient/:id'

const RECORD_SCREENS: ReadonlyArray<{ path: string; section: RecordSection }> = [
  { path: '/screening/:id', section: 'pruebas' },
  { path: '/screening/:id/apply', section: 'pruebas' },
  { path: '/screening/apply/:visitId', section: 'pruebas' },
]

/** `/patient/new` shares the record's URL shape but is the create form. */
const NOT_A_PATIENT_ID = new Set(['new'])

export interface RecordRoute {
  /** Null until the open screen publishes it (screens outside `/patient/:id`). */
  patientId: string | null
  /** Menu option to mark as active. */
  section: RecordSection
  /** True while the "Prueba EDI a elección" picker is open. */
  isChosenTestOpen: boolean
}

/** Pure part of `useRecordRoute`: which record screen a URL is, if any. */
export function resolveRecordRoute(pathname: string, search: string): RecordRoute | null {
  const home = matchPath(RECORD_HOME_PATH, pathname)
  const homeId = home?.params.id
  if (homeId && !NOT_A_PATIENT_ID.has(homeId)) {
    const params = new URLSearchParams(search)
    const tab = params.get('tab')
    return {
      patientId: homeId,
      section: isRecordSection(tab) ? tab : DEFAULT_RECORD_SECTION,
      isChosenTestOpen: params.get(NEW_TEST_PARAM) === NEW_TEST_CHOSEN,
    }
  }

  const screen = RECORD_SCREENS.find(({ path }) => matchPath(path, pathname))
  return screen ? { patientId: null, section: screen.section, isChosenTestOpen: false } : null
}

/** The record screen open right now, with its patient once known; null elsewhere. */
export function useRecordRoute(): RecordRoute | null {
  const { pathname, search } = useLocation()
  const publishedPatientId = useRecordContextStore((state) => state.patientId)
  const isUnavailable = useRecordContextStore((state) => state.isUnavailable)
  const route = resolveRecordRoute(pathname, search)
  if (!route) return null
  if (route.patientId) return route
  // A screen that failed to load has no record to show: back to the app menu.
  return isUnavailable ? null : { ...route, patientId: publishedPatientId }
}

/**
 * Called by a record screen listed in `RECORD_SCREENS` to tell the sidebar
 * whose record it belongs to. Pass undefined while the patient is loading, and
 * `unavailable` when the screen failed to load (not found, not applicable), so
 * the sidebar shows the app menu instead of waiting forever.
 */
export function usePublishRecordPatient(
  patientId: string | null | undefined,
  { unavailable = false }: { unavailable?: boolean } = {}
): void {
  useEffect(() => {
    if (!patientId) return
    const { publish, release } = useRecordContextStore.getState()
    publish(patientId)
    return () => release(patientId)
  }, [patientId])

  useEffect(() => {
    if (!unavailable) return
    const { setUnavailable } = useRecordContextStore.getState()
    setUnavailable(true)
    return () => setUnavailable(false)
  }, [unavailable])
}
