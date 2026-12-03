import type { ISearchParams } from '@/shared/interfaces/list.types'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** What a list remembers: the user's search, filters and page (not its fixed sort/includes). */
export interface ListSnapshot {
  search?: ISearchParams['search']
  filters?: ISearchParams['filters']
  page?: number
  limit?: number
}

export interface ListMemory {
  initial: ListSnapshot | null
  save: (_snapshot: ListSnapshot) => void
}

const STATE_KEY = 'listSnapshot'

function readSnapshot(state: unknown): ListSnapshot | null {
  if (typeof state !== 'object' || state === null) return null
  return (state as Record<string, ListSnapshot | undefined>)[STATE_KEY] ?? null
}

/**
 * Keeps a list's search, filters and page in its history entry, so Back and
 * "Volver a…" return to the list as it was. It lives in the history state and
 * not in the URL on purpose: a search can hold a patient's name or CURP.
 */
export function useListMemory(): ListMemory {
  const { pathname, search, hash, state } = useLocation()
  const navigate = useNavigate()
  const [initial] = useState(() => readSnapshot(state))

  const lastSaved = useRef<ListSnapshot | null>(initial)

  const save = useCallback(
    (snapshot: ListSnapshot) => {
      lastSaved.current = snapshot
      const previous = typeof state === 'object' && state !== null ? state : {}
      navigate({ pathname, search, hash }, { replace: true, state: { ...previous, [STATE_KEY]: snapshot } })
    },
    [navigate, pathname, search, hash, state]
  )

  // Clicking the menu option of the open list adds an entry without the snapshot
  // while the list keeps showing its search: write it again.
  useEffect(() => {
    if (!readSnapshot(state) && lastSaved.current) save(lastSaved.current)
  }, [state, save])

  return { initial, save }
}
