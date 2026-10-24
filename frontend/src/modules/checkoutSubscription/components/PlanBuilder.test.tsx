/**
 * PlanBuilder con el catálogo de un solo plan ("Básico", $100/mes): la página
 * muestra ese plan directo, su intervalo y su precio, sin pedir ningún conteo.
 *
 * Strategy: mock BillingResource (catalog + quote) and render through the public
 * component inside a router (useBillingQuoter reads `?plan=`).
 */
import { PlanBuilder } from '@/modules/checkoutSubscription/components/PlanBuilder'
import type { IPlanCatalog } from '@/modules/checkoutSubscription/schema'
import { BillingResource } from '@/modules/checkoutSubscription/services/BillingResource'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/modules/checkoutSubscription/services/BillingResource', () => ({
  BillingResource: { getCatalog: vi.fn(), quote: vi.fn(), checkout: vi.fn() },
}))

vi.mock('@/shared/hooks/useToast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

const catalog: IPlanCatalog = {
  currency: 'MXN',
  plans: [
    {
      key: 'basico',
      name: 'Básico',
      modules: [],
      prices: {
        month: { unit_amount: 10000, currency: 'MXN' },
        year: { unit_amount: 114000, currency: 'MXN' },
      },
    },
  ],
}

describe('PlanBuilder — catálogo de un solo plan', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(BillingResource.getCatalog).mockResolvedValue(catalog)
    vi.mocked(BillingResource.quote).mockResolvedValue({
      plan: { key: 'basico', name: 'Básico' },
      interval: 'month',
      currency: 'MXN',
      lines: [],
      total: 10000,
    })
  })

  it('muestra el plan Básico con su precio e intervalo, sin ningún campo de unidades', async () => {
    render(
      <MemoryRouter>
        <PlanBuilder />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getAllByText('Plan Básico').length).toBeGreaterThan(0)
    })
    await waitFor(() => {
      expect(screen.getByText('$100')).toBeInTheDocument()
    })

    expect(screen.getByLabelText('Intervalo de facturación')).toBeInTheDocument()
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
    expect(screen.queryByText(/unidad|casas|departamentos/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Elige tu plan')).not.toBeInTheDocument()
    await waitFor(() => {
      expect(BillingResource.quote).toHaveBeenCalledWith({ plan_key: 'basico', interval: 'month' })
    })
  })
})
