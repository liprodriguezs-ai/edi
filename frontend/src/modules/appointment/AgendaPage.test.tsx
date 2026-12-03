/**
 * One health center per organization: the agenda shows no center selector and
 * never sends a center filter (the server scopes to the organization).
 */
import { AgendaPage } from '@/modules/appointment/AgendaPage'
import { AppointmentResource } from '@/modules/appointment/services/AppointmentResource'
import { apiClient } from '@/shared/api/apiClient'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const MOCK_SESSION_STATE = {
  profile: { abilities: ['*'], user: { id: 'u-1' }, tenant: { timezone: 'America/Mexico_City' } },
}

vi.mock('@/shared/auth/sessionStore', () => ({
  sessionStore: {
    getState: () => MOCK_SESSION_STATE,
    subscribe: () => () => {},
  },
}))

const agendaArgs: unknown[][] = []
const waitingRoomArgs: unknown[][] = []
const closeDayMutate = vi.fn()
const idleMutation = { mutate: vi.fn(), isPending: false, variables: undefined }

vi.mock('@/modules/appointment/hooks/useAgenda', () => ({
  useAgendaAppointments: (...args: unknown[]) => {
    agendaArgs.push(args)
    return { data: [], isLoading: false, isError: false, refetch: vi.fn() }
  },
  useWaitingRoom: (...args: unknown[]) => {
    waitingRoomArgs.push(args)
    return { data: [], isLoading: false }
  },
  useAppointmentActions: () => ({
    confirm: idleMutation,
    arrive: idleMutation,
    start: idleMutation,
    requestStart: vi.fn(),
    startingId: null,
    startGuard: {
      sameDay: null,
      attendWithoutNew: vi.fn(),
      applyAnother: vi.fn(),
      dismiss: vi.fn(),
    },
    noShow: idleMutation,
    cancel: idleMutation,
    reschedule: idleMutation,
    closeDay: { mutate: closeDayMutate, isPending: false },
    refresh: vi.fn(),
  }),
}))

vi.mock('@/shared/hooks/useCatalogs', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/shared/hooks/useCatalogs')>()
  return {
    ...original,
    useCatalogs: () => ({
      catalogs: {
        [original.CatalogType.PRACTITIONER_PROFILE]: [
          { id: 'p-1', name: 'Dra. Ruiz', user_id: 'u-1', health_center_id: 'hc-1' },
        ],
      },
      isLoading: false,
    }),
  }
})

vi.mock('@/shared/hooks/usePermissions', () => ({
  useMultiplePermissions: () => ({ canCreate: true, canUpdate: true, canCreateVisit: true }),
}))

vi.mock('@/modules/appointment/components/AgendaCalendar', () => ({ AgendaCalendar: () => null }))
vi.mock('@/modules/appointment/components/AgendaListView', () => ({ AgendaListView: () => null }))
vi.mock('@/modules/appointment/components/AgendaTodaySummary', () => ({
  AgendaTodaySummary: () => null,
}))
vi.mock('@/modules/appointment/components/AgendaToolbar', () => ({
  AgendaToolbar: ({ onViewChange }: { onViewChange: (_view: string) => void }) => (
    <button type='button' onClick={() => onViewChange('list')}>
      Vista lista
    </button>
  ),
}))
vi.mock('@/modules/appointment/components/WaitingRoomPanel', () => ({
  WaitingRoomPanel: () => null,
}))
vi.mock('@/modules/appointment/components/AppointmentFormSheet', () => ({
  AppointmentFormSheet: () => null,
}))
vi.mock('@/modules/appointment/components/AppointmentDetailSheet', () => ({
  AppointmentDetailSheet: () => null,
}))

beforeEach(() => {
  agendaArgs.length = 0
  waitingRoomArgs.length = 0
  closeDayMutate.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('AgendaPage with a single health center', () => {
  it('renders no "Centro de salud" selector and queries without a center filter', () => {
    render(<MemoryRouter><AgendaPage /></MemoryRouter>)

    expect(screen.queryByText('Centro de salud')).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(agendaArgs.length).toBeGreaterThan(0)
    for (const args of [...agendaArgs, ...waitingRoomArgs]) {
      expect(args.some((arg) => arg === 'hc-1')).toBe(false)
    }
  })

  it('closes the day without a health center', () => {
    render(<MemoryRouter><AgendaPage /></MemoryRouter>)

    fireEvent.click(screen.getByRole('button', { name: /cerrar día/i }))
    fireEvent.click(screen.getAllByRole('button', { name: /cerrar día/i }).at(-1) as HTMLElement)

    expect(closeDayMutate).toHaveBeenCalledTimes(1)
    expect(closeDayMutate.mock.calls[0][0]).not.toHaveProperty('healthCenterId')
  })
})

describe('AgendaPage — Cerrar día (QA 2026-10-25 D16)', () => {
  it('offers "Cerrar día" in the list view too', () => {
    render(<MemoryRouter><AgendaPage /></MemoryRouter>)

    fireEvent.click(screen.getByRole('button', { name: 'Vista lista' }))

    expect(screen.getByRole('button', { name: /cerrar día/i })).toBeInTheDocument()
  })
})

describe('AppointmentResource.markDayNoShow', () => {
  it('posts only the date', async () => {
    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: { data: { updated: 2 }, message: 'Listo' } })

    await AppointmentResource.markDayNoShow('2026-10-22')

    expect(post).toHaveBeenCalledTimes(1)
    expect(post.mock.calls[0][0]).toBe('/appointment/mark_no_show')
    expect(post.mock.calls[0][1]).toStrictEqual({ date: '2026-10-22' })
  })
})
