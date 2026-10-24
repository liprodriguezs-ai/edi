import { useCallback, useRef } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

import { recordSectionUrl, type RecordSection } from '@/modules/patient/recordSections'

/**
 * Record panels: Sheets opened on top of the patient record for creating,
 * editing or viewing something without leaving it. A panel lives in the URL
 * (`?panel=<kind>&ref=<id>`), so:
 * - browser Back closes it,
 * - a link from anywhere can open the record with the panel already open,
 * - reloading keeps it open.
 *
 * To add one: add its kind here (with `withRef` when it needs an id, and the
 * ability needed to open it) and its Sheet in `PatientDetailPage` — that map is
 * typed over every kind, so a kind without a Sheet does not compile.
 */
const RECORD_PANELS = {
  'editar-paciente': { withRef: false, permission: 'update.patient' },
  seguimiento: { withRef: true, permission: 'read.follow_up' },
} as const satisfies Record<string, { withRef: boolean; permission: string }>

export type RecordPanelKind = keyof typeof RECORD_PANELS

export interface RecordPanel {
  kind: RecordPanelKind
  /** Id of the thing the panel shows; null for panels without one. */
  ref: string | null
}

export const RECORD_PANEL_PARAM = 'panel'
export const RECORD_PANEL_REF_PARAM = 'ref'

/** History state marking a panel opened from inside the app, so closing can go back. */
const OPENED_IN_APP = 'recordPanelOpenedInApp'
export const RECORD_PANEL_LINK_STATE = { [OPENED_IN_APP]: true } as const

function isRecordPanelKind(value: string | null): value is RecordPanelKind {
  return value !== null && Object.hasOwn(RECORD_PANELS, value)
}

/** Ability needed to open a panel; checked again by the page, since links can be shared. */
export function recordPanelPermission(kind: RecordPanelKind): string {
  return RECORD_PANELS[kind].permission
}

/** The panel requested by the URL, or null if none (or an invalid one) is. */
export function parseRecordPanel(params: URLSearchParams): RecordPanel | null {
  const kind = params.get(RECORD_PANEL_PARAM)
  if (!isRecordPanelKind(kind)) return null
  const ref = params.get(RECORD_PANEL_REF_PARAM)
  if (RECORD_PANELS[kind].withRef && !ref) return null
  return { kind, ref: RECORD_PANELS[kind].withRef ? ref : null }
}

/** Copy of `params` with `panel` open, or with no panel when it is null. */
export function withRecordPanel(params: URLSearchParams, panel: RecordPanel | null): URLSearchParams {
  const next = new URLSearchParams(params)
  next.delete(RECORD_PANEL_PARAM)
  next.delete(RECORD_PANEL_REF_PARAM)
  if (panel) {
    next.set(RECORD_PANEL_PARAM, panel.kind)
    if (panel.ref) next.set(RECORD_PANEL_REF_PARAM, panel.ref)
  }
  return next
}

/** Link to a record section with a panel open on top. */
export function recordPanelUrl(patientId: string, section: RecordSection, panel: RecordPanel): string {
  const [path, query = ''] = recordSectionUrl(patientId, section).split('?')
  return `${path}?${withRecordPanel(new URLSearchParams(query), panel).toString()}`
}

function wasOpenedInApp(state: unknown): boolean {
  return typeof state === 'object' && state !== null && OPENED_IN_APP in state
}

/** The open record panel plus `open`/`close`, kept in the URL. */
export function useRecordPanel() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { state, key } = useLocation()
  const navigate = useNavigate()
  const panel = parseRecordPanel(searchParams)
  const openedInApp = wasOpenedInApp(state)
  // History entry already being closed: `navigate(-1)` lands later, so a
  // second close (double click, Escape twice) must not step back again.
  const closingKey = useRef<string | null>(null)

  const open = useCallback(
    (next: RecordPanel) => setSearchParams(withRecordPanel(searchParams, next), { state: RECORD_PANEL_LINK_STATE }),
    [searchParams, setSearchParams]
  )

  // Opened from the app: step back, so Back after closing does not reopen it.
  // Opened from a shared link or a reload: there is nothing to go back to.
  const close = useCallback(() => {
    if (closingKey.current === key) return
    closingKey.current = key
    if (openedInApp) {
      navigate(-1)
      return
    }
    setSearchParams(withRecordPanel(searchParams, null), { replace: true })
  }, [key, openedInApp, navigate, searchParams, setSearchParams])

  return { panel, open, close }
}
