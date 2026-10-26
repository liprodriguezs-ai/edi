<?php

declare(strict_types=1);

namespace Tests\Feature\Dashboard;

use Database\Seeders\RolesTableSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Modules\Clinic\Database\Factories\HealthCenterFactory;
use Modules\Clinic\Models\PractitionerProfile;
use Modules\Clinic\Services\CurrentHealthCenter;
use Modules\Dashboard\Services\OnboardingChecklistService;
use QCH\Core\Models\Role;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * A new organization cannot apply a Prueba EDI until someone is registered as a
 * practitioner (the screening needs "Profesional que aplica"), so onboarding
 * asks for one instead of leaving the admin at an empty dropdown.
 */
final class OnboardingChecklistTest extends TestCase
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

    /** @return array<string, mixed> */
    private function checklistFor(callable $arrange): array
    {
        Artisan::call('db:seed', ['--class' => RolesTableSeeder::class, '--force' => true]);
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $user = $this->makeUser($tenant);
        $user->assignRole(Role::SLUG_ADMINISTRATOR);

        return $this->inTenant($tenant, function () use ($arrange, $user): array {
            $center = app(CurrentHealthCenter::class)->get();
            $center->update([
                'municipality_id' => HealthCenterFactory::defaultMunicipality()->id,
                'address' => 'Av. Universidad 1500',
            ]);
            $arrange($center, $user);

            return app(OnboardingChecklistService::class)->checklist($user);
        });
    }

    public function test_a_center_without_practitioners_is_not_ready(): void
    {
        $checklist = $this->checklistFor(fn () => null);

        $step = collect($checklist['items'])->firstWhere('id', 'practitioner');
        $this->assertNotNull($step, 'Onboarding must ask for a practitioner.');
        $this->assertTrue($step['required']);
        $this->assertFalse($step['completed']);
        $this->assertSame('/practitioner', $step['route']);
        $this->assertFalse($checklist['is_complete']);
        $this->assertSame(1, $checklist['required_completed']);
    }

    public function test_registering_a_practitioner_completes_the_setup(): void
    {
        $checklist = $this->checklistFor(function ($center, $user): void {
            PractitionerProfile::factory()->create(['health_center_id' => $center->id, 'user_id' => $user->id]);
        });

        $this->assertTrue(collect($checklist['items'])->firstWhere('id', 'practitioner')['completed']);
        $this->assertTrue($checklist['is_complete']);
        $this->assertSame(100, $checklist['progress_percentage']);
    }
}
