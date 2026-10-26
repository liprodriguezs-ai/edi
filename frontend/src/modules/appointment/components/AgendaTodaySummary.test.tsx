import { AgendaTodaySummary } from '@/modules/appointment/components/AgendaTodaySummary'
import type { IAppointment } from '@/modules/appointment/schema'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

function appointment(status: string, type = 'consulta'): IAppointment {
  return {
    id: `${status}-${type}`,
    appointment_status: { id: status, key: status, name: status },
    appointment_type: { id: type, key: type, name: type },
  } as unknown as IAppointment
}

describe('AgendaTodaySummary', () => {
  it('agrees in number with one appointment and one pending test', () => {
    render(<AgendaTodaySummary appointments={[appointment('scheduled', 'screening')]} isLoading={false} />)

    expect(screen.getByText('cita hoy')).toBeInTheDocument()
    expect(screen.getByText('prueba EDI por aplicar')).toBeInTheDocument()
    expect(screen.getByText('atendidas')).toBeInTheDocument()
  })
})
