import { PatientAppointmentsPanel } from '@/modules/appointment/components/PatientAppointmentsPanel'
import type { IAppointment } from '@/modules/appointment/schema'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const MOCK_SESSION_STATE = { profile: { abilities: ['*'], roles: [], tenant: { timezone: 'UTC' } } }

vi.mock('@/shared/auth/sessionStore', () => ({
  sessionStore: {
    getState: () => MOCK_SESSION_STATE,
    subscribe: () => () => {},
  },
}))

vi.mock('@/modules/appointment/services/AppointmentResource', () => ({
  AppointmentResource: {
    search: vi.fn(),
    suggestion: vi.fn(),
    start: vi.fn(),
    arrive: vi.fn(),
  },
}))

vi.mock('@/modules/screening/utils/screeningStart', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/screening/utils/screeningStart')>()),
  findTodayScreening: vi.fn(),
}))

const navigateMock = vi.fn()
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => navigateMock,
}))

import { AppointmentResource } from '@/modules/appointment/services/AppointmentResource'
import { findTodayScreening } from '@/modules/screening/utils/screeningStart'
import { addCivilDays, tenantToday } from '@/shared/utils/tenantTime'

const PATIENT = { id: 'c-1', first_name: 'Ana', last_name_paternal: 'Cruz', last_name_maternal: null }
const TODAY = tenantToday('UTC')

function appointment(id: string, startsAt: string, status: string, typeKey = 'check_up'): IAppointment {
  return {
    id,
    patient_id: 'c-1',
    starts_at: startsAt,
    ends_at: startsAt,
    patient: PATIENT,
    practitioner: { id: 'p-1', user: { name: 'Dra. Ana López' } },
    appointment_status: { id: `st-${status}`, key: status, name: status === 'arrived' ? 'En espera' : 'Agendada' },
    appointment_type: { id: 't', key: typeKey, name: 'Cita', default_duration_minutes: 30 },
  } as unknown as IAppointment
}

function renderPanel() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PatientAppointmentsPanel patient={PATIENT} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

beforeEach(() => {
  vi.mocked(AppointmentResource.search).mockResolvedValue({
    data: [
      appointment('later', `${addCivilDays(TODAY, 7)}T15:00:00Z`, 'scheduled'),
      appointment('now', `${TODAY}T00:00:00Z`, 'arrived'),
    ],
  } as never)
  vi.mocked(AppointmentResource.suggestion).mockRejectedValue(new Error('no suggestion'))
  vi.mocked(AppointmentResource.start).mockReset()
  vi.mocked(findTodayScreening).mockReset()
  navigateMock.mockReset()
})

function screeningVisitToday() {
  vi.mocked(AppointmentResource.search).mockResolvedValue({
    data: [appointment('now', `${TODAY}T00:00:00Z`, 'arrived', 'screening')],
  } as never)
  vi.mocked(AppointmentResource.start).mockResolvedValue({
    ...appointment('now', `${TODAY}T00:00:00Z`, 'fulfilled', 'screening'),
    visit_id: 'v-new',
  })
}

const CLOSED_TODAY = { id: 's-today', screening_status: { key: 'completed' } }

describe('PatientAppointmentsPanel', () => {
  it("starts care from today's appointment of the patient", async () => {
    vi.mocked(AppointmentResource.start).mockResolvedValue(appointment('now', `${TODAY}T00:00:00Z`, 'fulfilled'))
    renderPanel()

    fireEvent.click(await screen.findByRole('button', { name: /^Iniciar atención/ }))

    await waitFor(() => expect(AppointmentResource.start).toHaveBeenCalledWith('now'))
  })

  it('QA D2: warns before a second Prueba EDI today and can attend without one', async () => {
    screeningVisitToday()
    vi.mocked(findTodayScreening).mockResolvedValue(CLOSED_TODAY as never)
    renderPanel()

    fireEvent.click(await screen.findByRole('button', { name: /^Iniciar atención/ }))

    expect(await screen.findByText(/Ana Cruz ya tiene una Prueba EDI de hoy \(cerrada\)/)).toBeInTheDocument()
    expect(AppointmentResource.start).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Atender sin aplicar otra' }))

    await waitFor(() => expect(AppointmentResource.start).toHaveBeenCalledWith('now'))
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/screening/s-today'))
  })

  it('QA D2: applying another one opens the capture of the new visit', async () => {
    screeningVisitToday()
    vi.mocked(findTodayScreening).mockResolvedValue(CLOSED_TODAY as never)
    renderPanel()

    fireEvent.click(await screen.findByRole('button', { name: /^Iniciar atención/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Aplicar otra prueba' }))

    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/screening/apply/v-new'))
  })

  it('without a test today, a screening appointment starts right away', async () => {
    screeningVisitToday()
    vi.mocked(findTodayScreening).mockResolvedValue(null)
    renderPanel()

    fireEvent.click(await screen.findByRole('button', { name: /^Iniciar atención/ }))

    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/screening/apply/v-new'))
    expect(screen.queryByText(/ya tiene una Prueba EDI/)).not.toBeInTheDocument()
  })

  it('opens an appointment to reschedule or cancel it', async () => {
    renderPanel()

    fireEvent.click(await screen.findByRole('button', { name: /^Ver cita/ }))

    expect(await screen.findByRole('button', { name: /Reprogramar/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Cancelar/ })).toBeInTheDocument()
  })
})
