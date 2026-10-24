import { PatientFollowUpsPanel } from '@/modules/followUp/components/PatientFollowUpsPanel'
import type { IFollowUp } from '@/modules/followUp/schema'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

function followUp(id: string, type: string, due: string, status: string, name: string): IFollowUp {
  return {
    id,
    due_date: due,
    follow_up_type: { id: `t-${type}`, key: type, name: type },
    follow_up_status: { id: `s-${status}`, key: status, name },
  } as unknown as IFollowUp
}

function renderPanel(followUps: IFollowUp[]) {
  render(
    <MemoryRouter>
      <PatientFollowUpsPanel patientId='p-1' followUps={followUps} isLoading={false} />
    </MemoryRouter>
  )
}

describe('PatientFollowUpsPanel', () => {
  it('lists the open follow-ups first, then the closed ones, each opening its detail as a panel of the record', () => {
    renderPanel([
      followUp('done', 'reassess_3_months', '2026-07-14', 'completed', 'Completado'),
      followUp('late', 'specialist_referral', '2026-09-01', 'overdue', 'Vencido'),
      followUp('soon', 'confirmatory_test', '2026-11-20', 'pending', 'Pendiente'),
    ])

    const rows = screen.getAllByRole('listitem')
    expect(rows.map((row) => within(row).getByRole('link').getAttribute('href'))).toEqual([
      '/patient/p-1?tab=seguimientos&panel=seguimiento&ref=late',
      '/patient/p-1?tab=seguimientos&panel=seguimiento&ref=soon',
      '/patient/p-1?tab=seguimientos&panel=seguimiento&ref=done',
    ])
    expect(within(rows[0]).getByText('Referencia a especialista')).toBeInTheDocument()
    expect(within(rows[0]).getByText('Vencido')).toBeInTheDocument()
  })

  it('says so when the patient has no follow-ups', () => {
    renderPanel([])

    expect(screen.getByText('Este paciente no tiene seguimientos.')).toBeInTheDocument()
  })
})
