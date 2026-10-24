<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\PatientRecord\Models\EducationLevel;
use Modules\PatientRecord\Models\Occupation;
use Modules\Stimulation\Models\BodyZone;
use QCH\Core\Models\BaseModel;

/**
 * Converts databases created before odd/tasks/central-readonly-catalogs.md.
 *
 * The create migrations of education_level, occupation and body_zone were
 * edited in place to the central read-only shape, so a fresh database never
 * needs this. A database migrated earlier still holds the tenant-scoped
 * tables (one copy of each label per tenant) plus their CRUD permissions and
 * menu modules. This migration rebuilds each table as central, repoints every
 * reference to the central row with the same name, and removes the stale
 * permissions and menu modules. It is a no-op when `tenant_id` is already gone.
 */
return new class extends Migration
{
    /**
     * Central rows, in display order. Mirrors CatalogSeeder (fixed UUIDs).
     *
     * @var array<string, array<int, array{0: string, 1: string, 2: string}>>
     */
    private const ROWS = [
        'education_level' => [
            [EducationLevel::NONE, 'none', 'Ninguna'],
            [EducationLevel::INCOMPLETE_PRIMARY, 'incomplete_primary', 'Primaria incompleta'],
            [EducationLevel::PRIMARY, 'primary', 'Primaria'],
            [EducationLevel::SECONDARY, 'secondary', 'Secundaria'],
            [EducationLevel::HIGH_SCHOOL, 'high_school', 'Bachillerato'],
            [EducationLevel::BACHELOR, 'bachelor', 'Licenciatura'],
            [EducationLevel::POSTGRADUATE, 'postgraduate', 'Posgrado'],
        ],
        'occupation' => [
            [Occupation::HOME, 'home', 'Hogar'],
            [Occupation::EMPLOYEE, 'employee', 'Empleada/o'],
            [Occupation::MERCHANT, 'merchant', 'Comerciante'],
            [Occupation::FARMING, 'farming', 'Campo'],
            [Occupation::STUDENT, 'student', 'Estudiante'],
            [Occupation::UNEMPLOYED, 'unemployed', 'Desempleada/o'],
            [Occupation::OTHER, 'other', 'Otra'],
        ],
        'body_zone' => [
            [BodyZone::NECK, 'neck', 'Cuello'],
            [BodyZone::SHOULDER_ARM, 'shoulder_arm', 'Hombro/brazo'],
            [BodyZone::HAND, 'hand', 'Mano'],
            [BodyZone::TRUNK, 'trunk', 'Tronco'],
            [BodyZone::LEG, 'leg', 'Pierna'],
            [BodyZone::FOOT, 'foot', 'Pie'],
            [BodyZone::FACE, 'face', 'Cara'],
            [BodyZone::CHEST_ABDOMEN, 'chest_abdomen', 'Pecho y abdomen'],
            [BodyZone::BACK, 'back', 'Espalda'],
        ],
    ];

    /**
     * Columns that point at each catalog.
     *
     * @var array<string, array<int, array{0: string, 1: string}>>
     */
    private const REFERENCES = [
        'education_level' => [['caregiver', 'education_level_id']],
        'occupation' => [['caregiver', 'occupation_id']],
        'body_zone' => [
            ['stimulation_session_movement', 'body_zone_id'],
            ['stimulation_session_relaxation_zone', 'body_zone_id'],
        ],
    ];

    /** Menu modules of the removed CRUD screens (modules.csv ids). */
    private const MODULE_IDS = [
        'ed000001-0000-4000-8000-000000000009',
        'ed000001-0000-4000-8000-000000000010',
        'ed000004-0000-4000-8000-000000000004',
    ];

    public function up(): void
    {
        foreach (array_keys(self::ROWS) as $table) {
            if (Schema::hasColumn($table, 'tenant_id')) {
                $this->convert($table);
            }
        }

        $this->removeStalePermissionsAndModules();
    }

    /**
     * Irreversible: the tenant-scoped shape no longer exists in the create
     * migrations, and the per-tenant copies were merged into one row each.
     */
    public function down(): void {}

    private function convert(string $table): void
    {
        $legacy = "{$table}_legacy";

        DB::statement("DROP INDEX IF EXISTS {$table}_tenant_name_unique");
        Schema::rename($table, $legacy);

        Schema::create($table, function (Blueprint $blueprint) use ($table) {
            $blueprint->comment("Central read-only catalog {$table} (fixed UUIDs)");
            BaseModel::columns($blueprint, false);
            $blueprint->string('key')->unique()->comment('Machine-readable slug.');
            $blueprint->string('name')->comment('Label shown in the UI.');
            $blueprint->string('description')->nullable()->comment('Optional free-text description.');
            $blueprint->unsignedSmallInteger('sort_order')->default(0)->comment('Display order in selects.');
        });

        $now = now();
        DB::table($table)->insert(array_map(
            static fn (array $row, int $index): array => [
                'id' => $row[0],
                'key' => $row[1],
                'name' => $row[2],
                'sort_order' => $index + 1,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            self::ROWS[$table],
            array_keys(self::ROWS[$table]),
        ));

        foreach (self::REFERENCES[$table] as [$referencing, $column]) {
            if (! Schema::hasTable($referencing)) {
                continue;
            }

            DB::statement(
                "UPDATE {$referencing} AS r SET {$column} = c.id "
                ."FROM {$legacy} AS l JOIN {$table} AS c ON c.name = l.name "
                ."WHERE r.{$column} = l.id"
            );

            $orphans = DB::table($referencing)
                ->whereNotIn($column, DB::table($table)->select('id'))
                ->count();

            if ($orphans > 0) {
                throw new RuntimeException(
                    "{$orphans} rows in {$referencing}.{$column} point at a custom {$table} label with no central "
                    .'equivalent. Map them to a central row before running this migration.'
                );
            }
        }

        Schema::drop($legacy);
    }

    private function removeStalePermissionsAndModules(): void
    {
        $permissionIds = DB::table('permissions')
            ->where('name', '~', '\.(education_level|occupation|body_zone)$')
            ->pluck('uuid');

        if ($permissionIds->isNotEmpty()) {
            DB::table('role_has_permissions')->whereIn('permission_id', $permissionIds)->delete();
            DB::table('model_has_permissions')->whereIn('permission_id', $permissionIds)->delete();
            DB::table('permissions')->whereIn('uuid', $permissionIds)->delete();
        }

        foreach (['module_system', 'module_tenant', 'billable_module_system_module'] as $pivot) {
            if (Schema::hasTable($pivot)) {
                DB::table($pivot)->whereIn('module_id', self::MODULE_IDS)->delete();
            }
        }

        DB::table('module')->whereIn('id', self::MODULE_IDS)->delete();
    }
};
