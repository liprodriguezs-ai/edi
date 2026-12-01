import { recordHintCopy } from '@/modules/screening/utils/recordHintCopy'
import { describe, expect, it } from 'vitest'

describe('recordHintCopy', () => {
  it('words each perinatal datum', () => {
    expect(recordHintCopy({ source_field: 'prenatal_visit_count', value: 3 })).toBe('Expediente: 3 consultas prenatales')
    expect(recordHintCopy({ source_field: 'nicu_days', value: 1 })).toBe('Expediente: 1 día en UCIN')
    expect(recordHintCopy({ source_field: 'had_pregnancy_complication', value: true })).toBe(
      'Expediente: con complicaciones en el embarazo',
    )
    expect(recordHintCopy({ source_field: 'had_delivery_complication', value: false })).toBe(
      'Expediente: sin complicaciones en el parto',
    )
  })

  it('shows nothing without a datum', () => {
    expect(recordHintCopy(null)).toBeNull()
    expect(recordHintCopy({ source_field: 'unknown', value: 2 })).toBeNull()
  })
})
