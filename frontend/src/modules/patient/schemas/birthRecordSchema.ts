import { cmToMillimetres } from '@/modules/nutrition/utils/nutritionalStatus'
import type { IEntity } from '@/shared/interfaces/Entity'
import { z } from 'zod'

const optionalRangedInt = (min: number, max: number) =>
  z
    .number()
    .int('Debe ser un número entero')
    .min(min, `El mínimo es ${min}`)
    .max(max, `El máximo es ${max}`)
    .nullable()
    .optional()

export const birthRecordFormSchema = z.object({
  patient_id: z.string().min(1),
  gestational_age_weeks: optionalRangedInt(20, 44),
  birth_weight_grams: optionalRangedInt(400, 7000),
  // Captured in cm with one decimal, as on the birth certificate; stored in mm
  // (QA 2026-10-25 D11). See toBirthRecordPayload.
  birth_length_cm: z
    .number()
    .min(20, 'El mínimo es 20 cm')
    .max(65, 'El máximo es 65 cm')
    .refine((cm) => Math.abs(cm * 10 - Math.round(cm * 10)) < 1e-9, 'Usa como máximo un decimal')
    .nullable()
    .optional(),
  prenatal_visit_count: optionalRangedInt(0, 40),
  had_pregnancy_complication: z.boolean().nullable().optional(),
  had_delivery_complication: z.boolean().nullable().optional(),
  nicu_days: optionalRangedInt(0, 365),
  mother_age_at_birth_years: optionalRangedInt(10, 60),
  early_breastfeeding: z.boolean().nullable().optional(),
  breastfeeding_months: optionalRangedInt(0, 71),
})

export type BirthRecordPayload = Omit<BirthRecordFormValues, 'birth_length_cm'> & {
  birth_length_mm: number | null
}

/** Form values → API body: the birth length goes back to millimetres. */
export function toBirthRecordPayload({
  birth_length_cm,
  ...rest
}: BirthRecordFormValues): BirthRecordPayload {
  return {
    ...rest,
    birth_length_mm:
      birth_length_cm === null || birth_length_cm === undefined
        ? null
        : cmToMillimetres(birth_length_cm),
  }
}

/** Stored millimetres → the centimetres shown in the form. */
export function birthLengthCm(millimetres: number | null | undefined): number | null {
  return millimetres === null || millimetres === undefined ? null : millimetres / 10
}

export interface IBirthRecord extends IEntity {
  patient_id: string
  gestational_age_weeks?: number | null
  birth_weight_grams?: number | null
  birth_length_mm?: number | null
  prenatal_visit_count?: number | null
  had_pregnancy_complication?: boolean | null
  had_delivery_complication?: boolean | null
  nicu_days?: number | null
  mother_age_at_birth_years?: number | null
  early_breastfeeding?: boolean | null
  breastfeeding_months?: number | null
}

export type BirthRecordFormValues = z.infer<typeof birthRecordFormSchema>

/** REQ-CH-007 / REQ-XC-006 — tri-state Sí/No/Se ignora, nunca un default false. */
export type TriState = 'yes' | 'no' | 'unknown'

export function booleanToTriState(value: boolean | null | undefined): TriState {
  if (value === true) return 'yes'
  if (value === false) return 'no'
  return 'unknown'
}

export function triStateToBoolean(value: TriState): boolean | null {
  if (value === 'yes') return true
  if (value === 'no') return false
  return null
}
