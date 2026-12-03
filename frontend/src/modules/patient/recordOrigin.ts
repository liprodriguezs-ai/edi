import { resolveRecordRoute } from '@/modules/patient/recordContext'
import { sessionOwner, useRecordOriginStore, type RecordOrigin } from '@/modules/patient/store/recordOriginStore'
import { useTrackTrail } from '@/modules/patient/recordTrail'
import { useEffect } from 'react'
import { matchPath, useLocation } from 'react-router-dom'

/**
 * Screens a record is opened from and how its "Volver a …" names them. Any
 * other screen (forms, access denied…) is not a place to return to.
 */
const ORIGIN_SCREENS: ReadonlyArray<{ path: string; label: string; name: string }> = [
  { path: '/agenda', label: 'Volver a la agenda', name: 'Agenda' },
  { path: '/patient', label: 'Volver a pacientes', name: 'Pacientes' },
  { path: '/visit', label: 'Volver a visitas', name: 'Visitas' },
  { path: '/screening', label: 'Volver a Pruebas EDI', name: 'Prueba EDI' },
  { path: '/follow-up', label: 'Volver a seguimientos', name: 'Seguimientos' },
  { path: '/follow-up/:id', label: 'Volver al seguimiento', name: 'Seguimiento' },
  { path: '/stimulation-group/:id', label: 'Volver al grupo', name: 'Grupo' },
  { path: '/stimulation-group/:id/attendance', label: 'Volver a la asistencia', name: 'Asistencia' },
  { path: '/dashboard', label: 'Volver al inicio', name: 'Inicio' },
  { path: '/corrected-age', label: 'Volver a edad corregida', name: 'Edad corregida' },
  { path: '/reports/edi-concentrate', label: 'Volver al concentrado', name: 'Concentrado EDI' },
  { path: '/reports/nominal', label: 'Volver al listado nominal', name: 'Listado nominal' },
  { path: '/reports/general', label: 'Volver al reporte general', name: 'Reporte general' },
]

const ACCESS_DENIED_PATH = '/acceso-denegado'

export const DEFAULT_RECORD_ORIGIN: RecordOrigin = {
  to: '/patient',
  label: 'Volver a pacientes',
  name: 'Pacientes',
  state: null,
}

/** The origin a location stands for, or null when it is not one. */
export function resolveRecordOrigin(pathname: string, search: string, state: unknown): RecordOrigin | null {
  if (resolveRecordRoute(pathname, search)) return null
  const screen = ORIGIN_SCREENS.find(({ path }) => matchPath(path, pathname))
  return screen ? { to: `${pathname}${search}`, label: screen.label, name: screen.name, state } : null
}

/** Mounted once in the sidebar: remembers the last screen a record can return to. */
export function useTrackRecordOrigin(): void {
  const { pathname, search, state } = useLocation()
  useTrackTrail()
  useEffect(() => {
    // A screen is seen here before its permission check redirects: forget it,
    // or "Volver a …" would lead to a forbidden screen.
    if (pathname === ACCESS_DENIED_PATH) {
      useRecordOriginStore.getState().remember(null)
      return
    }
    const origin = resolveRecordOrigin(pathname, search, state)
    if (origin) useRecordOriginStore.getState().remember(origin)
  }, [pathname, search, state])
}

export function useRecordOrigin(): RecordOrigin {
  const { origin, owner } = useRecordOriginStore()
  // Someone else signed in on this tab: theirs is not a way back.
  return origin && owner === sessionOwner() ? origin : DEFAULT_RECORD_ORIGIN
}
