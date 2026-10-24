import type {
  IPatientReportQuery,
  IEdiConcentrateRow,
  IGeneralReportRow,
} from '@/modules/reports/schema'
import { apiClient } from '@/shared/api/apiClient'
import { createCrudApi } from '@/shared/api/resourceApi'
import type { PaginatedResponse } from '@/shared/interfaces/Entity'
import type { Filter, Search } from '@/shared/interfaces/list.types'

/** Filter fields the per-patient report pages put in `paramsSearch.filters`. */
export const PATIENT_REPORT_FILTER = {
  LAST_TEST_FROM: 'last_screening_from',
  LAST_TEST_TO: 'last_screening_to',
} as const

interface PatientReportListParams {
  page?: unknown
  limit?: unknown
  filters?: Filter[]
  search?: Search | null
}

const stringValue = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined

/**
 * Translates useBaseList's Orion-style params (filters/search/page/limit)
 * into the GET query string of `/reports/edi-concentrate` and
 * `/reports/general` (and their `/export`). Pure — unit tested.
 */
export function toPatientReportQuery(params: PatientReportListParams): IPatientReportQuery {
  const query: IPatientReportQuery = {}

  if (typeof params.page === 'number') query.page = params.page
  if (typeof params.limit === 'number') query.limit = params.limit

  const search = stringValue(params.search?.value)
  if (search) query.search = search.trim()

  for (const filter of params.filters ?? []) {
    if (filter.field === PATIENT_REPORT_FILTER.LAST_TEST_FROM) query.from = stringValue(filter.value)
    if (filter.field === PATIENT_REPORT_FILTER.LAST_TEST_TO) query.to = stringValue(filter.value)
  }

  return query
}

/**
 * Read-only per-patient report resource. These endpoints are plain GETs (not
 * Orion resources), so `search` is overridden to call GET with the mapped
 * query string, and `exportXlsx` downloads the same filtered rows (all pages).
 */
function createPatientReportResource<TRow extends IGeneralReportRow>(basePath: string) {
  return createCrudApi<
    TRow,
    TRow,
    Record<string, unknown>,
    {
      search: (_params: Record<string, unknown>) => Promise<PaginatedResponse<TRow>>
      exportXlsx: (_query: IPatientReportQuery) => Promise<Blob>
    }
  >({
    basePath,
    customMethods: (path) => ({
      search: async (params: Record<string, unknown>) => {
        const { data } = await apiClient.get<PaginatedResponse<TRow>>(path, {
          params: toPatientReportQuery(params as PatientReportListParams),
        })
        return data
      },
      exportXlsx: async (query: IPatientReportQuery) => {
        const { data } = await apiClient.get<Blob>(`${path}/export`, {
          params: query,
          responseType: 'blob',
          timeout: 0,
        })
        return data
      },
    }),
  })
}

export const EdiConcentrateResource = createPatientReportResource<IEdiConcentrateRow>(
  '/reports/edi-concentrate'
)

export const GeneralReportResource =
  createPatientReportResource<IGeneralReportRow>('/reports/general')
