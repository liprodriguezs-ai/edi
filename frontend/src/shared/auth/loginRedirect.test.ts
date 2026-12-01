import { safeRedirectPath, sessionEndedLoginUrl } from '@/shared/auth/loginRedirect'
import { describe, expect, it } from 'vitest'

describe('sessionEndedLoginUrl', () => {
  it('announces the ended session and remembers the screen', () => {
    expect(sessionEndedLoginUrl('/screening/abc/apply?step=2')).toBe(
      '/login?reason=session_ended&redirect=%2Fscreening%2Fabc%2Fapply%3Fstep%3D2'
    )
  })

  it('omits the redirect when the user was on the home page', () => {
    expect(sessionEndedLoginUrl('/')).toBe('/login?reason=session_ended')
  })
})

describe('safeRedirectPath', () => {
  it.each([
    ['/patient/1', '/patient/1'],
    ['/agenda?date=2026-12-01', '/agenda?date=2026-12-01'],
    [null, '/'],
    ['', '/'],
    ['https://evil.example', '/'],
    ['//evil.example', '/'],
    ['/\\evil.example', '/'],
    ['/login', '/'],
    ['/login?reason=session_ended', '/'],
  ])('%s → %s', (raw, expected) => {
    expect(safeRedirectPath(raw)).toBe(expected)
  })
})
