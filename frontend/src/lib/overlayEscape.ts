/**
 * Radix closes a Dialog/Sheet on Escape from a document-level CAPTURE listener, so
 * it runs before the focused control sees the key. When that control is a combobox
 * with its list open (react-select, `aria-expanded="true"`), the first Escape must
 * only close the list: closing the whole overlay throws away everything typed.
 */
export function keepOverlayOpenWhileListIsOpen(
  event: KeyboardEvent,
  onEscapeKeyDown?: (_event: KeyboardEvent) => void
): void {
  const target = event.target
  if (target instanceof HTMLElement && target.getAttribute('aria-expanded') === 'true') {
    event.preventDefault()
    return
  }
  onEscapeKeyDown?.(event)
}
