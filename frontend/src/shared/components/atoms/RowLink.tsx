import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/**
 * Main link of a table row: reachable with the keyboard and able to open in a
 * new tab. It keeps its click to itself, so a clickable row does not navigate twice.
 */
export function RowLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      onClick={(event) => event.stopPropagation()}
      className='underline-offset-4 hover:underline focus-visible:underline'
    >
      {children}
    </Link>
  )
}
