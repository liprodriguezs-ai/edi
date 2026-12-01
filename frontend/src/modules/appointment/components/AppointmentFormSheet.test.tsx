/**
 * QA 2026-10-25 D10: "Registrar sin cita" must let a first-visit patient be
 * registered without leaving the form; the new patient comes back selected.
 */
import { AppointmentFormSheet } from '@/modules/appointment/components/AppointmentFormSheet'
import type { IPatient } from '@/modules/patient/schema'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

let canCreatePatient = true

vi.mock('@/shared/hooks/usePermissions', () => ({
  usePermissions: () => canCreatePatient,
}))

vi.mock('@/shared/hooks/useCatalogs', () => ({
  CatalogType: { PRACTITIONER_PROFILE: 'PractitionerProfile', APPOINTMENT_TYPE: 'AppointmentType' },
  useCatalogs: () => ({ catalogs: {}, isLoading: false }),
}))

vi.mock('@/shared/hooks/useTenantTimeZone', () => ({
  useTenantTimeZone: () => 'America/Mexico_City',
}))

const newPatient = {
  id: 'p-new',
  first_name: 'Sofía',
  last_name_paternal: 'Luna',
  last_name_maternal: 'Ríos',
} as IPatient

vi.mock('@/modules/patient/components/PatientFormSheet', () => ({
  PatientFormSheet: ({
    isOpen,
    onSaved,
    onClose,
  }: {
    isOpen: boolean
    onSaved: (_patient: IPatient) => void
    onClose: () => void
  }) =>
    isOpen ? (
      <button
        type='button'
        onClick={() => {
          onSaved(newPatient)
          onClose()
        }}
      >
        Guardar paciente de prueba
      </button>
    ) : null,
}))

function renderWalkIn(prefill?: { patient: IPatient }) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AppointmentFormSheet isOpen mode='walk_in' prefill={prefill} onClose={vi.fn()} />
    </QueryClientProvider>
  )
}

describe('AppointmentFormSheet — Nuevo paciente', () => {
  beforeEach(() => {
    canCreatePatient = true
  })

  it('registers a new patient and leaves it selected', () => {
    renderWalkIn()

    fireEvent.click(screen.getByRole('button', { name: /Nuevo paciente/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar paciente de prueba' }))

    expect(screen.getByText('Sofía Luna Ríos')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Guardar paciente de prueba' })
    ).not.toBeInTheDocument()
  })

  it('hides the option without permission to create patients', () => {
    canCreatePatient = false
    renderWalkIn()

    expect(screen.queryByRole('button', { name: /Nuevo paciente/ })).not.toBeInTheDocument()
  })

  it('hides the option when the patient comes already chosen', () => {
    renderWalkIn({ patient: newPatient })

    expect(screen.queryByRole('button', { name: /Nuevo paciente/ })).not.toBeInTheDocument()
  })
})
