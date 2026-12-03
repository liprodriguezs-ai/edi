import { NavigationHolder } from '@/shared/components/NavigationHolder'
import { Modal } from '@/shared/components/Modal'
import { ModalCancelButton } from '@/shared/components/ModalCancelButton'
import { useReportModalDirty } from '@/shared/components/modalContext'
import { hasUnsavedPanels } from '@/shared/hooks/useUnsavedPanels'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, Link, MemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

function NestedForm() {
  useReportModalDirty(true)
  return null
}

function renderModal(props: { isDirty?: boolean; nested?: boolean }) {
  const onClose = vi.fn()
  const router = createMemoryRouter(
    [
      { path: '/', element: null },
      {
        path: '/form',
        element: (
          <><NavigationHolder /><Modal isOpen isDirty={props.isDirty} onClose={onClose} title='Panel' footer={<ModalCancelButton />}>
            {props.nested && <NestedForm />}
            <Link to='/'>Ver expediente</Link>
          </Modal></>
        ),
      },
    ],
    { initialEntries: ['/', '/form'], initialIndex: 1 }
  )
  render(<RouterProvider router={router} />)
  return { onClose, router }
}

describe('Modal with unsaved edits', () => {
  it('closes at once without edits', () => {
    const { onClose } = renderModal({})
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it.each([{ isDirty: true }, { nested: true }])('"Cancelar" asks first (%o)', (props) => {
    const { onClose } = renderModal(props)
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Seguir editando' }))
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salir sin guardar' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('a link inside asks first', async () => {
    const { router } = renderModal({ isDirty: true })
    fireEvent.click(screen.getByRole('link', { name: 'Ver expediente' }))
    expect(router.state.location.pathname).toBe('/form')
    fireEvent.click(screen.getByRole('button', { name: 'Salir sin guardar' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })

  it('does not reopen with an old notice', () => {
    const modal = (isOpen: boolean) => (
      <MemoryRouter>
        <Modal isOpen={isOpen} isDirty onClose={vi.fn()} title='Panel' footer={<ModalCancelButton />} />
      </MemoryRouter>
    )
    const { rerender } = render(modal(true))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    rerender(modal(false))
    rerender(modal(true))
    expect(screen.queryByText('Hay cambios sin guardar')).toBeNull()
  })

  it('tells the search that it has edits, until it goes away', () => {
    renderModal({})
    expect(hasUnsavedPanels()).toBe(false)
    cleanup()
    renderModal({ isDirty: true })
    expect(hasUnsavedPanels()).toBe(true)
    cleanup()
    expect(hasUnsavedPanels()).toBe(false)
  })

  it('Back asks first and keeps the screen', async () => {
    const { onClose, router } = renderModal({ isDirty: true })
    act(() => void router.navigate(-1))
    expect(await screen.findByText('Hay cambios sin guardar')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/form')
  })
})
