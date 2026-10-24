/**
 * Tests de la lógica PURA del catálogo de planes: si un plan se puede contratar en
 * línea, el precio del plan por intervalo y las funciones comunes a todos los planes.
 */
import {
  isPurchasablePlan,
  planPriceFor,
  sharedPlanFeatures,
} from '@/modules/checkoutSubscription/planSelection'
import type { IBillingPlan } from '@/modules/checkoutSubscription/schema'
import { describe, expect, it } from 'vitest'

function makePlan(key: string, extra: Partial<IBillingPlan> = {}): IBillingPlan {
  return {
    key,
    name: key,
    modules: [],
    ...extra,
  }
}

const basico = makePlan('basico', {
  prices: {
    month: { unit_amount: 10000, currency: 'MXN' },
    year: { unit_amount: 114000, currency: 'MXN' },
  },
})

describe('isPurchasablePlan', () => {
  it('trata la clave ausente (catálogos viejos/cacheados) como purchasable', () => {
    expect(isPurchasablePlan(makePlan('basico'))).toBe(true)
  })

  it('es false cuando el backend marca el plan explícitamente como no sincronizado', () => {
    expect(isPurchasablePlan(makePlan('roto', { is_purchasable: false }))).toBe(false)
  })

  it('es true cuando el backend marca el plan como sincronizado', () => {
    expect(isPurchasablePlan(makePlan('sincronizado', { is_purchasable: true }))).toBe(true)
  })

  it('null/undefined es false', () => {
    expect(isPurchasablePlan(null)).toBe(false)
    expect(isPurchasablePlan(undefined)).toBe(false)
  })
})

describe('planPriceFor', () => {
  it('devuelve el precio del plan en el intervalo pedido', () => {
    expect(planPriceFor(basico, 'month')?.unit_amount).toBe(10000)
    expect(planPriceFor(basico, 'year')?.unit_amount).toBe(114000)
  })

  it('tolera prices vacío o ausente sin reventar', () => {
    expect(planPriceFor(makePlan('sin-precio', { prices: {} }), 'month')).toBeNull()
    expect(planPriceFor(makePlan('sin-precio'), 'month')).toBeNull()
    expect(planPriceFor(null, 'month')).toBeNull()
  })
})

describe('sharedPlanFeatures', () => {
  const module = (features: string[]) => ({
    module_key: 'base',
    name: 'Base',
    is_base: true,
    features,
    prices: {},
  })

  it('devuelve las funciones cuando todos los planes traen las mismas', () => {
    const plans = [
      makePlan('a', { modules: [module(['Tamizaje', 'Agenda'])] }),
      makePlan('b', { modules: [module(['Agenda', 'Tamizaje'])] }),
    ]
    expect(sharedPlanFeatures(plans)).toEqual(['Tamizaje', 'Agenda'])
  })

  it('devuelve null cuando algún plan difiere o no hay planes', () => {
    const plans = [
      makePlan('a', { modules: [module(['Tamizaje'])] }),
      makePlan('b', { modules: [module(['Agenda'])] }),
    ]
    expect(sharedPlanFeatures(plans)).toBeNull()
    expect(sharedPlanFeatures([])).toBeNull()
  })
})
