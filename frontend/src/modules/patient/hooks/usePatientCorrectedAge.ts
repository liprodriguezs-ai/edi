import { formatAgeBreakdown } from '@/modules/corrected-age/schema'
import { CorrectedAgeResource } from '@/modules/corrected-age/services/CorrectedAgeResource'
import type { IPatient } from '@/modules/patient/schema'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useTenantTimeZone } from '@/shared/hooks/useTenantTimeZone'
import { tenantToday } from '@/shared/utils/tenantTime'
import { useQuery } from '@tanstack/react-query'

/**
 * Only skips the request for a term birth (or no gestational age recorded):
 * whether the correction applies — and the age itself — is the server's call,
 * the same rule the Prueba EDI applies.
 */
const PRETERM_BELOW_WEEKS = 37
const MIN_PLAUSIBLE_WEEKS = 20

/**
 * Corrected age of a preterm patient under 2 years for the record header
 * ("5 meses 19 días"), or null when it does not apply (QA 2026-10-25 D12).
 * Read from GET /screening/corrected-age, so the header never disagrees with
 * the "Edad corregida" calculator or the Prueba EDI.
 */
export function usePatientCorrectedAge(patient: IPatient | null): string | null {
  const canRead = usePermissions('read.corrected_age')
  const today = tenantToday(useTenantTimeZone())
  const weeks = patient?.birth_record?.gestational_age_weeks ?? null
  const isPreterm = weeks !== null && weeks >= MIN_PLAUSIBLE_WEEKS && weeks < PRETERM_BELOW_WEEKS

  const { data } = useQuery({
    queryKey: ['corrected-age', patient?.id, patient?.birth_date, weeks, today],
    enabled: canRead && patient !== null && isPreterm,
    staleTime: Infinity,
    queryFn: () =>
      CorrectedAgeResource.calculate({
        birth_date: patient?.birth_date ?? '',
        gestational_weeks: weeks ?? 0,
        reference_date: today,
      }),
  })

  return data?.applies && data.corrected ? formatAgeBreakdown(data.corrected) : null
}

/** "7 meses 17 días · corregida 5 meses 19 días", or just the age. */
export function ageWithCorrectedCopy(age: string, correctedAge: string | null): string {
  return correctedAge ? `${age} · corregida ${correctedAge}` : age
}
