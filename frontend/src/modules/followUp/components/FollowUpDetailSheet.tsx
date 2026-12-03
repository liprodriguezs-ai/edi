import {
  FollowUpActionButtons,
  FollowUpActionDialogs,
  FollowUpDetailSections,
  FollowUpStatusMeta,
} from '@/modules/followUp/components/FollowUpDetailParts'
import { useFollowUpActions } from '@/modules/followUp/hooks/useFollowUpActions'
import { useFollowUpDetail } from '@/modules/followUp/hooks/useFollowUpDetail'
import { followUpTypeLabel } from '@/modules/followUp/utils/statusCopy'
import { Modal } from '@/shared/components/Modal'
import { InlineEmpty } from '@/shared/components/molecules/InlineEmpty'
import { InlineLoading } from '@/shared/components/molecules/InlineLoading'
import { usePermissions } from '@/shared/hooks/usePermissions'

interface FollowUpDetailSheetProps {
  /** Follow-up to show; null = closed. */
  followUpId: string | null
  onClose: () => void
}

/**
 * A follow-up opened from the patient record: the same detail and actions as
 * its page, in a side panel, so the user stays in the record.
 */
export function FollowUpDetailSheet({ followUpId, onClose }: FollowUpDetailSheetProps) {
  if (!followUpId) return null
  return <OpenFollowUpDetailSheet followUpId={followUpId} onClose={onClose} />
}

function OpenFollowUpDetailSheet({ followUpId, onClose }: { followUpId: string; onClose: () => void }) {
  const { followUp, isLoading, isError, notFound, invalidate } = useFollowUpDetail(followUpId)
  const actions = useFollowUpActions(followUp, invalidate)
  // Without this ability the buttons render nothing: no empty footer bar.
  const canUpdate = usePermissions('update.follow_up')

  const title = followUp ? followUpTypeLabel(followUp.follow_up_type?.key) : 'Seguimiento'

  return (
    <Modal
      isOpen
      closeOnBack={false}
      onClose={onClose}
      title={title}
      description={
        followUp ? (
          <span className='flex flex-wrap items-center gap-3'>
            <FollowUpStatusMeta followUp={followUp} />
          </span>
        ) : undefined
      }
      size='lg'
      footer={
        followUp && actions.isOpen && canUpdate ? (
          <FollowUpActionButtons actions={actions} cancelLabel='Cancelar seguimiento' />
        ) : undefined
      }
    >
      {isError && !isLoading ? (
        <InlineEmpty>{notFound ? 'Seguimiento no encontrado.' : 'No se pudo cargar el seguimiento.'}</InlineEmpty>
      ) : isLoading || !followUp ? (
        <InlineLoading name='follow-up-sheet' />
      ) : (
        <div className='space-y-6'>
          <FollowUpDetailSections followUp={followUp} actions={actions} />
          <FollowUpActionDialogs followUp={followUp} actions={actions} onChanged={invalidate} />
        </div>
      )}
    </Modal>
  )
}
