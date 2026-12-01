import type { IScreening } from '@/modules/screening/schema'
import { CHOSEN_GROUP_PARAM } from '@/modules/screening/utils/ageGroupCopy'
import { ScreeningResource } from '@/modules/screening/services/ScreeningResource'
import { canContinueApplication } from '@/modules/screening/utils/statusCopy'
import type { IVisit } from '@/modules/visit/schema'
import { VisitResource } from '@/modules/visit/services/VisitResource'
import { apiClient } from '@/shared/api/apiClient'
import { CatalogType, type ICatalogItem } from '@/shared/hooks/useCatalogs'

/**
 * What today already holds for this patient. `closed` is a test of today that
 * can no longer be continued (QA 2026-10-25 D2): starting another one the same
 * day is allowed, but only after warning.
 */
export type TodayState = (
  | { kind: 'none' }
  | { kind: 'free-visit'; visit: IVisit }
  | { kind: 'in-progress'; screening: IScreening }
) & { closed?: IScreening }

export async function findToday(patientId: string, today: string): Promise<TodayState> {
  // `visit_date` is not filterable on the API; the patient's latest visits are
  // enough to find today's (a patient rarely has more than one visit a day).
  const response = await VisitResource.search({
    filters: [{ field: 'patient_id', operator: '=', value: patientId }],
    sort: [{ field: 'visit_date', direction: 'desc' }],
    limit: 5,
  })
  let freeVisit: IVisit | null = null
  let closed: IScreening | undefined
  for (const visit of response.data.filter((item) => item.visit_date === today)) {
    const screening = await ScreeningResource.findByVisitId(visit.id)
    if (!screening) {
      freeVisit ??= visit
      continue
    }
    const statusKey = screening.screening_status?.key
    if (canContinueApplication(statusKey)) return { kind: 'in-progress', screening }
    if (statusKey !== 'invalidated') closed ??= screening
  }
  return freeVisit ? { kind: 'free-visit', visit: freeVisit, closed } : { kind: 'none', closed }
}

/** Today's test of the patient, open or closed (an annulled one does not count). */
export async function findTodayScreening(patientId: string, today: string): Promise<IScreening | null> {
  const state = await findToday(patientId, today)
  if (state.kind === 'in-progress') return state.screening
  return state.closed ?? null
}

/** Where today's test opens: its capture while open, its result once closed. */
export function screeningUrl(screening: IScreening): string {
  return canContinueApplication(screening.screening_status?.key)
    ? `/screening/${screening.id}/apply`
    : `/screening/${screening.id}`
}

type PractitionerItem = ICatalogItem & { user_id?: string | null; user?: { id?: string } | null }

/** The signed-in user's own practitioner profile, through the same catalog the forms use. */
export async function findOwnPractitionerId(userId: string | undefined): Promise<string | null> {
  if (!userId) return null
  const response = await apiClient.post('/selects', { [CatalogType.PRACTITIONER_PROFILE]: { _with: 'user' } })
  const data = (response.data?.data ?? response.data ?? {}) as Record<string, unknown>
  const items = data[CatalogType.PRACTITIONER_PROFILE]
  if (!Array.isArray(items)) return null
  const own = (items as PractitionerItem[]).find((item) => (item.user_id ?? item.user?.id) === userId)
  return own?.id ?? null
}

/** Where a direct start lands, or why it cannot start without asking. */
export type ScreeningStart =
  | { kind: 'continue'; screeningId: string }
  | { kind: 'apply'; visitId: string }
  | { kind: 'closed-today'; screening: IScreening }
  | { kind: 'needs-practitioner' }

/**
 * A test always hangs from a visit: continue today's open test, reuse today's
 * visit without a test, or create today's visit with the user's own
 * practitioner profile. Without one, the caller has to ask who applies it.
 * A test already closed today stops the start until the user confirms a
 * second one (`allowSecond`).
 */
export async function resolveScreeningStart(params: {
  patientId: string
  today: string
  userId: string | undefined
  allowSecond?: boolean
}): Promise<ScreeningStart> {
  const state = await findToday(params.patientId, params.today)
  if (state.kind === 'in-progress') return { kind: 'continue', screeningId: state.screening.id }
  if (state.closed && !params.allowSecond) return { kind: 'closed-today', screening: state.closed }
  if (state.kind === 'free-visit') return { kind: 'apply', visitId: state.visit.id }

  const practitionerId = await findOwnPractitionerId(params.userId)
  if (!practitionerId) return { kind: 'needs-practitioner' }
  const visit = await VisitResource.create({
    patient_id: params.patientId,
    practitioner_id: practitionerId,
    physical_receipt_number: '',
    visit_date: params.today,
  })
  return { kind: 'apply', visitId: visit.id }
}

/** Capture route for a visit; a chosen group travels as `?grupo=`. */
export function applyUrl(visitId: string, ageGroupId?: string | null): string {
  if (!ageGroupId) return `/screening/apply/${visitId}`
  return `/screening/apply/${visitId}?${new URLSearchParams({ [CHOSEN_GROUP_PARAM]: ageGroupId }).toString()}`
}
