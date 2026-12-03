import type { IFollowUp } from '@/modules/followUp/schema'
import { FollowUpResource } from '@/modules/followUp/services/FollowUpResource'
import { useFollowUpStore } from '@/modules/followUp/store/followUpStore'
import { useBaseList } from '@/shared/hooks/useBaseList'
import { useListMemory } from '@/shared/hooks/useListMemory'

/** REQ-FUP-009 — server-paginated inbox, default sort due_date asc. */
export function useFollowUpList() {
  const memory = useListMemory()
  return useBaseList<IFollowUp>({
    memory,
    store: useFollowUpStore,
    resource: FollowUpResource,
    autoInit: true,
    initialSearch: {
      sort: [{ field: 'due_date', direction: 'asc' }],
      includes: [{ relation: 'patient' }, { relation: 'follow_up_type' }, { relation: 'follow_up_status' }],
    },
  })
}
