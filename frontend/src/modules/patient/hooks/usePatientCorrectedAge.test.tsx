/**
 * QA 2026-10-25 D12: the record header shows the corrected age of a preterm
 * patient, as the server computes it; nothing for a term birth.
 */
import {
  ageWithCorrectedCopy,
  usePatientCorrectedAge,
} from '@/modules/patient/hooks/usePatientCorrectedAge'
import type { IPatient } from '@/modules/patient/schema'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const calculate = vi.fn()
let canRead = true

vi.mock('@/modules/corrected-age/services/CorrectedAgeResource', () => ({
  CorrectedAgeResource: { calculate: (...args: unknown[]) => calculate(...args) },
}))
vi.mock('@/shared/hooks/usePermissions', () => ({ usePermissions: () => canRead }))
vi.mock('@/shared/hooks/useTenantTimeZone', () => ({
  useTenantTimeZone: () => 'America/Mexico_City',
}))
vi.mock('@/shared/utils/tenantTime', () => ({ tenantToday: () => '2026-12-02' }))

function patient(weeks: number | null): IPatient {
  return {
    id: 'p-1',
    first_name: 'Sofía',
    last_name_paternal: 'García',
    birth_date: '2026-04-15',
    sex_id: 's',
    record_number: 1,
    health_center_id: 'h',
    is_schooled: false,
    birth_record: { gestational_age_weeks: weeks },
  } as IPatient
}

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
}

describe('usePatientCorrectedAge', () => {
  beforeEach(() => {
    calculate.mockReset()
    canRead = true
  })

  it('returns the corrected age the server computed for a preterm patient', async () => {
    calculate.mockResolvedValue({
      applies: true,
      corrected: { days: 170, months: 5, remaining_days: 19 },
    })

    const { result } = renderHook(() => usePatientCorrectedAge(patient(32)), { wrapper })

    await waitFor(() => expect(result.current).toBe('5 meses 19 días'))
    expect(calculate).toHaveBeenCalledWith({
      birth_date: '2026-04-15',
      gestational_weeks: 32,
      reference_date: '2026-12-02',
    })
  })

  it('shows nothing when the server says it does not apply', async () => {
    calculate.mockResolvedValue({ applies: false, corrected: null })

    const { result } = renderHook(() => usePatientCorrectedAge(patient(32)), { wrapper })

    await waitFor(() => expect(calculate).toHaveBeenCalled())
    expect(result.current).toBeNull()
  })

  it.each([
    ['a term birth', 39],
    ['no gestational age', null],
  ])('does not ask the server for %s', (_label, weeks) => {
    const { result } = renderHook(() => usePatientCorrectedAge(patient(weeks)), { wrapper })

    expect(result.current).toBeNull()
    expect(calculate).not.toHaveBeenCalled()
  })

  it('does not ask without permission to read the corrected age', () => {
    canRead = false
    renderHook(() => usePatientCorrectedAge(patient(32)), { wrapper })

    expect(calculate).not.toHaveBeenCalled()
  })
})

describe('ageWithCorrectedCopy', () => {
  it('appends the corrected age only when there is one', () => {
    expect(ageWithCorrectedCopy('7 meses 17 días', '5 meses 19 días')).toBe(
      '7 meses 17 días · corregida 5 meses 19 días'
    )
    expect(ageWithCorrectedCopy('7 meses 17 días', null)).toBe('7 meses 17 días')
  })
})
