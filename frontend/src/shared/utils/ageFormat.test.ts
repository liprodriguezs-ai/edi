import { describe, expect, it } from 'vitest'
import { formatAgeParts, formatCivilAge, formatMonthsAndDays } from './ageFormat'

describe('formatCivilAge', () => {
  it('counts calendar months, not 30-day months (QA C1/D9)', () => {
    // 1810 days, which is more than 59 x 30, but still 4 years 11 months.
    expect(formatCivilAge('2021-11-10', '2026-10-25')).toBe('4 años 11 meses 15 días')
    expect(formatCivilAge('2026-04-15', '2026-10-25')).toBe('6 meses 10 días')
  })

  it('omits zero units and reads the birth date as 0 días', () => {
    expect(formatCivilAge('2025-01-01', '2026-01-01')).toBe('1 año')
    expect(formatCivilAge('2025-01-01', '2025-02-02')).toBe('1 mes 1 día')
    expect(formatCivilAge('2025-01-01', '2025-01-01')).toBe('0 días')
  })

  it('counts a corrected age from the birth date moved by the prematurity offset', () => {
    // 32 weeks: 56 days; corrected birth date 2026-06-10.
    expect(formatCivilAge('2026-04-15', '2026-10-25', 56)).toBe('4 meses 15 días')
  })

  it('shows an age before the due date in days only', () => {
    expect(formatCivilAge('2025-01-01', '2025-01-21', 70)).toBe('-50 días')
  })
})

describe('formatMonthsAndDays', () => {
  it('splits years out of the months', () => {
    expect(formatMonthsAndDays(15, 3)).toBe('1 año 3 meses 3 días')
    expect(formatMonthsAndDays(1, 6)).toBe('1 mes 6 días')
    expect(formatMonthsAndDays(0, -50)).toBe('-50 días')
  })
})

describe('formatAgeParts', () => {
  it('uses singular and plural', () => {
    expect(formatAgeParts(1, 1, 1)).toBe('1 año 1 mes 1 día')
    expect(formatAgeParts(2, 0, 3)).toBe('2 años 3 días')
  })
})
