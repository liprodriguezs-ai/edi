import { MyHealthCenterPage } from '@/modules/healthCenter/me/MyHealthCenterPage'
import { HealthCenterResource } from '@/modules/healthCenter/services/HealthCenterResource'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const MOCK_SESSION_STATE = { profile: { abilities: ['*'] } }

vi.mock('@/shared/auth/sessionStore', () => ({
  sessionStore: { getState: () => MOCK_SESSION_STATE, subscribe: () => () => {} },
}))

vi.mock('@/shared/hooks/useCatalogs', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/shared/hooks/useCatalogs')>()
  return {
    ...original,
    useCatalogs: () => ({
      catalogs: { [original.CatalogType.MUNICIPALITY]: [{ id: 'mun-1', name: 'Toluca' }] },
      isLoading: false,
    }),
  }
})

vi.mock('@/modules/healthCenter/services/HealthCenterResource', () => ({
  HealthCenterResource: { me: vi.fn(), update: vi.fn() },
}))

const renderPage = (queryClient: QueryClient) =>
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/my-center']}>
        <Routes>
          <Route path="/my-center" element={<MyHealthCenterPage />} />
          <Route path="/" element={<p>Inicio</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )

describe('MyHealthCenterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(HealthCenterResource.me).mockResolvedValue({
      id: 'hc-1',
      name: 'Centro Los Pinos',
      clues_code: 'DFSSA003962',
      municipality_id: 'mun-1',
      address: 'Av. Juárez 10',
      is_active: true,
    } as never)
    vi.mocked(HealthCenterResource.update).mockResolvedValue({} as never)
  })

  it('shows the organization center data', async () => {
    renderPage(new QueryClient())

    expect(await screen.findByDisplayValue('Centro Los Pinos')).toBeInTheDocument()
    expect(screen.getByDisplayValue('DFSSA003962')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Av. Juárez 10')).toBeInTheDocument()
  })

  it('saves, refreshes the onboarding checklist and leaves the page so it is not asked again', async () => {
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    renderPage(queryClient)

    await screen.findByDisplayValue('Centro Los Pinos')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() =>
      expect(HealthCenterResource.update).toHaveBeenCalledWith('hc-1', {
        name: 'Centro Los Pinos',
        clues_code: 'DFSSA003962',
        municipality_id: 'mun-1',
        address: 'Av. Juárez 10',
      })
    )
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['onboarding-checklist'] })
    )
    expect(await screen.findByText('Inicio')).toBeInTheDocument()
  })

  it('requires municipality and address before saving', async () => {
    vi.mocked(HealthCenterResource.me).mockResolvedValue({
      id: 'hc-1',
      name: 'Centro recién creado',
      clues_code: null,
      municipality_id: null,
      address: null,
      is_active: true,
    } as never)
    renderPage(new QueryClient())

    await screen.findByDisplayValue('Centro recién creado')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('El municipio es requerido')).toBeInTheDocument()
    expect(screen.getByText('La dirección es requerida')).toBeInTheDocument()
    expect(HealthCenterResource.update).not.toHaveBeenCalled()
  })
})
