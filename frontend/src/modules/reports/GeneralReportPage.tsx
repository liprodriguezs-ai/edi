import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { PatientRecordLink } from '@/modules/patient/components/PatientRecordLink'
import { cn } from '@/lib/utils'
import { PatientReportFilters } from '@/modules/reports/components/PatientReportFilters'
import { ExportExcelButton } from '@/modules/reports/components/ExportExcelButton'
import {
  NutritionCells,
  ScreeningCells,
  STICKY_CELL,
} from '@/modules/reports/components/ReportCells'
import { usePatientReportExport } from '@/modules/reports/hooks/usePatientReportExport'
import { useGeneralReportList } from '@/modules/reports/hooks/usePatientReportLists'
import { GeneralReportResource } from '@/modules/reports/services/PatientReportResource'
import { useGeneralReportStore } from '@/modules/reports/store/patientReportStores'
import { PageHeader } from '@/shared/components/atoms/PageHeader'
import { TableEmptyState } from '@/shared/components/molecules/TableEmptyState'
import { TableLoadingState } from '@/shared/components/molecules/TableLoadingState'
import { Pagination } from '@/shared/components/Pagination'
import { displayFormatDate } from '@/shared/utils/dateHelper'
import { Panel } from '@/shared/components/molecules/Panel'

const GROUP_HEAD = 'text-center border-x'

/**
 * S4(b) — "Reporte general" (legacy /censos/ninosano, censo de menores de
 * 5 años): latest measurement with P/T, P/E, T/E, caregiver and the
 * previous and last Prueba EDI of every patient.
 */
export function GeneralReportPage() {
  const { onPageChanged, onSearch, onReset, paramsSearch } = useGeneralReportList()
  const entities = useGeneralReportStore((s) => s.entities)
  const pagination = useGeneralReportStore((s) => s.pagination)
  const isLoading = useGeneralReportStore((s) => s.isLoading)
  const { onExport, isExporting } = usePatientReportExport(
    GeneralReportResource,
    paramsSearch,
    'Reporte general'
  )

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <PageHeader
          title='Reporte general'
          description='Censo de pacientes menores de 5 años: medición, estado nutricional y Prueba EDI'
        />
        <ExportExcelButton
          permission='report.general_report'
          isExporting={isExporting}
          onExport={onExport}
        />
      </div>

      <section className='space-y-6'>
        <PatientReportFilters paramsSearch={paramsSearch} onSearch={onSearch} onReset={onReset} />

        {isLoading ? (
          <TableLoadingState />
        ) : entities.length === 0 ? (
          <TableEmptyState
            icon='search'
            title='Sin pacientes para mostrar'
            description='No hay pacientes menores de 5 años que coincidan con los filtros.'
          />
        ) : (
          <>
            <Panel as='div' padding='none'>
              <Table className='min-w-max'>
                <TableHeader>
                  <TableRow>
                    <TableHead rowSpan={2} scope='col' className={cn(STICKY_CELL, 'min-w-56')}>
                      Paciente
                    </TableHead>
                    <TableHead rowSpan={2} scope='col'>
                      Fecha de nacimiento
                    </TableHead>
                    <TableHead rowSpan={2} scope='col'>
                      Edad
                    </TableHead>
                    <TableHead colSpan={6} scope='colgroup' className={GROUP_HEAD}>
                      Última medición
                    </TableHead>
                    <TableHead rowSpan={2} scope='col'>
                      Cuidador
                    </TableHead>
                    <TableHead colSpan={2} scope='colgroup' className={GROUP_HEAD}>
                      Prueba EDI anterior
                    </TableHead>
                    <TableHead colSpan={2} scope='colgroup' className={GROUP_HEAD}>
                      Última prueba EDI
                    </TableHead>
                  </TableRow>
                  <TableRow>
                    <TableHead scope='col'>Fecha</TableHead>
                    <TableHead scope='col'>Peso</TableHead>
                    <TableHead scope='col'>Talla</TableHead>
                    <TableHead scope='col'>P/T</TableHead>
                    <TableHead scope='col'>P/E</TableHead>
                    <TableHead scope='col'>T/E</TableHead>
                    <TableHead scope='col'>Fecha</TableHead>
                    <TableHead scope='col'>Resultado</TableHead>
                    <TableHead scope='col'>Fecha</TableHead>
                    <TableHead scope='col'>Resultado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entities.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className={cn(STICKY_CELL, 'font-medium')}>
                        <div>
                          <PatientRecordLink patientId={row.id}>{row.patient_name}</PatientRecordLink>
                        </div>
                        <div className='font-mono text-xs text-muted-foreground'>
                          No. Exp. {row.record_number}{row.curp ? ` · ${row.curp}` : null}
                        </div>
                      </TableCell>
                      <TableCell className='font-mono tabular-nums whitespace-nowrap'>
                        {displayFormatDate(row.birth_date, 'mediumDate')}
                      </TableCell>
                      <TableCell className='whitespace-nowrap'>{row.age_label}</TableCell>
                      <NutritionCells nutrition={row.nutrition} />
                      <TableCell className='whitespace-nowrap'>
                        {row.caregiver_name ?? '—'}
                      </TableCell>
                      <ScreeningCells screening={row.previous_screening} />
                      <ScreeningCells screening={row.last_screening} />
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Panel>
            <Pagination pagination={pagination} onPageChanged={onPageChanged} />
          </>
        )}
      </section>
    </div>
  )
}
