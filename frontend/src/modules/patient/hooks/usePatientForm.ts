import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef } from 'react'
import { useForm, type DefaultValues } from 'react-hook-form'

import { patientQueryKey } from '@/modules/patient/hooks/usePatientRecord'
import { patientFormSchema, type IPatient, type PatientFormValues } from '@/modules/patient/schema'
import { PatientResource } from '@/modules/patient/services/PatientResource'
import { usePatientStore } from '@/modules/patient/store/patientStore'
import { CrudMode } from '@/shared/enums/CrudMode'
import { useBaseCrud } from '@/shared/hooks/useBaseCrud'

interface UsePatientFormOptions {
  mode: CrudMode
  /** The patient being edited; null while creating (or still loading). */
  entity: IPatient | null
  onSaved: (_patient: IPatient) => void
}

function toFormValues(entity: IPatient | null): PatientFormValues {
  return {
    first_name: entity?.first_name ?? '',
    last_name_paternal: entity?.last_name_paternal ?? '',
    last_name_maternal: entity?.last_name_maternal ?? '',
    birth_date: entity?.birth_date ?? '',
    sex_id: entity?.sex_id ?? '',
    curp: entity?.curp ?? '',
    institutional_code: entity?.institutional_code ?? '',
    is_schooled: entity?.is_schooled ?? false,
    notes: entity?.notes ?? '',
  }
}

/**
 * Create/edit patient form, shared by the create page and the edit panel of
 * the record. On save it refreshes the cached patient that the record page and
 * its sidebar menu read, then calls `onSaved`.
 */
export function usePatientForm({ mode, entity, onSaved }: UsePatientFormOptions) {
  const queryClient = useQueryClient()

  const crud = useBaseCrud<IPatient, PatientFormValues>({
    store: usePatientStore,
    resource: { save: PatientResource.create, update: PatientResource.update },
    mode,
    entityId: entity?.id,
    initialData: entity,
  })

  const defaultValues = useMemo(() => toFormValues(entity), [entity])

  const form = useForm<PatientFormValues>({
    resolver: zodResolver(patientFormSchema),
    defaultValues: defaultValues as DefaultValues<PatientFormValues>,
  })

  const { reset, handleSubmit } = form
  useEffect(() => {
    reset(defaultValues)
  }, [reset, defaultValues])

  // Saving (or discarding on purpose) leaves the form without the unsaved notice.
  const allowLeaveRef = useRef(false)

  const submit = handleSubmit(async (values) => {
    const result = await crud.submit(values)
    if (!result) return
    await queryClient.invalidateQueries({ queryKey: patientQueryKey(result.id) })
    allowLeaveRef.current = true
    onSaved(result)
  })

  return {
    form,
    submit,
    isSaving: crud.store.isSaving,
    isDirty: form.formState.isDirty,
    allowLeaveRef,
  }
}
