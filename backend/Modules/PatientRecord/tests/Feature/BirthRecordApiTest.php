<?php

declare(strict_types=1);

namespace Modules\PatientRecord\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\PatientRecord\Models\BirthRecord;
use Modules\PatientRecord\Models\Patient;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * REQ-CH-007 coverage.
 */
final class BirthRecordApiTest extends TestCase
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

    public function test_second_birth_record_rejected(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $user = $this->makeUser($tenant);
        $token = $user->createToken('test', ['*'])->plainTextToken;
        $patient = $this->inTenant($tenant, fn () => Patient::factory()->create());

        $this->inTenant($tenant, fn () => BirthRecord::factory()->create(['patient_id' => $patient->id]));

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/birth_record', ['patient_id' => $patient->id, 'birth_weight_grams' => 3000])
            ->assertStatus(422);
    }

    /**
     * A 6-month-old cannot have been breastfed for 12 months: the value is
     * rejected on create and on update, and the age itself is accepted.
     */
    public function test_breastfeeding_cannot_exceed_the_age_of_the_patient(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->makeUser($tenant)->createToken('test', ['*'])->plainTextToken;
        $birthDate = now()->subMonthsNoOverflow(6)->subDays(10)->toDateString();
        $patient = $this->inTenant($tenant, fn () => Patient::factory()->create(['birth_date' => $birthDate]));

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/birth_record', ['patient_id' => $patient->id, 'breastfeeding_months' => 12])
            ->assertStatus(422)
            ->assertJsonPath('errors.breastfeeding_months.0', 'Los meses de lactancia no pueden superar la edad del paciente (6 meses).');

        $id = $this->tenantRequest($token, $tenant)
            ->postJson('/api/birth_record', ['patient_id' => $patient->id, 'breastfeeding_months' => 6])
            ->assertCreated()
            ->json('data.id');

        $this->tenantRequest($token, $tenant)
            ->patchJson('/api/birth_record/'.$id, ['breastfeeding_months' => 7])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['breastfeeding_months']);
    }

    public function test_partial_capture_allowed_and_omitted_fields_stay_null(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $user = $this->makeUser($tenant);
        $token = $user->createToken('test', ['*'])->plainTextToken;
        $patient = $this->inTenant($tenant, fn () => Patient::factory()->create());

        $response = $this->tenantRequest($token, $tenant)
            ->postJson('/api/birth_record', ['patient_id' => $patient->id, 'birth_weight_grams' => 3100])
            ->assertCreated();

        $response->assertJsonPath('data.birth_weight_grams', 3100);
        $response->assertJsonPath('data.gestational_age_weeks', null);
        $response->assertJsonPath('data.had_pregnancy_complication', null);
    }

    public function test_risk_factor_derivability_preserved_as_integers(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $user = $this->makeUser($tenant);
        $token = $user->createToken('test', ['*'])->plainTextToken;
        $patient = $this->inTenant($tenant, fn () => Patient::factory()->create());

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/birth_record', [
                'patient_id' => $patient->id,
                'gestational_age_weeks' => 33,
                'birth_weight_grams' => 1400,
                'mother_age_at_birth_years' => 15,
            ])
            ->assertCreated();

        $tenant->run(function () use ($patient): void {
            $record = BirthRecord::where('patient_id', $patient->id)->firstOrFail();
            $this->assertIsInt($record->gestational_age_weeks);
            $this->assertLessThan(34, $record->gestational_age_weeks);
            $this->assertIsInt($record->birth_weight_grams);
            $this->assertLessThanOrEqual(1500, $record->birth_weight_grams);
            $this->assertIsInt($record->mother_age_at_birth_years);
            $this->assertLessThan(16, $record->mother_age_at_birth_years);
        });
    }

    public function test_unknown_gestational_age_yields_null_not_derivable_false(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $patient = $this->inTenant($tenant, fn () => Patient::factory()->create());
        $record = $this->inTenant($tenant, fn () => BirthRecord::factory()->create([
            'patient_id' => $patient->id,
            'gestational_age_weeks' => null,
        ]));

        $tenant->run(function () use ($record): void {
            $this->assertNull($record->fresh()->gestational_age_weeks);
        });
    }

    #[DataProvider('outOfRangeProvider')]
    public function test_out_of_range_values_rejected(string $field, int $value): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $user = $this->makeUser($tenant);
        $token = $user->createToken('test', ['*'])->plainTextToken;
        $patient = $this->inTenant($tenant, fn () => Patient::factory()->create());

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/birth_record', ['patient_id' => $patient->id, $field => $value])
            ->assertStatus(422);
    }

    public static function outOfRangeProvider(): array
    {
        return [
            'gestational_age_weeks too low' => ['gestational_age_weeks', 10],
            'birth_weight_grams too high' => ['birth_weight_grams', 8000],
            'breastfeeding_months too high' => ['breastfeeding_months', 100],
        ];
    }
}
