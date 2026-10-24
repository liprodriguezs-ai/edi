<?php

declare(strict_types=1);

namespace Modules\Nutrition\Tests\Support;

use Database\Seeders\CatalogSeeder;
use Database\Seeders\ModuleTableSeeder;
use Database\Seeders\PermissionsTableSeeder;
use Database\Seeders\RolePermissionTableSeeder;
use Database\Seeders\RolesTableSeeder;
use Database\Seeders\SystemTableSeeder;
use Illuminate\Support\Facades\Artisan;
use Modules\Nutrition\Database\Seeders\NutritionSeeder;
use Modules\PatientRecord\Models\Patient;
use Modules\PatientRecord\Models\Sex;
use Modules\PatientRecord\Models\Visit;
use Modules\Screening\Tests\Support\WithScreeningFixtures;
use Tests\Support\WithTenantSetup;

/**
 * Nutrition fixtures: the platform registry WITHOUT the (slow, ~13 s)
 * instrument seed -- nutrition never needs the item bank -- plus the WHO
 * reference tables.
 */
trait WithNutritionFixtures
{
    use WithScreeningFixtures;
    use WithTenantSetup;

    protected function seedNutritionPlatform(): void
    {
        (new CatalogSeeder)->run();
        (new NutritionSeeder)->run();
        Artisan::call('db:seed', ['--class' => ModuleTableSeeder::class, '--force' => true]);
        Artisan::call('db:seed', ['--class' => SystemTableSeeder::class, '--force' => true]);
        Artisan::call('db:seed', ['--class' => PermissionsTableSeeder::class, '--force' => true]);
        Artisan::call('db:seed', ['--class' => RolesTableSeeder::class, '--force' => true]);
        Artisan::call('db:seed', ['--class' => RolePermissionTableSeeder::class, '--force' => true]);
    }

    /**
     * A male patient born 2023-01-10 with a visit on 2025-01-10 (exactly 24
     * completed months). Must run inside the tenant.
     *
     * @return array{patient: Patient, visit: Visit}
     */
    protected function makeMalePatientAt24Months(): array
    {
        $fx = $this->makePatientVisit(730, null, ['sex_id' => Sex::MALE, 'birth_date' => '2023-01-10']);
        $fx['visit']->forceFill(['visit_date' => '2025-01-10'])->save();

        return ['patient' => $fx['patient'], 'visit' => $fx['visit']];
    }
}
