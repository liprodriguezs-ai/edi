import { act, renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import {
  parseRecordPanel,
  recordPanelPermission,
  recordPanelUrl,
  useRecordPanel,
  withRecordPanel,
} from '@/modules/patient/recordPanels'

describe('parseRecordPanel', () => {
  it('reads a panel without reference', () => {
    expect(parseRecordPanel(new URLSearchParams('tab=datos&panel=editar-paciente'))).toEqual({
      kind: 'editar-paciente',
      ref: null,
    })
  })

  it('reads a panel with its reference', () => {
    expect(parseRecordPanel(new URLSearchParams('panel=seguimiento&ref=f-1'))).toEqual({
      kind: 'seguimiento',
      ref: 'f-1',
    })
  })

  it('ignores unknown panels and panels missing their reference', () => {
    expect(parseRecordPanel(new URLSearchParams('panel=otro'))).toBeNull()
    expect(parseRecordPanel(new URLSearchParams('panel=seguimiento'))).toBeNull()
    expect(parseRecordPanel(new URLSearchParams('tab=citas'))).toBeNull()
  })
})

describe('recordPanelPermission', () => {
  it('names the ability each panel needs, so a shared link cannot open it without it', () => {
    expect(recordPanelPermission('editar-paciente')).toBe('update.patient')
    expect(recordPanelPermission('seguimiento')).toBe('read.follow_up')
  })
})

describe('withRecordPanel', () => {
  it('sets and clears the panel keeping the other params', () => {
    const opened = withRecordPanel(new URLSearchParams('tab=seguimientos'), { kind: 'seguimiento', ref: 'f-1' })
    expect(opened.toString()).toBe('tab=seguimientos&panel=seguimiento&ref=f-1')

    const switched = withRecordPanel(opened, { kind: 'editar-paciente', ref: null })
    expect(switched.toString()).toBe('tab=seguimientos&panel=editar-paciente')

    expect(withRecordPanel(opened, null).toString()).toBe('tab=seguimientos')
  })
})

describe('recordPanelUrl', () => {
  it('links to a section with a panel open', () => {
    expect(recordPanelUrl('p-1', 'seguimientos', { kind: 'seguimiento', ref: 'f-1' })).toBe(
      '/patient/p-1?tab=seguimientos&panel=seguimiento&ref=f-1'
    )
    expect(recordPanelUrl('p-1', 'resumen', { kind: 'editar-paciente', ref: null })).toBe(
      '/patient/p-1?panel=editar-paciente'
    )
  })
})

describe('useRecordPanel', () => {
  const at = (...urls: string[]) =>
    function Wrapper({ children }: { children: ReactNode }) {
      return createElement(MemoryRouter, { initialEntries: urls, initialIndex: urls.length - 1 }, children)
    }

  const usePanelAndUrl = () => {
    const location = useLocation()
    return { ...useRecordPanel(), url: `${location.pathname}${location.search}`, key: location.key }
  }

  it('opens a panel as a new history entry and closing it goes back to where it was', () => {
    const { result } = renderHook(usePanelAndUrl, { wrapper: at('/patient/p-1?tab=citas') })
    const startKey = result.current.key

    act(() => result.current.open({ kind: 'editar-paciente', ref: null }))
    expect(result.current.panel).toEqual({ kind: 'editar-paciente', ref: null })
    expect(result.current.url).toBe('/patient/p-1?tab=citas&panel=editar-paciente')

    act(() => result.current.close())
    expect(result.current.panel).toBeNull()
    expect(result.current.url).toBe('/patient/p-1?tab=citas')
    expect(result.current.key).toBe(startKey)
  })

  it('closes a panel that came in a shared link by removing it from the URL', () => {
    const { result } = renderHook(usePanelAndUrl, {
      wrapper: at('/patient/p-1?tab=seguimientos&panel=seguimiento&ref=f-1'),
    })
    expect(result.current.panel).toEqual({ kind: 'seguimiento', ref: 'f-1' })

    act(() => result.current.close())
    expect(result.current.panel).toBeNull()
    expect(result.current.url).toBe('/patient/p-1?tab=seguimientos')
  })

  it('steps back only once when closed twice in a row (double click, Escape twice)', () => {
    const { result } = renderHook(usePanelAndUrl, { wrapper: at('/agenda', '/patient/p-1?tab=citas') })

    act(() => result.current.open({ kind: 'editar-paciente', ref: null }))
    act(() => {
      result.current.close()
      result.current.close()
    })

    expect(result.current.url).toBe('/patient/p-1?tab=citas')
  })
})
