import type { IBankItem, IScreeningItemBank } from '@/modules/screening/schema'
import { describe, expect, it } from 'vitest'
import { platesInUse } from './ediPlates'

function item(id: string, question: string): IBankItem {
  return {
    screening_item_id: id,
    code: id,
    question,
    is_alternate: false,
    locked: false,
    locked_reason: null,
    options: [],
  }
}

function bank(questions: string[]): IScreeningItemBank {
  return {
    applied_age_group_code: 'G1',
    areas: [
      {
        development_area_id: 'area-le',
        code: 'LE',
        name: 'Lenguaje',
        items: questions.map((question, index) => item(`i${index}`, question)),
      },
    ],
    risk_factors: [],
  }
}

describe('platesInUse', () => {
  it('returns no plates when no item of the group cites one', () => {
    expect(platesInUse(bank(['Sigue con la mirada un objeto']), {})).toEqual([])
  })

  it('reads a single plate cited by an item', () => {
    expect(platesInUse(bank(['Si se le pregunta, puede señalarlo (Lámina A)']), {})).toEqual(['A'])
  })

  it('reads every plate of a list, in order and without duplicates', () => {
    expect(
      platesInUse(
        bank([
          'Cuando habla, usa correctamente los plurales (Láminas B. C y D)',
          'Nombra objetos de las láminas D, B y C',
        ]),
        {},
      ),
    ).toEqual(['B', 'C', 'D'])
  })

  it('does not take a lowercase word after "lámina" as a plate', () => {
    expect(platesInUse(bank(['Señala la lámina de colores']), {})).toEqual([])
  })

  it('includes the plates of the previous group once its items are required', () => {
    const alternate = { 'area-le': [item('alt1', 'Señala en la Lámina A')] }
    expect(platesInUse(bank(['Sin material']), alternate)).toEqual(['A'])
  })
})
