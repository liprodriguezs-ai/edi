import { describe, expect, it } from 'vitest'

import { toAffectedAreaRows } from '@/modules/reports/utils/affectedAreas'

const NAMES = { MG: 'Motriz gruesa', LE: 'Lenguaje', CO: 'Conocimiento' }

describe('toAffectedAreaRows', () => {
  it('ordena las áreas de más a menos afectada (amarillo + rojo)', () => {
    const rows = toAffectedAreaRows(
      {
        MG: { green: 9, yellow: 1, red: 0 },
        LE: { green: 2, yellow: 4, red: 3 },
        CO: { green: 5, yellow: 2, red: 1 },
      },
      NAMES,
    )

    expect(rows).toEqual([
      { label: 'Lenguaje', 'amarillo+rojo': 7 },
      { label: 'Conocimiento', 'amarillo+rojo': 3 },
      { label: 'Motriz gruesa', 'amarillo+rojo': 1 },
    ])
  })

  it('usa el código del área cuando no tiene nombre conocido', () => {
    expect(toAffectedAreaRows({ XX: { green: 0, yellow: 1, red: 1 } }, NAMES)).toEqual([
      { label: 'XX', 'amarillo+rojo': 2 },
    ])
  })
})
