import { allowNextNavigation } from '@/shared/components/navigationHolds'
import { NavigationHolder } from '@/shared/components/NavigationHolder'
import { CloseOnBack } from '@/shared/components/CloseOnBack'
import { UnsavedChangesGuard } from '@/shared/components/UnsavedChangesGuard'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

const PARAMS = ['tab'] as const

function renderAt(element: ReactNode) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>Inicio</p> },
      {
        path: '/form',
        element: (
          <>
            <NavigationHolder />
            {element}
          </>
        ),
      },
    ],
    { initialEntries: ['/', '/form?tab=a'], initialIndex: 1 }
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('UnsavedChangesGuard', () => {
  it('holds Back, stays on "Seguir editando" and leaves on "Salir sin guardar"', async () => {
    const router = renderAt(<UnsavedChangesGuard when />)

    act(() => void router.navigate(-1))
    fireEvent.click(await screen.findByRole('button', { name: 'Seguir editando' }))
    expect(router.state.location.pathname).toBe('/form')

    act(() => void router.navigate(-1))
    fireEvent.click(await screen.findByRole('button', { name: 'Salir sin guardar' }))
    expect(await screen.findByText('Inicio')).toBeInTheDocument()
  })

  it('asks on a watched param and not on the others', async () => {
    const router = renderAt(<UnsavedChangesGuard when params={PARAMS} />)

    await act(() => router.navigate('/form?tab=a&panel=x'))
    expect(screen.queryByText('Hay cambios sin guardar')).toBeNull()

    act(() => void router.navigate('/form?tab=b'))
    expect(await screen.findByText('Hay cambios sin guardar')).toBeInTheDocument()
  })

  it('does not ask without changes, nor once leaving is allowed', async () => {
    const router = renderAt(<UnsavedChangesGuard when allowRef={{ current: true }} />)
    await act(() => router.navigate('/'))
    expect(screen.getByText('Inicio')).toBeInTheDocument()
  })
})

describe('a clean panel over a form with edits', () => {
  it('still asks before leaving', async () => {
    const router = renderAt(
      <>
        <UnsavedChangesGuard when />
        <CloseOnBack onClose={vi.fn()} />
      </>
    )
    act(() => void router.navigate('/'))
    expect(await screen.findByText('Hay cambios sin guardar')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/form')
  })
})

describe('allowNextNavigation', () => {
  it('lets one navigation through, and only one', async () => {
    const router = renderAt(<UnsavedChangesGuard when params={PARAMS} />)
    allowNextNavigation()
    await act(() => router.navigate('/form?tab=b'))
    expect(router.state.location.search).toBe('?tab=b')
    act(() => void router.navigate('/form?tab=c'))
    expect(await screen.findByText('Hay cambios sin guardar')).toBeInTheDocument()
  })
})

describe('CloseOnBack', () => {
  it('closes the panel and keeps the screen', async () => {
    const onClose = vi.fn()
    const router = renderAt(<CloseOnBack onClose={onClose} />)

    act(() => void router.navigate(-1))
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    expect(router.state.location.pathname).toBe('/form')
  })
})
