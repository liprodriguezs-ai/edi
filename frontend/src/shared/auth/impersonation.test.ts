/**
 * Super-admin impersonation lives in memory only:
 * - the impersonated profile is never persisted (a reload restores the admin);
 * - a 401 during impersonation must NOT refresh — the refresh cookie belongs to
 *   the admin, so refreshing would silently swap identities mid-request.
 */
import { apiClient } from '@/shared/api/apiClient'
import { refreshTokenRequest } from '@/shared/auth/authService'
import { IMPERSONATION_EXIT_PATH } from '@/shared/auth/impersonation'
import type { SessionProfile } from '@/shared/auth/Session'
import { sessionStore } from '@/shared/auth/sessionStore'
import type { AxiosAdapter } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/auth/authService', () => ({
  refreshTokenRequest: vi.fn(),
}))

const mockRefresh = vi.mocked(refreshTokenRequest)

function makeProfile(impersonated: boolean): SessionProfile {
  return {
    user: { id: 'u-1', email: 'ana@test.mx', name: 'Ana' },
    abilities: [],
    roles: [],
    impersonator: impersonated ? { id: 'admin-1', name: 'Admin', email: 'admin@test.mx' } : null,
  }
}

const unauthorizedAdapter: AxiosAdapter = (config) =>
  Promise.reject({ response: { status: 401, data: { message: 'Unauthenticated.' } }, config })

const originalLocation = window.location

describe('impersonation session', () => {
  beforeEach(() => {
    localStorage.clear()
    mockRefresh.mockReset()
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { href: '/patient', pathname: '/patient' },
    })
  })

  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation })
  })

  it('does not persist an impersonated profile', () => {
    sessionStore.getState().setSession({ profile: makeProfile(false), token: 'admin-token' })
    const adminSnapshot = localStorage.getItem('secure_session')

    sessionStore.getState().setSession({ profile: makeProfile(true), token: 'imp-token' })

    expect(localStorage.getItem('secure_session')).toBe(adminSnapshot)
    expect(sessionStore.getState().profile?.impersonator?.id).toBe('admin-1')
  })

  it('still persists a regular profile (no regression)', () => {
    sessionStore.getState().setSession({ profile: makeProfile(false), token: 'admin-token' })

    expect(localStorage.getItem('secure_session')).toContain('ana@test.mx')
  })

  it('on 401 while impersonating, returns to the admin session without refreshing', async () => {
    sessionStore.getState().setSession({ profile: makeProfile(true), token: 'imp-token' })

    await expect(apiClient.get('/patient', { adapter: unauthorizedAdapter })).rejects.toMatchObject({
      status: 401,
    })

    expect(mockRefresh).not.toHaveBeenCalled()
    expect(window.location.href).toBe(IMPERSONATION_EXIT_PATH)
  })

  it('on 401 in a regular session, still tries the refresh (no regression)', async () => {
    sessionStore.getState().setSession({ profile: makeProfile(false), token: 'admin-token' })
    mockRefresh.mockRejectedValue(new Error('expired'))

    await expect(apiClient.get('/patient', { adapter: unauthorizedAdapter })).rejects.toBeTruthy()

    expect(mockRefresh).toHaveBeenCalledTimes(1)
  })
})
