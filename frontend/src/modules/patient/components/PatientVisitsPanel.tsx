import { Button } from '@/components/ui/button'
import type { IScreening } from '@/modules/screening/schema'
import { canContinueApplication } from '@/modules/screening/utils/statusCopy'
import { VisitFormModal } from '@/modules/visit/components/VisitFormModal'
import type { IVisit } from '@/modules/visit/schema'
import { VisitResource } from '@/modules/visit/services/VisitResource'
import { PermissionGuard } from '@/shared/components/PermissionGuard'
import { InlineEmpty } from '@/shared/components/molecules/InlineEmpty'
import { InlineLoading } from '@/shared/components/molecules/InlineLoading'
import { Panel } from '@/shared/components/molecules/Panel'
import { displayFormatDate } from '@/shared/utils/dateHelper'
import { Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { practitionerName } from '@/shared/utils/practitionerName'

interface PatientVisitsPanelProps {
  patientId: string
  /** The patient's tests (empty without access to them), to link each visit to its own. */
  screenings: IScreening[]
}

/** "Visitas" section of the patient record: each visit links to its Prueba EDI. */
export function PatientVisitsPanel({ patientId, screenings }: PatientVisitsPanelProps) {
  const [visits, setVisits] = useState<IVisit[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isFormOpen, setIsFormOpen] = useState(false)

  const fetchVisits = useCallback(async () => {
    const response = await VisitResource.search({
      filters: [{ field: 'patient_id', operator: '=', value: patientId }],
      sort: [{ field: 'visit_date', direction: 'desc' }],
      limit: 100,
      includes: [{ relation: 'practitioner' }, { relation: 'practitioner.user' }],
    })
    setVisits(response.data)
  }, [patientId])

  /** Refresh after registering a visit (event handler, not an effect): it does toggle loading. */
  const refreshVisits = useCallback(async () => {
    setIsLoading(true)
    try {
      await fetchVisits()
    } finally {
      setIsLoading(false)
    }
  }, [fetchVisits])

  useEffect(() => {
    // Initial mount: isLoading already starts `true`, no sync setState needed
    // here (react-hooks/set-state-in-effect).
    fetchVisits().finally(() => setIsLoading(false))
  }, [fetchVisits])

  return (
    <>
      <Panel
        padding='none'
        title='Visitas'
        actions={
          <PermissionGuard permission='create.visit'>
            <Button
              size='sm'
              onClick={() => setIsFormOpen(true)}
              className='flex items-center gap-1.5'
            >
              <Plus className='h-4 w-4' />
              Nueva visita
            </Button>
          </PermissionGuard>
        }
      >
        {isLoading ? (
          <InlineLoading name='patient-visits' className='px-4 py-3' />
        ) : visits.length === 0 ? (
          <InlineEmpty className='px-4 py-3'>
            Este paciente aún no tiene visitas registradas.
          </InlineEmpty>
        ) : (
          <ul className='divide-y divide-border'>
            {visits.map((visit) => (
              <li
                key={visit.id}
                className='flex flex-wrap items-center justify-between gap-2 px-4 py-2.5'
              >
                <span className='font-mono font-medium'>{visit.receipt_number}</span>
                <span className='font-mono text-sm tabular-nums text-muted-foreground'>
                  {displayFormatDate(visit.visit_date, 'mediumDate')}
                </span>
                <span className='text-sm text-muted-foreground'>
                  {practitionerName(visit.practitioner, '—')}
                </span>
                <span className='flex flex-wrap gap-2'>
                  {screenings
                    .filter((item) => item.visit_id === visit.id)
                    .map((item) => {
                      const open = canContinueApplication(item.screening_status?.key)
                      return (
                        <Button key={item.id} asChild size='sm' variant='outline'>
                          <Link to={open ? `/screening/${item.id}/apply` : `/screening/${item.id}`}>
                            {open ? 'Continuar Prueba EDI' : 'Ver Prueba EDI'}
                          </Link>
                        </Button>
                      )
                    })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <VisitFormModal
        isOpen={isFormOpen}
        patientId={patientId}
        onClose={() => setIsFormOpen(false)}
        onCreated={() => void refreshVisits()}
      />
    </>
  )
}
