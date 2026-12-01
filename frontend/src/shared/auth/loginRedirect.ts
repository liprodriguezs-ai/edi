/**
 * QA 2026-10-25 D8: when the session ends mid-work (expired, or displaced by
 * the 3-session cap) the login page says why and, after signing in again,
 * returns to the screen the user was on instead of the home page.
 */

export const SESSION_ENDED_REASON = 'session_ended'

const LOGIN_PATH = '/login'

/** Login URL that announces the ended session and remembers where to come back. */
export function sessionEndedLoginUrl(currentPath: string): string {
  const params = new URLSearchParams({ reason: SESSION_ENDED_REASON })
  const redirect = safeRedirectPath(currentPath)
  if (redirect !== '/') {
    params.set('redirect', redirect)
  }
  return `${LOGIN_PATH}?${params.toString()}`
}

/**
 * Only an in-app path is followed: it must start with a single "/" (never
 * "//host" or a full URL, which would be an open redirect) and not be the
 * login itself. Anything else falls back to the home page.
 */
export function safeRedirectPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return '/'
  }
  if (raw === LOGIN_PATH || raw.startsWith(`${LOGIN_PATH}?`) || raw.startsWith(`${LOGIN_PATH}/`)) {
    return '/'
  }
  return raw
}
