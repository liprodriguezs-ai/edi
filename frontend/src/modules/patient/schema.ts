import type { IEntity } from '@/shared/interfaces/Entity'
import { z } from 'zod'

export const patientFormSchema = z.object({
  first_name: z.string().min(1, 'El nombre es requerido'),
  last_name_paternal: z.string().min(1, 'El primer apellido es requerido'),
  last_name_maternal: z.string().optional(),
  birth_date: z.string().min(1, 'La fecha de nacimiento es requerida'),
  sex_id: z.string().min(1, 'El sexo es requerido'),
  curp: z
    .string()
    .optional()
    .refine((v) => !v || v.trim() === '' || v.trim().length === 18, {
      message: 'El CURP debe tener 18 caracteres',
    }),
  institutional_code: z.string().max(200, 'Máximo 200 caracteres').optional(),
  is_schooled: z.boolean(),
  notes: z.string().optional(),
})

export interface IPatient extends IEntity {
  first_name: string
  last_name_paternal: string
  last_name_maternal?: string | null
  birth_date: string
  /** Calendar age computed by the API, e.g. "3 años 7 meses 12 días". */
  age_label?: string | null
  sex_id: string
  curp?: string | null
  curp_mismatch?: boolean
  /** No. Expediente — assigned by the server, read-only. */
  record_number: number
  /** Código institucional — free text, editable, may repeat between patients. */
  institutional_code?: string | null
  health_center_id: string
  is_schooled: boolean
  notes?: string | null
  sex?: { id: string; name: string } | null
  health_center?: { id: string; name: string } | null
}

export type PatientFormValues = z.infer<typeof patientFormSchema>

/** Construye el nombre completo mostrando solo lo que existe (D-13). */
export function patientFullName(patient: Pick<IPatient, 'first_name' | 'last_name_paternal' | 'last_name_maternal'>): string {
  return [patient.first_name, patient.last_name_paternal, patient.last_name_maternal]
    .filter((part) => part && part.trim() !== '')
    .join(' ')
}
