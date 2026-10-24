<?php

declare(strict_types=1);

namespace Modules\PatientRecord\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Clinic\Database\Factories\HealthCenterFactory;
use Modules\Clinic\Models\HealthCenter;
use Modules\PatientRecord\Models\Patient;
use Modules\PatientRecord\Models\Sex;
use Modules\Tenant\Models\Tenant;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * "No. Expediente" (patient.record_number): read-only, assigned by the server
 * as a per-tenant auto-increment; migrated legacy patients keep their legacy
 * number and new patients continue after the highest one.
 */
final class PatientRecordNumberTest extends TestCase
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

    private function payload(Tenant $tenant, array $overrides = []): array
    {
        $center = $this->inTenant($tenant, fn () => HealthCenter::factory()->create([
            'municipality_id' => HealthCenterFactory::defaultMunicipality()->id,
        ]));

        return array_merge([
            'first_name' => 'Sofía',
            'last_name_paternal' => 'García',
            'birth_date' => '2022-03-05',
            'sex_id' => Sex::FEMALE,
            'health_center_id' => $center->id,
        ], $overrides);
    }

    /** @return array{0: Tenant, 1: string} */
    private function tenantWithToken(): array
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->makeUser($tenant)->createToken('test', ['*'])->plainTextToken;

        return [$tenant, $token];
    }

    public function test_record_number_auto_increments_per_tenant(): void
    {
        [$tenantA, $tokenA] = $this->tenantWithToken();
        [$tenantB, $tokenB] = $this->tenantWithToken();

        $first = $this->tenantRequest($tokenA, $tenantA)->postJson('/api/patient', $this->payload($tenantA))->assertCreated();
        $second = $this->tenantRequest($tokenA, $tenantA)->postJson('/api/patient', $this->payload($tenantA))->assertCreated();
        $otherTenant = $this->tenantRequest($tokenB, $tenantB)->postJson('/api/patient', $this->payload($tenantB))->assertCreated();

        $this->assertSame(1, $first->json('data.record_number'));
        $this->assertSame(2, $second->json('data.record_number'));
        $this->assertSame(1, $otherTenant->json('data.record_number'));
    }

    public function test_client_cannot_set_record_number_or_external_id(): void
    {
        [$tenant, $token] = $this->tenantWithToken();

        $created = $this->tenantRequest($token, $tenant)
            ->postJson('/api/patient', $this->payload($tenant, ['record_number' => 999, 'external_id' => 'legacy:5']))
            ->assertCreated()
            ->assertJsonMissingPath('data.external_id');

        $id = $created->json('data.id');
        $this->assertSame(1, $created->json('data.record_number'));

        $this->tenantRequest($token, $tenant)
            ->patchJson("/api/patient/{$id}", ['record_number' => 777, 'external_id' => 'x', 'first_name' => 'Ana'])
            ->assertOk()
            ->assertJsonPath('data.record_number', 1)
            ->assertJsonPath('data.first_name', 'Ana');

        $patient = $this->inTenant($tenant, fn () => Patient::findOrFail($id));
        $this->assertSame(1, $patient->record_number);
        $this->assertNull($patient->external_id);
    }

    public function test_migrated_legacy_number_is_kept_and_new_patients_continue_after_it(): void
    {
        [$tenant, $token] = $this->tenantWithToken();

        $legacy = $this->inTenant($tenant, fn () => Patient::factory()->create([
            'record_number' => 4521,
            'external_id' => 'legacy:4521',
        ]));
        $this->assertSame(4521, $legacy->record_number);

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/patient', $this->payload($tenant))
            ->assertCreated()
            ->assertJsonPath('data.record_number', 4522);
    }
}
