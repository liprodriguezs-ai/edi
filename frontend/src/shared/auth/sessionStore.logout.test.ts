/**
 * QA 2026-10-25 D8: a session that died on its own (refresh failed on reload)
 * sends to the login with the notice and the way back; "Cerrar sesión" does not.
 */
import { sessionStore } from '@/shared/auth/sessionStore'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/firebase/fcmRuntime', () => ({ resetFcmGlobals: vi.fn() }))

const originalLocation = window.location

describe('sessionStore.logout', () => {
  let location: { href: string; pathname: string; search: string }

  beforeEach(() => {
    location = { href: '', pathname: '/patient/abc', search: '?tab=pruebas' }
    Object.defineProperty(window, 'location', { configurable: true, value: location })
  })

  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation })
  })

  it('announces an ended session and remembers the screen', () => {
    sessionStore.getState().logout({ sessionEnded: true })

    expect(location.href).toBe(
      '/login?reason=session_ended&redirect=%2Fpatient%2Fabc%3Ftab%3Dpruebas'
    )
  })

  it('goes to the plain login when the user signs out', () => {
    sessionStore.getState().logout()

    expect(location.href).toBe('/login')
  })
})
