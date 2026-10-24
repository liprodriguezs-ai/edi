import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { BILLING_INTERVAL_OPTIONS } from '@/modules/checkoutSubscription/components/billingIntervalOptions'
import { formatPrice } from '@/modules/checkoutSubscription/components/formatPrice'
import { IncludedFeatures } from '@/modules/checkoutSubscription/components/IncludedFeatures'
import { useBillingQuoter } from '@/modules/checkoutSubscription/hooks/useBillingQuoter'
import { planFeatures, planPriceFor } from '@/modules/checkoutSubscription/planSelection'
import type {
  BillingInterval,
  IBillingPlan,
  IPlanQuote,
} from '@/modules/checkoutSubscription/schema'
import { StatusPill } from '@/shared/components/atoms/StatusPill'
import { Panel } from '@/shared/components/molecules/Panel'
import { SegmentedControl } from '@/shared/components/molecules/SegmentedControl'
import type { SegmentedOption } from '@/shared/components/molecules/SegmentedControl'
import { SelectableCard } from '@/shared/components/molecules/SelectableCard'
import { Skeleton } from 'boneyard-js/react'
import { AlertCircle, Check, X } from 'lucide-react'
import { useEffect, useRef } from 'react'

/** Monthly / yearly, with the yearly discount announced on the option itself. */
const INTERVAL_OPTIONS: ReadonlyArray<SegmentedOption<BillingInterval>> =
  BILLING_INTERVAL_OPTIONS.map((option) =>
    option.value === 'year'
      ? {
          ...option,
          label: (
            <>
              {option.label}
              <span className='ml-1.5 inline-flex'>
                <StatusPill tone='b'>−5%</StatusPill>
              </span>
            </>
          ),
        }
      : option
  )

/**
 * Armado de plan. El usuario elige un PLAN (catálogo público) y ve el precio en vivo;
 * TODO lo que ofrece la plataforma va incluido en el plan (ya no se suman módulos).
 *
 * El precio es fijo por plan: no se captura ningún conteo. Con un solo plan en el
 * catálogo se muestra ese plan directo (sin grilla); con varios, la grilla de planes
 * es el único control.
 *
 * El cálculo es autoridad del backend (POST /billing/plan-quote); el cobro abre
 * Stripe Checkout (POST /billing/checkout).
 */
