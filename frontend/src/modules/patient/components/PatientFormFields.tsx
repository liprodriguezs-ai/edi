import {
  Field,
  FieldError,
  FieldGrid,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import type { PatientFormValues } from '@/modules/patient/schema'
import { RequiredFieldsLegend } from '@/shared/components/RequiredFieldsLegend'
import { SearchSelect } from '@/shared/components/SearchSelect'
import { CatalogType, useCatalogs, type ICatalogItem } from '@/shared/hooks/useCatalogs'
import { Controller, type UseFormReturn } from 'react-hook-form'

interface PatientFormFieldsProps {
  form: UseFormReturn<PatientFormValues>
  isSaving: boolean
  /** The stored CURP does not match the birth date / sex on file. */
  curpMismatch?: boolean
}

/**
 * Fields of the patient form. Mounting it = opening the form: the sex catalog
 * is requested here, never in the list or the record. Uses container variants
 * (`@lg:`, `@2xl:`), so it fits both the create page and the edit Sheet.
 */
export function PatientFormFields({ form, isSaving, curpMismatch = false }: PatientFormFieldsProps) {
  const {
    register,
    control,
    formState: { errors },
  } = form

  const { catalogs, isLoading: isLoadingCatalogs } = useCatalogs({
    [CatalogType.SEX]: { _sort: 'name' },
  })

  const column = 'col-span-12 @lg:col-span-6 @2xl:col-span-4'

  return (
    <FieldGroup>
      <RequiredFieldsLegend />
      <FieldSet>
        <FieldLegend>Identificación</FieldLegend>
        <FieldGrid>
          <Field className={column}>
            <FieldLabel htmlFor='patient-first_name' required>
              Nombre(s)
            </FieldLabel>
            <Input id='patient-first_name' disabled={isSaving} {...register('first_name')} />
            <FieldError>{errors.first_name?.message}</FieldError>
          </Field>
          <Field className={column}>
            <FieldLabel htmlFor='patient-last_name_paternal' required>
              Primer apellido
            </FieldLabel>
            <Input id='patient-last_name_paternal' disabled={isSaving} {...register('last_name_paternal')} />
            <FieldError>{errors.last_name_paternal?.message}</FieldError>
          </Field>
          <Field className={column}>
            <FieldLabel htmlFor='patient-last_name_maternal'>Segundo apellido</FieldLabel>
            <Input
              id='patient-last_name_maternal'
              placeholder='Opcional'
              disabled={isSaving}
              {...register('last_name_maternal')}
            />
            <FieldError>{errors.last_name_maternal?.message}</FieldError>
          </Field>
          <Field className={column}>
            <FieldLabel htmlFor='patient-birth_date' required>
              Fecha de nacimiento
            </FieldLabel>
            <Input id='patient-birth_date' type='date' disabled={isSaving} {...register('birth_date')} />
            <FieldError>{errors.birth_date?.message}</FieldError>
          </Field>
          <Field className={column}>
            <FieldLabel htmlFor='patient-sex_id' required>
              Sexo
            </FieldLabel>
            <Controller
              name='sex_id'
              control={control}
              render={({ field }) => (
                <SearchSelect<ICatalogItem>
                  id='patient-sex_id'
                  value={field.value || null}
                  onChange={(v) => field.onChange((v as string | null) ?? '')}
                  options={catalogs[CatalogType.SEX] ?? []}
                  isDisabled={isSaving}
                  isLoading={isLoadingCatalogs}
                  invalid={Boolean(errors.sex_id)}
                  placeholder='Seleccionar…'
                />
              )}
            />
            <FieldError>{errors.sex_id?.message}</FieldError>
          </Field>
          <Field className={column}>
            <FieldLabel htmlFor='patient-curp'>CURP</FieldLabel>
            <Input
              id='patient-curp'
              className='font-mono'
              placeholder='GASO180514MDFRPN09'
              disabled={isSaving}
              {...register('curp', {
                onChange: (e) => {
                  e.target.value = e.target.value.toUpperCase()
                },
              })}
            />
            <FieldError>{errors.curp?.message}</FieldError>
            {curpMismatch && (
              <p className='text-xs text-primary'>
                El CURP no coincide con la fecha de nacimiento o sexo capturados — revisa el dato.
              </p>
            )}
          </Field>
        </FieldGrid>
      </FieldSet>
      <FieldSeparator />
      <FieldSet>
        <FieldLegend>Datos adicionales</FieldLegend>
        <FieldGrid>
          <Field className={column}>
            <FieldLabel htmlFor='patient-institutional_code'>Código institucional</FieldLabel>
            <Input
              id='patient-institutional_code'
              maxLength={200}
              disabled={isSaving}
              {...register('institutional_code')}
            />
            <FieldError>{errors.institutional_code?.message}</FieldError>
          </Field>
          <Field className={column}>
            <FieldLabel htmlFor='patient-is_schooled'>Asiste a escuela/guardería</FieldLabel>
            <Controller
              name='is_schooled'
              control={control}
              render={({ field }) => (
                <Switch
                  id='patient-is_schooled'
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isSaving}
                />
              )}
            />
          </Field>
          <Field className='col-span-12'>
            <FieldLabel htmlFor='patient-notes'>Notas</FieldLabel>
            <Textarea id='patient-notes' rows={3} disabled={isSaving} {...register('notes')} />
            <FieldError>{errors.notes?.message}</FieldError>
          </Field>
        </FieldGrid>
      </FieldSet>
    </FieldGroup>
  )
}
