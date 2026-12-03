import { PageLoader } from '@/shared/components/PageLoader'
import { Button } from '@/components/ui/button'
import { EntityNotFound } from '@/shared/components/EntityNotFound'
import { PageHeader } from '@/shared/components/atoms/PageHeader'
import { FormCard } from '@/shared/components/molecules/FormCard'
import { PatientFormFields } from '@/modules/patient/components/PatientFormFields'
import { usePatientForm } from '@/modules/patient/hooks/usePatientForm'
import { UnsavedChangesGuard } from '@/shared/components/UnsavedChangesGuard'
import type { IPatient } from '@/modules/patient/schema'
import { PatientResource } from '@/modules/patient/services/PatientResource'
import { CrudMode } from '@/shared/enums/CrudMode'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'

/**
 * Create/edit patient as a full page, used from the patient list. Inside the
 * record, "Editar" opens `PatientFormSheet` instead, so the user never leaves
 * the record. Both share `usePatientForm` and `PatientFormFields`.
 */
export function PatientFormPage() {
  const { id } = useParams<{ id: string }>()
  // Another patient is another form.
  return <PatientPageForm key={id ?? 'new'} id={id} />
}

function PatientPageForm({ id }: { id: string | undefined }) {
  const navigate = useNavigate()
  const location = useLocation()
  const backTo = id ? `/patient/${id}` : '/patient'
  const mode = id ? CrudMode.EDIT : CrudMode.CREATE

  const [entity, setEntity] = useState<IPatient | null>(null)
  const [isLoadingEntity, setIsLoadingEntity] = useState(mode === CrudMode.EDIT)

  useEffect(() => {
    // isLoadingEntity already starts `true` in edit mode (react-hooks/set-state-in-effect).
    if (mode === CrudMode.EDIT && id) {
      PatientResource.show(id)
        .then(setEntity)
        .catch(() => setEntity(null))
        .finally(() => setIsLoadingEntity(false))
    }
  }, [mode, id])

  const { form, submit, isSaving, isDirty, allowLeaveRef } = usePatientForm({
    mode,
    entity,
    onSaved: (patient) => navigate(`/patient/${patient.id}`, { replace: true }),
  })

  if (isLoadingEntity) {
    return <PageLoader />
  }

  if (mode === CrudMode.EDIT && !entity) {
    return (
      <EntityNotFound
        title='No se encontró el expediente'
        backTo='/patient'
        backLabel='Volver a pacientes'
      />
    )
  }

  return (
    <div className='max-w-4xl space-y-6'>
      <UnsavedChangesGuard when={isDirty} allowRef={allowLeaveRef} />
      <PageHeader
        title={mode === CrudMode.EDIT ? 'Editar paciente' : 'Nuevo paciente'}
        description='Datos generales del expediente'
      />

      <form onSubmit={(e) => void submit(e)}>
        <FormCard
          footer={
            <>
              <Button type='button' variant='outline' onClick={() => (location.key === 'default' ? navigate(backTo) : navigate(-1))} disabled={isSaving}>
                Cancelar
              </Button>
              <Button type='submit' loading={isSaving}>
                {isSaving ? 'Guardando…' : mode === CrudMode.EDIT ? 'Actualizar' : 'Crear'}
              </Button>
            </>
          }
        >
          <PatientFormFields form={form} isSaving={isSaving} curpMismatch={entity?.curp_mismatch} />
        </FormCard>
      </form>
    </div>
  )
}