export function PlanBuilder({
  preselectPlanKey = null,
}: { preselectPlanKey?: string | null } = {}) {
  const q = useBillingQuoter()
  const preselectedRef = useRef(false)

  // Preselecciona el plan VIGENTE de la organización cuando el dueño entra a cambiarlo.
  // Se aplica una sola vez y sólo si el plan existe en el catálogo: después de eso
  // manda el usuario, y volver a forzarlo le arrebataría la selección mientras
  // compara opciones.
  useEffect(() => {
    if (preselectedRef.current) return
    if (!preselectPlanKey || q.isLoadingCatalog) return
    if (!q.plans.some((p) => p.key === preselectPlanKey)) return

    preselectedRef.current = true
    q.selectPlan(preselectPlanKey)
  }, [preselectPlanKey, q])

  if (q.isLoadingCatalog) {
    return <PlanBuilderSkeleton />
  }

  if (q.catalogError) {
    return (
      <div
        role='alert'
        className='mx-auto max-w-md rounded-none border border-destructive/20 bg-destructive/5 p-6 text-center text-sm text-destructive'
      >
        {q.catalogError}
      </div>
    )
  }

  const currency = q.quote?.currency ?? q.catalog?.currency ?? 'MXN'
  const periodLabel = q.billingInterval === 'year' ? '/ año' : '/ mes'
  const includedFeatures = planFeatures(q.selectedPlan)

  return (
    <div className='grid gap-6 lg:grid-cols-[1.1fr_0.9fr]'>
      {/* Columna de controles */}
      <Panel as='div' className='p-6 sm:p-7'>
        {/* Plan: con un solo plan en el catálogo no hay nada que elegir, así que se
            muestra directo; la grilla sólo aparece cuando hay más de uno. */}
        {q.plans.length > 1 ? (
          <div>
            <p className='text-[13px] font-semibold text-foreground'>Elige tu plan</p>
            <div className='mt-3 grid gap-2.5 sm:grid-cols-2'>
              {q.plans.map((plan) => (
                <PlanOption
                  key={plan.key}
                  plan={plan}
                  selected={q.selectedPlanKey === plan.key}
                  isCurrent={plan.key === preselectPlanKey}
                  onSelect={() => q.selectPlan(plan.key)}
                />
              ))}
            </div>
          </div>
        ) : (
          q.selectedPlan && (
            <div>
              <p className='text-[13px] font-semibold text-foreground'>
                Plan {q.selectedPlan.name}
              </p>
              {q.selectedPlan.description && (
                <p className='mt-1 text-[12.5px] text-muted-foreground'>
                  {q.selectedPlan.description}
                </p>
              )}
            </div>
          )
        )}

        <fieldset className='mt-6 border-t border-border pt-6'>
          <legend className='text-[13px] font-semibold text-foreground'>Facturación</legend>
          {/* El 5% de descuento anual existía pero no se veía en ningún lado: había que
              cambiar el interruptor para descubrirlo. Anunciarlo aquí es lo que hace que
              alguien lo considere. */}
          <SegmentedControl
            value={q.billingInterval}
            onValueChange={q.setBillingInterval}
            options={INTERVAL_OPTIONS}
            aria-label='Intervalo de facturación'
            className='mt-2'
          />
          <p className='mt-2 text-[12px] text-muted-foreground'>
            El pago anual tiene 5% de descuento sobre el precio de lista.
          </p>
        </fieldset>

        {/* Todo lo que incluye el plan (sin estado on/off, sin precio por módulo) */}
        <IncludedFeatures
          features={includedFeatures}
          title='Todo lo que incluye'
          description='Todas las funciones vienen dentro del plan. No hay módulos que contratar aparte.'
          listId='plan-included-features'
          className='mt-6 border-t border-border pt-6'
        />
      </Panel>

      {/* Columna derecha: cotización o card de contacto. Sticky en desktop para que no
          se pierda con el scroll de la columna izquierda. */}
      <div className='flex flex-col rounded-none border border-border bg-foreground p-6 text-background sm:p-7 lg:sticky lg:top-6 lg:self-start lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto'>
        <>
          <p className='text-[12px] font-semibold uppercase tracking-[0.18em] text-background/60'>
            Tu cotización
          </p>

          {q.quoteError ? (
            <div className='mt-5'>
              <p role='alert' className='text-sm text-destructive'>
                No pudimos calcular el precio ahora mismo.
              </p>
              <button
                type='button'
                onClick={q.retryQuote}
                className='mt-2 inline-flex items-center text-[13px] font-semibold text-background underline decoration-from-font underline-offset-[3px] transition-colors hover:text-background/80'
              >
                Reintentar
              </button>
            </div>
          ) : (
            <QuoteBreakdown
              currency={currency}
              periodLabel={periodLabel}
              isQuoting={q.isQuoting}
              quote={q.quote}
              plan={q.selectedPlan}
              interval={q.billingInterval}
            />
          )}

          {/* Acción */}
          <div className='mt-auto pt-6'>
            {q.checkoutError && (
              <div
                role='alert'
                className='mb-4 flex items-start gap-2 rounded-none bg-background/10 p-3 text-[13px] text-background'
              >
                <AlertCircle className='mt-0.5 h-4 w-4 shrink-0' />
                <span className='flex-1'>{q.checkoutError}</span>
                <button
                  type='button'
                  onClick={q.clearCheckoutError}
                  aria-label='Cerrar error'
                  className='shrink-0 text-background/50 transition-colors hover:text-background'
                >
                  <X className='h-4 w-4' />
                </button>
              </div>
            )}

            <Button
              type='button'
              onClick={() => void q.checkout()}
              loading={q.isCheckingOut}
              disabled={q.isQuoting || q.quoteError || !q.selectedPlanKey || !q.isPurchasable}
              className='w-full rounded-none bg-background py-3 text-sm font-semibold text-foreground hover:bg-background/90'
            >
              {q.isCheckingOut
                ? 'Redirigiendo a pago…'
                : !q.isPurchasable
                  ? 'Temporalmente no disponible'
                  : 'Contratar'}
            </Button>
            <p className='mt-3 text-center text-[12px] text-background/50'>
              {q.isPurchasable
                ? 'Pago seguro con Stripe. Puedes cambiar de plan cuando quieras.'
                : 'Este plan no se puede contratar en línea ahora mismo. Inténtalo más tarde o contáctanos.'}
            </p>
          </div>
        </>
      </div>
    </div>
  )
}

