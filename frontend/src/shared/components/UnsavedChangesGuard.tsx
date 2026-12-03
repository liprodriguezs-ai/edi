import { useFormHold } from '@/shared/components/navigationHolds'
import { useWarnBeforeUnload } from '@/shared/hooks/useWarnBeforeUnload'
import { useCallback, type RefObject } from 'react'
import type { BlockerFunction, Location } from 'react-router-dom'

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
export function UnsavedChangesGuard({ when, params = NO_PARAMS, allowRef }: UnsavedChangesGuardProps) {
  useWarnBeforeUnload(when)
  const leaves = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      !allowRef?.current && leavesForm(currentLocation, nextLocation, params),
    [params, allowRef]
  )
  useFormHold(when, leaves)
  return null
}
