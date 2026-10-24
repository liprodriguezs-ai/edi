import { SelectableCard } from '@/shared/components/molecules/SelectableCard'
import { formatPrice } from '@/modules/checkoutSubscription/components/formatPrice'
import { IncludedFeatures } from '@/modules/checkoutSubscription/components/IncludedFeatures'
import {
  planFeatures,
  planPriceFor,
  sharedPlanFeatures,
} from '@/modules/checkoutSubscription/planSelection'
import type { BillingInterval, IBillingPlan } from '@/modules/checkoutSubscription/schema'

/**
 * Selector de plan del dueño: de dónde parte, a qué puede cambiar y qué trae.
 *
 * Vive fuera de `ChangeBillingPlanModal` porque el modal ya carga con el flujo de
 * catálogo + preview + confirmación; mezclar aquí la presentación lo empujaba
 * arriba del límite de 500 líneas del proyecto.
 *
 * Lo que este componente NO hace: decidir si un cambio procede. Quien autoriza o
 * rechaza es el backend, vía el preview que pinta el modal.
 */
export function PlanPicker({
  currentPlan,
  availablePlans,
  allBillablePlans,
  selectedPlanKey,
  interval,
  currency,
  onSelect,
}: {
  /** Plan vigente de la organización, para que el dueño sepa contra qué compara. */
  currentPlan: IBillingPlan | null
  /** Planes a los que puede cambiar (con precio de lista, sin el actual). */
  availablePlans: IBillingPlan[]
  /** Todos los cotizables, incluido el actual: base para las funciones comunes. */
  allBillablePlans: IBillingPlan[]
  selectedPlanKey: string
  interval: BillingInterval
  currency: string
  onSelect: (_planKey: string) => void
}) {
  // Se anuncian una sola vez cuando todos los planes traen lo mismo (modelo actual);
  // si algún plan difiere, se cae a listar las del plan seleccionado.
  const commonFeatures = sharedPlanFeatures(allBillablePlans)
  const selectedPlan = availablePlans.find((plan) => plan.key === selectedPlanKey) ?? null

  return (
    <>
      {/* Punto de partida. Sin esto el dueño elige a ciegas: no sabe qué paga hoy
          ni contra qué está comparando. */}
      <OrganizationContext currentPlan={currentPlan} interval={interval} currency={currency} />

      <div className='space-y-2'>
        <p className='text-[13px] font-semibold text-foreground'>
          Elige el plan al que quieres cambiar
        </p>
        <div role='radiogroup' aria-label='Plan destino' className='grid gap-2.5 @md:grid-cols-2'>
          {availablePlans.map((plan) => (
            <PlanOption
              key={plan.key}
              plan={plan}
              interval={interval}
              currency={currency}
              selected={selectedPlanKey === plan.key}
              onSelect={() => onSelect(plan.key)}
            />
          ))}
        </div>
      </div>

      {/* When every plan includes the same features, announce them ONCE: repeating the
          list per plan would suggest plans differ in features, and they only change
          price. */}
      <IncludedFeatures
        features={commonFeatures ?? planFeatures(selectedPlan ?? currentPlan)}
        title={
          commonFeatures !== null ? 'Esto viene en cualquier plan' : 'Todo lo que incluye este plan'
        }
        description={
          commonFeatures !== null
            ? 'Lo único que cambia entre planes es el precio. No pierdes funciones al cambiar.'
            : undefined
        }
        listId='change-plan-included-features'
      />
    </>
  )
}

/** Etiqueta del periodo, en el intervalo contratado. */
function periodLabelFor(interval: BillingInterval): string {
  return interval === 'year' ? '/año' : '/mes'
}

/** De dónde parte el dueño: qué plan paga hoy y cuánto. */
function OrganizationContext({
  currentPlan,
  interval,
  currency,
}: {
  currentPlan: IBillingPlan | null
  interval: BillingInterval
  currency: string
}) {
  const currentPrice = planPriceFor(currentPlan, interval)

  return (
    <div className='rounded-none border border-border bg-muted/30 p-4'>
      <div className='flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1'>
        <div className='min-w-0'>
          <p className='text-[12px] text-muted-foreground'>Hoy pagas</p>
          <p className='text-[13.5px] font-semibold text-foreground'>
            Plan {currentPlan?.name ?? '—'}
          </p>
        </div>
        {currentPrice && (
          <p className='text-[15px] font-semibold tabular-nums text-foreground'>
            {formatPrice(currentPrice.unit_amount, currency)}
            <span className='ml-0.5 text-[12px] font-normal text-muted-foreground'>
              {periodLabelFor(interval)}
            </span>
          </p>
        )}
      </div>
    </div>
  )
}

/**
 * Una opción de plan: nombre y precio en el intervalo contratado.
 *
 * El precio es lo ÚNICO que diferencia un plan de otro en este modelo, así que es
 * exactamente lo que la fila tiene que decir. Misma expresión visual que
 * la grilla del alta (`PlanBuilder`), para que cambiar de plan se vea igual que
 * contratarlo.
 */
function PlanOption({
  plan,
  interval,
  currency,
  selected,
  onSelect,
}: {
  plan: IBillingPlan
  interval: BillingInterval
  currency: string
  selected: boolean
  onSelect: () => void
}) {
  const price = planPriceFor(plan, interval)

  return (
    <SelectableCard
      role='radio'
      selected={selected}
      onSelect={onSelect}
      className='flex items-start justify-between gap-2'
    >
      <div className='min-w-0'>
        <p className='text-[13.5px] font-semibold text-foreground'>{plan.name}</p>
        {plan.description && (
          <p className='mt-0.5 text-[12px] text-muted-foreground'>{plan.description}</p>
        )}
      </div>
      <div className='shrink-0 text-right'>
        {price ? (
          <p className='text-[13.5px] font-semibold tabular-nums text-foreground'>
            {formatPrice(price.unit_amount, currency)}
            <span className='ml-0.5 block text-[11px] font-normal text-muted-foreground'>
              {periodLabelFor(interval)}
            </span>
          </p>
        ) : (
          <span className='text-[12px] text-muted-foreground'>Sin precio de lista</span>
        )}
      </div>
    </SelectableCard>
  )
}
