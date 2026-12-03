import { Button } from '@/components/ui/button'
import { TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pagination } from '@/shared/components/Pagination'
import { PermissionGuard } from '@/shared/components/PermissionGuard'
import { SearchList } from '@/shared/components/SearchList'
import { PageHeader } from '@/shared/components/atoms/PageHeader'
import { TableEmptyState } from '@/shared/components/molecules/TableEmptyState'
import { TableLoadingState } from '@/shared/components/molecules/TableLoadingState'
import { ResponsiveDataTable } from '@/shared/components/molecules/ResponsiveDataTable'
import { PatientRecordLink } from '@/modules/patient/components/PatientRecordLink'
import { patientFullName } from '@/modules/patient/schema'
import { ApplyVisitPickerDialog } from '@/modules/screening/components/ApplyVisitPickerDialog'
import { type IVisit } from '@/modules/visit/schema'
import { VisitResource } from '@/modules/visit/services/VisitResource'
import { useVisitStore } from '@/modules/visit/store/visitStore'
import { useBaseList } from '@/shared/hooks/useBaseList'
import { useListMemory } from '@/shared/hooks/useListMemory'
import { displayFormatDate } from '@/shared/utils/dateHelper'
import { ClipboardCheck } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { practitionerName } from '@/shared/utils/practitionerName'

/**
 * Bitácora global de visitas (worklist). Las visitas se REGISTRAN desde el
 * detalle del paciente (VisitFormModal, patient pre-bound, D12) — esta página es de
 * consulta/histórico.
 */
export function VisitListPage() {
  const navigate = useNavigate()
  const memory = useListMemory()

  const { onPageChanged, onSearch, onReset, paramsSearch, isFiltered } = useBaseList<IVisit>({
    memory,
    store: useVisitStore,
    resource: VisitResource,
    autoInit: true,
    initialSearch: {
      sort: [{ field: 'visit_date', direction: 'desc' }],
      includes: [
        { relation: 'patient' },
        { relation: 'practitioner' },
        { relation: 'practitioner.user' },
      ],
    },
  })

  const { entities, pagination, isLoading } = useVisitStore(
    useShallow((s) => ({ entities: s.entities, pagination: s.pagination, isLoading: s.isLoading }))
  )

  // edi-screening-ui (REQ-SUI-002) — row action to apply a screening for
  // this visit. Navigation only; the wizard route itself resolves
  // VISIT_ALREADY_SCREENED defensively.
  const [chosenGroupVisit, setChosenGroupVisit] = useState<IVisit | null>(null)

  const handleApplyScreening = useCallback(
    (visit: IVisit) => navigate(`/screening/apply/${visit.id}`),
    [navigate]
  )

  return (
    <div className='space-y-6'>
      <PageHeader
        title='Visitas'
        description='Historial de visitas registradas en tu organización'
      />

      <section className='space-y-6'>
        <SearchList
          paramsSearch={paramsSearch}
          onSearch={onSearch}
          onReset={onReset}
          placeholder='Buscar por folio o paciente…'
        />

        {isLoading ? (
          <TableLoadingState />
        ) : entities.length === 0 ? (
          <TableEmptyState filtered={isFiltered} />
        ) : (
          <>
            <ResponsiveDataTable<IVisit>
              rows={entities}
              breakpoint='lg'
              onRowClick={(visit) => visit.patient?.id && navigate(`/patient/${visit.patient.id}`)}
              header={
                <TableHeader>
                  <TableRow>
                    <TableHead scope='col'>Folio</TableHead>
                    <TableHead scope='col'>Paciente</TableHead>
                    <TableHead scope='col' className='hidden md:table-cell'>
                      Profesional
                    </TableHead>
                    <TableHead scope='col'>Fecha</TableHead>
                    <TableHead scope='col' className='text-right' />
                  </TableRow>
                </TableHeader>
              }
              renderRow={(visit) => (
                <TableRow key={visit.id} className='cursor-pointer'>
                  <TableCell className='font-mono font-medium'>{visit.receipt_number}</TableCell>
                  <TableCell>
                    <PatientRecordLink patientId={visit.patient?.id}>
                      {visit.patient ? patientFullName(visit.patient) : '—'}
                    </PatientRecordLink>
                  </TableCell>
                  <TableCell className='hidden md:table-cell'>
                    {practitionerName(visit.practitioner, '—')}
                  </TableCell>
                  <TableCell className='font-mono tabular-nums'>
                    {displayFormatDate(visit.visit_date, 'mediumDate')}
                  </TableCell>
                  {/* The row navigates to the patient; the action must not bubble into it. */}
                  <TableCell className='text-right' onClick={(e) => e.stopPropagation()}>
                    <PermissionGuard permission='create.screening'>
                      <Button variant='ghost' size='sm' onClick={() => handleApplyScreening(visit)}>
                        <ClipboardCheck className='h-4 w-4' />
                        Prueba EDI
                      </Button>
                      <Button variant='ghost' size='sm' onClick={() => setChosenGroupVisit(visit)}>
                        A elección
                      </Button>
                    </PermissionGuard>
                  </TableCell>
                </TableRow>
              )}
              renderCardTitle={(visit) => visit.receipt_number}
              renderCardFields={(visit) => [
                { label: 'Paciente', value: visit.patient ? patientFullName(visit.patient) : '—' },
                { label: 'Profesional', value: practitionerName(visit.practitioner, '—') },
                {
                  label: 'Fecha',
                  value: (
                    <span className='font-mono tabular-nums'>
                      {displayFormatDate(visit.visit_date, 'mediumDate')}
                    </span>
                  ),
                },
              ]}
              renderActions={(visit) => (
                <PermissionGuard permission='create.screening'>
                  <Button variant='ghost' size='sm' onClick={() => handleApplyScreening(visit)}>
                    <ClipboardCheck className='h-4 w-4' aria-hidden />
                    Prueba EDI
                  </Button>
                  <Button variant='ghost' size='sm' onClick={() => setChosenGroupVisit(visit)}>
                    A elección
                  </Button>
                </PermissionGuard>
              )}
            />
            <Pagination pagination={pagination} onPageChanged={onPageChanged} />
          </>
        )}
      </section>
      <ApplyVisitPickerDialog
        isOpen={chosenGroupVisit !== null}
        onClose={() => setChosenGroupVisit(null)}
        visit={chosenGroupVisit}
        initialMode='chosen'
      />
    </div>
  )
}
