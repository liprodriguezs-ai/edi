import { useContext, type ComponentProps } from 'react'

import { Button } from '@/components/ui/button'
import { ModalContext } from '@/shared/components/modalContext'

/** "Cancelar" of a Modal's footer: closes it, asking first when it has unsaved edits. */
export function ModalCancelButton({
  children = 'Cancelar',
  ...props
}: Omit<ComponentProps<typeof Button>, 'type' | 'variant' | 'onClick'>) {
  const modal = useContext(ModalContext)
  return (
    <Button {...props} type='button' variant='outline' onClick={modal?.requestClose}>
      {children}
    </Button>
  )
}
