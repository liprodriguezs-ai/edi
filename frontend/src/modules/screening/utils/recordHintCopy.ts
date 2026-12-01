import type { IRecordHint } from '@/modules/screening/schema'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * QA C4: el dato de Antecedentes perinatales junto a un factor de riesgo que
 * se contesta a mano ("Expediente: 1 consulta prenatal"). Es sólo referencia;
 * el factor lo sigue contestando quien aplica la prueba.
 */
export function recordHintCopy(hint: IRecordHint | null | undefined): string | null {
  if (!hint) return null
  const { source_field: field, value } = hint

  if (typeof value === 'number') {
    if (field === 'prenatal_visit_count') return `Expediente: ${plural(value, 'consulta prenatal', 'consultas prenatales')}`
    if (field === 'nicu_days') return `Expediente: ${plural(value, 'día', 'días')} en UCIN`
    return null
  }

  if (field === 'had_pregnancy_complication') return `Expediente: ${value ? 'con' : 'sin'} complicaciones en el embarazo`
  if (field === 'had_delivery_complication') return `Expediente: ${value ? 'con' : 'sin'} complicaciones en el parto`
  return null
}
