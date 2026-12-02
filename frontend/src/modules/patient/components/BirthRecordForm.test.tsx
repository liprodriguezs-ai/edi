/**
 * odd/tasks/edi-agenda.md S16 — perinatal history is read-only without the
 * birth_record write permissions (the front desk role).
 */
import { BirthRecordForm } from '@/modules/patient/components/BirthRecordForm'
import { apiClient } from '@/shared/api/apiClient'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

function renderForm() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BirthRecordForm patientId="patient-1" />
    </QueryClientProvider>
  )
}

const MOCK_SESSION_STATE = { profile: { abilities: ['read.birth_record'] } }

vi.mock('@/shared/auth/sessionStore', () => ({
  sessionStore: {
    getState: () => MOCK_SESSION_STATE,
    subscribe: () => () => {},
  },
}))

describe('BirthRecordForm — permissions', () => {
  beforeEach(() => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: [{ id: 'br-1', patient_id: 'patient-1', gestational_age_weeks: 38 }], meta: null },
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    MOCK_SESSION_STATE.profile.abilities = ['read.birth_record']
  })

  it('shows the record read-only without write permission', async () => {
    renderForm()

    const weeks = await screen.findByLabelText(/semanas/i)
    expect(weeks).toBeDisabled()
    expect(screen.queryByRole('button', { name: /Actualizar|Guardar/ })).not.toBeInTheDocument()
    expect(screen.getByText(/Sólo lectura/)).toBeInTheDocument()
  })

  it('stays editable with the update permission', async () => {
    MOCK_SESSION_STATE.profile.abilities = ['read.birth_record', 'update.birth_record']
    renderForm()

    expect(await screen.findByLabelText(/semanas/i)).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Actualizar' })).toBeInTheDocument()
  })
})
