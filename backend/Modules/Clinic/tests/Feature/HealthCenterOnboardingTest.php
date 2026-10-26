<?php

declare(strict_types=1);

namespace Modules\Clinic\Tests\Feature;

use App\Models\Tenant;
use Database\Seeders\RolesTableSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Modules\Clinic\Database\Factories\HealthCenterFactory;
use Modules\Clinic\Models\HealthCenter;
use QCH\Core\Models\Role;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * "Mi centro": the organization's single health center is read through
 * /health_center/me, and confirming its data is the onboarding step.
 */
final class HealthCenterOnboardingTest extends TestCase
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

    /**
     * @return array{0: Tenant, 1: string}
     */
    private function adminSession(): array
    {
        Artisan::call('db:seed', ['--class' => RolesTableSeeder::class, '--force' => true]);
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $admin = $this->makeUser($tenant);
        $admin->assignRole(Role::SLUG_ADMINISTRATOR);

        return [$tenant, $admin->createToken('test', ['*'])->plainTextToken];
    }

    public function test_me_returns_the_organization_center_creating_it_when_missing(): void
    {
        [$tenant, $token] = $this->adminSession();

        $this->tenantRequest($token, $tenant)
            ->getJson('/api/health_center/me')
            ->assertOk()
            ->assertJsonPath('data.name', $tenant->name)
            ->assertJsonPath('data.municipality_id', null);

        $tenant->run(fn () => $this->assertSame(1, HealthCenter::count()));
    }

    public function test_onboarding_asks_to_confirm_the_center_until_its_data_is_complete(): void
    {
        [$tenant, $token] = $this->adminSession();

        $checklist = $this->tenantRequest($token, $tenant)
            ->getJson('/api/dashboard/onboarding-checklist')
            ->assertOk()
            ->assertJsonPath('data.is_complete', false)
            ->assertJsonPath('data.items.0.id', 'health_center')
            ->assertJsonPath('data.items.0.route', '/my-center')
            ->assertJsonPath('data.items.0.completed', false)
            ->json('data');
        // Center data + at least one practitioner (Tests\Feature\Dashboard\OnboardingChecklistTest).
        $this->assertCount(2, $checklist['items']);

        $center = $this->tenantRequest($token, $tenant)->getJson('/api/health_center/me')->json('data');

        $this->tenantRequest($token, $tenant)
            ->patchJson('/api/health_center/'.$center['id'], [
                'name' => 'Centro de Salud Los Pinos',
                'clues_code' => 'DFSSA003962',
                'municipality_id' => HealthCenterFactory::defaultMunicipality()->id,
                'address' => 'Av. Juárez 10',
            ])
            ->assertOk();

        $this->tenantRequest($token, $tenant)
            ->getJson('/api/dashboard/onboarding-checklist')
            ->assertOk()
            ->assertJsonPath('data.items.0.completed', true)
            // Still pending: the organization has no practitioner yet.
            ->assertJsonPath('data.is_complete', false);
    }
}
