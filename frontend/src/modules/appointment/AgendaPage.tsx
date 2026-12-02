import { Button } from '@/components/ui/button'
import {
  AgendaCalendar,
  type AgendaPractitioner,
} from '@/modules/appointment/components/AgendaCalendar'
import { AgendaLegend } from '@/modules/appointment/components/AgendaLegend'
import { AgendaListView } from '@/modules/appointment/components/AgendaListView'
import { AgendaTodaySummary } from '@/modules/appointment/components/AgendaTodaySummary'
import { AgendaToolbar } from '@/modules/appointment/components/AgendaToolbar'
import { AppointmentDetailSheet } from '@/modules/appointment/components/AppointmentDetailSheet'
import {
  AppointmentFormSheet,
  type AppointmentFormMode,
  type AppointmentFormPrefill,
} from '@/modules/appointment/components/AppointmentFormSheet'
import { WaitingRoomPanel } from '@/modules/appointment/components/WaitingRoomPanel'
import {
  useAgendaAppointments,
  useAppointmentActions,
  useWaitingRoom,
} from '@/modules/appointment/hooks/useAgenda'
import type { IAppointment } from '@/modules/appointment/schema'
import { agendaRange, type AgendaView } from '@/modules/appointment/utils/agendaView'
import { SameDayStartDialog } from '@/modules/appointment/components/SameDayStartDialog'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { displayFormatDate } from '@/shared/utils/dateHelper'
import { EntityNotFound } from '@/shared/components/EntityNotFound'
import { PageHeader } from '@/shared/components/atoms/PageHeader'
import { CatalogType, useCatalogs, type ICatalogItem } from '@/shared/hooks/useCatalogs'
import { useMultiplePermissions } from '@/shared/hooks/usePermissions'
import { useTenantTimeZone } from '@/shared/hooks/useTenantTimeZone'
import { toast } from '@/shared/hooks/useToast'
import {
  civilDateToWallDate,
  isInstantAtOrAfter,
  tenantNowWallDate,
  tenantToday,
  tenantWallDateToUtc,
  wallDateToCivilDate,
  wallDateToDateTimeLocal,
} from '@/shared/utils/tenantTime'
import { CalendarPlus, DoorOpen, MoonStar } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { practitionerName } from '@/shared/utils/practitionerName'

type PractitionerItem = ICatalogItem & {
  user?: { name?: string } | null
}

interface FormState {
  mode: AppointmentFormMode
  prefill?: AppointmentFormPrefill
}

/**
 * Agenda del centro, pantalla de inicio del personal clínico
 * (odd/tasks/edi-agenda.md S5, S6, S8, S9; odd/tasks/edi-clinical-record.md S1, S2):
 * resumen de hoy, vistas Día (una columna por profesional), Semana, Mes y Lista,
 * y sala de espera. El flujo natural es agendar → "Llegó" → "Iniciar atención"
 * (crea la visita y abre el EDI).
 */
