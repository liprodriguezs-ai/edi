import type { BillingInterval, IBillingPlan } from '@/modules/checkoutSubscription/schema'

/**
 * Lógica PURA del catálogo de planes (sin React, sin red) — se testea sola y la
 * comparten el armador público (`PlanBuilder`), el wizard de alta y el cambio de
 * plan del dueño.
 *
 * El precio es fijo por plan y no depende de ningún conteo que capture el usuario:
 * la grilla de planes es el único control. El precio y la validación siguen siendo
 * autoridad del backend.
 */

/**
 * ¿Se puede contratar este plan en línea AHORA MISMO? false solo cuando el plan
 * tiene precio de lista pero ninguna fila está sincronizada con Stripe — una
 * falla operativa (D6/D4). Ausente en catálogos viejos/cacheados → se trata como
 * `true` para no bloquear checkouts legítimos durante el rollout.
 */
export function isPurchasablePlan(plan: IBillingPlan | null | undefined): boolean {
  if (!plan) return false
  return plan.is_purchasable !== false
}

/** Precio del PLAN en el intervalo dado, o null si no hay precio de lista. */
export function planPriceFor(
  plan: IBillingPlan | null,
  interval: BillingInterval
): { unit_amount: number; currency: string } | null {
  return plan?.prices?.[interval] ?? null
}

/**
 * Funciones incluidas en el plan: salen de sus módulos (hoy sólo el base). Se
 * deduplican por si el backend repite una entre módulos.
 *
 * OJO al pintarlas: en el modelo actual ("todo es base") TODOS los planes traen la
 * misma lista, así que mostrarla POR plan insinúa una diferencia que no existe.
 * Va una sola vez, como "esto viene en cualquier plan".
 */
export function planFeatures(plan: IBillingPlan | null): string[] {
  if (!plan) return []
  return [...new Set(plan.modules.flatMap((module) => module.features))]
}

/**
 * Funciones comunes a TODOS los planes cotizables, o null si algún plan trae una
 * lista distinta.
 *
 * En el modelo actual ("todo es base") todos los planes traen exactamente las mismas
 * funciones y sólo cambia el precio, así que la UI puede anunciarlas UNA vez
 * como "esto viene en cualquier plan". Si mañana un plan deja de traer algo, esto
 * devuelve null y la UI vuelve a listar por plan — el copy nunca miente por
 * quedarse viejo.
 */
export function sharedPlanFeatures(plans: IBillingPlan[]): string[] | null {
  if (plans.length === 0) return null

  const [first, ...rest] = plans
  const reference = planFeatures(first)
  if (reference.length === 0) return null

  const fingerprint = [...reference].sort().join('|')
  const allMatch = rest.every((plan) => [...planFeatures(plan)].sort().join('|') === fingerprint)

  return allMatch ? reference : null
}
