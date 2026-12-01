import type { IScreening } from '@/modules/screening/schema'
import { formatCivilAge } from '@/shared/utils/ageFormat'

type ScreeningAgeSource = Pick<IScreening, 'chronological_age_days' | 'corrected_age_days' | 'visit'>

/**
 * Chronological and corrected age of a test, worded in calendar years, months
 * and days from the birth date and the visit date (QA 2026-10-25 C1/D9), the
 * same months that chose its group. The stored day counts only give the
 * prematurity offset (chronological - corrected), which is the same in every
 * instrument version. Null when a date is missing.
 */
export function screeningAgeLabels(
  screening: ScreeningAgeSource,
  birthDate: string | null | undefined
): { chronological: string | null; corrected: string | null } {
  const visitDate = screening.visit?.visit_date
  if (!birthDate || !visitDate) return { chronological: null, corrected: null }

  const corrected =
    screening.corrected_age_days == null
      ? null
      : formatCivilAge(birthDate, visitDate, screening.chronological_age_days - screening.corrected_age_days)

  return { chronological: formatCivilAge(birthDate, visitDate), corrected }
}
