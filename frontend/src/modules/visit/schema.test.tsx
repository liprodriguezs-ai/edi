import { visitFormSchema } from '@/modules/visit/schema'
import { describe, expect, it } from 'vitest'

const base = {
  patient_id: 'patient-1',
  practitioner_id: 'practitioner-1',
  visit_date: '2026-10-22',
}

describe('visitFormSchema', () => {
  // The organization has a single health center, assigned by the server.
  it('accepts a payload without health_center_id and never emits it', () => {
    const result = visitFormSchema.safeParse(base)
    expect(result.success).toBe(true)
    expect(result.data).not.toHaveProperty('health_center_id')
  })

  it('rejects a missing practitioner_id', () => {
    const { practitioner_id: _omitted, ...payload } = base
    expect(visitFormSchema.safeParse(payload).success).toBe(false)
  })
})
