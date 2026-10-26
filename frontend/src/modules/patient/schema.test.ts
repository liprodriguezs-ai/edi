import { patientFormSchema, patientFullName } from '@/modules/patient/schema'
import { todayLocalDateString } from '@/shared/utils/dateHelper'
import { describe, expect, it } from 'vitest'

const validPayload = {
  first_name: 'Sofía',
  last_name_paternal: 'García',
  last_name_maternal: 'López',
  birth_date: '2022-03-05',
  sex_id: 'ed100001-0000-4000-8000-000000000002',
  is_schooled: false,
}

describe('patientFormSchema', () => {
  it('accepts a valid payload', () => {
    expect(patientFormSchema.safeParse(validPayload).success).toBe(true)
  })

  // The organization has a single health center, assigned by the server.
  it('accepts a payload without health_center_id and never emits it', () => {
    const result = patientFormSchema.safeParse(validPayload)
    expect(result.success).toBe(true)
    expect(result.data).not.toHaveProperty('health_center_id')
  })

  // D-13: single-surname registrations must be accepted by the frontend too.
  it('accepts a missing last_name_maternal', () => {
    const { last_name_maternal: _omitted, ...payload } = validPayload
    expect(patientFormSchema.safeParse(payload).success).toBe(true)
  })

  it('rejects a missing first_name', () => {
    const { first_name: _omitted, ...payload } = validPayload
    const result = patientFormSchema.safeParse(payload)
    expect(result.success).toBe(false)
  })

  it('rejects a curp with fewer than 18 characters', () => {
    const result = patientFormSchema.safeParse({ ...validPayload, curp: 'GASO18051' })
    expect(result.success).toBe(false)
  })

  it('rejects a birth date after today with the same message as the server', () => {
    const result = patientFormSchema.safeParse({ ...validPayload, birth_date: '2999-01-10' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe('La fecha de nacimiento no puede ser posterior a hoy.')
  })

  it('accepts a birth date of today', () => {
    expect(patientFormSchema.safeParse({ ...validPayload, birth_date: todayLocalDateString() }).success).toBe(true)
  })

  it('accepts an 18-character curp', () => {
    const result = patientFormSchema.safeParse({ ...validPayload, curp: 'GASO180514MDFRPN09' })
    expect(result.success).toBe(true)
  })
})

describe('patientFullName', () => {
  it('joins all three name parts when present', () => {
    expect(patientFullName(validPayload)).toBe('Sofía García López')
  })

  it('omits the maternal surname when absent (D-13)', () => {
    expect(
      patientFullName({ first_name: 'Sofía', last_name_paternal: 'García', last_name_maternal: null })
    ).toBe('Sofía García')
  })

  it('omits the maternal surname when it is an empty string', () => {
    expect(
      patientFullName({ first_name: 'Sofía', last_name_paternal: 'García', last_name_maternal: '' })
    ).toBe('Sofía García')
  })
})
