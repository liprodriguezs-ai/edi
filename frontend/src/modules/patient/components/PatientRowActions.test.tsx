import { PatientRowActions } from '@/modules/patient/components/PatientRowActions'
import type { IPatient } from '@/modules/patient/schema'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const patient = { id: 'p-1', name: 'Ana', last_name_paternal: 'López' } as IPatient

describe('PatientRowActions', () => {
  it('shows an edit button that opens the patient edit form', () => {
    const onEdit = vi.fn()
    render(<PatientRowActions patient={patient} canEdit canDelete={false} onEdit={onEdit} onDelete={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: /^Editar / }))

    expect(onEdit).toHaveBeenCalledWith(patient)
  })

  it('keeps the delete button and its handler', () => {
    const onDelete = vi.fn()
    render(<PatientRowActions patient={patient} canEdit={false} canDelete onEdit={vi.fn()} onDelete={onDelete} />)

    fireEvent.click(screen.getByRole('button', { name: /^Eliminar / }))

    expect(onDelete).toHaveBeenCalledWith(patient)
    expect(screen.queryByRole('button', { name: /^Editar / })).toBeNull()
  })
})
