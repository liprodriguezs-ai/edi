<?php

namespace Modules\SubscriptionPlan\Http\Controllers;

use App\Models\User;
use App\Services\AccountOwnerResolver;
use App\Support\CalendarDays;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use InvalidArgumentException;
use Laravel\Cashier\Subscription;
use Modules\SubscriptionPlan\Exceptions\CheckoutUnavailableException;
use Modules\SubscriptionPlan\Models\BillableModule;
use Modules\SubscriptionPlan\Models\BillingPackage;
use Modules\SubscriptionPlan\Models\PlanModulePrice;
use Modules\SubscriptionPlan\Models\TenantEntitlement;
use Modules\SubscriptionPlan\Services\MultiItemSubscriptionService;
use Modules\SubscriptionPlan\Services\PlanPricingService;
use Modules\SubscriptionPlan\Services\PreferentialSwapService;
use Modules\SubscriptionPlan\Services\QuotaService;
use Modules\SubscriptionPlan\Services\StripeSubscriptionStatuses;
use Modules\Tenant\Models\Tenant;
use QCH\Core\Http\Controllers\Controller;
use RuntimeException;
use Throwable;

/**
 * Tenant self-service management of its own subscription (api/config/subscription*).
 *
 * Restored from the former Configuration module (deleted in 018c96f) with the
 * same HTTP contract, because the frontend
 * (CheckoutSubscriptionResource) still consumes it.
 *
 * Authorization: every endpoint requires manage.subscription. Billing MUTATIONS
 * (portal, cancel, resume, change-billing-plan) additionally require the caller to
 * be the organization's account owner — the Stripe customer and card belong to
 * them. Reads stay open to any manage.subscription holder.
 *
 * Entitlements are never written from Stripe responses here: the
 * customer.subscription.updated webhook (StripeWebhookListener) reconciles them.
 * Money is always recomputed server-side; the client is never trusted for amounts.
 *
 * The api/config/subscription* prefix is allowlisted in EnsureSubscriptionActive,
 * so a blocked organization can still pay or manage its subscription.
 *
 * Custom-action controller: it does NOT call parent::__construct() (no Orion model),
 * same pattern as BillingCheckoutController.
 */
class TenantSubscriptionController extends Controller
{
    public function __construct(private readonly AccountOwnerResolver $ownerResolver) {}

    // -------------------------------------------------------------------------
    // Read
    // -------------------------------------------------------------------------

    /**
     * GET /config/subscription — status, current plan (any source), the Cashier
     * subscription, the multi-item breakdown, active trials and quota usage.
     */
    public function summary(QuotaService $quotaService): JsonResponse
    {
        $this->requireAbility('manage.subscription');

        $tenant = $this->currentTenant();

        $multiItem = $this->presentMultiItemSubscription($tenant);

        return response()->json([
            'data' => [
                'status' => $tenant->status,
                'current_plan' => $this->presentCurrentPlan($tenant),
                'subscription' => $this->presentCashierSubscription($tenant),
                'multi_item' => $multiItem,
                'is_multi_item' => $multiItem !== null,
                'trials' => $this->presentTrials($tenant),
                'quotas' => $quotaService->summary(),
            ],
        ]);
    }

    // -------------------------------------------------------------------------
    // Stripe customer portal / cancel / resume
    // -------------------------------------------------------------------------

    /**
     * GET /config/subscription/portal — Stripe customer portal URL (invoices,
     * payment method, cancellation with reasons when enabled in the Dashboard).
     */
    public function portal(): JsonResponse
    {
        $this->requireAbility('manage.subscription');

        $tenant = $this->currentTenant();

        if ($denied = $this->requireAccountOwner($tenant)) {
            return $denied;
        }

        $owner = $this->ownerResolver->resolve($tenant);

        try {
            $owner->createOrGetStripeCustomer();
        } catch (Throwable $e) {
            Log::error('Billing portal: Stripe customer could not be prepared', [
                'tenant_id' => $tenant->id,
                'error' => $e->getMessage(),
            ]);

            // Stripe availability failure → retryable (503), not a conflict.
            return response()->json([
                'message' => 'No se pudo preparar la cuenta de facturación. Intenta de nuevo en unos minutos.',
            ], 503);
        }

        return response()->json(['url' => $owner->billingPortalUrl($this->frontendBaseUrl().'/subscription')]);
    }

