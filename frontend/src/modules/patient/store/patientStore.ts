import type { IPatient } from '@/modules/patient/schema'
import { createEntityStore } from '@/shared/store/EntityStore'

export const usePatientStore = createEntityStore<IPatient>('patient')
