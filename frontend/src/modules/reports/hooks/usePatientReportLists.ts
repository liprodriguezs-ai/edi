import type { IEdiConcentrateRow, IGeneralReportRow } from '@/modules/reports/schema'
import {
  EdiConcentrateResource,
  GeneralReportResource,
} from '@/modules/reports/services/PatientReportResource'
import {
  useEdiConcentrateStore,
  useGeneralReportStore,
} from '@/modules/reports/store/patientReportStores'
import { useListMemory } from '@/shared/hooks/useListMemory'
import { useBaseList } from '@/shared/hooks/useBaseList'

/** S4 — Concentrado EDI: one row per patient with a counted Prueba EDI. */
export function useEdiConcentrateList() {
  const memory = useListMemory()
  return useBaseList<IEdiConcentrateRow>({
    memory,
    store: useEdiConcentrateStore,
    resource: EdiConcentrateResource,
    autoInit: true,
  })
}

/** S4 — Reporte general: census of children under 5. */
export function useGeneralReportList() {
  const memory = useListMemory()
  return useBaseList<IGeneralReportRow>({
    memory,
    store: useGeneralReportStore,
    resource: GeneralReportResource,
    autoInit: true,
  })
}
