import { describe, expect, it } from 'vitest'
import { screeningAgeLabels } from './screeningAge'

const visit = { id: 'v', receipt_number: 'V-1', visit_date: '2026-10-25' }

describe('screeningAgeLabels', () => {
  it('words both ages in calendar months from the dates (QA C1/D9)', () => {
    // Sofía: born 2026-04-15 at 32 weeks (56 days of correction).
    expect(
      screeningAgeLabels({ chronological_age_days: 193, corrected_age_days: 137, visit }, '2026-04-15')
    ).toEqual({ chronological: '6 meses 10 días', corrected: '4 meses 15 días' })
  })

  it('has no corrected age for a term baby', () => {
    expect(screeningAgeLabels({ chronological_age_days: 1810, corrected_age_days: null, visit }, '2021-11-10')).toEqual({
      chronological: '4 años 11 meses 15 días',
      corrected: null,
    })
  })

  it('returns nulls when a date is missing', () => {
    expect(screeningAgeLabels({ chronological_age_days: 10, corrected_age_days: null, visit: null }, '2026-01-01')).toEqual({
      chronological: null,
      corrected: null,
    })
  })
})
