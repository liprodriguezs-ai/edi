import { practitionerName } from '@/shared/utils/practitionerName'
import { describe, expect, it } from 'vitest'

describe('practitionerName', () => {
  it('uses the full name of the user', () => {
    expect(
      practitionerName({ user: { name: 'Mariana', full_name: 'Mariana López Hernández' } })
    ).toBe('Mariana López Hernández')
  })

  it('falls back to the first name, the catalog name, then the given fallback', () => {
    expect(practitionerName({ user: { name: 'Mariana' } })).toBe('Mariana')
    expect(practitionerName({ name: 'Profesional 1' })).toBe('Profesional 1')
    expect(practitionerName(null, 'Sin profesional')).toBe('Sin profesional')
  })
})
