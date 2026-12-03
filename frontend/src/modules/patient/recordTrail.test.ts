import { resolveTestBack, restoreTrail } from '@/modules/patient/recordTrail'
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

describe('restoreTrail', () => {
  const here = { pathname: '/screening/s-1', search: '' }
  const stored = JSON.stringify([{ pathname: '/follow-up', search: '?page=2' }, here])

  it('comes back after a reload', () => {
    expect(restoreTrail(stored, 1, here)).toHaveLength(2)
  })

  it.each([
    ['another screen at that position', stored, 0],
    ['nothing stored', null, 1],
    ['unreadable storage', '{', 1],
  ])('starts empty with %s', (_case, value, index) => {
    expect(restoreTrail(value, index, here)).toEqual([])
  })
})
