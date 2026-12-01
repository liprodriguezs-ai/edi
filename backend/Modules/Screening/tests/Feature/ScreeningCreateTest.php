<?php

declare(strict_types=1);

namespace Modules\Screening\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Screening\Models\Screening;
use Modules\Screening\Tests\Support\WithScreeningFixtures;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * REQ-SCR-002/007/008 — draft creation resolves everything server-side.
 */
final class ScreeningCreateTest extends TestCase
{
    use RefreshDatabase;
    use WithScreeningFixtures;
    use WithTenantSetup;

    protected function tearDown(): void
    {
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        parent::tearDown();
    }

    public function test_draft_created_with_server_resolved_group_and_ages(): void
    {
        $this->seedPlatformRegistry();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);

        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(600));

        $response = $this->tenantRequest($token, $tenant)
            ->postJson('/api/screening', ['visit_id' => $fx['visit']->id])
            ->assertCreated();

        $response->assertJsonPath('data.chronological_age_days', 600);
        $this->assertNotNull($response->json('data.age_group_id'));
        $this->assertNotNull($response->json('data.applied_age_group_id'));
        $this->assertSame($response->json('data.age_group_id'), $response->json('data.applied_age_group_id'));
        $this->assertNotEmpty($response->json('item_bank.areas'));

        $this->inTenant($tenant, function () use ($fx) {
            $this->assertSame(1, Screening::where('visit_id', $fx['visit']->id)->count());
        });
    }

    public function test_premature_substitution_is_stored_not_client_chosen(): void
    {
        $this->seedPlatformRegistry();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);

        // G3 [90-119]; gestational_age_weeks=32 (<34, <37 gate) corrects to
        // 100 - (40-32)*7 = 44 days -> G1 [30-59] official group.
        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(100, ['gestational_age_weeks' => 32]));

        $response = $this->tenantRequest($token, $tenant)
            ->postJson('/api/screening', ['visit_id' => $fx['visit']->id])
            ->assertCreated();

        $response->assertJsonPath('data.chronological_age_days', 100);
        $response->assertJsonPath('data.corrected_age_days', 44);
        $this->assertNotSame($response->json('data.age_group_id'), $response->json('data.applied_age_group_id'));
    }

    public function test_a_premature_baby_under_one_month_corrected_age_is_not_applicable_yet(): void
    {
        $this->seedPlatformRegistry();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);

        // 45 days at 34 weeks: corrected age 3 days. Officially the Prueba 1 is
        // for "un mes de edad -corregida-", so it waits instead of using G1 by
        // chronological age.
        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(45, ['gestational_age_weeks' => 34]));

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/screening', ['visit_id' => $fx['visit']->id])
            ->assertStatus(422)
            ->assertJsonPath('code', 'SCREENING_NOT_APPLICABLE')
            ->assertJsonPath('message', 'La edad corregida por prematurez es de 3 días. Aplica la Prueba EDI cuando su edad corregida cumpla 1 mes.');
    }

    /**
     * QA 2026-10-25 C1: the groups are in completed months. 4 years 11 months
     * and a half is 59 months (Grupo 14 "49 a 59 meses") even though it is
     * more than 59 x 30 days, and 5 years 11 months and a half is still in
     * the instrument (Grupo 15 "60 a 71 meses").
     *
     * @return array<string, array{0: int, 1: int, 2: string}>
     */
    public static function monthBoundaryAges(): array
    {
        return [
            'four years eleven months and a half' => [4, 11, 'G14'],
            'five years exactly' => [5, 0, 'G15'],
            'five years eleven months and a half' => [5, 11, 'G15'],
        ];
    }

    #[DataProvider('monthBoundaryAges')]
    public function test_the_group_follows_completed_calendar_months(int $years, int $months, string $expectedGroup): void
    {
        $this->seedPlatformRegistry();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);

        $birthDate = now()->subYears($years)->subMonths($months)->subDays($months === 0 ? 0 : 14)->format('Y-m-d');
        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(0, null, ['birth_date' => $birthDate]));

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/screening', ['visit_id' => $fx['visit']->id])
            ->assertCreated()
            ->assertJsonPath('data.applied_age_group.code', $expectedGroup);
    }

    public function test_six_years_is_not_applicable_and_says_so_in_years(): void
    {
        $this->seedPlatformRegistry();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);

        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(0, null, ['birth_date' => now()->subYears(6)->format('Y-m-d')]));

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/screening', ['visit_id' => $fx['visit']->id])
            ->assertStatus(422)
            ->assertJsonPath('code', 'SCREENING_NOT_APPLICABLE')
            ->assertJsonPath('message', 'La prueba EDI aplica de 1 mes a 5 años 11 meses de edad. La edad calculada es de 6 años; revisa la fecha de nacimiento y la fecha de la visita.');
    }

    public function test_a_term_baby_of_forty_five_days_still_gets_group_one(): void
    {
        $this->seedPlatformRegistry();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);

        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(45, ['gestational_age_weeks' => 39]));

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/screening', ['visit_id' => $fx['visit']->id])
            ->assertCreated()
            ->assertJsonPath('data.applied_age_group.code', 'G1');
    }

    public function test_out_of_range_patient_persists_nothing(): void
    {
        $this->seedPlatformRegistry();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);

        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(2200));

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/screening', ['visit_id' => $fx['visit']->id])
            ->assertStatus(422)
            ->assertJsonPath('code', 'SCREENING_NOT_APPLICABLE');

        $this->inTenant($tenant, function () {
            $this->assertSame(0, Screening::count());
        });
    }

    public function test_second_create_on_same_visit_is_rejected(): void
    {
        $this->seedPlatformRegistry();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);

        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(600));

        $this->tenantRequest($token, $tenant)->postJson('/api/screening', ['visit_id' => $fx['visit']->id])->assertCreated();

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/screening', ['visit_id' => $fx['visit']->id])
            ->assertStatus(422)
            ->assertJsonPath('code', 'VISIT_ALREADY_SCREENED');
    }

    /**
     * The capture shows the answer the system derived for a locked risk factor
     * (32 weeks → "Sí"; 1650 g → "No"), not only a lock.
     */
    public function test_item_bank_carries_the_derived_answer_of_locked_risk_factors(): void
    {
        $this->seedPlatformRegistry();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);

        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(193, [
            'gestational_age_weeks' => 32,
            'birth_weight_grams' => 1650,
            'mother_age_at_birth_years' => 17,
        ]));

        $response = $this->tenantRequest($token, $tenant)
            ->postJson('/api/screening', ['visit_id' => $fx['visit']->id])
            ->assertCreated();

        $presentByKey = collect($response->json('item_bank.risk_factors'))
            ->where('locked', true)
            ->mapWithKeys(fn (array $factor): array => [$factor['locked_reason']['auto_derivation_key'] => $factor['locked_reason']['is_present']])
            ->all();

        $this->assertSame([
            'gestational_age_lt_34_weeks' => true,
            'birth_weight_lte_1500_g' => false,
            'mother_age_lt_16_years' => false,
        ], $presentByKey);
    }

    /**
     * QA 2026-10-25 C4: the manual risk factors carry the related perinatal
     * datum as a hint; they stay unanswered.
     */
    public function test_item_bank_shows_the_record_datum_beside_the_manual_risk_factors(): void
    {
        $this->seedPlatformRegistry();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);

        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(193, [
            'prenatal_visit_count' => 1,
            'had_pregnancy_complication' => false,
            'had_delivery_complication' => null,
            'nicu_days' => 5,
        ]));

        $factors = collect($this->tenantRequest($token, $tenant)
            ->postJson('/api/screening', ['visit_id' => $fx['visit']->id])
            ->assertCreated()
            ->json('item_bank.risk_factors'))->keyBy('code');

        $this->assertSame(['source_field' => 'prenatal_visit_count', 'value' => 1], $factors['FRB1']['record_hint']);
        $this->assertSame(['source_field' => 'had_pregnancy_complication', 'value' => false], $factors['FRB2']['record_hint']);
        $this->assertNull($factors['FRB5']['record_hint']);
        $this->assertSame(['source_field' => 'nicu_days', 'value' => 5], $factors['FRB6']['record_hint']);
        $this->assertFalse($factors['FRB1']['locked']);
    }

    public function test_item_bank_flags_head_circumference_locked_when_known(): void
    {
        $this->seedPlatformRegistry();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);

        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(600));

        $response = $this->tenantRequest($token, $tenant)
            ->postJson('/api/screening', ['visit_id' => $fx['visit']->id, 'head_circumference_mm' => 460])
            ->assertCreated();

        $enArea = collect($response->json('item_bank.areas'))->firstWhere('code', 'EN');
        $this->assertNotNull($enArea);
        $lockedItems = collect($enArea['items'])->where('locked', true);
        $this->assertGreaterThanOrEqual(1, $lockedItems->count());
        $this->assertSame('head_circumference', $lockedItems->first()['locked_reason']['auto_derivation_key']);

        // Options never carry a color.
        foreach ($enArea['items'] as $item) {
            foreach ($item['options'] as $option) {
                $this->assertArrayNotHasKey('result_color_id', $option);
                $this->assertArrayNotHasKey('color', $option);
            }
        }
    }

    public function test_implausible_somatometry_capture_is_rejected_at_the_door(): void
    {
        $this->seedPlatformRegistry();
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->administratorToken($tenant);

        $fx = $this->inTenant($tenant, fn () => $this->makePatientVisit(600));

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/screening', ['visit_id' => $fx['visit']->id, 'weight_grams' => 100])
            ->assertStatus(422);

        $this->inTenant($tenant, function () {
            $this->assertSame(0, Screening::count());
        });
    }
}
