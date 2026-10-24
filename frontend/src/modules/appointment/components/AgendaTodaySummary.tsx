import type { IAppointment } from '@/modules/appointment/schema'
import { todaySummary } from '@/modules/appointment/utils/agendaView'

interface AgendaTodaySummaryProps {
  /** Citas de hoy (todas las del día, el resumen descarta las canceladas). */
  appointments: IAppointment[]
  isLoading: boolean
}

/**
 * Lo que hay hoy de un vistazo, sea cual sea el día o la vista que se esté viendo.
 * Va en una sola línea bajo el título para dejarle la altura al calendario.
 */
export function AgendaTodaySummary({ appointments, isLoading }: AgendaTodaySummaryProps) {
  const summary = todaySummary(appointments)
  const items = [
    { label: 'citas hoy', value: summary.total },
    { label: 'atendidas', value: summary.fulfilled },
    { label: 'en sala de espera', value: summary.waiting, accent: true },
    { label: 'pruebas EDI por aplicar', value: summary.pendingScreenings },
  ]

  return (
    <dl aria-label="Resumen de hoy" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
      {items.map((item) => (
        <div key={item.label} className="flex items-baseline gap-1.5">
          <dt className="order-last text-muted-foreground">{item.label}</dt>
          <dd
            className="font-mono font-semibold tabular-nums text-foreground"
            style={item.accent && !isLoading && item.value > 0 ? { color: 'var(--b)' } : undefined}
          >
            {isLoading ? '—' : item.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
