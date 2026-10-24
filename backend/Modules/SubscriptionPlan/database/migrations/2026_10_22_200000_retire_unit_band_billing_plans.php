<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Modules\SubscriptionPlan\Services\PlanPricingService;

/**
 * Collapse the billing catalog to a single plan: `basico` ("Básico", $100 MXN
 * per month). The unit-band plans inherited from the template and the
 * contact-sales tier are RETIRED, never deleted — tenants and entitlements may
 * still reference them.
 *
 * Data-only migration — no schema change, therefore no new columns to comment.
 *
 * Steps (idempotent; a no-op on a fresh database, where the seeder runs later):
 *  1. is_active=false, is_public=false on the retired plan keys. Every write path
 *     and the public catalog already ignore an inactive plan.
 *  2. Re-price `basico`: month 10000, year 114000 (round(10000 × 12 × 0.95)).
 *     stripe_price_id is left alone on purpose: billing:sync-stripe compares the
 *     stored Stripe price amount and creates a versioned price on drift
 *     (BillingPackageStripeService::syncPrice()), re-pointing the row.
 *  3. Forget the cached public plan catalog.
 */
return new class extends Migration
{
    /** @var list<string> */
    private const RETIRED_KEYS = ['inicial', 'esencial', 'avanzado', 'premium', 'a_medida'];

    private const BASIC_KEY = 'basico';

    /** @var array<string, int> */
    private const BASIC_PRICES = ['month' => 10000, 'year' => 114000];

    /** @var array<string, int> The previous `basico` prices, restored by down(). */
    private const PREVIOUS_BASIC_PRICES = ['month' => 45000, 'year' => 513000];

    public function up(): void
    {
        DB::table('billing_package')
            ->whereIn('key', self::RETIRED_KEYS)
            ->update(['is_active' => false, 'is_public' => false, 'updated_at' => now()]);

        $this->priceBasic(self::BASIC_PRICES);

        Cache::forget(PlanPricingService::PLAN_CATALOG_CACHE_KEY);
    }

    public function down(): void
    {
        DB::table('billing_package')
            ->whereIn('key', self::RETIRED_KEYS)
            ->update(['is_active' => true, 'is_public' => true, 'updated_at' => now()]);

        $this->priceBasic(self::PREVIOUS_BASIC_PRICES);

        Cache::forget(PlanPricingService::PLAN_CATALOG_CACHE_KEY);
    }

    /**
     * @param  array<string, int>  $prices  unit_amount (centavos) per interval
     */
    private function priceBasic(array $prices): void
    {
        $basicId = DB::table('billing_package')->where('key', self::BASIC_KEY)->value('id');

        if ($basicId === null) {
            return;
        }

        foreach ($prices as $interval => $unitAmount) {
            DB::table('plan_module_price')
                ->where('billing_package_id', $basicId)
                ->where('interval', $interval)
                ->update(['unit_amount' => $unitAmount, 'updated_at' => now()]);
        }
    }
};