export function AgendaPage() {
  const timeZone = useTenantTimeZone()
  const [view, setView] = useState<AgendaView>('day')
  const [date, setDate] = useState<Date>(() => tenantNowWallDate(timeZone))
  const [form, setForm] = useState<FormState | null>(null)
  const [selected, setSelected] = useState<IAppointment | null>(null)
  const [confirmCloseDay, setConfirmCloseDay] = useState(false)

  const permissions = useMultiplePermissions({
    canCreate: 'create.appointment',
    canUpdate: 'update.appointment',
    canCreateVisit: 'create.visit',
  })
  // "Iniciar atención" crea la visita: el servidor exige ambos permisos.
  const canStart = permissions.canUpdate && permissions.canCreateVisit

  const viewedDay = wallDateToCivilDate(date)
  const range = agendaRange(view, viewedDay)
  const today = tenantToday(timeZone)

  // Los profesionales SON las columnas de la cuadrícula (no un dropdown), así
  // que se cargan con la página: sin ellos no hay huecos donde agendar.
  const { catalogs: practitionerCatalog } = useCatalogs(
    useMemo(() => ({ [CatalogType.PRACTITIONER_PROFILE]: { _with: 'user' } }), [])
  )
  const practitionerItems = useMemo(
    () => (practitionerCatalog[CatalogType.PRACTITIONER_PROFILE] ?? []) as PractitionerItem[],
    [practitionerCatalog]
  )

  // One health center per organization: the server scopes every query to it.
  const agenda = useAgendaAppointments(range.from, range.to)
  // Same query key as the day view of today, so looking at today costs one request.
  const todayAgenda = useAgendaAppointments(today, today)
  const waitingRoom = useWaitingRoom()
  const actions = useAppointmentActions()

  const practitioners = useMemo<AgendaPractitioner[]>(() => {
    return practitionerItems.map((item) => ({
      id: item.id,
      name: practitionerName(item, 'Profesional'),
    }))
  }, [practitionerItems])

  const openBooking = useCallback(
    (prefill?: AppointmentFormPrefill) => setForm({ mode: 'book', prefill }),
    []
  )

  const handleSelectSlot = useCallback(
    (start: Date, practitionerId?: string) => {
      const startsAt = tenantWallDateToUtc(start, timeZone)
      if (startsAt.ok && !isInstantAtOrAfter(startsAt.value)) {
        toast.error(
          'Ese horario ya pasó',
          'Elige un hueco a partir de ahora o usa “Registrar sin cita”.'
        )
        return
      }
      openBooking({ startsAtLocal: wallDateToDateTimeLocal(start), practitionerId })
    },
    [openBooking, timeZone]
  )

  const handleMove = useCallback(
    (appointment: IAppointment, start: Date, practitionerId?: string) => {
      const startsAt = tenantWallDateToUtc(start, timeZone)
      if (!startsAt.ok || !isInstantAtOrAfter(startsAt.value)) {
        toast.error('No se puede mover a un horario que ya pasó')
        return
      }
      actions.reschedule.mutate({
        id: appointment.id,
        payload: {
          starts_at: startsAt.value,
          practitioner_id:
            practitionerId && practitionerId !== appointment.practitioner_id
              ? practitionerId
              : undefined,
        },
      })
    },
    [actions.reschedule, timeZone]
  )

  // The list starts on the viewed day, so it closes that day too (QA 2026-10-25 D16).
  const closeDayAllowed =
    permissions.canUpdate && (view === 'day' || view === 'list') && viewedDay <= today

  const goToDay = useCallback((day: string) => setDate(civilDateToWallDate(day)), [])
  const openDay = useCallback((day: Date) => {
    setDate(day)
    setView('day')
  }, [])

  const startingId = actions.startingId

  return (
    // Desktop: the agenda takes the rest of the viewport (inset margin + content
    // padding = 4rem) and the calendar scrolls inside its card, like a calendar app.
    <div className='flex flex-col gap-4 lg:h-[calc(100dvh-var(--header-height)-4rem)] lg:min-h-[640px]'>
      <PageHeader
        title='Agenda'
        meta={
          <AgendaTodaySummary
            appointments={todayAgenda.data ?? []}
            isLoading={todayAgenda.isLoading}
          />
        }
        actions={
          <>
            {closeDayAllowed && (
              <Button variant='ghost' onClick={() => setConfirmCloseDay(true)}>
                <MoonStar className='size-4' aria-hidden />
                Cerrar día
              </Button>
            )}
            {permissions.canCreate && (
              <>
                <Button variant='outline' onClick={() => setForm({ mode: 'walk_in' })}>
                  <DoorOpen className='size-4' aria-hidden />
                  Registrar sin cita
                </Button>
                <Button onClick={() => openBooking()}>
                  <CalendarPlus className='size-4' aria-hidden />
                  Agendar cita
                </Button>
              </>
            )}
          </>
        }
      />

      <div className='grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]'>
        <section
          aria-label='Calendario de citas'
          className='order-2 flex min-w-0 flex-col border border-border bg-card lg:order-1 lg:min-h-0'
        >
          <AgendaToolbar
            view={view}
            day={viewedDay}
            today={today}
            onViewChange={setView}
            onDayChange={goToDay}
          />
          {agenda.isError ? (
            <div className='p-6'>
              <EntityNotFound
                variant='error'
                title='No se pudo cargar la agenda'
                onRetry={() => void agenda.refetch()}
              />
            </div>
          ) : view === 'list' ? (
            <div className='min-h-0 flex-1 overflow-y-auto'>
              <AgendaListView
                appointments={agenda.data ?? []}
                timeZone={timeZone}
                today={today}
                canStart={canStart}
                startingId={startingId}
                onStart={(appointment) => void actions.requestStart(appointment)}
                onSelect={setSelected}
              />
            </div>
          ) : (
            <>
              <AgendaCalendar
                appointments={agenda.data ?? []}
                practitioners={practitioners}
                timeZone={timeZone}
                view={view}
                date={date}
                canBook={permissions.canCreate}
                canMove={permissions.canUpdate}
                onOpenDay={openDay}
                onSelectSlot={handleSelectSlot}
                onSelectAppointment={setSelected}
                onMoveAppointment={handleMove}
              />
              <AgendaLegend />
            </>
          )}
        </section>
        <WaitingRoomPanel
          className='order-1 lg:order-2'
          appointments={waitingRoom.data ?? []}
          isLoading={waitingRoom.isLoading}
          canStart={canStart}
          startingId={startingId}
          onStart={(appointment) => void actions.requestStart(appointment)}
          onSelect={setSelected}
        />
      </div>

      <AppointmentFormSheet
        isOpen={form !== null}
        mode={form?.mode ?? 'book'}
        prefill={form?.prefill}
        onClose={() => setForm(null)}
      />

      <SameDayStartDialog guard={actions.startGuard} />

      <AppointmentDetailSheet
        appointment={selected}
        actions={actions}
        canUpdate={permissions.canUpdate}
        canStart={canStart}
        onClose={() => setSelected(null)}
      />

      <ConfirmDialog
        isOpen={confirmCloseDay}
        title='¿Cerrar el día?'
        description={`Las citas del ${displayFormatDate(viewedDay, 'mediumDate')} que no llegaron y cuya hora ya pasó se marcarán como “No asistió”. Los pacientes en sala de espera no cambian.`}
        confirmLabel='Cerrar día'
        isLoading={actions.closeDay.isPending}
        onConfirm={() =>
          actions.closeDay.mutate(
            { date: viewedDay },
            { onSettled: () => setConfirmCloseDay(false) }
          )
        }
        onCancel={() => setConfirmCloseDay(false)}
      />
    </div>
  )
}
