import { Button } from '@/components/ui/button'
import { TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PatientRecordLink } from '@/modules/patient/components/PatientRecordLink'
import { useNominalReportList } from '@/modules/reports/hooks/useNominalReportList'
import { useNominalReportStore } from '@/modules/reports/store/nominalReportStore'
import { ResultColorPill } from '@/shared/components/atoms/ResultColorPill'
import { patientFullName } from '@/modules/patient/schema'
import type { IScreening } from '@/modules/screening/schema'
import { PageHeader } from '@/shared/components/atoms/PageHeader'
import { MultiSelectFilter } from '@/shared/components/filters/MultiSelectFilter'
import { ResponsiveDataTable } from '@/shared/components/molecules/ResponsiveDataTable'
import { TableEmptyState } from '@/shared/components/molecules/TableEmptyState'
import { TableLoadingState } from '@/shared/components/molecules/TableLoadingState'
import { PermissionGuard } from '@/shared/components/PermissionGuard'
import { Pagination } from '@/shared/components/Pagination'
import { SearchList } from '@/shared/components/SearchList'
import { CatalogType, useLazyCatalogs } from '@/shared/hooks/useCatalogs'
import { useInitOnce } from '@/shared/hooks/useInitOnce'
import { filterValues } from '@/shared/utils/filterValues'
import { displayFormatDate } from '@/shared/utils/dateHelper'
import { Download } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

const COLOR_REQUEST = { [CatalogType.RESULT_COLOR]: { _sort: 'sort_order' } }

/**
 * REQ-RPT-006/011 — nominal listing (PII surface, own permission). Same
 * lazy-filter pattern as ScreeningList; export honors the active filters
 * via `useBaseList().onReport()` (the house `/customReport` mechanism).
 */
export function NominalList() {
  const { onPageChanged, onSearch, onReset, onReport, isExporting, paramsSearch, isFiltered } =
    useNominalReportList()
  const { entities, pagination, isLoading } = useNominalReportStore()

  const [colorFilter, setColorFilter] = useState<string[]>(() =>
    filterValues(paramsSearch.filters, 'result_color_id')
  )

  const colorCatalog = useLazyCatalogs(useMemo(() => COLOR_REQUEST, []))

  useInitOnce(() => {
    if (colorFilter.length > 0) colorCatalog.enable()
  }, 'rememberedFilters')

  const applyFilters = useCallback(
    (next: { color?: string[] }) => {
      const color = next.color ?? colorFilter

      const filters: Array<{ field: string; operator: 'in'; value: string[] }> =
        color.length > 0 ? [{ field: 'result_color_id', operator: 'in', value: color }] : []

      onSearch({ filters })
    },
    [colorFilter, onSearch]
  )

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <PageHeader
          title='Listado nominal'
          description='Pruebas EDI aplicadas, con datos de identificación del paciente'
        />
        <PermissionGuard permission='report.screening'>
          <Button
            variant='outline'
            onClick={() => onReport('Screening', 'xlsx', 'Listado nominal')}
            loading={isExporting}
            className='flex items-center gap-2'
          >
            {!isExporting && <Download className='h-4 w-4' />}
            Exportar a Excel
          </Button>
        </PermissionGuard>
      </div>

      <section className='space-y-6'>
        <SearchList
          paramsSearch={paramsSearch}
          onSearch={onSearch}
          onReset={() => {
            setColorFilter([])
            onReset()
          }}
          placeholder='Buscar por nombre o CURP…'
        >
          <div className='flex flex-wrap gap-3'>
            <MultiSelectFilter
              label='Color global'
              options={(colorCatalog.catalogs[CatalogType.RESULT_COLOR] ?? []).map((item) => ({
                value: item.id,
                label: item.name,
              }))}
              value={colorFilter}
              onChange={(next) => {
                setColorFilter(next)
                applyFilters({ color: next })
              }}
              isLoading={colorCatalog.isLoading}
              onFirstOpen={colorCatalog.enable}
            />
          </div>
        </SearchList>

        {isLoading ? (
          <TableLoadingState />
        ) : entities.length === 0 ? (
          <TableEmptyState filtered={isFiltered} />
        ) : (
          <>
            <ResponsiveDataTable<IScreening>
              rows={entities}
              breakpoint='lg'
              header={
                <TableHeader>
                  <TableRow>
                    <TableHead scope='col'>Paciente</TableHead>
                    <TableHead scope='col'>CURP</TableHead>
                    <TableHead scope='col'>Fecha de visita</TableHead>
                    <TableHead scope='col'>Color global</TableHead>
                    <TableHead scope='col' className='hidden lg:table-cell'>
                      Situación
                    </TableHead>
                  </TableRow>
                </TableHeader>
              }
              renderRow={(entity) => (
                <TableRow key={entity.id}>
                  <TableCell className='font-medium'>
                    <PatientRecordLink patientId={entity.patient?.id}>
                      {entity.patient ? patientFullName(entity.patient) : '—'}
                    </PatientRecordLink>
                  </TableCell>
                  <TableCell className='font-mono'>{entity.patient?.curp ?? '—'}</TableCell>
                  <TableCell className='font-mono tabular-nums'>
                    {displayFormatDate(entity.visit?.visit_date, 'mediumDate')}
                  </TableCell>
                  <TableCell>
                    <ResultColorPill colorKey={entity.result_color?.key} />
                  </TableCell>
                  <TableCell className='hidden lg:table-cell'>
                    {entity.situation?.name ?? '—'}
                  </TableCell>
                </TableRow>
              )}
              renderCardTitle={(entity) => (
                <PatientRecordLink patientId={entity.patient?.id}>
                  {entity.patient ? patientFullName(entity.patient) : '—'}
                </PatientRecordLink>
              )}
              renderCardFields={(entity) => [
                {
                  label: 'CURP',
                  value: <span className='font-mono'>{entity.patient?.curp ?? '—'}</span>,
                },
                {
                  label: 'Color global',
                  value: <ResultColorPill colorKey={entity.result_color?.key} />,
                },
              ]}
            />
            <Pagination pagination={pagination} onPageChanged={onPageChanged} />
          </>
        )}
      </section>
    </div>
  )
}
