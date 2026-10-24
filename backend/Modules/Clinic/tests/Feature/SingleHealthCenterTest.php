<?php

declare(strict_types=1);

namespace Modules\Clinic\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Clinic\Database\Factories\HealthCenterFactory;
use Modules\Clinic\Models\HealthCenter;
use Modules\Clinic\Services\CurrentHealthCenter;
use Modules\PatientRecord\Models\Patient;
use Modules\PatientRecord\Models\Sex;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * For now each organization operates exactly ONE health center: it cannot
 * register a second one, and every record that needs a center gets that one
 * from the server, whatever the client sends.
 */
final class SingleHealthCenterTest extends TestCase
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

    public function test_current_center_is_created_from_the_organization_name_when_missing(): void
    {
        $tenant = $this->makeTenant('Centro de Salud Rural Los Pinos');
        $this->seedTenant($tenant);

        $tenant->run(function () use ($tenant): void {
            $first = app(CurrentHealthCenter::class)->get();
            $second = app(CurrentHealthCenter::class)->get();

            $this->assertSame($tenant->name, $first->name);
            $this->assertStringStartsWith('Centro de Salud Rural Los Pinos', $first->name);
            $this->assertSame($tenant->id, $first->tenant_id);
            $this->assertTrue($first->is_active);
            $this->assertSame($first->id, $second->id);
            $this->assertSame(1, HealthCenter::count());
        });
    }

    public function test_second_health_center_cannot_be_registered(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->makeUser($tenant)->createToken('test', ['*'])->plainTextToken;
        $tenant->run(fn () => HealthCenter::factory()->create());

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/health_center', [
                'name' => 'Otro centro',
                'municipality_id' => HealthCenterFactory::defaultMunicipality()->id,
                'address' => 'Calle 2',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');

        $tenant->run(fn () => $this->assertSame(1, HealthCenter::count()));
    }

    public function test_first_health_center_can_still_be_registered(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->makeUser($tenant)->createToken('test', ['*'])->plainTextToken;

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/health_center', [
                'name' => 'Centro único',
                'municipality_id' => HealthCenterFactory::defaultMunicipality()->id,
                'address' => 'Calle 1',
            ])
            ->assertCreated();
    }

    public function test_the_only_health_center_cannot_be_deleted(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->makeUser($tenant)->createToken('test', ['*'])->plainTextToken;
        $center = $tenant->run(fn () => HealthCenter::factory()->create());

        $this->tenantRequest($token, $tenant)
            ->deleteJson('/api/health_center/'.$center->id)
            ->assertStatus(422);

        $tenant->run(fn () => $this->assertSame(1, HealthCenter::count()));
    }

    public function test_patient_gets_the_organization_center_without_sending_one(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->makeUser($tenant)->createToken('test', ['*'])->plainTextToken;
        $center = $tenant->run(fn () => HealthCenter::factory()->create());

        $response = $this->tenantRequest($token, $tenant)
            ->postJson('/api/patient', [
                'first_name' => 'Sofía',
                'last_name_paternal' => 'García',
                'birth_date' => '2022-03-05',
                'sex_id' => Sex::FEMALE,
            ])
            ->assertCreated();

        $response->assertJsonPath('data.health_center_id', $center->id);
    }

    public function test_client_sent_center_is_ignored_on_patient_create_and_update(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->makeUser($tenant)->createToken('test', ['*'])->plainTextToken;
        [$center, $other] = $tenant->run(fn () => [
            HealthCenter::factory()->create(['created_at' => now()->subDay()]),
            HealthCenter::factory()->create(),
        ]);

        $id = $this->tenantRequest($token, $tenant)
            ->postJson('/api/patient', [
                'first_name' => 'Sofía',
                'last_name_paternal' => 'García',
                'birth_date' => '2022-03-05',
                'sex_id' => Sex::FEMALE,
                'health_center_id' => $other->id,
            ])
            ->assertCreated()
            ->json('data.id');

        $this->tenantRequest($token, $tenant)
            ->patchJson('/api/patient/'.$id, ['health_center_id' => $other->id])
            ->assertOk();

        $tenant->run(fn () => $this->assertSame($center->id, Patient::findOrFail($id)->health_center_id));
    }

    public function test_listing_centers_provisions_the_organization_center(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->makeUser($tenant)->createToken('test', ['*'])->plainTextToken;

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/health_center/search', [])
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', $tenant->name);
    }
}
