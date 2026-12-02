import type { CSSProperties } from 'react'

/** Same fills as `.agenda-event--*` in agenda.css, so the legend matches the grid. */
const ITEMS: ReadonlyArray<{ label: string; style: CSSProperties }> = [
  { label: 'Agendada', style: { background: 'var(--card)', borderLeftColor: 'var(--ink-3)' } },
  { label: 'Confirmada', style: { background: 'var(--bbg)', borderLeftColor: 'var(--b)' } },
  { label: 'En espera', style: { background: 'var(--b)', borderColor: 'var(--b)' } },
  { label: 'Atendida', style: { background: 'var(--secondary)', borderLeftColor: 'var(--ink-3)' } },
  {
    label: 'No asistió',
    style: { background: 'transparent', borderStyle: 'dashed', borderLeftStyle: 'solid' },
  },
]

/** Qué significa cada color de cita en el calendario. */
export function AgendaLegend() {
  return (
    <ul
      aria-label='Estados de la cita'
      className='flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-3 py-2 text-xs text-muted-foreground sm:px-4'
    >
      {ITEMS.map((item) => (
        <li key={item.label} className='flex items-center gap-1.5'>
          <span
            className='inline-block h-3 w-4 border border-border border-l-[3px]'
            style={item.style}
            aria-hidden
          />
          {item.label}
        </li>
      ))}
    </ul>
  )
}
