import type { IPatient } from '@/modules/patient/schema'
import { PatientResource } from '@/modules/patient/services/PatientResource'
import type { IAppointment } from '@/modules/appointment/schema'
import { AppointmentResource } from '@/modules/appointment/services/AppointmentResource'
import { appointmentStatusKey } from '@/modules/appointment/utils/appointmentStatus'
import type { IFollowUp } from '@/modules/followUp/schema'
import { FollowUpResource } from '@/modules/followUp/services/FollowUpResource'
import type { IScreening } from '@/modules/screening/schema'
import { ScreeningResource } from '@/modules/screening/services/ScreeningResource'
import { canContinueApplication } from '@/modules/screening/utils/statusCopy'
import { useQuery } from '@tanstack/react-query'
import { Temporal } from 'temporal-polyfill'

/** Enough for a patient's whole history (one test every few months up to 71 months). */
const SCREENINGS_LIMIT = 50

/** Every Prueba EDI of the patient (the API loads all its relations). */
export function usePatientScreenings(patientId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['screening', 'patient', patientId],
    enabled,
    queryFn: async (): Promise<IScreening[]> => {
      const response = await ScreeningResource.search({
        filters: [{ field: 'patient_id', operator: '=', value: patientId }],
        limit: SCREENINGS_LIMIT,
      })
      return response.data
    },
  })
}

/** Latest test that already has a result (newest visit first). */
export function lastScoredScreening(screenings: IScreening[]): IScreening | null {
  return (
    [...screenings]
      .filter((item) => item.result_color && item.screening_status?.key !== 'invalidated')
      .sort((a, b) => (b.visit?.visit_date ?? '').localeCompare(a.visit?.visit_date ?? ''))[0] ??
    null
  )
}

/** Most recent test still open (draft or scored), to offer it before starting another. */
export function latestOpenScreening(screenings: IScreening[]): IScreening | null {
  return (
    [...screenings]
      .filter((item) => canContinueApplication(item.screening_status?.key))
      .sort((a, b) => (b.visit?.visit_date ?? '').localeCompare(a.visit?.visit_date ?? ''))[0] ??
    null
  )
}

const UPCOMING: string[] = ['scheduled', 'confirmed', 'arrived']

/** First appointment from now on that is still going to happen. */
export function usePatientNextAppointment(patientId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['appointment', 'patient-next', patientId],
    enabled,
    queryFn: async (): Promise<IAppointment | null> => {
      const response = await AppointmentResource.search({
        filters: [
          { field: 'patient_id', operator: '=', value: patientId },
          { field: 'starts_at', operator: '>=', value: Temporal.Now.instant().toString() },
        ],
        sort: [{ field: 'starts_at', direction: 'asc' }],
        includes: [
          { relation: 'appointment_type' },
          { relation: 'appointment_status' },
          { relation: 'practitioner.user' },
        ],
        limit: 10,
      })
      return response.data.find((item) => UPCOMING.includes(appointmentStatusKey(item))) ?? null
    },
  })
}

/** Every follow-up of the patient (open and closed), by due date. */
export function usePatientFollowUps(patientId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['follow-up', 'patient', patientId],
    enabled,
    queryFn: async (): Promise<IFollowUp[]> => {
      const response = await FollowUpResource.search({
        filters: [{ field: 'patient_id', operator: '=', value: patientId }],
        sort: [{ field: 'due_date', direction: 'asc' }],
        includes: [{ relation: 'follow_up_type' }, { relation: 'follow_up_status' }],
        limit: 50,
      })
      return response.data
    },
  })
}

/** Query key of one patient record; invalidate it after editing the patient. */
export function patientQueryKey(patientId: string) {
  return ['patient', patientId] as const
}

/**
 * The patient of the record. Shared by the record page and the record menu in
 * the sidebar: both read the same cache entry, so opening the record costs one
 * request.
 */
export function usePatient(patientId: string) {
  return useQuery({
    queryKey: patientQueryKey(patientId),
    enabled: patientId !== '',
    queryFn: (): Promise<IPatient> =>
      PatientResource.show(patientId, { include: 'sex,birth_record' }),
  })
}
