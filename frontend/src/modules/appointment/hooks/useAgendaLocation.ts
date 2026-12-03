import type { AgendaView } from '@/modules/appointment/utils/agendaView'
import {
  civilDateToWallDate,
  tenantNowWallDate,
  wallDateToCivilDate,
} from '@/shared/utils/tenantTime'
import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

const VIEW_PARAM = 'vista'
const DAY_PARAM = 'fecha'

const VIEW_BY_SLUG: Record<string, AgendaView> = {
  dia: 'day',
  semana: 'week',
  mes: 'month',
  lista: 'list',
}
const SLUG_BY_VIEW: Record<AgendaView, string> = {
  day: 'dia',
  week: 'semana',
  month: 'mes',
  list: 'lista',
}

function parseDay(value: string | null): Date | null {
  if (!value) return null
  try {
    return civilDateToWallDate(value)
  } catch {
    // Hand-edited or stale link: fall back to today.
    return null
  }
}

/**
 * Agenda view and day, kept in the URL (`?vista=&fecha=`) so returning from a
 * record, Back or a reload shows the same agenda. Changes replace the history
 * entry: browsing days does not pile up steps for Back.
 */
export function useAgendaLocation(timeZone: string) {
  const [searchParams, setSearchParams] = useSearchParams()
  const slug = searchParams.get(VIEW_PARAM) ?? ''
  const day = searchParams.get(DAY_PARAM)

  const view: AgendaView = Object.hasOwn(VIEW_BY_SLUG, slug) ? VIEW_BY_SLUG[slug] : 'day'
  const date = useMemo(() => parseDay(day) ?? tenantNowWallDate(timeZone), [day, timeZone])

  const update = useCallback(
    (changes: Record<string, string>) =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(changes)) next.set(key, value)
          return next
        },
        { replace: true }
      ),
    [setSearchParams]
  )

  const setView = useCallback((next: AgendaView) => update({ [VIEW_PARAM]: SLUG_BY_VIEW[next] }), [update])
  const setDay = useCallback((next: string) => update({ [DAY_PARAM]: next }), [update])
  const openDay = useCallback(
    (next: Date) => update({ [DAY_PARAM]: wallDateToCivilDate(next), [VIEW_PARAM]: SLUG_BY_VIEW.day }),
    [update]
  )

  return { view, date, setView, setDay, openDay }
}
