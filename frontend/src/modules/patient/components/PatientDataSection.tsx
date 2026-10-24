import { PatientCaregiverPanel } from '@/modules/caregiver/components/PatientCaregiverPanel'
import { patientFullName, type IPatient } from '@/modules/patient/schema'
import { DescriptionItem, DescriptionList } from '@/shared/components/molecules/DescriptionList'
import { Panel } from '@/shared/components/molecules/Panel'
import { displayFormatDate } from '@/shared/utils/dateHelper'

/** "Datos y cuidadores" section of the patient record. */
export function PatientDataSection({ patient }: { patient: IPatient }) {
  return (
    <div className='space-y-6'>
      <DescriptionList columns={2}>
        <DescriptionItem label='Nombre completo' value={patientFullName(patient)} />
        <DescriptionItem
          label='CURP'
          value={patient.curp || '—'}
          mono
          hint={patient.curp_mismatch ? 'No coincide con fecha de nacimiento / sexo capturados' : undefined}
        />
        <DescriptionItem label='Fecha de nacimiento' value={displayFormatDate(patient.birth_date, 'mediumDate')} mono />
        <DescriptionItem label='Sexo' value={patient.sex?.name ?? '—'} />
        <DescriptionItem label='No. Expediente' value={patient.record_number} mono />
        <DescriptionItem label='Código institucional' value={patient.institutional_code || '—'} />
        <DescriptionItem label='Asiste a escuela/guardería' value={patient.is_schooled ? 'Sí' : 'No'} />
        <DescriptionItem label='Notas' value={patient.notes || '—'} />
      </DescriptionList>
      <Panel title='Cuidadores'>
        <PatientCaregiverPanel patientId={patient.id} />
      </Panel>
    </div>
  )
}
