import { renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'

import { resolveRecordRoute, usePublishRecordPatient, useRecordRoute } from '@/modules/patient/recordContext'
import { useRecordContextStore } from '@/modules/patient/store/recordContextStore'

describe('resolveRecordRoute', () => {
  it('reads the patient and the section from the record URL', () => {
    expect(resolveRecordRoute('/patient/p-1', '?tab=citas')).toEqual({
      patientId: 'p-1',
      section: 'citas',
      isChosenTestOpen: false,
    })
  })

  it('falls back to Resumen for a missing or unknown ?tab=', () => {
    expect(resolveRecordRoute('/patient/p-1', '')?.section).toBe('resumen')
    expect(resolveRecordRoute('/patient/p-1', '?tab=otra')?.section).toBe('resumen')
  })

  it('flags the "Prueba EDI a elección" picker', () => {
    expect(resolveRecordRoute('/patient/p-1', '?tab=pruebas&nueva=eleccion')?.isChosenTestOpen).toBe(true)
  })

  it('treats the screening screens as part of the record, with Prueba EDI active', () => {
    for (const path of ['/screening/s-1', '/screening/s-1/apply', '/screening/apply/v-1']) {
      expect(resolveRecordRoute(path, '')).toEqual({ patientId: null, section: 'pruebas', isChosenTestOpen: false })
    }
  })

  it('leaves the other screens out of the record', () => {
    for (const path of ['/patient', '/patient/new', '/patient/p-1/edit', '/screening', '/follow-up/f-1', '/agenda']) {
      expect(resolveRecordRoute(path, '')).toBeNull()
    }
  })
})

describe('recordContextStore', () => {
  afterEach(() => useRecordContextStore.setState({ patientId: null, isUnavailable: false }))

  it('only clears the patient that is still published', () => {
    const { publish, release } = useRecordContextStore.getState()
    publish('p-1')
    publish('p-2')
    release('p-1')
    expect(useRecordContextStore.getState().patientId).toBe('p-2')
    release('p-2')
    expect(useRecordContextStore.getState().patientId).toBeNull()
  })
})

describe('useRecordRoute with usePublishRecordPatient', () => {
  afterEach(() => useRecordContextStore.setState({ patientId: null, isUnavailable: false }))

  const at = (url: string) =>
    function Wrapper({ children }: { children: ReactNode }) {
      return createElement(MemoryRouter, { initialEntries: [url] }, children)
    }

  it('gives a screening screen the patient it publishes, and forgets it when the screen closes', () => {
    const { result, rerender, unmount } = renderHook(
      ({ patientId }: { patientId?: string }) => {
        usePublishRecordPatient(patientId)
        return useRecordRoute()
      },
      { wrapper: at('/screening/s-1/apply'), initialProps: {} }
    )

    expect(result.current).toEqual({ patientId: null, section: 'pruebas', isChosenTestOpen: false })

    rerender({ patientId: 'p-1' })
    expect(result.current?.patientId).toBe('p-1')

    unmount()
    expect(useRecordContextStore.getState().patientId).toBeNull()
  })

  it('ignores a published patient on screens outside the record', () => {
    useRecordContextStore.setState({ patientId: 'p-1' })
    const { result } = renderHook(() => useRecordRoute(), { wrapper: at('/agenda') })

    expect(result.current).toBeNull()
  })

  it('gives the app menu back when the screen has no record to show (e.g. a screening that does not exist)', () => {
    const { result, rerender } = renderHook(
      ({ unavailable }: { unavailable: boolean }) => {
        usePublishRecordPatient(undefined, { unavailable })
        return useRecordRoute()
      },
      { wrapper: at('/screening/missing'), initialProps: { unavailable: false } }
    )
    expect(result.current).not.toBeNull()

    rerender({ unavailable: true })
    expect(result.current).toBeNull()

    rerender({ unavailable: false })
    expect(result.current).not.toBeNull()
  })
})
