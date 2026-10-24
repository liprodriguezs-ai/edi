import { ChosenGroupStep } from '@/modules/screening/components/ChosenGroupStep'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/modules/screening/services/ScreeningResource', () => ({
  ScreeningResource: { ageGroups: vi.fn() },
}))

import { ScreeningResource } from '@/modules/screening/services/ScreeningResource'

describe('ChosenGroupStep', () => {
  beforeEach(() => {
    vi.mocked(ScreeningResource.ageGroups).mockReset()
    vi.mocked(ScreeningResource.ageGroups).mockResolvedValue([
      {
        id: 'g-10',
        code: 'G10',
        name: 'GRUPO 10',
        ordinal: 10,
        min_age_months: 19,
        max_age_months: 24,
        min_age_days: 579,
        max_age_days: 760,
        materials_note: null,
      },
    ])
  })

  it('starts only once a group is picked, with that group', async () => {
    const onStart = vi.fn()
    render(<ChosenGroupStep onStart={onStart} onCancel={vi.fn()} />)

    const start = screen.getByRole('button', { name: 'Empezar Prueba EDI' })
    expect(start).toBeDisabled()

    await waitFor(() => expect(ScreeningResource.ageGroups).toHaveBeenCalled())
    const input = screen.getByRole('combobox')
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.click(await screen.findByText(/grupo 10/i))
    fireEvent.click(start)

    expect(onStart).toHaveBeenCalledWith('g-10')
  })

  it('cancels without starting', () => {
    const onStart = vi.fn()
    const onCancel = vi.fn()
    render(<ChosenGroupStep onStart={onStart} onCancel={onCancel} />)

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(onCancel).toHaveBeenCalled()
    expect(onStart).not.toHaveBeenCalled()
  })
})
