import { useListMemory } from '@/shared/hooks/useListMemory'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

function List() {
  const { initial, save } = useListMemory()
  return (
    <>
      <p>página {initial?.page ?? 'ninguna'}</p>
      <button type='button' onClick={() => save({ page: 2 })}>
        guardar
      </button>
      <Link to='/list'>menú</Link>
      <Link to='/record'>abrir</Link>
    </>
  )
}

function renderApp() {
  render(
    <MemoryRouter initialEntries={['/record', '/list']} initialIndex={1}>
      <Routes>
        <Route path='/list' element={<List />} />
        <Route path='/record' element={<BackButton />} />
      </Routes>
    </MemoryRouter>
  )
}

function BackButton() {
  const navigate = useNavigate()
  return (
    <button type='button' onClick={() => navigate(-1)}>
      atrás
    </button>
  )
}

const click = (name: string) => act(() => void fireEvent.click(screen.getByText(name)))

describe('useListMemory', () => {
  it('gives the snapshot back on Back', () => {
    renderApp()
    click('guardar')
    click('abrir')
    click('atrás')
    expect(screen.getByText('página 2')).toBeInTheDocument()
  })

  it('keeps it after clicking the menu option of the open list', () => {
    renderApp()
    click('guardar')
    click('menú')
    click('abrir')
    click('atrás')
    expect(screen.getByText('página 2')).toBeInTheDocument()
  })

  it('starts clean without one', () => {
    renderApp()
    expect(screen.getByText('página ninguna')).toBeInTheDocument()
  })
})
