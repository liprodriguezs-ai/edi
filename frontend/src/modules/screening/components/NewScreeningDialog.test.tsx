import { NewScreeningDialog } from '@/modules/screening/components/NewScreeningDialog'
import type { IScreening } from '@/modules/screening/schema'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const MOCK_SESSION_STATE = {
  profile: { user: { id: 'u-1', email: 'qa@salud.mx' }, abilities: ['*'], roles: [], tenant: { timezone: 'UTC' } },
}

vi.mock('@/shared/auth/sessionStore', () => ({
  sessionStore: {
    getState: () => MOCK_SESSION_STATE,
    subscribe: () => () => {},
  },
}))

const DEFAULT_PRACTITIONERS = [
  { id: 'pp-2', name: 'Otro', user_id: 'u-2', user: { id: 'u-2', name: 'Dr. Ruiz' } },
  { id: 'pp-1', name: 'Yo', user_id: 'u-1', user: { id: 'u-1', name: 'Dra. López' } },
]
let mockPractitioners: object[] = DEFAULT_PRACTITIONERS

vi.mock('@/shared/hooks/useCatalogs', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/shared/hooks/useCatalogs')>()
  return {
    ...original,
    useCatalogs: () => ({
      catalogs: { [original.CatalogType.PRACTITIONER_PROFILE]: mockPractitioners },
      isLoading: false,
    }),
  }
})

vi.mock('@/modules/visit/services/VisitResource', () => ({
  VisitResource: { search: vi.fn(), create: vi.fn() },
}))

vi.mock('@/modules/screening/services/ScreeningResource', () => ({
  ScreeningResource: { findByVisitId: vi.fn(), ageGroups: vi.fn().mockResolvedValue([]) },
}))

import { ScreeningResource } from '@/modules/screening/services/ScreeningResource'
import { VisitResource } from '@/modules/visit/services/VisitResource'
import { tenantToday } from '@/shared/utils/tenantTime'

const TODAY = tenantToday('UTC')

const PATIENT = { id: 'c-1' }

function LocationProbe() {
  const location = useLocation()
  return <p data-testid='location'>{location.pathname + location.search}</p>
}

function renderDialog(openScreening: IScreening | null = null) {
  render(
    <MemoryRouter initialEntries={['/patient/c-1']}>
      <Routes>
        <Route
          path='/patient/:id'
          element={<NewScreeningDialog isOpen patient={PATIENT} openScreening={openScreening} onClose={vi.fn()} />}
        />
        <Route path='*' element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>
  )
}

beforeEach(() => {
  mockPractitioners = DEFAULT_PRACTITIONERS
  vi.mocked(VisitResource.search).mockReset()
  vi.mocked(VisitResource.create).mockReset()
  vi.mocked(ScreeningResource.findByVisitId).mockReset()
})

describe('NewScreeningDialog', () => {
  it('tells a new center to register a practitioner instead of offering an empty list', async () => {
    mockPractitioners = []
    vi.mocked(VisitResource.search).mockResolvedValue({ data: [], meta: { total: 0 } } as never)

    renderDialog()

    expect(await screen.findByText(/no hay profesionales registrados/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /registrar profesional/i })).toHaveAttribute('href', '/practitioner')
  })

  it('names each practitioner with the full name of the user', async () => {
    mockPractitioners = [
      { id: 'pp-1', name: 'Yo', user_id: 'u-1', user: { id: 'u-1', name: 'Mariana', full_name: 'Mariana López Hernández' } },
    ]
    vi.mocked(VisitResource.search).mockResolvedValue({ data: [], meta: { total: 0 } } as never)

    renderDialog()

    expect(await screen.findByText('Mariana López Hernández')).toBeInTheDocument()
  })

  it("reuses today's visit when it has no test yet", async () => {
    vi.mocked(VisitResource.search).mockResolvedValue({ data: [{ id: 'v-today', receipt_number: 'V-2026-000418', visit_date: TODAY }, { id: 'v-old', receipt_number: 'V-2026-000100', visit_date: '2026-04-14' }] } as never)
    vi.mocked(ScreeningResource.findByVisitId).mockResolvedValue(null)
    renderDialog()

    expect(await screen.findByText(/V-2026-000418/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Empezar Prueba EDI' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/screening/apply/v-today'))
    expect(VisitResource.create).not.toHaveBeenCalled()
  })

  it("creates today's visit with the user's own practitioner profile and no health center", async () => {
    vi.mocked(VisitResource.search).mockResolvedValue({ data: [{ id: 'v-old', visit_date: '2026-04-14' }] } as never)
    vi.mocked(ScreeningResource.findByVisitId).mockResolvedValue(null)
    vi.mocked(VisitResource.create).mockResolvedValue({ id: 'v-new' } as never)
    renderDialog()

    fireEvent.click(await screen.findByRole('button', { name: 'Empezar Prueba EDI' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/screening/apply/v-new'))
    expect(screen.queryByText('Centro de salud')).not.toBeInTheDocument()
    expect(VisitResource.create).toHaveBeenCalledWith(
      expect.objectContaining({
        patient_id: 'c-1',
        practitioner_id: 'pp-1',
        visit_date: TODAY,
      })
    )
    expect(vi.mocked(VisitResource.create).mock.calls[0][0]).not.toHaveProperty('health_center_id')
  })

  it('does not ask for a health center when registering today\'s visit', async () => {
    vi.mocked(VisitResource.search).mockResolvedValue({ data: [] } as never)
    renderDialog()

    expect(await screen.findByText('Se registrará la visita de hoy para este paciente.')).toBeInTheDocument()
    expect(screen.queryByText('Centro de salud')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Empezar Prueba EDI' })).toBeEnabled()
  })

  it('continues the test already started today instead of opening a second one', async () => {
    vi.mocked(VisitResource.search).mockResolvedValue({ data: [{ id: 'v-today', receipt_number: 'V-1', visit_date: TODAY }] } as never)
    vi.mocked(ScreeningResource.findByVisitId).mockResolvedValue({
      id: 's-9',
      screening_status: { id: 'st', key: 'draft', name: 'Borrador' },
    } as IScreening)
    renderDialog()

    fireEvent.click(await screen.findByRole('button', { name: 'Continuar captura' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/screening/s-9/apply'))
    expect(screen.queryByRole('button', { name: 'Empezar Prueba EDI' })).not.toBeInTheDocument()
  })

  it('warns about an unfinished test from another day and still allows a new one', async () => {
    vi.mocked(VisitResource.search).mockResolvedValue({ data: [] } as never)
    renderDialog({
      id: 's-old',
      screening_status: { id: 'st', key: 'draft', name: 'Borrador' },
      visit: { id: 'v-old', visit_date: '2026-10-20' },
    } as IScreening)

    expect(await screen.findByText(/tiene una Prueba EDI sin terminar del/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Empezar Prueba EDI' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Continuar esa prueba' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/screening/s-old/apply'))
  })

  it('opens already as "Prueba EDI a elección" when the record menu asks for it', async () => {
    vi.mocked(VisitResource.search).mockResolvedValue({ data: [] } as never)
    render(
      <MemoryRouter>
        <NewScreeningDialog isOpen patient={PATIENT} initialMode='chosen' onClose={vi.fn()} />
      </MemoryRouter>
    )

    expect(await screen.findByRole('radio', { name: /^Prueba EDI a elección/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /^Prueba EDI(?! a elección)/ })).not.toBeChecked()
  })
})
