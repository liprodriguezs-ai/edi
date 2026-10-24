import { Button } from '@/components/ui/button'
import { PatientFormFields } from '@/modules/patient/components/PatientFormFields'
import { usePatientForm } from '@/modules/patient/hooks/usePatientForm'
import type { IPatient } from '@/modules/patient/schema'
import { Modal } from '@/shared/components/Modal'
import { CrudMode } from '@/shared/enums/CrudMode'

interface PatientFormSheetProps {
  isOpen: boolean
  patient: IPatient
  onClose: () => void
}

/**
 * "Editar" inside the patient record: the patient form in a side panel, so the
 * user stays in the record (and in the section they were on). Full width on
 * phones, a side panel from tablet up.
 */
export function PatientFormSheet(props: PatientFormSheetProps) {
  if (!props.isOpen) return null
  return <OpenPatientFormSheet {...props} />
}

function OpenPatientFormSheet({ patient, onClose }: PatientFormSheetProps) {
  const { form, submit, isSaving } = usePatientForm({ mode: CrudMode.EDIT, entity: patient, onSaved: onClose })

  return (
    <Modal
      isOpen
      onClose={onClose}
      title='Editar paciente'
      description='Datos generales del expediente'
      size='lg'
      footer={
        <>
          <Button type='button' variant='outline' onClick={onClose} disabled={isSaving}>
            Cancelar
          </Button>
          <Button type='button' onClick={() => void submit()} loading={isSaving}>
            {isSaving ? 'Guardando…' : 'Actualizar'}
          </Button>
        </>
      }
    >
      <form onSubmit={(e) => void submit(e)}>
        <PatientFormFields form={form} isSaving={isSaving} curpMismatch={patient.curp_mismatch} />
      </form>
    </Modal>
  )
}
