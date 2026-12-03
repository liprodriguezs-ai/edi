import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { useWarnBeforeUnload } from '@/shared/hooks/useWarnBeforeUnload'
import { useCallback, useContext, useRef, type RefObject } from 'react'
import {
  UNSAFE_DataRouterContext,
  useBlocker,
  type BlockerFunction,
  type Location,
} from 'react-router-dom'

interface UnsavedChangesDialogProps {
  isOpen: boolean
  onLeave: () => void
  onStay: () => void
}

export function UnsavedChangesDialog({ isOpen, onLeave, onStay }: UnsavedChangesDialogProps) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      title='Hay cambios sin guardar'
      description='Si sales ahora, se pierde lo que escribiste.'
      confirmLabel='Salir sin guardar'
      cancelLabel='Seguir editando'
      destructive
      onConfirm={onLeave}
      onCancel={onStay}
    />
  )
}

interface UnsavedChangesGuardProps {
  when: boolean
  /** Query params that, with the path, say where the form lives; others may change freely. */
  params?: readonly string[]
  /** Set to true right before leaving on purpose (saved, or discarded). */
  allowRef?: RefObject<boolean>
}

const NO_PARAMS: readonly string[] = []

function leavesForm(from: Location, to: Location, params: readonly string[]): boolean {
  if (from.pathname !== to.pathname) return true
  const before = new URLSearchParams(from.search)
  const after = new URLSearchParams(to.search)
  return params.some((name) => before.get(name) !== after.get(name))
}

/** Asks before losing edits: links, Back, and closing or reloading the tab. */
export function UnsavedChangesGuard(props: UnsavedChangesGuardProps) {
  useWarnBeforeUnload(props.when)
  // Component tests run without a data router, where nothing can be held.
  const hasDataRouter = useContext(UNSAFE_DataRouterContext) !== null
  return props.when && hasDataRouter ? <NavigationGuard {...props} /> : null
}

function NavigationGuard({ params = NO_PARAMS, allowRef }: UnsavedChangesGuardProps) {
  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      !allowRef?.current && leavesForm(currentLocation, nextLocation, params),
    [params, allowRef]
  )
  const blocker = useBlocker(shouldBlock)

  // Confirming also closes the dialog, which reports a "cancel" right after.
  const isLeavingRef = useRef(false)

  return (
    <UnsavedChangesDialog
      isOpen={blocker.state === 'blocked'}
      onLeave={() => {
        isLeavingRef.current = true
        blocker.proceed?.()
      }}
      onStay={() => {
        if (isLeavingRef.current) isLeavingRef.current = false
        else blocker.reset?.()
      }}
    />
  )
}