function PlanOption({
  plan,
  selected,
  isCurrent,
  onSelect,
}: {
  plan: IBillingPlan
  selected: boolean
  isCurrent: boolean
  onSelect: () => void
}) {
  return (
    <SelectableCard
      selected={selected}
      onSelect={onSelect}
      className='flex items-start justify-between gap-2'
    >
      <div className='min-w-0'>
        <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
          <p className='text-[13.5px] font-semibold text-foreground'>{plan.name}</p>
          {/* Sin esta etiqueta, quien entra a cambiar de plan ve tarjetas
              iguales y ninguna le dice cuál está pagando hoy: la única pista era
              que venía preseleccionada, que se pierde en cuanto toca otra. */}
          {isCurrent && <StatusPill tone='b'>Tu plan actual</StatusPill>}
        </div>
        {plan.description && (
          <p className='mt-0.5 text-[12px] text-muted-foreground'>{plan.description}</p>
        )}
      </div>
      {selected && <Check className='mt-0.5 h-4 w-4 shrink-0 text-primary' />}
    </SelectableCard>
  )
}

function QuoteBreakdown({
  currency,
  periodLabel,
  isQuoting,
  quote,
  plan,
  interval,
}: {
  currency: string
  periodLabel: string
  isQuoting: boolean
  quote: IPlanQuote | null
  plan: IBillingPlan | null
  interval: 'month' | 'year'
}) {
  if (isQuoting && !quote) {
    return (
      <Skeleton name='billing-quote' loading>
        <div className='mt-5 space-y-3' aria-busy='true' aria-label='Calculando precio'>
          <div className='h-4 w-full rounded-none bg-background/20' />
          <div className='h-4 w-3/4 rounded-none bg-background/20' />
          <div className='mt-6 h-12 w-1/2 rounded-none bg-background/20' />
        </div>
      </Skeleton>
    )
  }

  // El precio del PLAN: el del quote (autoridad del backend) y, mientras no haya
  // cotización, el publicado en el catálogo.
  const catalogPrice = planPriceFor(plan, interval)
  const total = quote?.total ?? catalogPrice?.unit_amount ?? 0
  const planName = quote?.plan.name ?? plan?.name ?? null

  return (
    <div className={cn('mt-5 transition-opacity', isQuoting && 'opacity-60')} aria-busy={isQuoting}>
      {planName && (
        <p className='mb-4 inline-flex items-center rounded-none bg-background/10 px-3 py-1 text-[12px] font-semibold text-background'>
          Plan {planName}
        </p>
      )}

      <p className='text-[13.5px] leading-relaxed text-background/70'>
        Un solo precio con todas las funciones incluidas. Sin módulos aparte ni cargos por usuario.
      </p>

      <div className='mt-6 border-t border-background/10 pt-5'>
        <p className='flex items-end justify-between gap-3'>
          <span className='text-[13.5px] text-background/80'>
            Total <span className='text-background/50'>{periodLabel}</span>
          </span>
          <span
            className='font-mono text-[clamp(34px,4.5vw,44px)] font-semibold leading-[0.9] tracking-[-0.01em] tabular-nums'
            aria-live='polite'
          >
            {formatPrice(total, currency)}
          </span>
        </p>
        <p className='mt-2 text-[12px] text-background/50'>{currency.toUpperCase()}</p>
      </div>
    </div>
  )
}

function PlanBuilderSkeleton() {
  return (
    <Skeleton name='plan-builder' loading>
      <div
        className='grid gap-6 lg:grid-cols-[1.1fr_0.9fr]'
        aria-busy='true'
        aria-label='Cargando catálogo de planes'
      >
        <div className='rounded-none border border-border bg-card p-6 sm:p-7'>
          <div className='h-3 w-48 rounded-none bg-muted/40' />
          <div className='mt-3 grid grid-cols-2 gap-2.5'>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className='h-16 rounded-none bg-muted/20' />
            ))}
          </div>
          <div className='mt-7 h-11 w-full rounded-none bg-muted/30' />
          <div className='mt-7 space-y-2.5'>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className='h-14 w-full rounded-none bg-muted/20' />
            ))}
          </div>
        </div>
        <div className='rounded-none border border-border bg-foreground p-6 sm:p-7'>
          <div className='h-3 w-28 rounded-none bg-background/20' />
          <div className='mt-6 space-y-3'>
            <div className='h-4 w-full rounded-none bg-background/20' />
            <div className='h-4 w-3/4 rounded-none bg-background/20' />
          </div>
          <div className='mt-8 h-12 w-1/2 rounded-none bg-background/20' />
        </div>
      </div>
    </Skeleton>
  )
}
