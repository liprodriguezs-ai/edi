import { TableEmptyState } from '@/shared/components/molecules/TableEmptyState'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

describe('TableEmptyState', () => {
  // A brand-new organization saw "ajusta tus filtros" on lists it had never filtered.
  it('says the list is still empty when nothing is filtered', () => {
    render(<TableEmptyState filtered={false} />)
    expect(screen.getByText('Aún no hay registros')).toBeInTheDocument()
    expect(screen.queryByText(/ajustar tus filtros/)).not.toBeInTheDocument()
  })

  it('suggests adjusting the filters when a search found nothing', () => {
    render(<TableEmptyState filtered />)
    expect(screen.getByText('No se encontraron resultados')).toBeInTheDocument()
    expect(screen.getByText(/ajustar tus filtros/)).toBeInTheDocument()
  })
})
