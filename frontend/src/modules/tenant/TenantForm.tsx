import { useReportModalDirty } from '@/shared/components/modalContext'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet, FieldGrid } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  TENANT_STATUS_CONFIG,
  tenantFormSchema,
  type ITenant,
  type TenantFormValues,
  type TenantStatus,
} from '@/modules/tenant/schema'
import { TenantResource } from '@/modules/tenant/services/TenantResource'
import { useTenantStore } from '@/modules/tenant/store/tenantStore'
import { RequiredFieldsLegend } from '@/shared/components/RequiredFieldsLegend'
import { TimeZoneSelect } from '@/shared/components/TimeZoneSelect'
import { DEFAULT_TENANT_TIME_ZONE } from '@/shared/constants/timeZones'
import { CrudMode } from '@/shared/enums/CrudMode'
import { useBaseCrud } from '@/shared/hooks/useBaseCrud'
import type { IFormProps } from '@/shared/interfaces/Entity'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { FormFooter } from '@/shared/components/molecules/FormFooter'

/**
 * Edición de metadatos de un tenant existente: nombre, estado y zona horaria.
 *
 * La facturación (plan, método de pago, entitlements) se administra en el modal
 * de facturación del tenant, NO aquí. El alta de un tenant nuevo se hace en el
 * wizard (`TenantProvisionForm`) con la facturación integrada. Por eso este form
 * ya no expone los selects legacy de plan/tipo de pago (que además duplicaban
 * opciones) ni depende de `subscription_plan_id`.
 */
export const TenantForm = ({ mode, entity, onSuccess, onCancel, formId }: IFormProps<ITenant>) => {
  const defaultValues = useMemo<TenantFormValues>(
    () => ({
      name: entity?.name ?? '',
      status: entity?.status ?? 'activo',
      timezone: entity?.timezone ?? DEFAULT_TENANT_TIME_ZONE,
    }),
    [entity]
  )

  const crud = useBaseCrud<ITenant, TenantFormValues>({
    store: useTenantStore,
    resource: {
      save: TenantResource.create,
      update: TenantResource.update,
      delete: TenantResource.remove,
    },
    mode,
    entityId: entity?.id,
    initialData: entity,
  })

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isDirty },
  } = useForm<TenantFormValues>({
    resolver: zodResolver(tenantFormSchema),
    defaultValues,
  })
  useReportModalDirty(isDirty)

  useEffect(() => {
    reset(defaultValues)
  }, [reset, defaultValues])

  const onFormSubmit = handleSubmit(async (values) => {
    const result = await crud.submit(values)
    if (result) {
      onSuccess?.(result)
    }
  })

  const isSaving = crud.store.isSaving

  return (
    <form id={formId} onSubmit={onFormSubmit}>
      <FieldGroup>
        <RequiredFieldsLegend />
        <FieldSet>
          <FieldLegend>Información de la organización</FieldLegend>
          <FieldDescription>Datos del espacio de trabajo</FieldDescription>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor='tenant-name' required>
                Nombre
              </FieldLabel>
              <Input
                id='tenant-name'
                placeholder='Ingresa el nombre de la organización'
                {...register('name')}
                disabled={isSaving}
              />
              <FieldDescription>Identificador único del espacio de trabajo</FieldDescription>
              <FieldError>{errors.name?.message}</FieldError>
            </Field>

            <FieldGrid>
              <Field className='col-span-12 @md:col-span-6'>
                <FieldLabel required htmlFor='tenant-status'>
                  Estado
                </FieldLabel>
                <Controller
                  name='status'
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value || undefined}
                      onValueChange={field.onChange}
                      disabled={isSaving}
                    >
                      <SelectTrigger id='tenant-status' className='w-full'>
                        <SelectValue placeholder='Seleccionar estado...' />
                      </SelectTrigger>
                      <SelectContent>
                        {(
                          Object.entries(TENANT_STATUS_CONFIG) as [
                            TenantStatus,
                            (typeof TENANT_STATUS_CONFIG)[TenantStatus],
                          ][]
                        ).map(([value, config]) => (
                          <SelectItem key={value} value={value}>
                            {config.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError>{errors.status?.message}</FieldError>
              </Field>

              <Field className='col-span-12 @md:col-span-6'>
                <FieldLabel required htmlFor='tenant-timezone'>
                  Zona horaria
                </FieldLabel>
                <Controller
                  name='timezone'
                  control={control}
                  render={({ field }) => (
                    <TimeZoneSelect
                      id='tenant-timezone'
                      value={field.value}
                      onChange={field.onChange}
                      disabled={isSaving}
                    />
                  )}
                />
                <FieldDescription>
                  Las fechas y horas se mostrarán en esta zona horaria.
                </FieldDescription>
                <FieldError>{errors.timezone?.message}</FieldError>
              </Field>
            </FieldGrid>
          </FieldGroup>
        </FieldSet>

        {!formId && (
          <FormFooter>
            {onCancel && (
              <Button
                type='button'
                variant='outline'
                onClick={onCancel}
                disabled={isSaving}
                className='min-w-[80px]'
              >
                Cancelar
              </Button>
            )}
            <Button type='submit' disabled={isSaving} className='min-w-[100px]'>
              {isSaving
                ? mode === CrudMode.EDIT
                  ? 'Actualizando...'
                  : 'Creando...'
                : mode === CrudMode.EDIT
                  ? 'Actualizar'
                  : 'Crear'}
            </Button>
          </FormFooter>
        )}
      </FieldGroup>
    </form>
  )
}
