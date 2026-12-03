import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel, FieldGrid } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { ApiError, formatApiErrorMessage } from '@/shared/api/apiClient'
import {
  birthLengthCm,
  birthRecordFormSchema,
  booleanToTriState,
  toBirthRecordPayload,
  triStateToBoolean,
  type BirthRecordFormValues,
  type IBirthRecord,
  type TriState,
} from '@/modules/patient/schemas/birthRecordSchema'
import { BirthRecordResource } from '@/modules/patient/services/BirthRecordResource'
import { UnsavedChangesGuard } from '@/shared/components/UnsavedChangesGuard'
import { useMultiplePermissions } from '@/shared/hooks/usePermissions'
import { toast } from '@/shared/hooks/useToast'
import { patientQueryKey } from '@/modules/patient/hooks/usePatientRecord'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm, type DefaultValues } from 'react-hook-form'
import { InlineLoading } from '@/shared/components/molecules/InlineLoading'

const RECORD_PARAMS = ['tab'] as const

interface BirthRecordFormProps {
  patientId: string
}

const NUMBER_FIELDS: Array<{
  name: keyof BirthRecordFormValues
  label: string
  min: number
  max: number
  step?: number
  colSpan?: 4 | 6 | 12
}> = [
  {
    name: 'gestational_age_weeks',
    label: 'Edad gestacional (semanas)',
    min: 20,
    max: 44,
    colSpan: 4,
  },
  { name: 'birth_weight_grams', label: 'Peso al nacer (g)', min: 400, max: 7000, colSpan: 4 },
  {
    name: 'birth_length_cm',
    label: 'Talla al nacer (cm)',
    min: 20,
    max: 65,
    step: 0.1,
    colSpan: 4,
  },
  { name: 'prenatal_visit_count', label: 'Consultas prenatales', min: 0, max: 40, colSpan: 4 },
  { name: 'nicu_days', label: 'Días en UCIN', min: 0, max: 365, colSpan: 4 },
  {
    name: 'mother_age_at_birth_years',
    label: 'Edad de la madre al parto (años)',
    min: 10,
    max: 60,
    colSpan: 4,
  },
  { name: 'breastfeeding_months', label: 'Meses de lactancia', min: 0, max: 71, colSpan: 4 },
]

const TRI_STATE_FIELDS: Array<{
  name: 'had_pregnancy_complication' | 'had_delivery_complication' | 'early_breastfeeding'
  label: string
}> = [
  { name: 'had_pregnancy_complication', label: 'Complicación durante el embarazo' },
  { name: 'had_delivery_complication', label: 'Complicación durante el parto' },
  { name: 'early_breastfeeding', label: 'Lactancia iniciada temprano' },
]

/**
 * REQ-CH-007 — antecedentes perinatales. Cada campo es NULLABLE y "se ignora"
 * (desconocido) MUST be distinguishable de false/0 (D7/D-14): los booleanos
 * usan un tri-state Sí/No/Se ignora, nunca un checkbox binario.
 */
