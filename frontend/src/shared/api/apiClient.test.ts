/**
 * Tests for `handle403` (`apiClient.ts:handle403`).
 *
 * An ordinary 403 opens the global PermissionsModal with the backend message
 * and the attempted action; a 403 with a business `code` the client does not
 * special-case still falls back to the modal.
 */
import { handle403 } from '@/shared/api/apiClient'
import { usePermissionsModal } from '@/shared/hooks/usePermissionsModal'
import { beforeEach, describe, expect, it } from 'vitest'

function make403(data: unknown, config: Record<string, unknown> = {}) {
  return {
    response: { data },
    config: { method: 'post', url: '/patient/abc', ...config },
  }
}

describe('handle403', () => {
  beforeEach(() => {
    usePermissionsModal.getState().closeModal()
  })

  it('opens the permissions modal for an ordinary 403', () => {
    handle403(make403({ message: 'No tienes permisos para realizar esta acción' }))

    const state = usePermissionsModal.getState()
    expect(state.isOpen).toBe(true)
    expect(state.message).toBe('No tienes permisos para realizar esta acción')
    expect(state.action).toBe('POST /patient/abc')
  })

  it('still opens the permissions modal for a 403 with an unrelated business code', () => {
    handle403(make403({ message: 'Otro error de negocio', code: 'SOME_OTHER_CODE' }))

    expect(usePermissionsModal.getState().isOpen).toBe(true)
  })
})
