/**
 * Creating a practitioner: the row shows the user's full name right away. The
 * create response carries no `user` relation, so the list must reload instead of
 * inserting the bare entity (which rendered "—").
 */
import { PractitionerListPage } from '@/modules/practitioner/PractitionerListPage'
import type { IPractitionerProfile } from '@/modules/practitioner/schema'
import { PractitionerResource } from '@/modules/practitioner/services/PractitionerResource'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/hooks/usePermissions', () => ({
  usePermissions: () => true,
  useMultiplePermissions: () => ({ canCreate: true, canEdit: true, canDelete: true }),
}))

vi.mock('@/shared/hooks/useCatalogs', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/shared/hooks/useCatalogs')>()
  return {
    ...original,
    useCatalogs: () => ({
      catalogs: { [original.CatalogType.USER]: [{ id: 'u-1', name: 'Mariana López Hernández' }] },
      isLoading: false,
    }),
  }
})

const saved: IPractitionerProfile = {
  id: 'p-1',
  user_id: 'u-1',
  license_number: '12345678',
  specialty: 'Enfermería pediátrica',
  health_center_id: 'hc-1',
}

describe('PractitionerListPage', () => {
  it('shows the full name of a practitioner just created', async () => {
    const page = { current_page: 1, last_page: 1, per_page: 10, total: 0 }
    const search = vi
      .spyOn(PractitionerResource, 'search')
      .mockResolvedValueOnce({ data: [], meta: page } as never)
      .mockResolvedValue({
        data: [{ ...saved, user: { id: 'u-1', name: 'Mariana', full_name: 'Mariana López Hernández' } }],
        meta: { ...page, total: 1 },
      } as never)
    vi.spyOn(PractitionerResource, 'create').mockResolvedValue(saved as never)

    render(<PractitionerListPage />)
    await waitFor(() => expect(search).toHaveBeenCalledTimes(1))

    fireEvent.click(screen.getByRole('button', { name: /Nuevo profesional/ }))
    const user = await screen.findByRole('combobox', { name: /Usuario/ })
    user.focus()
    fireEvent.keyDown(user, { key: 'ArrowDown', code: 'ArrowDown' })
    fireEvent.click(await screen.findByRole('option', { name: 'Mariana López Hernández' }))
    fireEvent.change(screen.getByRole('textbox', { name: /Cédula profesional/ }), {
      target: { value: '12345678' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: /Especialidad/ }), {
      target: { value: 'Enfermería pediátrica' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }))

    expect(await screen.findAllByText('Mariana López Hernández')).not.toHaveLength(0)
    expect(search).toHaveBeenCalledTimes(2)
  })
})
