import type { IFollowUp } from '@/modules/followUp/schema'
import { FollowUpResource } from '@/modules/followUp/services/FollowUpResource'
import { useEntityDetail } from '@/shared/hooks/useEntityDetail'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

/** Read-only detail via React Query, cache-managed. */
export function useFollowUpDetail(followUpId: string | undefined) {
  const queryClient = useQueryClient()

  const { entity, isLoading, isError, notFound, refetch } = useEntityDetail<IFollowUp>({
    queryKey: ['follow-up-detail', followUpId],
    queryFn: () => FollowUpResource.show(followUpId as string),
    enabled: Boolean(followUpId),
  })

  // Also refreshes the follow-up lists ('follow-up', ...), e.g. the patient
  // record's Seguimientos tab behind the panel.
  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['follow-up-detail', followUpId] })
    void queryClient.invalidateQueries({ queryKey: ['follow-up'] })
  }, [queryClient, followUpId])

  return {
    followUp: entity ?? null,
    isLoading,
    isError,
    notFound,
    refetch,
    invalidate,
  }
}
