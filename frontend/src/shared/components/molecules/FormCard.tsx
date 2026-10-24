import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

interface FormCardProps {
  children: ReactNode
  /** Action bar (Cancelar / Guardar) pinned to the bottom of the card. */
  footer?: ReactNode
  className?: string
}

/**
 * Card that frames a full-page form: hairline border, card background, and an
 * optional footer bar for the actions. Modals already frame their forms, so
 * this is only for forms rendered directly on a page.
 */
export function FormCard({ children, footer, className }: FormCardProps) {
  return (
    <div className={cn('rounded-none border border-border bg-card', className)}>
      <div className='@container p-5 sm:p-6'>{children}</div>
      {footer && (
        <div className='flex flex-col-reverse gap-2 border-t border-border bg-muted/30 px-5 py-4 sm:flex-row sm:justify-end sm:px-6'>
          {footer}
        </div>
      )}
    </div>
  )
}
