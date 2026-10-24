import type { PatientFormValues, IPatient } from '@/modules/patient/schema'
import { apiClient } from '@/shared/api/apiClient'
import { createCrudApi } from '@/shared/api/resourceApi'

export const PatientResource = createCrudApi<
  IPatient,
  PatientFormValues,
  Record<string, unknown>,
  {
    // edi-stimulation-sessions (D12) — remote SearchSelect for the session
    // subject / group-enrollment patient pickers. Never exposed via /selects
    // (PII/volume smell, clinic D12 precedent).
    searchByTerm: (_term: string) => Promise<IPatient[]>
  }
>({
  basePath: '/patient',
  customMethods: (basePath) => ({
    searchByTerm: async (term) => {
      const { data } = await apiClient.post<{ data: IPatient[] }>(`${basePath}/search?limit=8`, {
        search: { value: term },
      })
      return data.data
    },
  }),
})
