import { PATIENT_REPORT_FILTER } from '@/modules/reports/services/PatientReportResource'
import { type DateRange, DateRangeFilter } from '@/shared/components/filters/DateRangeFilter'
import { SearchList } from '@/shared/components/SearchList'
import type { Filter, ISearchParams } from '@/shared/interfaces/list.types'
import { useCallback, useState } from 'react'

const EMPTY_RANGE: DateRange = { from: null, to: null, shortcut: null }

/** The date a remembered list came back filtered by. */
function filterDate(filters: Filter[] | undefined, field: string): string | null {
  const value: unknown = filters?.find((filter) => filter.field === field)?.value
  return typeof value === 'string' ? value : null
}

interface PatientReportFiltersProps {
  paramsSearch: ISearchParams
  onSearch: (_search?: Partial<ISearchParams>) => unknown
  onReset: () => unknown
}

/**
 * Shared filters of the per-patient reports: text search (name, CURP, ID)
 * and the date range of the patient's last Prueba EDI. No health center
 * filter: each organization has a single center.
 */
export function PatientReportFilters({ paramsSearch, onSearch, onReset }: PatientReportFiltersProps) {
  const [range, setRange] = useState<DateRange>(() => ({
    from: filterDate(paramsSearch.filters, PATIENT_REPORT_FILTER.LAST_TEST_FROM),
    to: filterDate(paramsSearch.filters, PATIENT_REPORT_FILTER.LAST_TEST_TO),
    shortcut: null,
  }))

  const applyFilters = useCallback(
    (next: { range?: DateRange }) => {
      const nextRange = next.range ?? range

      const filters: Filter[] = []
      if (nextRange.from) {
        filters.push({
          field: PATIENT_REPORT_FILTER.LAST_TEST_FROM,
          operator: '>=',
          value: nextRange.from,
        })
      }
      if (nextRange.to) {
        filters.push({
          field: PATIENT_REPORT_FILTER.LAST_TEST_TO,
          operator: '<=',
          value: nextRange.to,
        })
      }

      onSearch({ filters })
    },
    [range, onSearch]
  )

  const handleReset = useCallback(() => {
    setRange(EMPTY_RANGE)
    onReset()
  }, [onReset])

  return (
    <SearchList
      paramsSearch={paramsSearch}
      onSearch={onSearch}
      onReset={handleReset}
      placeholder='Buscar por nombre, CURP o ID…'
    >
      <div className='flex flex-wrap gap-3'>
        <DateRangeFilter
          label='Fecha de la última prueba EDI'
          value={range}
          shortcuts={[]}
          onChange={(next) => {
            setRange(next)
            applyFilters({ range: next })
          }}
        />
      </div>
    </SearchList>
  )
}
