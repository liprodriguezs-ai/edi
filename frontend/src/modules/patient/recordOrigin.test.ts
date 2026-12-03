import { resolveRecordOrigin } from '@/modules/patient/recordOrigin'
import { describe, expect, it } from 'vitest'

describe('resolveRecordOrigin', () => {
  it('keeps the query and the history state of the screen', () => {
    const state = { listSnapshot: { page: 2 } }
    expect(resolveRecordOrigin('/agenda', '?vista=mes', state)).toEqual({
      to: '/agenda?vista=mes',
      label: 'Volver a la agenda',
      name: 'Agenda',
      state,
    })
  })

  it.each([
    '/patient/p-1',
    '/screening/s-1',
    '/screening/s-1/apply',
    '/patient/new',
    '/patient/p-1/edit',
    '/acceso-denegado',
  ])('%s is not a place to return to', (path) => {
    expect(resolveRecordOrigin(path, '', null)).toBeNull()
  })
})
