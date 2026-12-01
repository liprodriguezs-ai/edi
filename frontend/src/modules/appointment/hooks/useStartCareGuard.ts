import type { IAppointment } from '@/modules/appointment/schema'
import type { IScreening } from '@/modules/screening/schema'
import { findTodayScreening } from '@/modules/screening/utils/screeningStart'
import { useTenantTimeZone } from '@/shared/hooks/useTenantTimeZone'
import { tenantToday } from '@/shared/utils/tenantTime'
import { useCallback, useState } from 'react'

/** "Atender" held back because the patient already has a Prueba EDI today. */
export interface SameDayStart {
  appointment: IAppointment
  screening: IScreening
}

/**
 * QA 2026-10-25 D2 — before "Atender" starts a screening appointment, looks for
 * a Prueba EDI the patient already has today. If there is one, the start waits
 * in `sameDay` for the user: attend without a new test (care starts and today's
 * test opens) or apply another one. Other appointment kinds start right away.
 */
export function useStartCareGuard(startCare: (_appointment: IAppointment, _openScreening?: IScreening) => Promise<unknown>) {
  const timeZone = useTenantTimeZone()
  const [checkingId, setCheckingId] = useState<string | null>(null)
  const [sameDay, setSameDay] = useState<SameDayStart | null>(null)

  const requestStart = useCallback(
    async (appointment: IAppointment) => {
      if (appointment.appointment_type?.key !== 'screening') return startCare(appointment)

      setCheckingId(appointment.id)
      let screening: IScreening | null = null
      try {
        screening = await findTodayScreening(appointment.patient_id, tenantToday(timeZone))
      } catch {
        // The warning is a courtesy: if the lookup fails, care still starts.
        screening = null
      } finally {
        setCheckingId(null)
      }
      if (screening) {
        setSameDay({ appointment, screening })
        return
      }
      return startCare(appointment)
    },
    [startCare, timeZone]
  )

  const attendWithoutNew = useCallback(() => {
    if (!sameDay) return
    setSameDay(null)
    void startCare(sameDay.appointment, sameDay.screening)
  }, [sameDay, startCare])

  const applyAnother = useCallback(() => {
    if (!sameDay) return
    setSameDay(null)
    void startCare(sameDay.appointment)
  }, [sameDay, startCare])

  const dismiss = useCallback(() => setSameDay(null), [])

  return { requestStart, checkingId, sameDay, attendWithoutNew, applyAnother, dismiss }
}
