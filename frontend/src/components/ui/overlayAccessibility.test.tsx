import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Sidebar, SidebarContent, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'

vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => true }))

/** 44×44 px: the minimum comfortable tap target on a phone. */
const TAP_TARGET = 'size-11'

describe('overlay close buttons', () => {
  it('gives the Sheet close button a finger-sized tap target', () => {
    render(
      <Sheet open>
        <SheetContent>
          <SheetTitle>Panel</SheetTitle>
        </SheetContent>
      </Sheet>
    )

    expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveClass(TAP_TARGET)
  })

  it('gives the Dialog close button a finger-sized tap target', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Diálogo</DialogTitle>
        </DialogContent>
      </Dialog>
    )

    expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveClass(TAP_TARGET)
  })
})

describe('mobile sidebar', () => {
  it('announces its trigger and panel in Spanish', () => {
    render(
      <SidebarProvider>
        <Sidebar>
          <SidebarContent>Opciones</SidebarContent>
        </Sidebar>
        <SidebarTrigger />
      </SidebarProvider>
    )

    fireEvent.click(screen.getByRole('button', { name: 'Abrir o cerrar el menú' }))

    const panel = screen.getByRole('dialog', { name: 'Menú' })
    expect(panel).toHaveAccessibleDescription('Menú de navegación de la aplicación.')
  })
})
