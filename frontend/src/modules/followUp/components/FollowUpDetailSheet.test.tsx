import { FollowUpDetailSheet } from '@/modules/followUp/components/FollowUpDetailSheet'
import type { IFollowUp } from '@/modules/followUp/schema'
import { apiClient } from '@/shared/api/apiClient'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Same object on every read: a fresh one makes useSyncExternalStore loop.
const MOCK_SESSION_STATE = { profile: { abilities: ['*'] } }

vi.mock('@/shared/auth/sessionStore', () => ({
  sessionStore: {
    getState: () => MOCK_SESSION_STATE,
    subscribe: () => () => {},
  },
}))

const FOLLOW_UP: IFollowUp = {
  id: 'fu-1',
  patient_id: 'patient-1',
  screening_id: 'screening-1',
  follow_up_type_id: 'type-1',
  follow_up_status_id: 'status-1',
  due_date: '2026-09-01',
  notes: 'Revisar lenguaje',
  patient: { id: 'patient-1', first_name: 'Ana', last_name_paternal: 'Pérez' },
  follow_up_type: { id: 'type-1', key: 'reassess_3_months', name: 'Reaplicación a 3 meses' },
  follow_up_status: { id: 'status-1', key: 'pending', name: 'Pendiente' },
}

function renderSheet(followUpId: string | null, onClose = vi.fn()) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <FollowUpDetailSheet followUpId={followUpId} onClose={onClose} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return onClose
}

describe('FollowUpDetailSheet', () => {
  beforeEach(() => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: FOLLOW_UP } })
  })

  afterEach(() => vi.restoreAllMocks())

  it('shows the follow-up with its actions in a side panel', async () => {
    renderSheet('fu-1')

    const panel = await screen.findByRole('dialog')
    expect(await within(panel).findByText('Reaplicación a 3 meses')).toBeInTheDocument()
    expect(within(panel).getByText('Pendiente')).toBeInTheDocument()
    expect(within(panel).getByText('Revisar lenguaje')).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Iniciar' })).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Completar' })).toBeInTheDocument()
  })

  it('closes from its close button', async () => {
    const onClose = renderSheet('fu-1')

    await screen.findByText('Reaplicación a 3 meses')
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('renders nothing without a follow-up', () => {
    renderSheet(null)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
