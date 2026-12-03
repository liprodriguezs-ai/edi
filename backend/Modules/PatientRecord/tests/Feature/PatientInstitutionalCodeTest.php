<?php

declare(strict_types=1);

namespace Modules\PatientRecord\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Clinic\Database\Factories\HealthCenterFactory;
use Modules\Clinic\Models\HealthCenter;
use Modules\PatientRecord\Models\Sex;
use Modules\Tenant\Models\Tenant;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * "Código institucional": free-text, editable, optional and NOT unique (the
 * legacy data repeats it, e.g. "CEREDI"); copied from the legacy system.
 */
final class PatientInstitutionalCodeTest extends TestCase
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

    public function test_institutional_code_is_saved_editable_and_may_repeat(): void
    {
        [$tenant, $token] = $this->tenantWithToken();

        $id = $this->tenantRequest($token, $tenant)
            ->postJson('/api/patient', $this->payload($tenant, ['institutional_code' => 'CEREDI']))
            ->assertCreated()
            ->assertJsonPath('data.institutional_code', 'CEREDI')
            ->json('data.id');

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/patient', $this->payload($tenant, ['institutional_code' => 'CEREDI']))
            ->assertCreated();

        $this->tenantRequest($token, $tenant)
            ->patchJson("/api/patient/{$id}", ['institutional_code' => 'M123'])
            ->assertOk()
            ->assertJsonPath('data.institutional_code', 'M123');

        $this->tenantRequest($token, $tenant)
            ->patchJson("/api/patient/{$id}", ['institutional_code' => null])
            ->assertOk()
            ->assertJsonPath('data.institutional_code', null);
    }

    public function test_institutional_code_longer_than_200_is_rejected(): void
    {
        [$tenant, $token] = $this->tenantWithToken();

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/patient', $this->payload($tenant, ['institutional_code' => str_repeat('A', 201)]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('institutional_code');
    }

    #[DataProvider('nameSearches')]
    public function test_list_search_finds_by_name_words(string $text, int $found): void
    {
        [$tenant, $token] = $this->tenantWithToken();
        $this->tenantRequest($token, $tenant)->postJson('/api/patient', $this->payload($tenant, [
            'first_name' => 'Sofía', 'last_name_paternal' => 'García', 'last_name_maternal' => 'Ñúñez',
        ]))->assertCreated();

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/patient/search', ['search' => ['value' => $text, 'case_sensitive' => false]])
            ->assertOk()
            ->assertJsonCount($found, 'data');
    }

    /** @return array<string, array{string, int}> */
    public static function nameSearches(): array
    {
        return [
            'full name' => ['Sofía García', 1],
            'without accents' => ['garcia nunez', 1],
            'other order, capitals' => ['GARCÍA SOFÍA', 1],
            'one word does not match' => ['Sofía Pérez', 0],
            'a wildcard is plain text' => ['%', 0],
        ];
    }

    public function test_list_search_finds_by_institutional_code(): void
    {
        [$tenant, $token] = $this->tenantWithToken();

        $this->tenantRequest($token, $tenant)->postJson('/api/patient', $this->payload($tenant, ['institutional_code' => 'R1787']))->assertCreated();
        $this->tenantRequest($token, $tenant)->postJson('/api/patient', $this->payload($tenant, ['first_name' => 'Ana']))->assertCreated();

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/patient/search', ['search' => ['value' => 'R1787']])
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.institutional_code', 'R1787');
    }
}
