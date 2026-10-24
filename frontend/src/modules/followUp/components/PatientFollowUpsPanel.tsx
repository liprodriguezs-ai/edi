import type { IFollowUp } from '@/modules/followUp/schema'
import { RECORD_PANEL_LINK_STATE, recordPanelUrl } from '@/modules/patient/recordPanels'
import { followUpStatusTone, followUpTypeLabel, isOpenFollowUp } from '@/modules/followUp/utils/statusCopy'
import { StatusPill } from '@/shared/components/atoms/StatusPill'
import { InlineEmpty } from '@/shared/components/molecules/InlineEmpty'
import { InlineLoading } from '@/shared/components/molecules/InlineLoading'
import { Panel } from '@/shared/components/molecules/Panel'
import { displayFormatDate } from '@/shared/utils/dateHelper'
import { Link } from 'react-router-dom'

/** Open ones first (overdue, then by due date), then the closed ones, newest first. */
function byUrgency(a: IFollowUp, b: IFollowUp): number {
  const openA = isOpenFollowUp(a)
  const openB = isOpenFollowUp(b)
  if (openA !== openB) return openA ? -1 : 1
  if (openA) return a.due_date.localeCompare(b.due_date)
  return b.due_date.localeCompare(a.due_date)
}

interface PatientFollowUpsPanelProps {
  patientId: string
  followUps: IFollowUp[]
  isLoading: boolean
}

/**
 * "Seguimientos" tab of the patient record: every follow-up of the patient, the
 * ones still to do first. Each one opens as a panel of the record, where its
 * referrals and status changes live.
 */
export function PatientFollowUpsPanel({ patientId, followUps, isLoading }: PatientFollowUpsPanelProps) {
  const sorted = [...followUps].sort(byUrgency)

  return (
    <Panel padding='none' title='Seguimientos'>
      {isLoading ? (
        <InlineLoading name='patient-follow-ups' className='px-4 py-3' />
      ) : sorted.length === 0 ? (
        <InlineEmpty className='px-4 py-3'>Este paciente no tiene seguimientos.</InlineEmpty>
      ) : (
        <ul className='divide-y divide-border'>
          {sorted.map((followUp) => (
            <li key={followUp.id} className='flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3'>
              <Link
                to={recordPanelUrl(patientId, 'seguimientos', { kind: 'seguimiento', ref: followUp.id })}
                state={RECORD_PANEL_LINK_STATE}
                className='min-w-52 flex-1 basis-52 font-semibold text-foreground underline-offset-4 hover:underline'
              >
                {followUpTypeLabel(followUp.follow_up_type?.key)}
              </Link>
              <span className='min-w-36 text-sm text-muted-foreground'>
                Vence {displayFormatDate(followUp.due_date, 'mediumDate')}
              </span>
              <StatusPill tone={followUpStatusTone(followUp.follow_up_status?.key)}>
                {followUp.follow_up_status?.name ?? '—'}
              </StatusPill>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
