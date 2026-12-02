<?php

declare(strict_types=1);

namespace Tests\Feature\System;

use Database\Seeders\ModuleTableSeeder;
use Database\Seeders\SystemTableSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * QA 2026-10-25 D15: "Perfil de Usuario" is out of the menu, both on a fresh
 * seed and on a database seeded before the change; the module itself stays.
 */
final class UserProfileMenuRemovalTest extends TestCase
{
    use RefreshDatabase;

    private const USER_PROFILE_MODULE_ID = 'b1c2d3e4-f5a6-7890-abcd-ef1234567890';

    private const ADMIN_SYSTEM_ID = 'b266838b-4cb0-4eb1-aa76-242cf96df41a';

    public function test_the_seeded_menu_has_no_user_profile_entry(): void
    {
        $this->seed([ModuleTableSeeder::class, SystemTableSeeder::class]);

        $this->assertDatabaseHas('module', ['id' => self::USER_PROFILE_MODULE_ID]);
        $this->assertDatabaseMissing('module_system', ['module_id' => self::USER_PROFILE_MODULE_ID]);
    }

    public function test_the_migration_removes_the_entry_from_an_already_seeded_menu(): void
    {
        $this->seed([ModuleTableSeeder::class, SystemTableSeeder::class]);
        DB::table('module_system')->insert([
            'module_id' => self::USER_PROFILE_MODULE_ID,
            'system_id' => self::ADMIN_SYSTEM_ID,
            'sort_order' => 32,
            'group_label' => 'Configuración',
            'group_icon' => 'IconSettings',
        ]);

        $migration = require database_path('migrations/2026_12_02_100000_remove_user_profile_from_menu.php');
        $migration->up();

        $this->assertDatabaseMissing('module_system', ['module_id' => self::USER_PROFILE_MODULE_ID]);
        $this->assertDatabaseHas('module', ['id' => self::USER_PROFILE_MODULE_ID]);
    }
}
