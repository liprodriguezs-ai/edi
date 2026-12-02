<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * QA 2026-10-25 D15: "Perfil de Usuario" (staff RFC/CURP, a leftover of the
 * project template) leaves the Configuración menu. Only the menu entry goes:
 * the module, its permissions and the user_profile data stay, because
 * anonymization and the privacy rules still read them. module_system.csv no
 * longer seeds the row; this removes it from databases already seeded.
 */
return new class extends Migration
{
    private const USER_PROFILE_MODULE_ID = 'b1c2d3e4-f5a6-7890-abcd-ef1234567890';

    private const ADMIN_SYSTEM_ID = 'b266838b-4cb0-4eb1-aa76-242cf96df41a';

    public function up(): void
    {
        DB::table('module_system')
            ->where('module_id', self::USER_PROFILE_MODULE_ID)
            ->where('system_id', self::ADMIN_SYSTEM_ID)
            ->delete();
    }

    public function down(): void
    {
        $moduleExists = DB::table('module')->where('id', self::USER_PROFILE_MODULE_ID)->exists();
        $systemExists = DB::table('system')->where('id', self::ADMIN_SYSTEM_ID)->exists();

        if (! $moduleExists || ! $systemExists) {
            return;
        }

        DB::table('module_system')->insertOrIgnore([
            'module_id' => self::USER_PROFILE_MODULE_ID,
            'system_id' => self::ADMIN_SYSTEM_ID,
            'sort_order' => 32,
            'group_label' => 'Configuración',
            'group_icon' => 'IconSettings',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
};
