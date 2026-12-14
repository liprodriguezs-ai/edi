<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Billing v2 (S3): every tenant ALWAYS has a plan. tenant.billing_package_id
 * records the PLAN (billing_package, e.g. basico) the organization is on — set on
 * onboarding/provision, and the plan its entitlements are granted under. Nullable so legacy/central-only tenants (and the
 * pre-billing seed defaults) don't require it; new organizations set it explicitly.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenant', function (Blueprint $table) {
            $table->uuid('billing_package_id')->nullable()->after('subscription_plan_id')
                ->comment('FK to billing_package — the PLAN (e.g. basico) this organization is on (nullable for legacy/central tenants)');

            $table->foreign('billing_package_id')->references('id')->on('billing_package')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('tenant', function (Blueprint $table) {
            $table->dropForeign(['billing_package_id']);
            $table->dropColumn('billing_package_id');
        });
    }
};
