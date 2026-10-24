import type { IBankItem, IScreeningItemBank } from '@/modules/screening/schema'

export type EdiPlate = 'A' | 'B' | 'C' | 'D'

const PLATE_ORDER: readonly EdiPlate[] = ['A', 'B', 'C', 'D']

/**
 * "Lámina A", "Láminas B, C y D", "Láminas B. C y D" (sic, from the official
 * text). Letters must be uppercase so "lámina de colores" is not read as D.
 */
const PLATE_MENTION = /[Ll][áa]minas?\s+([A-D]\b(?:\s*(?:,|\.|y)\s*[A-D]\b)*)/g

function platesIn(question: string): EdiPlate[] {
  const found: EdiPlate[] = []
  for (const match of question.matchAll(PLATE_MENTION)) {
    found.push(...((match[1].match(/[A-D]/g) ?? []) as EdiPlate[]))
  }
  return found
}

/**
 * The láminas the evaluator needs for this screening: the ones cited by the
 * items of the applied group, plus those of the previous group once the
 * server asks for its items. The instrument text is the source of truth, so a
 * new edition that cites other plates needs no code change.
 */
export function platesInUse(
  bank: IScreeningItemBank,
  alternateRequired: Record<string, IBankItem[]>,
): EdiPlate[] {
  const questions = [
    ...bank.areas.flatMap((area) => area.items.map((item) => item.question)),
    ...bank.risk_factors.map((factor) => factor.question),
    ...Object.values(alternateRequired).flatMap((items) => items.map((item) => item.question)),
  ]
  const used = new Set(questions.flatMap(platesIn))
  return PLATE_ORDER.filter((plate) => used.has(plate))
}