    /**
     * POST /config/subscription/cancel — ALWAYS at period end: the organization
     * keeps access until the paid period ends. Immediate cancellation is not
     * offered, and it is enforced here so the API cannot bypass it.
     */
    public function cancel(): JsonResponse
    {
        $this->requireAbility('manage.subscription');

        $tenant = $this->currentTenant();

        if ($denied = $this->requireAccountOwner($tenant)) {
            return $denied;
        }

        $subscription = $this->ownerResolver->resolve($tenant)?->subscription('default');

        if (! $subscription) {
            return response()->json(['message' => 'No hay una suscripción para cancelar.'], 404);
        }

        $subscription->cancel();

        return response()->json([
            'message' => 'La suscripción se cancelará al final del período pagado.',
            'data' => $this->presentCashierSubscription($tenant->fresh()),
        ]);
    }

    /**
     * POST /config/subscription/resume — reactivate a subscription cancelled but
     * still within its grace period. Afterwards a new checkout is required.
     */
    public function resume(): JsonResponse
    {
        $this->requireAbility('manage.subscription');

        $tenant = $this->currentTenant();

        if ($denied = $this->requireAccountOwner($tenant)) {
            return $denied;
        }

        $subscription = $this->ownerResolver->resolve($tenant)?->subscription('default');

        if (! $subscription) {
            return response()->json(['message' => 'No hay una suscripción para reactivar.'], 404);
        }

        if (! $subscription->onGracePeriod()) {
            return response()->json([
                'message' => 'La suscripción no se puede reactivar. Inicia una nueva suscripción.',
            ], 409);
        }

        $subscription->resume();

        return response()->json([
            'message' => 'Tu suscripción fue reactivada.',
            'data' => $this->presentCashierSubscription($tenant->fresh()),
        ]);
    }

    // -------------------------------------------------------------------------
    // Billing interval (month <-> year)
    // -------------------------------------------------------------------------

    /**
     * POST /config/subscription/preview — proration of an interval change WITHOUT
     * applying it. Body: { change_type: change_interval, interval }.
     */
    public function preview(Request $request, MultiItemSubscriptionService $service): JsonResponse
    {
        $this->requireAbility('manage.subscription');

        $validated = $request->validate([
            'change_type' => ['required', Rule::in(['change_interval'])],
            'interval' => ['required', Rule::in(PlanModulePrice::INTERVALS)],
        ]);

        $tenant = $this->currentTenant();
        $context = $this->resolveMultiItemContext($tenant);

        if ($context instanceof JsonResponse) {
            return $context;
        }

        try {
            $state = $this->currentMultiItemState($context['entitlements']);
            $interval = (string) $validated['interval'];
            $modules = $state['modules']->values();

            $this->guardIntervalAvailable($modules, $state['plan'], $interval);

            $preview = $service->previewChange(
                $context['subscription'],
                (string) ($state['plan']?->key ?? ''),
                $modules->map(fn (BillableModule $m): string => $m->key)->values()->all(),
                $interval,
            );
        } catch (CheckoutUnavailableException $e) {
            return response()->json(['message' => $e->getMessage(), 'code' => $e->reason()], 422);
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        } catch (Throwable $e) {
            Log::error('Subscription change preview failed', ['tenant_id' => $tenant->id, 'error' => $e->getMessage()]);

            return response()->json(['message' => 'No se pudo calcular la vista previa del cambio.'], 422);
        }

        return response()->json(['data' => $preview]);
    }

