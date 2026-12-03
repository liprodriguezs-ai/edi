import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
/**
 * After closing a test, the next appointment opens with the practitioner who
 * applied it, instead of an empty "Profesional" the user has to fill again.
 */
import { CloseScreeningAction } from '@/modules/screening/components/CloseScreeningAction'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/hooks/usePermissions', () => ({ usePermissions: () => true }))

vi.mock('@/modules/screening/services/ScreeningResource', () => ({
  ScreeningResource: { complete: vi.fn().mockResolvedValue({}) },
}))

vi.mock('@/modules/appointment/services/AppointmentResource', () => ({
  AppointmentResource: {
    suggestion: vi.fn().mockResolvedValue({ appointment_type_id: 't-edi', suggested_date: '2027-04-23', reason: 'Control' }),
  },
}))

vi.mock('@/modules/appointment/components/AppointmentFormSheet', () => ({
  AppointmentFormSheet: ({ isOpen, prefill }: { isOpen: boolean; prefill?: { practitionerId?: string } }) =>
    isOpen ? <p>profesional: {prefill?.practitionerId ?? 'ninguno'}</p> : null,
}))

const queryWrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
)

describe('CloseScreeningAction', () => {
  it('books the next appointment with the practitioner of the screened visit', async () => {
    render(
      <CloseScreeningAction
        screeningId='s-1'
        patient={{ id: 'c-1', first_name: 'Valeria', last_name_paternal: 'Torres' }}
        practitionerId='pp-1'
        onDone={vi.fn()}
      />,
      { wrapper: queryWrapper }
    )

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar prueba y agendar cita' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar prueba' }))

    expect(await screen.findByText('profesional: pp-1')).toBeInTheDocument()
  })
})
