<?php

namespace Modules\SubscriptionPlan\Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Cache;
use Modules\Module\Models\Module;
use Modules\SubscriptionPlan\Models\BillableModule;
use Modules\SubscriptionPlan\Models\BillingPackage;
use Modules\SubscriptionPlan\Models\PlanModule;
use Modules\SubscriptionPlan\Models\PlanModulePrice;
use Modules\SubscriptionPlan\Services\PlanPricingService;

/**
 * Seeds the billing catalog: ONE sellable module (`base`) and ONE plan, `basico`
 * ("Básico"), priced at $100 MXN per month.
 *
 * Structure:
 *  1. billable_module: `base` (is_base=true), mapped via the
 *     billable_module_system_module pivot to the platform `module` rows listed in
 *     BASE_SYSTEM_MODULES (see its docblock for why it is empty).
 *  2. One priced plan reusing billing_package, with the base module priced for
 *     both intervals. Annual = round(monthly * 12 * 0.95) (5% annual discount).
 *
 * The plans retired from the catalog (inicial..premium, a_medida) are deactivated
 * by the 2026_10_22_200000_retire_unit_band_billing_plans migration; this seeder
 * simply stops recreating them.
 *
 * Idempotent: upsert by natural key everywhere; sync() for the module pivot.
 *
 * Amounts are integer minor units (cents). Each plan's (plan, module)
 * offering fact (is_free/trial_days) lives on its own plan_module row —
 * trial_days is left null so pricing falls back to config('billing.trial_days').
 */
class PlanModuleMatrixSeeder extends Seeder
{
    /** Months billed in a year — the multiplier behind the annual price. */
    private const ANNUAL_MONTH_COUNT = 12;

    /** Annual price factor: pay 95% of the year (5% annual discount). */
    private const ANNUAL_PRICE_FACTOR = 0.95;

    /**
     * The priced plans, keyed by billing_package.key.
     *
     * @var array<string, array{name: string, description: string, sort: int}>
     */
    private const PLANS = [
        'basico' => [
            'name' => 'Básico',
            'description' => 'Todo EDI para tu centro de salud: pacientes, Prueba EDI, agenda, estimulación temprana, seguimientos y reportes.',
            'sort' => 10,
        ],
    ];

    /**
     * Monthly base-module price per plan (minor units).
     *
     * @var array<string, int>
     */
    private const BASE_MONTH_PRICE = [
        'basico' => 10000,
    ];

    /**
     * The platform `module` rows the base billable module grants explicitly.
     *
     * Empty on purpose: a module outside the billing catalog (anchored to no
     * billable module) is enabled by the opt-out default in
     * EntitlementService::syncModuleTenant(), so every EDI module stays visible.
     * List a module here only when it must be switched OFF on revocation.
     *
     * @var array<int, string>
     */
    private const BASE_SYSTEM_MODULES = [];

    /**
     * User-facing feature bullets for the base module (Spanish), shown under the
     * plan in pricing UIs. Ordered list — order matters for display.
     *
     * @var array<int, string>
     */
    private const BASE_FEATURES = [
        'Expediente de pacientes de 1 a 71 meses',
        'Prueba EDI con resultado en semáforo calculado automáticamente',
        'Agenda de citas y control de asistencia',
        'Sesiones de estimulación temprana individuales y grupales',
        'Seguimientos y referencias a especialistas',
        'Reportes de tamizaje para el centro de salud',
    ];

