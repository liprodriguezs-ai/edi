import { Button } from '@/components/ui/button'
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
import { practitionerName } from '@/shared/utils/practitionerName'

/** "Visitas" section of the patient record, with "Nueva visita" in a side panel. */
export function PatientVisitsPanel({ patientId }: { patientId: string }) {
  const [visits, setVisits] = useState<IVisit[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isFormOpen, setIsFormOpen] = useState(false)

  const fetchVisits = useCallback(async () => {
    const response = await VisitResource.search({
      filters: [{ field: 'patient_id', operator: '=', value: patientId }],
      sort: [{ field: 'visit_date', direction: 'desc' }],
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
