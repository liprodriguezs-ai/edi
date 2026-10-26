/**
 * Creating a user: the row shows the role right away. The create response has
 * no `roles` relation, so the list reloads instead of showing "—".
 */
import { UserList } from '@/modules/user/UserList'
import { UserResource } from '@/modules/user/services/UserResource'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/hooks/usePermissions', () => ({
  usePermissions: () => true,
  useMultiplePermissions: () => ({ canCreate: true, canUpdate: true, canDelete: true, canRead: true }),
}))

vi.mock('@/shared/hooks/useRoles', () => ({ useRoles: () => ({ hasRole: () => false }) }))

vi.mock('@/modules/user/UserFormModal', () => ({
  UserFormModal: ({ isOpen, onSuccess }: { isOpen: boolean; onSuccess?: (_u: object) => void }) =>
    isOpen ? (
      <button type='button' onClick={() => onSuccess?.({ id: 'u-2', name: 'Rosa' })}>
        Simular guardado
      </button>
    ) : null,
}))

describe('UserList', () => {
  it('reloads the list after saving so the new row carries its role', async () => {
    const page = { current_page: 1, last_page: 1, per_page: 10, total: 0 }
    const search = vi.spyOn(UserResource, 'search').mockResolvedValue({ data: [], meta: page } as never)

    render(<UserList />)
    await waitFor(() => expect(search).toHaveBeenCalledTimes(1))

    fireEvent.click(screen.getByRole('button', { name: /Nuevo usuario/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Simular guardado' }))

    await waitFor(() => expect(search).toHaveBeenCalledTimes(2))
  })
})