export function BirthRecordForm({ patientId }: BirthRecordFormProps) {
  const queryClient = useQueryClient()
  const [record, setRecord] = useState<IBirthRecord | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  // Perinatal history is clinical: read-only without the birth_record write
  // abilities (front desk, odd/tasks/edi-agenda.md S16). The server enforces it.
  const permissions = useMultiplePermissions({
    canCreate: 'create.birth_record',
    canUpdate: 'update.birth_record',
  })

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    BirthRecordResource.search({
      filters: [{ field: 'patient_id', operator: '=', value: patientId }],
    })
      .then((response) => {
        if (!cancelled) setRecord(response.data[0] ?? null)
      })
      .catch(() => {
        if (!cancelled) toast.error('No se pudieron cargar los antecedentes perinatales')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [patientId])

  const defaultValues = useMemo<BirthRecordFormValues>(
    () => ({
      patient_id: patientId,
      gestational_age_weeks: record?.gestational_age_weeks ?? null,
      birth_weight_grams: record?.birth_weight_grams ?? null,
      birth_length_cm: birthLengthCm(record?.birth_length_mm),
      prenatal_visit_count: record?.prenatal_visit_count ?? null,
      had_pregnancy_complication: record?.had_pregnancy_complication ?? null,
      had_delivery_complication: record?.had_delivery_complication ?? null,
      nicu_days: record?.nicu_days ?? null,
      mother_age_at_birth_years: record?.mother_age_at_birth_years ?? null,
      early_breastfeeding: record?.early_breastfeeding ?? null,
      breastfeeding_months: record?.breastfeeding_months ?? null,
    }),
    [patientId, record]
  )

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<BirthRecordFormValues>({
    resolver: zodResolver(birthRecordFormSchema),
    defaultValues: defaultValues as DefaultValues<BirthRecordFormValues>,
  })

  useEffect(() => {
    reset(defaultValues)
  }, [reset, defaultValues])

  const doSubmit = handleSubmit(async (values) => {
    setIsSaving(true)
    try {
      const payload = toBirthRecordPayload(values)
      const saved = record
        ? await BirthRecordResource.update(record.id, payload)
        : await BirthRecordResource.create(payload)
      setRecord(saved)
      // The record header reads the gestational age for the corrected age (D12).
      void queryClient.invalidateQueries({ queryKey: patientQueryKey(patientId) })
      toast.success('Antecedentes perinatales guardados')
    } catch (err) {
      if (err instanceof ApiError) {
        const { title, description } = formatApiErrorMessage(err)
        toast.error(title, description)
      } else {
        toast.error('No se pudieron guardar los antecedentes perinatales')
      }
    } finally {
      setIsSaving(false)
    }
  })

  if (isLoading) {
    return <InlineLoading name='birth-record-form' lines={4} />
  }

  const canWrite = record ? permissions.canUpdate : permissions.canCreate
  const isLocked = isSaving || !canWrite
  const submitLabel = record ? 'Actualizar' : 'Guardar'

  return (
    <form onSubmit={(e) => void doSubmit(e)} className='space-y-6'>
      <UnsavedChangesGuard when={isDirty && canWrite} params={RECORD_PARAMS} />
      <FieldGroup>
        <FieldGrid>
          {NUMBER_FIELDS.map((f) => (
            <Field key={f.name} className={`col-span-12 ${f.colSpan === 4 ? 'md:col-span-4' : ''}`}>
              <FieldLabel htmlFor={`birth-${f.name}`}>{f.label}</FieldLabel>
              <Input
                id={`birth-${f.name}`}
                type='number'
                step={f.step ?? 1}
                placeholder='Se ignora'
                disabled={isLocked}
                {...register(f.name, {
                  setValueAs: (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
                })}
              />
              <FieldError>
                {(errors[f.name] as { message?: string } | undefined)?.message}
              </FieldError>
            </Field>
          ))}
        </FieldGrid>
      </FieldGroup>

      <div className='space-y-4'>
        {TRI_STATE_FIELDS.map((f) => (
          <Field key={f.name}>
            <FieldLabel>{f.label}</FieldLabel>
            <Controller
              name={f.name}
              control={control}
              render={({ field }) => (
                <RadioGroup
                  value={booleanToTriState(field.value)}
                  onValueChange={(v) => field.onChange(triStateToBoolean(v as TriState))}
                  className='flex flex-row gap-6'
                  disabled={isLocked}
                >
                  <div className='flex items-center gap-2'>
                    <RadioGroupItem value='yes' id={`${f.name}-yes`} />
                    <Label htmlFor={`${f.name}-yes`}>Sí</Label>
                  </div>
                  <div className='flex items-center gap-2'>
                    <RadioGroupItem value='no' id={`${f.name}-no`} />
                    <Label htmlFor={`${f.name}-no`}>No</Label>
                  </div>
                  <div className='flex items-center gap-2'>
                    <RadioGroupItem value='unknown' id={`${f.name}-unknown`} />
                    <Label htmlFor={`${f.name}-unknown`}>Se ignora</Label>
                  </div>
                </RadioGroup>
              )}
            />
          </Field>
        ))}
      </div>

      {canWrite ? (
        <div className='flex justify-end'>
          <Button type='submit' loading={isSaving}>
            {isSaving ? 'Guardando…' : submitLabel}
          </Button>
        </div>
      ) : (
        <p className='text-sm text-muted-foreground'>
          Sólo lectura: los antecedentes perinatales los captura el personal clínico.
        </p>
      )}
    </form>
  )
}