    /**
     * POST /config/subscription/change-interval — cascade the interval to EVERY
     * line in one prorated swap. Body: { interval }.
     */
    public function changeInterval(Request $request, MultiItemSubscriptionService $service): JsonResponse
    {
        $this->requireAbility('manage.subscription');

        $validated = $request->validate([
            'interval' => ['required', Rule::in(PlanModulePrice::INTERVALS)],
        ]);

        $tenant = $this->currentTenant();
        $context = $this->resolveMultiItemContext($tenant);

        if ($context instanceof JsonResponse) {
            return $context;
        }

        $state = $this->currentMultiItemState($context['entitlements']);
        $interval = (string) $validated['interval'];

        if ($interval === $state['interval']) {
            return response()->json([
                'message' => 'Tu suscripción ya usa ese intervalo de cobro.',
                'code' => 'interval_unchanged',
            ], 422);
        }

        // Every current module needs a synced price at the destination interval,
        // or the cascade swap would silently drop a line.
        $priceIds = [];

        foreach ($state['modules'] as $module) {
            $priceId = $this->resolveModuleStripePrice($state['plan'], $module, $interval);

            if ($priceId === null) {
                return response()->json([
                    'message' => 'El intervalo seleccionado no está disponible para tu plan.',
                    'code' => 'interval_unavailable',
                ], 422);
            }

            $priceIds[] = $priceId;
        }

        try {
            $service->changeInterval($context['subscription'], array_values(array_unique($priceIds)));
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        } catch (Throwable $e) {
            Log::error('Change subscription interval failed', ['tenant_id' => $tenant->id, 'error' => $e->getMessage()]);

            return response()->json(['message' => 'No se pudo cambiar el intervalo de cobro.'], 422);
        }

        // Converge the local entitlement in the same request so the screen does not
        // show the old interval until the webhook arrives. The webhook remains
        // authoritative and re-writes the same value.
        TenantEntitlement::query()
            ->where('tenant_id', $tenant->id)
            ->where('source', TenantEntitlement::SOURCE_STRIPE)
            ->active()
            ->update(['interval' => $interval]);

        return response()->json([
            'message' => 'Intervalo de cobro actualizado.',
            'data' => $this->presentMultiItemSubscription($tenant->fresh()),
        ]);
    }

    // -------------------------------------------------------------------------
    // Billing plan change (upgrade / downgrade)
    // -------------------------------------------------------------------------

    /**
     * POST /config/subscription/change-billing-plan — move to another PUBLIC plan.
     * Card: one prorated swap of every contracted line. Manual: re-point the
     * entitlements at the new plan.
     */
    public function changeBillingPlan(Request $request, PreferentialSwapService $swapService): JsonResponse
    {
        $this->requireAbility('manage.subscription');

        $validated = $request->validate([
            'plan_key' => ['required', 'string'],
        ]);

        $tenant = $this->currentTenant();

        if ($denied = $this->requireAccountOwner($tenant)) {
            return $denied;
        }

        try {
            $context = $this->resolveBillingPlanChangeContext($tenant, $validated['plan_key']);

            if ($context['subscription'] !== null) {
                $swapService->applyCard($tenant, $context['subscription'], $context['to'], $context['module_keys'], $context['interval']);
            } else {
                $swapService->applyManual($tenant, $context['to']);
            }
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        } catch (Throwable $e) {
            Log::error('Change billing plan failed', ['tenant_id' => $tenant->id, 'error' => $e->getMessage()]);

            return response()->json(['message' => 'No se pudo cambiar el plan.'], 422);
        }

        $tenant = $tenant->fresh();

        return response()->json([
            'message' => 'Plan actualizado.',
            'data' => [
                'billing_package_id' => $tenant->billing_package_id,
                'subscription' => $this->presentMultiItemSubscription($tenant),
            ],
        ]);
    }

