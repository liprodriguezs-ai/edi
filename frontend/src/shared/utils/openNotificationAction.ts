/** Follows a notification's link: app screens in place, files (absolute URLs) in a new tab. */
export function openNotificationAction(
  action: string | null | undefined,
  navigate: (to: string) => void
): boolean {
  if (!action) return false
  // "//host" is another site, not a screen of the app.
  if (action.startsWith('/') && !action.startsWith('//')) {
    navigate(action)
    return true
  }
  if (!/^https?:\/\//.test(action)) return false
  window.open(action, '_blank', 'noopener,noreferrer')
  return true
}
