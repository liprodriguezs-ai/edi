<?php

declare(strict_types=1);

namespace Modules\Nutrition\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Nutrition\Models\NutritionalAssessment;
use Modules\Nutrition\Models\NutritionalStatus;
use Modules\Nutrition\Tests\Support\WithNutritionFixtures;
use Modules\PatientRecord\Models\Sex;
use Tests\TestCase;

/**
 * S5 -- nutritional_assessment API: server-computed statuses, tenant
 * isolation, permissions, validation and the classify preview.
 */
final class NutritionalAssessmentApiTest extends TestCase
{
    use RefreshDatabase;
    use WithNutritionFixtures;

    protected function tearDown(): void
    {
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        parent::tearDown();
    }

    public function test_store_computes_the_statuses_on_the_server_and_ignores_client_status_ids(): void
    {
        $this->seedNutritionPlatform();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);
        $fx = $this->inTenant($tenant, fn () => $this->makeMalePatientAt24Months());

        $response = $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment', [
                'patient_id' => $fx['patient']->id,
                'measured_on' => '2025-01-10',
                'weight_grams' => 9700,
                'height_mm' => 810,
                'notes' => 'Control mensual',
                'weight_for_height_status_id' => NutritionalStatus::OBESITY,
                'weight_for_age_status_id' => NutritionalStatus::NORMAL_WEIGHT,
                'height_for_age_status_id' => NutritionalStatus::TALL_STATURE,
                'age_months' => 3,
            ])
            ->assertCreated();

        $response->assertJsonPath('data.age_months', 24)
            ->assertJsonPath('data.age_label', '2 años')
            ->assertJsonPath('data.weight_for_height_status.key', 'mild_malnutrition')
            ->assertJsonPath('data.weight_for_age_status.key', 'moderate_malnutrition')
            ->assertJsonPath('data.height_for_age_status.key', 'short_stature');

        $stored = $this->inTenant($tenant, fn () => NutritionalAssessment::findOrFail($response->json('data.id')));
        $this->assertSame(NutritionalStatus::MILD_MALNUTRITION, $stored->weight_for_height_status_id);
        $this->assertSame(NutritionalStatus::MODERATE_MALNUTRITION, $stored->weight_for_age_status_id);
        $this->assertSame(NutritionalStatus::SHORT_STATURE, $stored->height_for_age_status_id);
        $this->assertSame(24, $stored->age_months);
        $this->assertSame($tenant->id, $stored->tenant_id);
        $this->assertNull($stored->screening_id);
    }

    public function test_update_recomputes_the_statuses(): void
    {
        $this->seedNutritionPlatform();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);
        $fx = $this->inTenant($tenant, fn () => $this->makeMalePatientAt24Months());

        $id = $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment', [
                'patient_id' => $fx['patient']->id,
                'measured_on' => '2025-01-10',
                'weight_grams' => 9700,
                'height_mm' => 810,
            ])
            ->assertCreated()
            ->json('data.id');

        $this->tenantRequest($token, $tenant)
            ->patchJson("/api/nutritional_assessment/{$id}", ['weight_grams' => 12000, 'height_mm' => 850])
            ->assertOk()
            ->assertJsonPath('data.weight_for_height_status.key', 'normal_weight')
            ->assertJsonPath('data.weight_for_age_status.key', 'normal_weight')
            ->assertJsonPath('data.height_for_age_status.key', 'normal_stature');
    }

    public function test_validation_rejects_impossible_measurements(): void
    {
        $this->seedNutritionPlatform();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);
        $fx = $this->inTenant($tenant, fn () => $this->makeMalePatientAt24Months());
        $patientId = $fx['patient']->id;

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment', ['patient_id' => $patientId, 'measured_on' => '2025-01-10'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['weight_grams', 'height_mm']);

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment', ['patient_id' => $patientId, 'measured_on' => '2025-01-10', 'weight_grams' => 499])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['weight_grams']);

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment', ['patient_id' => $patientId, 'measured_on' => '2025-01-10', 'height_mm' => 1401])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['height_mm']);

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment', ['patient_id' => $patientId, 'measured_on' => '2022-12-31', 'weight_grams' => 3000])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['measured_on']);

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment', ['patient_id' => $patientId, 'measured_on' => now()->addDays(3)->toDateString(), 'weight_grams' => 3000])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['measured_on']);

        $this->assertSame(0, $this->inTenant($tenant, fn () => NutritionalAssessment::count()));
    }

    public function test_another_tenant_can_neither_read_nor_target_the_assessment(): void
    {
        $this->seedNutritionPlatform();
        $tenantA = $this->makeTenant('A');
        $tenantB = $this->makeTenant('B');
        $this->seedTenant($tenantA);
        $this->seedTenant($tenantB);
        $tokenA = $this->administratorToken($tenantA);
        $tokenB = $this->administratorToken($tenantB);
        $fx = $this->inTenant($tenantA, fn () => $this->makeMalePatientAt24Months());

        $id = $this->tenantRequest($tokenA, $tenantA)
            ->postJson('/api/nutritional_assessment', [
                'patient_id' => $fx['patient']->id,
                'measured_on' => '2025-01-10',
                'weight_grams' => 9700,
            ])
            ->assertCreated()
            ->json('data.id');

        $this->tenantRequest($tokenB, $tenantB)
            ->getJson("/api/nutritional_assessment/{$id}")
            ->assertNotFound();

        $this->tenantRequest($tokenB, $tenantB)
            ->postJson('/api/nutritional_assessment/search', [])
            ->assertOk()
            ->assertJsonCount(0, 'data');

        // B cannot create an assessment for A's patient.
        $this->tenantRequest($tokenB, $tenantB)
            ->postJson('/api/nutritional_assessment', [
                'patient_id' => $fx['patient']->id,
                'measured_on' => '2025-01-10',
                'weight_grams' => 9700,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['patient_id']);

        $this->tenantRequest($tokenB, $tenantB)
            ->getJson('/api/nutritional_assessment/classify?'.http_build_query([
                'patient_id' => $fx['patient']->id, 'measured_on' => '2025-01-10', 'weight_grams' => 9700,
            ]))
            ->assertStatus(422);
    }

    public function test_without_permission_the_endpoints_are_forbidden(): void
    {
        $this->seedNutritionPlatform();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $user = $this->makeUser($tenant);
        $token = $user->createToken('none', [])->plainTextToken;
        $fx = $this->inTenant($tenant, fn () => $this->makeMalePatientAt24Months());

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment/search', [])
            ->assertForbidden();

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment', [
                'patient_id' => $fx['patient']->id, 'measured_on' => '2025-01-10', 'weight_grams' => 9700,
            ])
            ->assertForbidden();

        $this->tenantRequest($token, $tenant)
            ->getJson('/api/nutritional_assessment/classify?'.http_build_query([
                'patient_id' => $fx['patient']->id, 'measured_on' => '2025-01-10', 'weight_grams' => 9700,
            ]))
            ->assertForbidden();
    }

    public function test_classify_previews_the_statuses_without_persisting(): void
    {
        $this->seedNutritionPlatform();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);
        $fx = $this->inTenant($tenant, fn () => $this->makeMalePatientAt24Months());

        $this->tenantRequest($token, $tenant)
            ->getJson('/api/nutritional_assessment/classify?'.http_build_query([
                'patient_id' => $fx['patient']->id,
                'measured_on' => '2025-01-10',
                'weight_grams' => 9700,
                'height_mm' => 810,
            ]))
            ->assertOk()
            ->assertJsonPath('data.age_months', 24)
            ->assertJsonPath('data.age_label', '2 años')
            ->assertJsonPath('data.weight_for_height_status.key', 'mild_malnutrition')
            ->assertJsonPath('data.weight_for_height_status.name', 'Desnutrición leve')
            ->assertJsonPath('data.weight_for_age_status.key', 'moderate_malnutrition')
            ->assertJsonPath('data.height_for_age_status.key', 'short_stature');

        $this->assertSame(0, $this->inTenant($tenant, fn () => NutritionalAssessment::count()));
    }

    public function test_search_filters_by_patient(): void
    {
        $this->seedNutritionPlatform();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);
        $fx = $this->inTenant($tenant, fn () => $this->makeMalePatientAt24Months());
        $other = $this->inTenant($tenant, fn () => $this->makeMalePatientAt24Months());

        foreach ([$fx['patient']->id, $other['patient']->id] as $patientId) {
            $this->tenantRequest($token, $tenant)
                ->postJson('/api/nutritional_assessment', [
                    'patient_id' => $patientId, 'measured_on' => '2025-01-10', 'weight_grams' => 9700,
                ])
                ->assertCreated();
        }

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment/search', [
                'filters' => [['field' => 'patient_id', 'operator' => '=', 'value' => $fx['patient']->id]],
                'sort' => [['field' => 'measured_on', 'direction' => 'desc']],
            ])
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.patient_id', $fx['patient']->id);
    }

    public function test_list_returns_the_age_label_in_years_months_and_days(): void
    {
        $this->seedNutritionPlatform();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);
        $fx = $this->inTenant($tenant, fn () => $this->makeMalePatientAt24Months());

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment', [
                'patient_id' => $fx['patient']->id,
                'measured_on' => '2025-03-25',
                'weight_grams' => 9700,
            ])
            ->assertCreated();

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment/search', [
                'filters' => [['field' => 'patient_id', 'value' => $fx['patient']->id]],
            ])
            ->assertOk()
            ->assertJsonPath('data.0.age_label', '2 años 2 meses 15 días');
    }

    /**
     * QA 2026-10-25 C3: born at 32 weeks, 6.2 kg at 6 months 10 days. With the
     * chronological age it read "Desnutrición leve"; with the corrected age
     * (4 months 15 days) it is a normal weight, as the growth charts are read.
     */
    public function test_a_preterm_patient_under_two_years_is_classified_with_the_corrected_age(): void
    {
        $this->seedNutritionPlatform();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);
        $preterm = $this->inTenant($tenant, fn () => $this->makePatientVisit(
            0, ['gestational_age_weeks' => 32], ['sex_id' => Sex::FEMALE, 'birth_date' => '2024-09-08'],
        ));
        $term = $this->inTenant($tenant, fn () => $this->makePatientVisit(
            0, null, ['sex_id' => Sex::FEMALE, 'birth_date' => '2024-09-08'],
        ));
        $measure = ['measured_on' => '2025-03-18', 'weight_grams' => 6200];

        $this->tenantRequest($token, $tenant)
            ->getJson('/api/nutritional_assessment/classify?'.http_build_query(['patient_id' => $preterm['patient']->id, ...$measure]))
            ->assertOk()
            ->assertJsonPath('data.age_months', 6)
            ->assertJsonPath('data.age_label', '6 meses 10 días')
            ->assertJsonPath('data.corrected_age_months', 4)
            ->assertJsonPath('data.corrected_age_label', '4 meses 15 días')
            ->assertJsonPath('data.weight_for_age_status.key', 'normal_weight');

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/nutritional_assessment', ['patient_id' => $preterm['patient']->id, ...$measure])
            ->assertCreated()
            ->assertJsonPath('data.age_months', 6)
            ->assertJsonPath('data.prematurity_offset_days', 56)
            ->assertJsonPath('data.corrected_age_label', '4 meses 15 días')
            ->assertJsonPath('data.weight_for_age_status.key', 'normal_weight');

        $this->tenantRequest($token, $tenant)
            ->getJson('/api/nutritional_assessment/classify?'.http_build_query(['patient_id' => $term['patient']->id, ...$measure]))
            ->assertOk()
            ->assertJsonPath('data.corrected_age_months', null)
            ->assertJsonPath('data.corrected_age_label', null)
            ->assertJsonPath('data.weight_for_age_status.key', 'mild_malnutrition');
    }

    public function test_the_corrected_age_stops_at_two_years(): void
    {
        $this->seedNutritionPlatform();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);
        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(
            0, ['gestational_age_weeks' => 30], ['sex_id' => Sex::MALE, 'birth_date' => '2023-01-10'],
        ));

        $this->tenantRequest($token, $tenant)
            ->getJson('/api/nutritional_assessment/classify?'.http_build_query([
                'patient_id' => $fx['patient']->id, 'measured_on' => '2025-01-10', 'weight_grams' => 9700, 'height_mm' => 810,
            ]))
            ->assertOk()
            ->assertJsonPath('data.age_months', 24)
            ->assertJsonPath('data.corrected_age_months', null)
            ->assertJsonPath('data.weight_for_age_status.key', 'moderate_malnutrition');
    }
}
