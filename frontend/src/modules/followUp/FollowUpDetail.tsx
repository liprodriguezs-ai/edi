import {
  FollowUpActionButtons,
  FollowUpActionDialogs,
  FollowUpDetailSections,
  FollowUpStatusMeta,
} from '@/modules/followUp/components/FollowUpDetailParts'
import { useFollowUpActions } from '@/modules/followUp/hooks/useFollowUpActions'
import { followUpPatientName } from '@/modules/followUp/schema'
import { useFollowUpDetail } from '@/modules/followUp/hooks/useFollowUpDetail'
import { followUpTypeLabel } from '@/modules/followUp/utils/statusCopy'
import { EntityNotFound } from '@/shared/components/EntityNotFound'
import { PageHeader } from '@/shared/components/atoms/PageHeader'
import { Button } from '@/components/ui/button'
import { useListBack } from '@/modules/patient/recordTrail'
import { recordSectionUrl } from '@/modules/patient/recordSections'
import { PermissionGuard } from '@/shared/components/PermissionGuard'
import { Link } from 'react-router-dom'
import { Skeleton } from 'boneyard-js/react'

interface FollowUpDetailProps {
  followUpId: string
}

/**
 * Follow-up detail as a page, opened from the global follow-up list. Inside the
 * patient record the same detail opens as a panel (`FollowUpDetailSheet`).
 */
export function FollowUpDetail({ followUpId }: FollowUpDetailProps) {
  const { followUp, isLoading, isError, notFound, invalidate } = useFollowUpDetail(followUpId)
  const backToList = useListBack('/follow-up')
  const actions = useFollowUpActions(followUp, invalidate)

  if (isError && !isLoading) {
    return (
      <EntityNotFound
        variant={notFound ? 'notFound' : 'error'}
        title={notFound ? 'Seguimiento no encontrado' : undefined}
        backTo='/follow-up'
        backLabel='Volver a seguimientos'
      />
    )
  }

  if (isLoading || !followUp) {
    return (
      <Skeleton name='follow-up-detail' loading>
        <div className='space-y-6'>
          <div className='h-8 w-64 rounded bg-muted' />
          <div className='h-40 rounded bg-muted' />
        </div>
      </Skeleton>
    )
  }

  return (
    <div className='space-y-6'>
      <PageHeader
        back={{ to: '/follow-up', label: 'Volver a seguimientos', onNavigate: backToList }}
        title={followUpPatientName(followUp.patient)}
        description={followUpTypeLabel(followUp.follow_up_type?.key)}
        meta={<FollowUpStatusMeta followUp={followUp} />}
        actions={
          <>
            <PermissionGuard permission='read.patient'>
              <Button variant='outline' asChild>
                <Link to={recordSectionUrl(followUp.patient_id, 'seguimientos')}>Ver expediente</Link>
              </Button>
            </PermissionGuard>
            <FollowUpActionButtons actions={actions} />
          </>
        }
      />
      <FollowUpDetailSections followUp={followUp} actions={actions} />
      <FollowUpActionDialogs followUp={followUp} actions={actions} onChanged={invalidate} />
    </div>
  )
}
