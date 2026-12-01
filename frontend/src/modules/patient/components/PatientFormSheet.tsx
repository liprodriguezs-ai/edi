import { Button } from '@/components/ui/button'
import { PatientFormFields } from '@/modules/patient/components/PatientFormFields'
import { usePatientForm } from '@/modules/patient/hooks/usePatientForm'
import type { IPatient } from '@/modules/patient/schema'
import { Modal } from '@/shared/components/Modal'
import { CrudMode } from '@/shared/enums/CrudMode'

interface PatientFormSheetProps {
  isOpen: boolean
  /** The patient to edit; without it the panel registers a new one. */
  patient?: IPatient
  onClose: () => void
  /** Called with the saved patient, before the panel closes. */
  onSaved?: (_patient: IPatient) => void
}

/**
 * The patient form in a side panel, so the user stays where they were: "Editar"
 * inside the patient record, or "Nuevo paciente" while booking or registering a
 * walk-in (QA 2026-10-25 D10). Full width on phones, a side panel from tablet up.
 */
export function PatientFormSheet(props: PatientFormSheetProps) {
  if (!props.isOpen) return null
  return <OpenPatientFormSheet {...props} />
}

function OpenPatientFormSheet({ patient, onClose, onSaved }: PatientFormSheetProps) {
  const isEdit = Boolean(patient)
  const { form, submit, isSaving } = usePatientForm({
    mode: isEdit ? CrudMode.EDIT : CrudMode.CREATE,
    entity: patient ?? null,
    onSaved: (saved) => {
      onSaved?.(saved)
      onClose()
    },
  })

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={isEdit ? 'Editar paciente' : 'Nuevo paciente'}
      description='Datos generales del expediente'
      size='lg'
      footer={
        <>
          <Button type='button' variant='outline' onClick={onClose} disabled={isSaving}>
            Cancelar
          </Button>
          <Button type='button' onClick={() => void submit()} loading={isSaving}>
            {isSaving ? 'Guardando…' : isEdit ? 'Actualizar' : 'Registrar'}
          </Button>
        </>
      }
    >
      <form onSubmit={(e) => void submit(e)}>
        <PatientFormFields form={form} isSaving={isSaving} curpMismatch={patient?.curp_mismatch} />
      </form>
    </Modal>
  )
}