    /**
     * POST /config/subscription/change-billing-plan/preview — proration (card) or
     * new recurring price (manual), WITHOUT applying.
     */
    public function previewBillingPlanChange(Request $request, PreferentialSwapService $swapService): JsonResponse
    {
        $this->requireAbility('manage.subscription');

        $validated = $request->validate([
            'plan_key' => ['required', 'string'],
        ]);

        $tenant = $this->currentTenant();

        try {
            $context = $this->resolveBillingPlanChangeContext($tenant, $validated['plan_key']);

            $payload = $context['subscription'] !== null
                ? $swapService->previewCard($context['subscription'], $context['to'], $context['module_keys'], $context['interval'])
                : $swapService->previewManual($context['to'], $context['module_keys'], $context['interval']);
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json(['data' => $payload]);
    }

    // -------------------------------------------------------------------------
    // Authorization helpers
    // -------------------------------------------------------------------------

    /**
     * @throws AuthorizationException
     */
    private function requireAbility(string $ability): void
    {
        $user = auth()->guard('sanctum')->user();

        if (! $user || ! ($user->tokenCan($ability) || $user->tokenCan('*'))) {
            throw new AuthorizationException('Unauthorized action.');
        }
    }

    /**
     * Account-owner gate for billing mutations. Same 403 contract as checkout
     * (`code: not_account_owner`) so the frontend can tell it apart from a plain
     * permission failure. Returns null when the caller is the owner.
     */
    private function requireAccountOwner(Tenant $tenant): ?JsonResponse
    {
        $owner = $this->ownerResolver->resolve($tenant);

        if (! $owner) {
            return response()->json([
                'message' => 'No se encontró el propietario de la cuenta para esta organización.',
                'code' => 'owner_unresolved',
            ], 422);
        }

        $user = auth()->guard('sanctum')->user();

        if (! $user || $owner->id !== $user->id) {
            return response()->json([
                'message' => 'Solo el propietario de la cuenta puede administrar la suscripción de la organización.',
                'code' => 'not_account_owner',
            ], 403);
        }

        return null;
    }

    private function currentTenant(): Tenant
    {
        return Tenant::findOrFail(tenant()->getTenantKey());
    }

    // -------------------------------------------------------------------------
    // Presenters
    // -------------------------------------------------------------------------

    /**
     * Active per-module trials, nearest expiry first, for the expiry banner.
     *
     * @return array<int, array{module_key: string, module_name: string, plan_key: string|null, plan_name: string|null, expires_at: string|null, days_left: int|null}>
     */
    private function presentTrials(Tenant $tenant): array
    {
        return $this->activeEntitlements($tenant, TenantEntitlement::SOURCE_TRIAL)
            ->sortBy('expires_at')
            ->map(function (TenantEntitlement $entitlement): ?array {
                $module = $entitlement->billable_module;

                if ($module === null) {
                    return null;
                }

                return [
                    'module_key' => $module->key,
                    'module_name' => $module->name,
                    'plan_key' => $entitlement->billing_package?->key,
                    'plan_name' => $entitlement->billing_package?->name,
                    'expires_at' => $entitlement->expires_at?->toIso8601String(),
                    'days_left' => CalendarDays::until($entitlement->expires_at),
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    /**
     * The multi-item Stripe subscription (plan + modules) from the ACTIVE stripe
     * entitlements, or null when there is none. Amounts in minor units.
     *
     * @return array{plan: array{key: string, name: string}|null, modules: array<int, array<string, mixed>>, interval: string, total: int, currency: string}|null
     */
    private function presentMultiItemSubscription(Tenant $tenant): ?array
    {
        $entitlements = $this->activeEntitlements($tenant, TenantEntitlement::SOURCE_STRIPE);

        if ($entitlements->isEmpty()) {
            return null;
        }

        $state = $this->currentMultiItemState($entitlements);
        $interval = $state['interval'];
        $plan = $state['plan'];
        $pricingService = app(PlanPricingService::class);

        $modules = [];
        $total = 0;

        foreach ($entitlements->sortBy(fn (TenantEntitlement $e): int => (int) ($e->billable_module?->sort_order ?? 0)) as $entitlement) {
            $module = $entitlement->billable_module;

            if (! $module || ! $plan) {
                continue;
            }

            try {
                $subtotal = $pricingService->priceForModule($plan, $module, $interval);
            } catch (InvalidArgumentException) {
                // A misconfigured cell is described at 0 rather than breaking the read.
                $subtotal = 0;
            }

            $modules[] = [
                'key' => $module->key,
                'name' => $module->name,
                'is_base' => (bool) $module->is_base,
                'interval' => $entitlement->interval ?? $interval,
                'subtotal' => $subtotal,
            ];

            $total += $subtotal;
        }

        return [
            'plan' => $plan !== null ? ['key' => $plan->key, 'name' => $plan->name] : null,
            'modules' => $modules,
            'interval' => $interval,
            'total' => $total,
            'currency' => 'MXN',
        ];
    }

    /**
     * The plan the organization is CURRENTLY entitled to, from active entitlements
     * of any source (card, manual, courtesy, trial). Null only when none is active.
     *
     * @return array{key: string, name: string, source: string, interval: string|null, total: int|null, currency: string, expires_at: string|null}|null
     */
    private function presentCurrentPlan(Tenant $tenant): ?array
    {
        $entitlements = $this->activeEntitlements($tenant);

        $primary = $entitlements->first(fn (TenantEntitlement $e): bool => (bool) ($e->billable_module?->is_base) && $e->billing_package !== null)
            ?? $entitlements->first(fn (TenantEntitlement $e): bool => $e->billing_package !== null);

        $plan = $primary?->billing_package;

        if ($primary === null || $plan === null) {
            return null;
        }

        return [
            'key' => $plan->key,
            'name' => $plan->name,
            'source' => $primary->source,
            'interval' => $primary->interval,
            'total' => $this->currentPlanTotal($entitlements, $primary),
            'currency' => 'MXN',
            'expires_at' => $primary->expires_at?->toIso8601String(),
        ];
    }

    /**
     * List price of the current plan in minor units; 0 for free sources (courtesy,
     * trial) so a gift is never shown as a charge; null when the interval is unknown.
     *
     * @param  Collection<int, TenantEntitlement>  $entitlements
     */
    private function currentPlanTotal(Collection $entitlements, TenantEntitlement $primary): ?int
    {
        if (in_array($primary->source, [TenantEntitlement::SOURCE_SUPER_ADMIN_FREE, TenantEntitlement::SOURCE_TRIAL], true)) {
            return 0;
        }

        $interval = $primary->interval;
        $plan = $primary->billing_package;

        if ($interval === null || $plan === null) {
            return null;
        }

        $pricingService = app(PlanPricingService::class);
        $total = 0;

        foreach ($entitlements as $entitlement) {
            $module = $entitlement->billable_module;

            if ($module === null || $entitlement->billing_package?->id !== $plan->id) {
                continue;
            }

            try {
                $total += $pricingService->priceForModule($plan, $module, $interval);
            } catch (InvalidArgumentException) {
                // A misconfigured cell contributes 0 rather than breaking the read.
            }
        }

        return $total;
    }

    /**
     * Cashier `default` subscription of the account owner, or null.
     *
     * @return array<string, mixed>|null
     */
    private function presentCashierSubscription(Tenant $tenant): ?array
    {
        $subscription = $this->ownerResolver->resolve($tenant)?->subscription('default');

        if (! $subscription) {
            return null;
        }

        // Stripe API basil moved the period fields onto each item; Cashier's helpers
        // may hit Stripe, so a Stripe outage must not break this read.
        try {
            $currentPeriodEnd = $subscription->currentPeriodEnd()?->toIso8601String();
            $currentPeriodStart = $subscription->currentPeriodStart()?->toIso8601String();
        } catch (Throwable) {
            $currentPeriodEnd = null;
            $currentPeriodStart = null;
        }

        return [
            'stripe_status' => $subscription->stripe_status,
            'trial_ends_at' => $subscription->trial_ends_at?->toIso8601String(),
            'ends_at' => $subscription->ends_at?->toIso8601String(),
            // Cancelled but still inside the paid period (will not renew).
            'cancel_at_period_end' => $subscription->onGracePeriod() && $subscription->canceled(),
            'current_period_start' => $currentPeriodStart,
            'current_period_end' => $currentPeriodEnd,
        ];
    }

    // -------------------------------------------------------------------------
    // Resolution helpers
    // -------------------------------------------------------------------------

    /**
     * @return Collection<int, TenantEntitlement>
     */
    private function activeEntitlements(Tenant $tenant, ?string $source = null): Collection
    {
        return TenantEntitlement::query()
            ->where('tenant_id', $tenant->id)
            ->when($source !== null, fn ($query) => $query->where('source', $source))
            ->active()
            ->with(['billable_module', 'billing_package'])
            ->get();
    }

    /**
     * Shared multi-item state: module map (by key), base module, plan and interval
     * (taken from the base line, falling back to any line).
     *
     * @param  Collection<int, TenantEntitlement>  $entitlements
     * @return array{modules: Collection<string, BillableModule>, base: BillableModule|null, plan: BillingPackage|null, interval: string}
     */
    private function currentMultiItemState(Collection $entitlements): array
    {
        $baseEntitlement = $entitlements->first(fn (TenantEntitlement $e): bool => (bool) ($e->billable_module?->is_base));

        return [
            'modules' => $entitlements->map(fn (TenantEntitlement $e): ?BillableModule => $e->billable_module)->filter()->keyBy('key'),
            'base' => $baseEntitlement?->billable_module,
            'plan' => $baseEntitlement?->billing_package
                ?? $entitlements->map(fn (TenantEntitlement $e): ?BillingPackage => $e->billing_package)->filter()->first(),
            'interval' => $baseEntitlement?->interval
                ?? $entitlements->pluck('interval')->filter()->first()
                ?? PlanModulePrice::INTERVAL_MONTH,
        ];
    }

    /**
     * Owner + ACTIVE multi-item Stripe subscription + active stripe entitlements, or
     * a ready-to-return error (422 owner unresolved, 409 nothing manageable).
     *
     * @return array{owner: User, subscription: Subscription, entitlements: Collection<int, TenantEntitlement>}|JsonResponse
     */
    private function resolveMultiItemContext(Tenant $tenant): array|JsonResponse
    {
        $owner = $this->ownerResolver->resolve($tenant);

        if (! $owner) {
            return response()->json([
                'message' => 'No se encontró el propietario de la cuenta para esta organización.',
                'code' => 'owner_unresolved',
            ], 422);
        }

        $subscription = $owner->subscription('default');
        $entitlements = $this->activeEntitlements($tenant, TenantEntitlement::SOURCE_STRIPE);

        if (
            ! $subscription
            || ! in_array($subscription->stripe_status, StripeSubscriptionStatuses::LIVE, true)
            || $entitlements->isEmpty()
        ) {
            return response()->json([
                'message' => 'No tienes una suscripción activa administrable para esta organización.',
                'code' => 'no_multi_item_subscription',
            ], 409);
        }

        return ['owner' => $owner, 'subscription' => $subscription, 'entitlements' => $entitlements];
    }

    /**
     * Target PUBLIC plan, contracted (non-courtesy) module keys + interval, and the
     * owner's live Stripe subscription (card) or null (manual). Rejects a plan that
     * does not offer every contracted module — a swap would drop a paid line.
     *
     * @return array{to: BillingPackage, module_keys: array<int, string>, interval: string, subscription: Subscription|null}
     *
     * @throws InvalidArgumentException
     */
    private function resolveBillingPlanChangeContext(Tenant $tenant, string $planKey): array
    {
        $to = BillingPackage::query()
            ->where('key', $planKey)
            ->where('is_active', true)
            ->where('is_public', true)
            ->whereHas('plan_prices')
            ->first();

        if ($to === null) {
            throw new InvalidArgumentException('El plan seleccionado no está disponible.');
        }

        $entitlements = TenantEntitlement::query()
            ->where('tenant_id', $tenant->id)
            ->active()
            ->where('source', '!=', TenantEntitlement::SOURCE_SUPER_ADMIN_FREE)
            ->with('billable_module:id,key')
            ->get();

        $moduleKeys = $entitlements
            ->map(fn (TenantEntitlement $e): ?string => $e->billable_module?->key)
            ->filter()
            ->unique()
            ->values()
            ->all();

        if ($moduleKeys === []) {
            throw new InvalidArgumentException('No tienes un plan contratado que se pueda cambiar.');
        }

        $offered = PlanModulePrice::query()
            ->where('billing_package_id', $to->id)
            ->where('is_active', true)
            ->whereHas('billable_module', fn ($query) => $query->whereIn('key', $moduleKeys))
            ->with('billable_module:id,key')
            ->get()
            ->map(fn (PlanModulePrice $price): ?string => $price->billable_module?->key)
            ->filter()
            ->all();

        if (array_diff($moduleKeys, $offered) !== []) {
            throw new InvalidArgumentException('El plan seleccionado no cubre todo lo que tienes contratado.');
        }

        $subscription = $this->ownerResolver->resolve($tenant)?->subscription('default');

        return [
            'to' => $to,
            'module_keys' => $moduleKeys,
            'interval' => $entitlements->pluck('interval')->filter()->first() ?: PlanModulePrice::INTERVAL_MONTH,
            'subscription' => $subscription && in_array($subscription->stripe_status, StripeSubscriptionStatuses::LIVE, true)
                ? $subscription
                : null,
        ];
    }

    /**
     * @param  Collection<int, BillableModule>  $modules
     *
     * @throws InvalidArgumentException
     */
    private function guardIntervalAvailable(Collection $modules, ?BillingPackage $plan, string $interval): void
    {
        foreach ($modules as $module) {
            if ($this->resolveModuleStripePrice($plan, $module, $interval) === null) {
                throw new InvalidArgumentException('El intervalo seleccionado no está disponible para tu plan.');
            }
        }
    }

    /**
     * Synced Stripe price id of a plan×module cell for an interval, or null.
     */
    private function resolveModuleStripePrice(?BillingPackage $plan, BillableModule $module, string $interval): ?string
    {
        if ($plan === null) {
            return null;
        }

        $price = PlanModulePrice::query()
            ->where('billing_package_id', $plan->id)
            ->where('billable_module_id', $module->id)
            ->where('interval', $interval)
            ->where('is_active', true)
            ->first();

        return $price?->stripe_price_id ?: null;
    }

    /**
     * Validated frontend base URL (no trailing slash) for the portal return URL.
     * A malformed APP_FRONTEND_URL would otherwise surface as an opaque Stripe 500.
     */
    private function frontendBaseUrl(): string
    {
        $url = rtrim((string) config('app.frontend_url'), '/');

        $isValid = filter_var($url, FILTER_VALIDATE_URL) !== false
            && substr_count($url, '://') === 1
            && preg_match('#^https?://#', $url) === 1;

        if (! $isValid) {
            Log::error('APP_FRONTEND_URL is malformed; cannot build Stripe redirect URLs.', ['frontend_url' => $url]);

            abort(500, 'La URL del frontend (APP_FRONTEND_URL) está mal configurada.');
        }

        return $url;
    }
}
