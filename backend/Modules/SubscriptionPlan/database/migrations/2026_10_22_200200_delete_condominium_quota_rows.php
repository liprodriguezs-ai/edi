<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Remove the quota rows of the condominium resources inherited from the
 * template (`unit`, `amenity_reservation`, `visitor`). The quota machinery
 * stays for future EDI resources; these keys no longer exist in
 * PlanQuota::RESOURCES.
 *
 * Data-only migration — no schema change. Irreversible by nature (the rows
 * carried no data an EDI tenant could use), so down() is a no-op.
 */
return new class extends Migration
{
    /** @var list<string> */
    private const RETIRED_RESOURCES = ['unit', 'amenity_reservation', 'visitor'];

    public function up(): void
    {
        DB::table('plan_quota')->whereIn('resource_key', self::RETIRED_RESOURCES)->delete();
        DB::table('tenant_quota_usage')->whereIn('resource_key', self::RETIRED_RESOURCES)->delete();
    }

    public function down(): void
    {
        // Intentionally empty: see the class docblock.
    }
};
