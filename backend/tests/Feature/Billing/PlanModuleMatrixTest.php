<?php

declare(strict_types=1);

namespace Tests\Feature\Billing;

use Database\Seeders\ModuleTableSeeder;
use Database\Seeders\ResetPermissionTableSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\SubscriptionPlan\Database\Seeders\PlanModuleMatrixSeeder;
use Modules\SubscriptionPlan\Models\BillableModule;
use Modules\SubscriptionPlan\Models\BillingPackage;
use Modules\SubscriptionPlan\Models\PlanModule;
use Modules\SubscriptionPlan\Models\PlanModulePrice;
use Modules\SubscriptionPlan\Services\MultiItemSubscriptionService;
use Tests\TestCase;

/**
 * Verifies the billing catalog seeder: ONE sellable module (`base`), ONE plan
 * (`basico`, $100 MXN/month), the migration that retires the former unit-band
 * plans, and the plan_module_price unique constraint.
 *
 * Amounts are integer minor units (cents).
 */
final class PlanModuleMatrixTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // The seeder resolves the base pivot against real platform `module` rows.
        $this->seed(ModuleTableSeeder::class);
        $this->seed(PlanModuleMatrixSeeder::class);
    }

    public function test_base_billable_module_is_flagged_as_base(): void
    {
        $base = BillableModule::where('key', BillableModule::KEY_BASE)->first();

        $this->assertNotNull($base);
        $this->assertTrue($base->is_base);

        // Exactly one billable module is the base.
        $this->assertSame(1, BillableModule::where('is_base', true)->count());
    }

    public function test_base_is_the_only_sellable_module(): void
    {
        $this->assertSame(['base'], BillableModule::pluck('key')->all());
    }

    public function test_reset_permission_seeder_skips_matrix_when_absent(): void
    {
        // Los tests transaction-less siembran ResetPermissionTableSeeder solo
        // para permisos y luego crean sus propios fixtures de billing: el
        // self-heal NO debe crear filas de billing cuando la matriz no existe.
        DB::table('plan_module_price')->delete();
        DB::table('billable_module_system_module')->delete();
        DB::table('billable_module')->delete();

        $this->seed(ResetPermissionTableSeeder::class);

        $this->assertSame(0, DB::table('billable_module')->count());
    }

    public function test_seeding_leaves_exactly_one_active_public_plan_basico_at_100_pesos(): void
    {
        $plans = BillingPackage::query()->where('is_active', true)->where('is_public', true)->get();

        $this->assertSame(['basico'], $plans->pluck('key')->all());

        $plan = $plans->first();
        $this->assertSame('Básico', $plan->name);
        $this->assertStringNotContainsString('casas', (string) $plan->description);

        $baseModule = BillableModule::where('key', BillableModule::KEY_BASE)->first();
        $prices = PlanModulePrice::query()
            ->where('billing_package_id', $plan->id)
            ->where('billable_module_id', $baseModule->id)
            ->pluck('unit_amount', 'interval');

        $this->assertSame(10000, $prices['month']);
        $this->assertSame(114000, $prices['year']);
    }

    public function test_billing_package_no_longer_has_a_unit_band(): void
    {
        $columns = Schema::getColumnListing('billing_package');

        $this->assertNotContains('suggested_unit_min', $columns);
        $this->assertNotContains('suggested_unit_max', $columns);
    }

    public function test_retire_migration_deactivates_the_former_plans_and_reprices_basico(): void
    {
        $retired = ['inicial', 'esencial', 'avanzado', 'premium', 'a_medida'];
        foreach ($retired as $sort => $key) {
            BillingPackage::create([
                'key' => $key,
                'name' => ucfirst($key),
                'sort_order' => 20 + $sort,
                'is_active' => true,
                'is_public' => true,
            ]);
        }

        $basico = BillingPackage::where('key', 'basico')->firstOrFail();
        PlanModulePrice::where('billing_package_id', $basico->id)->where('interval', 'month')->update(['unit_amount' => 45000]);
        PlanModulePrice::where('billing_package_id', $basico->id)->where('interval', 'year')->update(['unit_amount' => 513000]);

        $migration = require database_path('../Modules/SubscriptionPlan/database/migrations/2026_10_22_200000_retire_unit_band_billing_plans.php');
        $migration->up();

        foreach ($retired as $key) {
            $plan = BillingPackage::where('key', $key)->firstOrFail();
            $this->assertFalse($plan->is_active, "{$key} must be retired");
            $this->assertFalse($plan->is_public, "{$key} must be hidden");
        }
        $this->assertTrue($basico->fresh()->is_active);
        $this->assertSame(
            ['month' => 10000, 'year' => 114000],
            PlanModulePrice::where('billing_package_id', $basico->id)->pluck('unit_amount', 'interval')->sortKeys()->all(),
        );

        $migration->down();

        foreach ($retired as $key) {
            $plan = BillingPackage::where('key', $key)->firstOrFail();
            $this->assertTrue($plan->is_active && $plan->is_public, "{$key} must be restored by down()");
        }
    }

    public function test_seeder_writes_the_plan_module_row_for_the_base_module(): void
    {
        $baseModule = BillableModule::where('key', BillableModule::KEY_BASE)->first();

        $plans = BillingPackage::query()->get();
        $this->assertCount(1, $plans);

        foreach ($plans as $plan) {
            $planModule = PlanModule::query()
                ->where('billing_package_id', $plan->id)
                ->where('billable_module_id', $baseModule->id)
                ->first();

            $this->assertNotNull($planModule, "missing plan_module row for plan '{$plan->key}'");
            $this->assertFalse($planModule->is_free);
            $this->assertNull($planModule->trial_days);
        }
    }

    public function test_plan_module_price_table_no_longer_carries_flag_columns(): void
    {
        $columns = Schema::getColumnListing('plan_module_price');

        $this->assertNotContains('is_free', $columns);
        $this->assertNotContains('trial_days', $columns);
    }

    // (Legacy PricingService "no leak into public catalog" assertion removed with
    // the legacy banded catalog in billing v2 S5.)

    public function test_collapse_migration_is_safe_when_the_retired_modules_are_absent(): void
    {
        $migration = require database_path('../Modules/SubscriptionPlan/database/migrations/2026_07_19_000000_collapse_billable_modules_into_base.php');
        $migration->up();

        $this->assertSame(1, BillableModule::count());
    }

    public function test_plan_module_price_unique_constraint_blocks_duplicates(): void
    {
        $plan = BillingPackage::where('key', 'basico')->first();
        $baseModule = BillableModule::where('key', BillableModule::KEY_BASE)->first();

        $this->expectException(QueryException::class);

        // A second (plan, module, interval) row must violate the unique index.
        PlanModulePrice::create([
            'billing_package_id' => $plan->id,
            'billable_module_id' => $baseModule->id,
            'interval' => 'month',
            'unit_amount' => 99999,
            'currency' => 'MXN',
            'is_active' => true,
        ]);
    }

    public function test_plan_module_unique_constraint_blocks_duplicates(): void
    {
        $plan = BillingPackage::where('key', 'basico')->first();
        $baseModule = BillableModule::where('key', BillableModule::KEY_BASE)->first();

        $this->expectException(QueryException::class);

        // The seeder already created the (plan, module) row: a second one must
        // violate the unique index — the flags fact exists at most once per pair.
        PlanModule::create([
            'billing_package_id' => $plan->id,
            'billable_module_id' => $baseModule->id,
            'is_free' => false,
            'trial_days' => null,
        ]);
    }

    public function test_reseeding_preserves_stripe_ids_synced_by_a_prior_sync(): void
    {
        // D3 — the old upsertPrice() nulled stripe_price_id/stripe_product_id on
        // EVERY re-seed, and start.sh runs db:seed on every deploy. A synced
        // catalog re-seeded after deploy silently lost its Stripe ids, turning
        // every checkout into a 422 no_billable_price.
        $plan = BillingPackage::where('key', 'basico')->first();
        $baseModule = BillableModule::where('key', BillableModule::KEY_BASE)->first();

        $price = PlanModulePrice::query()
            ->where('billing_package_id', $plan->id)
            ->where('billable_module_id', $baseModule->id)
            ->where('interval', 'month')
            ->first();

        $price->update([
            'stripe_price_id' => 'price_basico_base_month',
            'stripe_product_id' => 'prod_base',
        ]);

        $this->seed(PlanModuleMatrixSeeder::class);

        $price->refresh();

        $this->assertSame('price_basico_base_month', $price->stripe_price_id);
        $this->assertSame('prod_base', $price->stripe_product_id);
        // The seeder still owns unit_amount on every re-seed.
        $this->assertSame(10000, $price->unit_amount);

        // Checkout resolution reads exactly this id — proves the price is still
        // billable after the re-seed, not merely that the column is untouched.
        $priceIds = app(MultiItemSubscriptionService::class)
            ->resolveStripePriceIds('basico', ['base'], 'month');

        $this->assertSame(['price_basico_base_month'], $priceIds);
    }

    public function test_reseeding_leaves_stripe_ids_null_on_a_never_synced_price(): void
    {
        // A fresh (never-synced) price row must still default to null — the fix
        // only stops CLEARING an already-set id, it must not start faking one.
        $plan = BillingPackage::where('key', 'basico')->first();
        $baseModule = BillableModule::where('key', BillableModule::KEY_BASE)->first();

        $this->seed(PlanModuleMatrixSeeder::class);

        $price = PlanModulePrice::query()
            ->where('billing_package_id', $plan->id)
            ->where('billable_module_id', $baseModule->id)
            ->where('interval', 'month')
            ->first();

        $this->assertNull($price->stripe_price_id);
        $this->assertNull($price->stripe_product_id);
    }
}
