import type { IAppointment } from '@/modules/appointment/schema'
import type { IFollowUp } from '@/modules/followUp/schema'
import { followUpTypeLabel } from '@/modules/followUp/utils/statusCopy'
import { RECORD_PANEL_LINK_STATE, recordPanelUrl } from '@/modules/patient/recordPanels'
import type { IScreening } from '@/modules/screening/schema'
import { ResultColorPill } from '@/shared/components/atoms/ResultColorPill'
import { InlineLoading } from '@/shared/components/molecules/InlineLoading'
import { Panel } from '@/shared/components/molecules/Panel'
import { displayFormatDate } from '@/shared/utils/dateHelper'
import {
  formatDateOnly,
  formatTenantTime,
  instantToTenantCivilDate,
} from '@/shared/utils/tenantTime'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { practitionerName } from '@/shared/utils/practitionerName'

interface PatientSummaryCardsProps {
  patientId: string
  timeZone: string
  nextAppointment: IAppointment | null
  /** Latest test that already has a result. */
  lastScreening: IScreening | null
  openFollowUps: IFollowUp[]
  isLoading: boolean
  /** Without read access a card would claim "none" while there are some: it is left out. */
  canReadScreenings?: boolean
  canReadFollowUps?: boolean
}

function Card({
  eyebrow,
  children,
  link,
}: {
  eyebrow: string
  children: ReactNode
  link?: ReactNode
}) {
  return (
    <Panel eyebrow={eyebrow} className='flex flex-col gap-2'>
      <div className='space-y-1'>{children}</div>
      {link && <div className='pt-1 text-sm'>{link}</div>}
    </Panel>
  )
}

const LINK = 'text-[var(--b)] underline-offset-4 hover:underline'

/** "Resumen" tab of the patient record: what to know before attending the patient. */
export function PatientSummaryCards({
  patientId,
  timeZone,
  nextAppointment,
  lastScreening,
  openFollowUps,
  isLoading,
  canReadScreenings = true,
  canReadFollowUps = true,
}: PatientSummaryCardsProps) {
  if (isLoading) return <InlineLoading name='patient-summary' className='py-3' />

  const firstFollowUp = openFollowUps[0]

  return (
    <div className='grid grid-cols-1 gap-4 md:grid-cols-3'>
      <Card
        eyebrow='Próxima cita'
        link={
          <Link className={LINK} to={`/patient/${patientId}?tab=citas`}>
            Ver citas
          </Link>
        }
      >
        {nextAppointment ? (
          <>
            <p className='text-lg font-semibold'>
              {formatDateOnly(instantToTenantCivilDate(nextAppointment.starts_at, timeZone))} ·{' '}
              {formatTenantTime(nextAppointment.starts_at, timeZone)}
            </p>
            <p className='text-sm text-muted-foreground'>
              {nextAppointment.appointment_type?.name ?? 'Cita'} ·{' '}
              {practitionerName(nextAppointment.practitioner, 'Sin profesional')}
            </p>
          </>
        ) : (
          <p className='text-lg font-semibold'>Sin citas agendadas</p>
        )}
      </Card>

      {canReadScreenings && (
        <Card
          eyebrow='Última Prueba EDI'
          link={
            <Link className={LINK} to={`/patient/${patientId}?tab=pruebas`}>
              Ver pruebas
            </Link>
          }
        >
          {lastScreening?.result_color ? (
            <>
              <ResultColorPill colorKey={lastScreening.result_color.key} />
              <p className='text-sm text-muted-foreground'>
                {displayFormatDate(lastScreening.visit?.visit_date, 'mediumDate')}
              </p>
            </>
          ) : (
            <p className='text-lg font-semibold'>Sin Pruebas EDI calificadas</p>
          )}
        </Card>
      )}

      {canReadFollowUps && (
        <Card
          eyebrow='Seguimientos abiertos'
          link={
            <Link className={LINK} to={`/patient/${patientId}?tab=seguimientos`}>
              Ver seguimientos
            </Link>
          }
        >
          {firstFollowUp ? (
            <>
              <p className='text-lg font-semibold'>
                {openFollowUps.length === 1 ? '1 pendiente' : `${openFollowUps.length} pendientes`}
              </p>
              <p className='text-sm text-muted-foreground'>
                <Link
                  className={LINK}
                  to={recordPanelUrl(patientId, 'seguimientos', {
                    kind: 'seguimiento',
                    ref: firstFollowUp.id,
                  })}
                  state={RECORD_PANEL_LINK_STATE}
                >
                  {followUpTypeLabel(firstFollowUp.follow_up_type?.key)}
                </Link>{' '}
                · vence {formatDateOnly(firstFollowUp.due_date)}
              </p>
            </>
          ) : (
            <p className='text-lg font-semibold'>Ninguno abierto</p>
          )}
        </Card>
      )}
    </div>
  )
}
