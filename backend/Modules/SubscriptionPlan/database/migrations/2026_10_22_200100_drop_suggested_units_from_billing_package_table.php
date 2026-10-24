<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The plan catalog no longer sells by number of units: drop the suggested
 * unit band of billing_package. down() re-adds both columns nullable (their
 * former values are not restored).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('billing_package', function (Blueprint $table) {
            $table->dropColumn(['suggested_unit_min', 'suggested_unit_max']);
        });
    }

    public function down(): void
    {
        Schema::table('billing_package', function (Blueprint $table) {
            $table->unsignedSmallInteger('suggested_unit_min')->nullable()->after('is_public')->comment('Lower bound (inclusive) of the organization-size band this plan targeted; null when not a band plan');
            $table->unsignedSmallInteger('suggested_unit_max')->nullable()->after('suggested_unit_min')->comment('Upper bound (inclusive) of the organization-size band this plan targeted; null when not a band plan');
        });
    }
};
