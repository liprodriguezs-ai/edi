import { UnsavedChangesGuard } from '@/shared/components/UnsavedChangesGuard'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel, FieldGrid } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  healthCenterFormSchema,
  type HealthCenterFormValues,
  type IHealthCenter,
} from '@/modules/healthCenter/schema'
import { HealthCenterResource } from '@/modules/healthCenter/services/HealthCenterResource'
import { EntityNotFound } from '@/shared/components/EntityNotFound'
import { PageLoader } from '@/shared/components/PageLoader'
import { RequiredFieldsLegend } from '@/shared/components/RequiredFieldsLegend'
import { SearchSelect } from '@/shared/components/SearchSelect'
import { PageHeader } from '@/shared/components/atoms/PageHeader'
import { FormCard } from '@/shared/components/molecules/FormCard'
import { CatalogType, useCatalogs, type ICatalogItem } from '@/shared/hooks/useCatalogs'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { toast } from '@/shared/hooks/useToast'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'

export const MY_HEALTH_CENTER_QUERY_KEY = ['health_center', 'me'] as const
const ONBOARDING_CHECKLIST_QUERY_KEY = ['onboarding-checklist'] as const

const toFormValues = (center?: IHealthCenter | null): HealthCenterFormValues => ({
  name: center?.name ?? '',
  clues_code: center?.clues_code ?? '',
  municipality_id: center?.municipality_id ?? '',
  address: center?.address ?? '',
})

/**
 * "Mi centro": the organization operates a single health center. Confirming
 * its data is the onboarding step, so saving refreshes the checklist and
 * sends the user home instead of asking again.
 */
export function MyHealthCenterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const canEdit = usePermissions('update.health_center')

  const {
    data: center,
    isLoading,
    isError,
  } = useQuery({
    queryKey: MY_HEALTH_CENTER_QUERY_KEY,
    queryFn: () => HealthCenterResource.me(),
  })

  const defaultValues = useMemo(() => toFormValues(center), [center])

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<HealthCenterFormValues>({
    resolver: zodResolver(healthCenterFormSchema),
    defaultValues,
  })

  // Saving leaves the form without the unsaved notice.
  const allowLeaveRef = useRef(false)

  useEffect(() => {
    reset(defaultValues)
  }, [reset, defaultValues])

  const { catalogs, isLoading: isLoadingCatalogs } = useCatalogs({
    [CatalogType.MUNICIPALITY]: { _sort: 'name' },
  })

  const save = useMutation({
    mutationFn: (values: HealthCenterFormValues) =>
      HealthCenterResource.update(center?.id ?? '', {
        ...values,
        clues_code: values.clues_code?.trim() ? values.clues_code.trim() : undefined,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: MY_HEALTH_CENTER_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ONBOARDING_CHECKLIST_QUERY_KEY }),
      ])
      toast.success('Datos del centro de salud actualizados')
      allowLeaveRef.current = true
      navigate('/')
    },
    onError: () => toast.error('No se pudo guardar. Revisa los datos e intenta de nuevo.'),
  })

  if (isLoading) {
    return <PageLoader />
  }

  if (isError || !center) {
    return (
      <EntityNotFound
        variant='error'
        description='No se pudo cargar tu centro de salud.'
        backTo='/'
        backLabel='Ir al inicio'
      />
    )
  }

  const isSaving = save.isPending
  const isDisabled = isSaving || !canEdit

  return (
    <div className='space-y-6'>
      <UnsavedChangesGuard when={isDirty && canEdit} allowRef={allowLeaveRef} />
      <PageHeader
        title='Mi centro'
        description={
          canEdit
            ? 'Confirma los datos de la unidad médica donde trabajas.'
            : 'Datos de tu centro de salud. Solo el titular o el administrador pueden modificarlos.'
        }
      />

      <form
        className='max-w-4xl'
        onSubmit={(e) => void handleSubmit((values) => save.mutate(values))(e)}
        noValidate
      >
        <FormCard
          footer={
            canEdit && (
              <>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => (location.key === 'default' ? navigate('/') : navigate(-1))}
                  disabled={isSaving}
                >
                  Cancelar
                </Button>
                <Button type='submit' loading={isSaving}>
                  {isSaving ? 'Guardando…' : 'Guardar'}
                </Button>
              </>
            )
          }
        >
          <FieldGroup>
            {canEdit && <RequiredFieldsLegend />}
            <FieldGrid>
              <Field className='col-span-12 @2xl:col-span-6'>
                <FieldLabel htmlFor='health-center-name' required>
                  Nombre del centro de salud
                </FieldLabel>
                <Input id='health-center-name' disabled={isDisabled} {...register('name')} />
                <FieldError>{errors.name?.message}</FieldError>
              </Field>
              <Field className='col-span-12 @2xl:col-span-6'>
                <FieldLabel htmlFor='health-center-clues'>CLUES</FieldLabel>
                <Input
                  id='health-center-clues'
                  placeholder='DFSSA003962'
                  className='font-mono uppercase'
                  disabled={isDisabled}
                  {...register('clues_code')}
                />
                <FieldError>{errors.clues_code?.message}</FieldError>
              </Field>
              <Field className='col-span-12 @2xl:col-span-6'>
                <FieldLabel htmlFor='health-center-municipality' required>
                  Municipio
                </FieldLabel>
                <Controller
                  name='municipality_id'
                  control={control}
                  render={({ field }) => (
                    <SearchSelect<ICatalogItem>
                      id='health-center-municipality'
                      value={field.value || null}
                      onChange={(v) => field.onChange((v as string | null) ?? '')}
                      options={catalogs[CatalogType.MUNICIPALITY] ?? []}
                      isDisabled={isDisabled}
                      isLoading={isLoadingCatalogs}
                      invalid={Boolean(errors.municipality_id)}
                      placeholder='Seleccionar…'
                    />
                  )}
                />
                <FieldError>{errors.municipality_id?.message}</FieldError>
              </Field>
              <Field className='col-span-12'>
                <FieldLabel htmlFor='health-center-address' required>
                  Dirección
                </FieldLabel>
                <Textarea
                  id='health-center-address'
                  rows={3}
                  disabled={isDisabled}
                  {...register('address')}
                />
                <FieldError>{errors.address?.message}</FieldError>
              </Field>
            </FieldGrid>
          </FieldGroup>
        </FormCard>
      </form>
    </div>
  )
}
