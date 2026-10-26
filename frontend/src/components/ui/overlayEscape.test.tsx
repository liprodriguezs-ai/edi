import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { SearchSelect } from '@/shared/components/SearchSelect'

const OPTIONS = [
  { id: '1', name: 'Consulta' },
  { id: '2', name: 'Prueba EDI' },
]

function openMenu() {
  const combobox = screen.getByRole('combobox')
  combobox.focus()
  fireEvent.keyDown(combobox, { key: 'ArrowDown', code: 'ArrowDown' })
  expect(combobox).toHaveAttribute('aria-expanded', 'true')
  return combobox
}

describe('Escape inside an overlay with an open dropdown', () => {
  it('closes only the dropdown, then the dialog on a second Escape', () => {
    const onOpenChange = vi.fn()
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Registrar sin cita</DialogTitle>
          <SearchSelect value={null} onChange={() => {}} options={OPTIONS} />
        </DialogContent>
      </Dialog>
    )

    const combobox = openMenu()
    fireEvent.keyDown(combobox, { key: 'Escape', code: 'Escape' })

    expect(onOpenChange).not.toHaveBeenCalled()
    expect(combobox).toHaveAttribute('aria-expanded', 'false')

    fireEvent.keyDown(combobox, { key: 'Escape', code: 'Escape' })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('does the same inside a Sheet', () => {
    const onOpenChange = vi.fn()
    render(
      <Sheet open onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetTitle>Filtros</SheetTitle>
          <SearchSelect value={null} onChange={() => {}} options={OPTIONS} />
        </SheetContent>
      </Sheet>
    )

    const combobox = openMenu()
    fireEvent.keyDown(combobox, { key: 'Escape', code: 'Escape' })
    expect(onOpenChange).not.toHaveBeenCalled()

    fireEvent.keyDown(combobox, { key: 'Escape', code: 'Escape' })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
