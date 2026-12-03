import { useEffect } from 'react'
import { matchPath, useLocation, useNavigate, useNavigationType } from 'react-router-dom'

import { resolveRecordOrigin, useRecordOrigin } from '@/modules/patient/recordOrigin'
import { sessionOwner } from '@/modules/patient/store/recordOriginStore'
import { recordSectionUrl } from '@/modules/patient/recordSections'

/** One visited history entry. Kept per tab, like the record origin. */
export interface TrailEntry {
  /** Whose visit it is (see `sessionOwner`). */
  owner?: string | null
  pathname: string
  search: string
}

/** Position of the open entry in the browser history, as the router numbers it. */
function historyIndex(): number {
  const state: unknown = window.history.state
  if (typeof state !== 'object' || state === null || !('idx' in state)) return 0
  return typeof state.idx === 'number' ? state.idx : 0
}

const STORAGE_KEY = 'edi:record-trail'

/** The stored trail, only if it belongs to the history position being reloaded. */
export function restoreTrail(
  stored: string | null,
  index: number,
  { pathname, search }: TrailEntry
): (TrailEntry | undefined)[] {
  if (!stored) return []
  try {
    const entries: unknown = JSON.parse(stored)
    if (!Array.isArray(entries)) return []
    const restored = entries.map((entry: Partial<TrailEntry> | null) =>
      typeof entry?.pathname === 'string' && typeof entry.search === 'string'
        ? { pathname: entry.pathname, search: entry.search, owner: entry.owner }
        : undefined
    )
    const current = restored[index]
    return current?.pathname === pathname && current.search === search ? restored : []
  } catch {
    return []
  }
}

function readStoredTrail(): (TrailEntry | undefined)[] {
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY)
    return restoreTrail(stored, historyIndex(), window.location)
  } catch {
    return [] // storage blocked by the browser
  }
}

function storeTrail(): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(trail))
  } catch {
    // storage blocked by the browser: the trail lasts until the next reload
  }
}

const trail = readStoredTrail()

/** Only what the signed-in user visited. */
const ownTrail = () => {
  const owner = sessionOwner()
  return trail.map((entry) => (entry && (entry.owner ?? null) === owner ? entry : undefined))
}

/** Mounted once (by `useTrackRecordOrigin`). */
export function useTrackTrail(): void {
  const { pathname, search, key } = useLocation()
  const navigationType = useNavigationType()
  useEffect(() => {
    const index = historyIndex()
    // A new entry discards whatever was ahead of it.
    if (navigationType === 'PUSH') trail.length = Math.min(trail.length, index)
    trail[index] = { pathname, search, owner: sessionOwner() }
    storeTrail()
  }, [pathname, search, key, navigationType])
}

const TEST_PATHS = ['/screening/:id', '/screening/:id/apply', '/screening/apply/:visitId']

const isTestScreen = (pathname: string) => TEST_PATHS.some((path) => matchPath(path, pathname))

export interface TestBack {
  to: string
  label: string
  state: unknown
  /** Steps to the history entry it returns to; null when there is none. */
  delta: number | null
}

/**
 * Where a test's "Volver" goes: the screen before its own screens (result,
 * capture). From the record, the record; opened straight from another screen
 * (a follow-up, the tests list), that screen, the same as the sidebar's.
 */
export function resolveTestBack(
  entries: ReadonlyArray<TrailEntry | undefined>,
  index: number,
  patientId: string | null
): TestBack {
  let i = index - 1
  while (i >= 0 && entries[i] && isTestScreen(entries[i]!.pathname)) i -= 1
  const entry = i >= 0 ? entries[i] : undefined

  if (entry) {
    const origin = resolveRecordOrigin(entry.pathname, entry.search, null)
    if (origin) return { to: origin.to, label: origin.label, state: null, delta: i - index }
    if (patientId && entry.pathname === `/patient/${patientId}`) {
      return {
        to: `${entry.pathname}${entry.search}`,
        label: 'Volver al expediente',
        state: null,
        delta: i - index,
      }
    }
  }
  return patientId
    ? { to: recordSectionUrl(patientId, 'pruebas'), label: 'Volver al expediente', state: null, delta: null }
    : { to: '/screening', label: 'Volver a Pruebas EDI', state: null, delta: null }
}

/** `back` of a test screen: steps back in the history, so Back does not return to the test. */
export function useTestBack(patientId: string | null) {
  // Re-read when the origin or the location changes.
  useRecordOrigin()
  useLocation()
  const navigate = useNavigate()
  const back = resolveTestBack(ownTrail(), historyIndex(), patientId)
  return {
    to: back.to,
    label: back.label,
    onNavigate: () => {
      if (back.delta !== null) navigate(back.delta)
      else navigate(back.to, { replace: true })
    },
  }
}

/** `onNavigate` of a "Volver" to a list: steps back to it, so it keeps its search and page. */
export function useListBack(path: string): (() => void) | undefined {
  const navigate = useNavigate()
  useLocation()
  const index = historyIndex()
  const target = ownTrail()
    .slice(0, index)
    .map((entry) => entry?.pathname)
    .lastIndexOf(path)
  return target >= 0 ? () => navigate(target - index) : undefined
}
