import type { PatientCaregiverFormValues, IPatientCaregiver } from '@/modules/caregiver/schema'
import { createCrudApi } from '@/shared/api/resourceApi'

export const PatientCaregiverResource = createCrudApi<IPatientCaregiver, PatientCaregiverFormValues>({
  basePath: '/patient_caregiver',
})
