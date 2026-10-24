/**
 * Tests for ChangeBillingPlanModal: the decision info the plan picker must show
 * and the confirm flow driven by the backend preview.
 *
 * Strategy: mock BillingResource.getCatalog + CheckoutSubscriptionResource
 * (preview/apply). The picker is plain buttons (no Radix Select), so no
 * portal/pointer-capture stubbing is needed to choose a plan.
 */
import { ChangeBillingPlanModal } from '@/modules/user/components/ChangeBillingPlanModal'
import { BillingResource } from '@/modules/checkoutSubscription/services/BillingResource'
import { CheckoutSubscriptionResource } from '@/modules/checkoutSubscription/services/CheckoutSubscriptionResource'
import type { IPlanCatalog } from '@/modules/checkoutSubscription/schema'
import type { IPreferentialSwapPreview } from '@/modules/tenant/billing/schema'
import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/modules/checkoutSubscription/services/BillingResource', () => ({
  BillingResource: { getCatalog: vi.fn() },
}))

vi.mock('@/modules/checkoutSubscription/services/CheckoutSubscriptionResource', () => ({
  CheckoutSubscriptionResource: {
    previewBillingPlanChange: vi.fn(),
    changeBillingPlan: vi.fn(),
  },
}))

vi.mock('@/shared/hooks/useToast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

const mockGetCatalog = vi.mocked(BillingResource.getCatalog)
const mockPreview = vi.mocked(CheckoutSubscriptionResource.previewBillingPlanChange)

const baseModule = {
  module_key: 'base',
  name: 'Plan Base',
  is_base: true,
  features: ['Tamizaje EDI', 'Expediente del paciente'],
  prices: {},
}

const catalog: IPlanCatalog = {
  currency: 'MXN',
  plans: [
    {
      key: 'other',
      name: 'Other',
      modules: [baseModule],
      prices: { month: { unit_amount: 45000, currency: 'MXN' } },
    },
    {
      key: 'current',
      name: 'Current',
      modules: [baseModule],
      prices: { month: { unit_amount: 95000, currency: 'MXN' } },
    },
  ],
}

function renderModal() {
  return render(
    <ChangeBillingPlanModal
      isOpen={true}
      currentPlanKey='current'
      currentInterval='month'
      onClose={vi.fn()}
      onApplied={vi.fn()}
    />
  )
}

async function selectPlan(planName: string) {
  const option = () => screen.getByRole('radio', { name: new RegExp(planName, 'i') })
  await waitFor(() => expect(option()).toBeInTheDocument())
  option().click()
}

describe('ChangeBillingPlanModal — información para decidir', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetCatalog.mockResolvedValue(catalog)
  })

  it('muestra el precio de cada plan destino sin ninguna referencia a unidades', async () => {
    renderModal()

    await waitFor(() => {
      expect(screen.getByText('$450')).toBeInTheDocument()
    })
    expect(screen.queryByText(/unidad/i)).not.toBeInTheDocument()
  })

  it('muestra de dónde parte la organización: plan vigente y su precio', async () => {
    renderModal()

    await waitFor(() => {
      expect(screen.getByText('Plan Current')).toBeInTheDocument()
    })
    expect(screen.getByText('$950')).toBeInTheDocument()
  })

  it('anuncia las funciones UNA vez cuando todos los planes traen lo mismo', async () => {
    renderModal()

    await waitFor(() => {
      expect(screen.getByText('Esto viene en cualquier plan')).toBeInTheDocument()
    })
    // Una sola entrada por función: repetirla por plan insinuaría una diferencia
    // que en este modelo ("todo es base") no existe.
    expect(screen.getAllByText('Tamizaje EDI')).toHaveLength(1)
  })

  it('avisa que no hay otros planes cuando el catálogo sólo trae el plan vigente', async () => {
    mockGetCatalog.mockResolvedValue({ ...catalog, plans: [catalog.plans[1]] })
    renderModal()

    await waitFor(() => {
      expect(
        screen.getByText('No hay otros planes disponibles en este momento.')
      ).toBeInTheDocument()
    })
  })
})

describe('ChangeBillingPlanModal — confirmación', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetCatalog.mockResolvedValue(catalog)
  })

  it('habilita "Confirmar cambio" en cuanto llega la vista previa del backend', async () => {
    const preview: IPreferentialSwapPreview = {
      manual: true,
      message: 'El nuevo precio aplica en el próximo ciclo.',
      new_price: 45000,
    }
    mockPreview.mockResolvedValue(preview)

    renderModal()

    await selectPlan('Other')

    await waitFor(() => {
      expect(screen.getByText(/el nuevo precio aplica en el próximo ciclo/i)).toBeInTheDocument()
    })

    const confirmButton = screen.getByRole('button', { name: /confirmar cambio/i })
    expect(confirmButton).not.toBeDisabled()
  })
})
