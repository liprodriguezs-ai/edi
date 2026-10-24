<?php

declare(strict_types=1);

namespace Modules\PatientRecord\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Modules\PatientRecord\Models\EducationLevel;
use Modules\PatientRecord\Models\Occupation;
use Modules\PatientRecord\Models\PopulationType;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * REQ-CH-004 coverage.
 */
final class CaregiverApiTest extends TestCase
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

    public function test_unknown_central_catalog_id_rejected(): void
    {
        [$tenantA, $tokenA] = $this->twoTenants();

        $this->tenantRequest($tokenA, $tenantA)
            ->postJson('/api/caregiver', [
                'first_name' => 'Juana',
                'last_name_paternal' => 'Pérez',
                'education_level_id' => EducationLevel::PRIMARY,
                'occupation_id' => (string) Str::uuid(),
                'population_type_id' => PopulationType::URBAN,
                'phone' => '5512345678',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['occupation_id'])
            ->assertJsonMissingValidationErrors(['education_level_id']);
    }

    public function test_create_caregiver_happy_path(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $user = $this->makeUser($tenant);
        $token = $user->createToken('test', ['*'])->plainTextToken;

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/caregiver', [
                'first_name' => 'Juana',
                'last_name_paternal' => 'Pérez',
                'education_level_id' => EducationLevel::SECONDARY,
                'occupation_id' => Occupation::HOME,
                'population_type_id' => PopulationType::URBAN,
                'phone' => '5512345678',
            ])
            ->assertCreated()
            ->assertJsonPath('data.last_name_maternal', null);
    }
}
