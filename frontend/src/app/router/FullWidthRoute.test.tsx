import { LayoutContext } from '@/app/layout/useLayoutContext'
import { FullWidthRoute } from '@/app/router/FullWidthRoute'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

describe('FullWidthRoute', () => {
  it('uses the full screen width while its pages are shown and restores it on leave', () => {
    const setFullWidth = vi.fn()
    const { unmount } = render(
      <LayoutContext.Provider value={{ setFullWidth }}>
        <MemoryRouter initialEntries={['/reports/nominal']}>
          <Routes>
            <Route element={<FullWidthRoute />}>
              <Route path="/reports/nominal" element={<p>Listado nominal</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </LayoutContext.Provider>
    )

    expect(screen.getByText('Listado nominal')).toBeInTheDocument()
    expect(setFullWidth).toHaveBeenLastCalledWith(true)

    unmount()
    expect(setFullWidth).toHaveBeenLastCalledWith(false)
  })
})
