<?php

declare(strict_types=1);

namespace Modules\Stimulation\Tests\Feature;

use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Modules\Stimulation\Models\AttendancePaymentStatus;
use Modules\Stimulation\Models\BodyZone;
use Modules\Stimulation\Models\DidacticMaterial;
use Modules\Stimulation\Models\MassageMovement;
use Modules\Stimulation\Models\SessionSection;
use Modules\Stimulation\Models\Song;
use Modules\Stimulation\Models\StimulationArea;
use Modules\Stimulation\Models\StimulationDynamic;
use Modules\Stimulation\Models\StimulationGroupType;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * REQ-XC-001 coverage for the Stimulation catalogs (body_zone is central: odd/tasks/central-readonly-catalogs.md).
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

    // ── central catalogs ────────────────────────────────────────────────────

    public function test_central_catalogs_are_seeded_with_fixed_uuids(): void
    {
        (new CatalogSeeder)->run();

        $this->assertSame('Integración', SessionSection::find(SessionSection::INTEGRATION)?->name);
        $this->assertSame('Relajación', SessionSection::find(SessionSection::RELAXATION)?->name);
        $this->assertSame(4, SessionSection::count());

        $this->assertSame('Motora', StimulationArea::find(StimulationArea::MOTOR)?->name);
        $this->assertSame(5, StimulationArea::count());

        $this->assertSame('Beca', AttendancePaymentStatus::find(AttendancePaymentStatus::SCHOLARSHIP)?->name);
        $this->assertSame(3, AttendancePaymentStatus::count());

        $this->assertSame('Cuello', BodyZone::find(BodyZone::NECK)?->name);
        $this->assertSame('Espalda', BodyZone::find(BodyZone::BACK)?->name);
        $this->assertSame(
            ['Cuello', 'Hombro/brazo', 'Mano', 'Tronco', 'Pierna', 'Pie', 'Cara', 'Pecho y abdomen', 'Espalda'],
            BodyZone::orderBy('sort_order')->pluck('name')->all(),
        );
    }

    public function test_reseeding_central_catalogs_is_idempotent(): void
    {
        (new CatalogSeeder)->run();
        (new CatalogSeeder)->run();

        $this->assertSame(4, SessionSection::count());
        $this->assertSame(5, StimulationArea::count());
        $this->assertSame(3, AttendancePaymentStatus::count());
        $this->assertSame(9, BodyZone::count());
    }

    public function test_body_zone_is_central_and_shared_by_every_tenant(): void
    {
        $this->assertFalse(Schema::hasColumn('body_zone', 'tenant_id'));

        [$tenantA, , $tenantB] = $this->twoTenants();

        $this->inTenant($tenantA, fn () => $this->assertTrue(BodyZone::whereKey(BodyZone::NECK)->exists()));
        $this->inTenant($tenantB, fn () => $this->assertTrue(BodyZone::whereKey(BodyZone::NECK)->exists()));
        $this->inTenant($tenantB, fn () => $this->assertSame(9, BodyZone::count()));
    }

    public function test_body_zone_has_no_crud_endpoint_nor_permissions(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->makeUser($tenant)->createToken('test', ['*'])->plainTextToken;

        $this->tenantRequest($token, $tenant)->getJson('/api/body_zone')->assertNotFound();
        $this->tenantRequest($token, $tenant)->postJson('/api/body_zone', ['name' => 'X'])->assertNotFound();
        $this->assertDatabaseMissing('permissions', ['name' => 'read.body_zone']);
    }

    public function test_selects_return_central_catalogs_in_official_order(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->makeUser($tenant)->createToken('test', ['*'])->plainTextToken;

        $response = $this->tenantRequest($token, $tenant)->postJson('/api/selects', [
            'body_zone' => ['_sort' => 'sort_order'],
            'education_level' => ['_sort' => 'sort_order'],
            'occupation' => ['_sort' => 'sort_order'],
        ])->assertOk();

        $this->assertSame('Cuello', $response->json('data.body_zone.0.name'));
        $this->assertSame('Espalda', $response->json('data.body_zone.8.name'));
        $this->assertSame('Ninguna', $response->json('data.education_level.0.name'));
        $this->assertSame('Posgrado', $response->json('data.education_level.6.name'));
        $this->assertSame('Hogar', $response->json('data.occupation.0.name'));
    }

    // ── tenant catalogs ─────────────────────────────────────────────────────

    public function test_new_tenant_gets_its_own_stimulation_catalog_rows(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);

        $tenant->run(function (): void {
            $this->assertCount(4, StimulationDynamic::all());
            $this->assertCount(7, MassageMovement::all());
            $this->assertCount(0, DidacticMaterial::all());
            $this->assertCount(0, Song::all());
            $this->assertContains('Grupo abierto', StimulationGroupType::pluck('name')->all());
        });
    }

    public function test_reseeding_preserves_tenant_customization(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);

        $tenant->run(function (): void {
            MassageMovement::where('name', 'Flexión')->firstOrFail()->update(['name' => 'Flexión suave']);
        });

        $this->seedTenant($tenant);

        $tenant->run(function (): void {
            $this->assertDatabaseHas('massage_movement', ['name' => 'Flexión suave']);
        });
    }

    public function test_tenant_catalogs_are_isolated_between_tenants(): void
    {
        [$tenantA, , $tenantB] = $this->twoTenants();

        $this->inTenant($tenantA, function (): void {
            MassageMovement::where('name', 'Flexión')->firstOrFail()->update(['name' => 'Flexión suave']);
        });

        $tenantB->run(function (): void {
            $this->assertTrue(MassageMovement::where('name', 'Flexión')->exists());
            $this->assertFalse(MassageMovement::where('name', 'Flexión suave')->exists());
        });
    }
}
