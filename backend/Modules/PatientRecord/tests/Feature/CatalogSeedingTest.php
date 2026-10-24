<?php

declare(strict_types=1);

namespace Modules\PatientRecord\Tests\Feature;

use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Modules\PatientRecord\Models\CaregiverRelationship;
use Modules\PatientRecord\Models\EducationLevel;
use Modules\PatientRecord\Models\Occupation;
use Modules\PatientRecord\Models\PopulationType;
use Modules\PatientRecord\Models\Sex;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * REQ-XC-002 / REQ-XC-003 coverage for the 5 PatientRecord catalogs.
 */
final class CatalogSeedingTest extends TestCase
{
    use RefreshDatabase;
    use WithTenantSetup;

    protected function tearDown(): void
    {
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        parent::tearDown();
    }

    // ── REQ-XC-003: central catalogs ───────────────────────────────────────

    public function test_central_catalogs_are_seeded_with_fixed_uuids(): void
    {
        (new CatalogSeeder)->run();

        $this->assertSame('Masculino', Sex::find(Sex::MALE)?->name);
        $this->assertSame('Femenino', Sex::find(Sex::FEMALE)?->name);
        $this->assertSame(2, Sex::count());
        $this->assertSame(3, PopulationType::count());

        $this->assertSame('Primaria', EducationLevel::find(EducationLevel::PRIMARY)?->name);
        $this->assertSame(
            ['Ninguna', 'Primaria incompleta', 'Primaria', 'Secundaria', 'Bachillerato', 'Licenciatura', 'Posgrado'],
            EducationLevel::orderBy('sort_order')->pluck('name')->all(),
        );
        $this->assertSame('Hogar', Occupation::find(Occupation::HOME)?->name);
        $this->assertSame(
            ['Hogar', 'Empleada/o', 'Comerciante', 'Campo', 'Estudiante', 'Desempleada/o', 'Otra'],
            Occupation::orderBy('sort_order')->pluck('name')->all(),
        );
    }

    public function test_reseeding_central_catalogs_is_idempotent(): void
    {
        (new CatalogSeeder)->run();
        (new CatalogSeeder)->run();

        $this->assertSame(2, Sex::count());
        $this->assertSame(3, PopulationType::count());
        $this->assertSame(7, EducationLevel::count());
        $this->assertSame(7, Occupation::count());
    }

    public function test_education_level_and_occupation_are_central_and_shared_by_every_tenant(): void
    {
        $this->assertFalse(Schema::hasColumn('education_level', 'tenant_id'));
        $this->assertFalse(Schema::hasColumn('occupation', 'tenant_id'));

        [$tenantA, , $tenantB] = $this->twoTenants();

        foreach ([$tenantA, $tenantB] as $tenant) {
            $this->inTenant($tenant, function (): void {
                $this->assertSame(7, EducationLevel::count());
                $this->assertSame(7, Occupation::count());
            });
        }
    }

    public function test_education_level_and_occupation_have_no_crud_endpoint_nor_permissions(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->makeUser($tenant)->createToken('test', ['*'])->plainTextToken;

        foreach (['education_level', 'occupation'] as $entity) {
            $this->tenantRequest($token, $tenant)->getJson("/api/{$entity}")->assertNotFound();
            $this->tenantRequest($token, $tenant)->postJson("/api/{$entity}", ['name' => 'X'])->assertNotFound();
            $this->assertDatabaseMissing('permissions', ['name' => "read.{$entity}"]);
        }
    }

    // ── REQ-XC-003: tenant catalogs ────────────────────────────────────────

    public function test_new_tenant_gets_its_own_caregiver_relationship_rows(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);

        $tenant->run(function (): void {
            $names = CaregiverRelationship::pluck('name')->all();
            $this->assertContains('Madre', $names);
            $this->assertContains('Tutor legal', $names);
            $this->assertCount(6, $names);
        });
    }

    /**
     * NOTE: TenantCatalogSeeder's firstOrCreate contract only guarantees full
     * rename-survival for `key` (system) rows — see its docblock ("las filas
     * con key ... sobreviven renombres del admin; las demás upsertean por
     * name"). caregiver_relationship deliberately
     * have NO `key` column (design.md §3.2: "No key column, nothing branches
     * on rows"), so a reseed after a rename cannot distinguish "admin renamed
     * this row" from "this default was never created" and will recreate a
     * fresh default under the original name. What IS guaranteed — and is
     * asserted here — is that the RENAMED row itself is never touched/reverted
     * and reseeding never violates the unique constraint or crashes.
     */
    public function test_reseeding_preserves_tenant_customization(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);

        $tenant->run(function (): void {
            $row = CaregiverRelationship::where('name', 'Otro')->firstOrFail();
            $row->update(['name' => 'Otro familiar']);
        });

        $this->seedTenant($tenant);

        $tenant->run(function (): void {
            $this->assertDatabaseHas('caregiver_relationship', ['name' => 'Otro familiar']);
        });
    }

    public function test_tenant_catalogs_are_isolated_between_tenants(): void
    {
        [$tenantA, , $tenantB] = $this->twoTenants();

        $this->inTenant($tenantA, function (): void {
            CaregiverRelationship::where('name', 'Madre')->firstOrFail()->update(['name' => 'Mamá']);
        });

        $tenantB->run(function (): void {
            $this->assertTrue(CaregiverRelationship::where('name', 'Madre')->exists());
            $this->assertFalse(CaregiverRelationship::where('name', 'Mamá')->exists());
        });
    }

    // ── REQ-XC-002 ──────────────────────────────────────────────────────────

    public function test_administrator_403_on_create_sex(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $user = $this->makeUser($tenant);
        // Simulates the administrator role's abilities: broad, but WITHOUT
        // create.sex (super-admin exclusive per RolePermissionTableSeeder).
        $token = $user->createToken('test', ['read.sex', 'read.population_type'])->plainTextToken;

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/sex', ['key' => 'x', 'name' => 'X'])
            ->assertStatus(403);

        $this->tenantRequest($token, $tenant)
            ->getJson('/api/sex')
            ->assertStatus(200);
    }
}
