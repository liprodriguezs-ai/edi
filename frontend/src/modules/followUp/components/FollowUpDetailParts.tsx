import { Button } from '@/components/ui/button'
import { FollowUpCancelModal } from '@/modules/followUp/FollowUpCancelModal'
import { ReferralFormModal } from '@/modules/followUp/ReferralFormModal'
import type { FollowUpActions, Transition } from '@/modules/followUp/hooks/useFollowUpActions'
import type { IFollowUp } from '@/modules/followUp/schema'
import { followUpStatusTone } from '@/modules/followUp/utils/statusCopy'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { PermissionGuard } from '@/shared/components/PermissionGuard'
import { StatusPill } from '@/shared/components/atoms/StatusPill'
import { InlineEmpty } from '@/shared/components/molecules/InlineEmpty'
import { displayFormatDate } from '@/shared/utils/dateHelper'
import { Link } from 'react-router-dom'

/**
 * Pieces of the follow-up detail shared by its page (`FollowUpDetail`, from the
 * global list) and its record panel (`FollowUpDetailSheet`, inside the patient
 * record): the status actions, their dialogs and the detail sections. Their
 * state lives in `useFollowUpActions`.
 */

/** Status pill plus due date, for a header. */
export function FollowUpStatusMeta({ followUp }: { followUp: IFollowUp }) {
  return (
    <>
      <StatusPill tone={followUpStatusTone(followUp.follow_up_status?.key)}>
        {followUp.follow_up_status?.name ?? '—'}
      </StatusPill>
      <span className='text-xs'>
        Fecha límite:{' '}
        <span className='font-mono tabular-nums'>
          {displayFormatDate(followUp.due_date, 'mediumDate')}
        </span>
      </span>
      {followUp.screening_id && (
        <PermissionGuard permission='read.screening'>
          <Link
            to={`/screening/${followUp.screening_id}`}
            className='text-xs text-[var(--b)] underline-offset-4 hover:underline'
          >
            Ver la Prueba EDI que lo originó
          </Link>
        </PermissionGuard>
      )}
    </>
  )
}

interface FollowUpActionButtonsProps {
  actions: FollowUpActions
  /** "Cancelar" alone reads as "close" inside a panel; the panel says what it cancels. */
  cancelLabel?: string
}

export function FollowUpActionButtons({
  actions,
  cancelLabel = 'Cancelar',
}: FollowUpActionButtonsProps) {
  return (
    <PermissionGuard permission='update.follow_up'>
      {actions.canStart && (
        <Button variant='outline' onClick={actions.askStart}>
          Iniciar
        </Button>
      )}
      {actions.isOpen && <Button onClick={actions.askComplete}>Completar</Button>}
      {actions.isOpen && (
        <Button variant='outline' onClick={actions.openCancel}>
          {cancelLabel}
        </Button>
      )}
    </PermissionGuard>
  )
}

/** Cancellation reason, notes and referrals; nothing when none applies. */
export function FollowUpDetailSections({
  followUp,
  actions,
}: {
  followUp: IFollowUp
  actions: FollowUpActions
}) {
  if (!followUp.cancellation_reason && !followUp.notes && !actions.isReferralType) return null

  return (
    <div className='divide-y divide-border border border-border'>
      {followUp.cancellation_reason && (
        <section className='space-y-1 p-4 sm:p-6'>
          <h2 className='text-base font-semibold'>Motivo de cancelación</h2>
          <p className='text-sm text-muted-foreground'>{followUp.cancellation_reason}</p>
        </section>
      )}

      {followUp.notes && (
        <section className='space-y-1 p-4 sm:p-6'>
          <h2 className='text-base font-semibold'>Notas</h2>
          <p className='text-sm text-muted-foreground'>{followUp.notes}</p>
        </section>
      )}

      {actions.isReferralType && (
        <section className='p-4 sm:p-6'>
          <div className='flex flex-row items-center justify-between'>
            <h2 className='text-base font-semibold'>Referencias</h2>
            <PermissionGuard permission='create.referral'>
              <Button size='sm' variant='outline' onClick={actions.openReferral}>
                Registrar referencia
              </Button>
            </PermissionGuard>
          </div>

          {followUp.referrals && followUp.referrals.length > 0 ? (
            <div className='mt-4 divide-y divide-border border border-border'>
              {followUp.referrals.map((referral) => (
                <div key={referral.id} className='p-3 text-sm'>
                  <div className='font-medium'>{referral.referral_specialty?.name ?? '—'}</div>
                  <div className='text-muted-foreground'>
                    <span className='font-mono tabular-nums'>
                      {displayFormatDate(referral.referred_at, 'mediumDate')}
                    </span>
                    {referral.institution && ` · ${referral.institution}`}
                  </div>
                  {referral.outcome_notes && (
                    <div className='mt-1 text-muted-foreground'>{referral.outcome_notes}</div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <InlineEmpty className='mt-4'>Sin referencias registradas.</InlineEmpty>
          )}
        </section>
      )}
    </div>
  )
}

const CONFIRM_COPY: Record<Transition, { title: string; description: string; label: string }> = {
  start: {
    title: 'Iniciar seguimiento',
    description: 'El seguimiento pasará a estado “En proceso”. ¿Deseas continuar?',
    label: 'Iniciar',
  },
  complete: {
    title: 'Completar seguimiento',
    description: 'El seguimiento quedará cerrado (solo lectura). ¿Deseas continuar?',
    label: 'Completar',
  },
}

/** Confirmations, cancel and referral forms opened by the actions. */
export function FollowUpActionDialogs({
  followUp,
  actions,
  onChanged,
}: {
  followUp: IFollowUp
  actions: FollowUpActions
  onChanged: () => void
}) {
  return (
    <>
      {actions.isCancelOpen && (
        <FollowUpCancelModal
          followUpId={followUp.id}
          onClose={actions.closeCancel}
          onDone={() => {
            actions.closeCancel()
            onChanged()
          }}
        />
      )}

      {actions.isReferralOpen && (
        <ReferralFormModal
          followUpId={followUp.id}
          onClose={actions.closeReferral}
          onCreated={() => {
            actions.closeReferral()
            onChanged()
          }}
        />
      )}

      {(Object.keys(CONFIRM_COPY) as Transition[]).map((transition) => (
        <ConfirmDialog
          key={transition}
          isOpen={actions.confirming === transition}
          title={CONFIRM_COPY[transition].title}
          description={CONFIRM_COPY[transition].description}
          confirmLabel={CONFIRM_COPY[transition].label}
          isLoading={actions.isTransitioning}
          onConfirm={() => void actions.runConfirmed()}
          onCancel={actions.dismissConfirm}
        />
      ))}
    </>
  )
}
