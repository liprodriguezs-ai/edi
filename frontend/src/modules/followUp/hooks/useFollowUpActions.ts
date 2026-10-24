import type { IFollowUp } from '@/modules/followUp/schema'
import { FollowUpResource } from '@/modules/followUp/services/FollowUpResource'
import { followUpErrorMessage } from '@/modules/followUp/utils/followUpErrors'
import { toast } from '@/shared/hooks/useToast'
import { useState } from 'react'

export type Transition = 'start' | 'complete'

const TRANSITIONS: Record<Transition, { run: (_id: string) => Promise<unknown>; done: string }> = {
  start: { run: (id) => FollowUpResource.start(id), done: 'Seguimiento iniciado' },
  complete: { run: (id) => FollowUpResource.complete(id), done: 'Seguimiento completado' },
}

/** Status flags and dialog state of one follow-up's actions. */
export function useFollowUpActions(followUp: IFollowUp | null, onChanged: () => void) {
  const [confirming, setConfirming] = useState<Transition | null>(null)
  const [isCancelOpen, setIsCancelOpen] = useState(false)
  const [isReferralOpen, setIsReferralOpen] = useState(false)
  const [isTransitioning, setIsTransitioning] = useState(false)

  const statusKey = followUp?.follow_up_status?.key
  const isOpen = statusKey === 'pending' || statusKey === 'in_progress' || statusKey === 'overdue'

  const runConfirmed = async () => {
    if (!followUp || !confirming) return
    setIsTransitioning(true)
    try {
      await TRANSITIONS[confirming].run(followUp.id)
      toast.success(TRANSITIONS[confirming].done)
      setConfirming(null)
      onChanged()
    } catch (err) {
      toast.error(followUpErrorMessage(err, 'No se pudo actualizar el seguimiento'))
    } finally {
      setIsTransitioning(false)
    }
  }

  return {
    isOpen,
    canStart: isOpen && statusKey !== 'in_progress',
    isReferralType: followUp?.follow_up_type?.key === 'specialist_referral',
    confirming,
    isTransitioning,
    isCancelOpen,
    isReferralOpen,
    askStart: () => setConfirming('start'),
    askComplete: () => setConfirming('complete'),
    dismissConfirm: () => setConfirming(null),
    runConfirmed,
    openCancel: () => setIsCancelOpen(true),
    closeCancel: () => setIsCancelOpen(false),
    openReferral: () => setIsReferralOpen(true),
    closeReferral: () => setIsReferralOpen(false),
  }
}

export type FollowUpActions = ReturnType<typeof useFollowUpActions>