    public function run(): void
    {
        $baseModule = $this->seedBillableModule(
            'base',
            'Plan Base',
            'Todo incluido: pacientes, prueba EDI, agenda, estimulación temprana, seguimientos, referencias y reportes.',
            0,
            true,
            self::BASE_FEATURES,
        );

        $this->syncSystemModules($baseModule, self::BASE_SYSTEM_MODULES);

        foreach (self::PLANS as $key => $plan) {
            $package = $this->seedPlan($key, $plan);

            $baseMonth = self::BASE_MONTH_PRICE[$key];
            $this->upsertPlanModule($package, $baseModule);
            $this->upsertPrice($package, $baseModule, 'month', $baseMonth);
            $this->upsertPrice($package, $baseModule, 'year', $this->toAnnual($baseMonth));
        }

        // The public catalog is cached (PlanPricingService::CATALOG_CACHE_TTL);
        // without this, re-seeding (e.g. to add/edit features) would not be
        // visible via GET /api/billing/plan-catalog until the TTL expired.
        Cache::forget(PlanPricingService::PLAN_CATALOG_CACHE_KEY);
    }

    /**
     * @param  array<int, string>  $features
     */
    private function seedBillableModule(string $key, string $name, string $description, int $sortOrder, bool $isBase, array $features = []): BillableModule
    {
        return BillableModule::updateOrCreate(
            ['key' => $key],
            [
                'name' => $name,
                'description' => $description,
                'features' => $features,
                'sort_order' => $sortOrder,
                'is_active' => true,
                'is_base' => $isBase,
            ]
        );
    }

    /**
     * @param  array{name: string, description: string, sort: int}  $plan
     */
    private function seedPlan(string $key, array $plan): BillingPackage
    {
        return BillingPackage::updateOrCreate(
            ['key' => $key],
            [
                'name' => $plan['name'],
                'description' => $plan['description'],
                'sort_order' => $plan['sort'],
                'is_active' => true,
                'is_public' => true,
            ]
        );
    }

    /**
     * Upsert the (plan, module) offering fact — is_free/trial_days — that used
     * to be duplicated per interval on plan_module_price. Called once per
     * plan, before its price rows are upserted.
     */
    private function upsertPlanModule(BillingPackage $package, BillableModule $module, bool $isFree = false, ?int $trialDays = null): void
    {
        PlanModule::updateOrCreate(
            [
                'billing_package_id' => $package->id,
                'billable_module_id' => $module->id,
            ],
            [
                'is_free' => $isFree,
                'trial_days' => $trialDays,
            ]
        );
    }

    private function upsertPrice(BillingPackage $package, BillableModule $module, string $interval, int $unitAmount): void
    {
        // stripe_price_id / stripe_product_id are DELIBERATELY absent from this
        // update array. They are nullable columns that default to null on CREATE
        // (a fresh price row is unsynced until billing:sync-stripe runs) and are
        // OWNED by that command on every subsequent write — this seeder must never
        // clear them. Re-seeding used to null both on every run (start.sh runs
        // db:seed on deploy), wiping the Stripe ids of an already-synced catalog
        // and turning every checkout into a silent no_billable_price 422.
        PlanModulePrice::updateOrCreate(
            [
                'billing_package_id' => $package->id,
                'billable_module_id' => $module->id,
                'interval' => $interval,
            ],
            [
                'unit_amount' => $unitAmount,
                'currency' => 'MXN',
                'is_active' => true,
            ]
        );
    }

    /**
     * Annual amount from a monthly one: 12 months with the 5% annual discount.
     */
    private function toAnnual(int $monthlyMinorUnits): int
    {
        return (int) round($monthlyMinorUnits * self::ANNUAL_MONTH_COUNT * self::ANNUAL_PRICE_FACTOR);
    }

    /**
     * @param  array<int, string>  $moduleNames
     */
    private function syncSystemModules(BillableModule $billableModule, array $moduleNames): void
    {
        if ($moduleNames === []) {
            $billableModule->systemModules()->sync([]);

            return;
        }

        $moduleIds = Module::query()
            ->whereIn('name', $moduleNames)
            ->pluck('id')
            ->all();

        $missing = count($moduleNames) - count($moduleIds);

        if ($missing > 0) {
            $this->command?->warn("PlanModuleMatrixSeeder: {$missing} módulo(s) del sistema no encontrado(s) para '{$billableModule->key}' (esperados: ".implode(', ', $moduleNames).').');
        }

        $billableModule->systemModules()->sync($moduleIds);
    }
}
