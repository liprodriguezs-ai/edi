import { useEffect, useRef } from 'react'
import type { BlockerFunction } from 'react-router-dom'

/** What can hold a navigation. The router runs one blocker, so `NavigationHolder` reads them all. */
interface PanelHold {
  kind: 'panel'
  onBack: () => void
}

interface FormHold {
  kind: 'form'
  leaves: BlockerFunction
}

type Hold = PanelHold | FormHold

const holds: Hold[] = []

function addHold(hold: Hold): () => void {
  holds.push(hold)
  return () => {
    holds.splice(holds.indexOf(hold), 1)
  }
}

/** An open panel that is not in the URL: Back closes it. */
export function usePanelHold(isOpen: boolean, onBack: () => void): void {
  const onBackRef = useRef(onBack)
  useEffect(() => {
    onBackRef.current = onBack
  }, [onBack])
  useEffect(() => {
    if (!isOpen) return
    return addHold({ kind: 'panel', onBack: () => onBackRef.current() })
  }, [isOpen])
}

/** A form in the URL with unsaved edits: leaving it asks first. */
export function useFormHold(when: boolean, leaves: BlockerFunction): void {
  useEffect(() => {
    if (!when) return
    return addHold({ kind: 'form', leaves })
  }, [when, leaves])
}

/** The panel Back would close: the last one opened. */
export function topPanel(): PanelHold | undefined {
  return holds.filter((hold): hold is PanelHold => hold.kind === 'panel').at(-1)
}

let isNextAllowed = false

/** The user was just asked: the navigation that follows does not ask again. */
export function allowNextNavigation(): void {
  isNextAllowed = true
}

export function takeNavigationAllowance(): boolean {
  const isAllowed = isNextAllowed
  isNextAllowed = false
  return isAllowed
}

export function someFormLoses(args: Parameters<BlockerFunction>[0]): boolean {
  return holds.some((hold) => hold.kind === 'form' && hold.leaves(args))
}
