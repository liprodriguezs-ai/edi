import { resolveTestBack } from '@/modules/patient/recordTrail'
import { describe, expect, it } from 'vitest'

const at = (pathname: string, search = '') => ({ pathname, search })

describe('resolveTestBack', () => {
  it('opened from a follow-up, returns to it like the sidebar does', () => {
    const trail = [at('/follow-up'), at('/follow-up/f-1'), at('/screening/s-1')]
    expect(resolveTestBack(trail, 2, 'p-1')).toMatchObject({ label: 'Volver al seguimiento', to: '/follow-up/f-1', delta: -1 })
  })

  it('opened from the record, steps back to it past the other screens of the test', () => {
    const trail = [at('/agenda'), at('/patient/p-1', '?tab=pruebas'), at('/screening/s-1'), at('/screening/s-1/apply')]
    expect(resolveTestBack(trail, 3, 'p-1')).toMatchObject({ label: 'Volver al expediente', delta: -2 })
  })

  it('with no history goes to the record, without a step back', () => {
    expect(resolveTestBack([], 0, 'p-1')).toMatchObject({ to: '/patient/p-1?tab=pruebas', delta: null })
  })

  it("never leads to a deleted patient's record", () => {
    const trail = [at('/patient/p-1'), at('/screening/s-1')]
    expect(resolveTestBack(trail, 1, null)).toMatchObject({ to: '/screening', delta: null })
  })
})
