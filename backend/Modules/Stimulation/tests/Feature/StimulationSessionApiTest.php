<?php

declare(strict_types=1);

namespace Modules\Stimulation\Tests\Feature;

use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Clinic\Database\Factories\HealthCenterFactory;
use Modules\Clinic\Models\HealthCenter;
use Modules\Clinic\Models\PractitionerProfile;
use Modules\PatientRecord\Models\Patient;
use Modules\PatientRecord\Models\Visit;
use Modules\Stimulation\Models\BodyZone;
use Modules\Stimulation\Models\MassageMovement;
use Modules\Stimulation\Models\StimulationDynamic;
use Modules\Stimulation\Models\StimulationGroup;
use Modules\Stimulation\Models\StimulationSession;
use Modules\Stimulation\Models\StimulationSessionMovement;
use Modules\Tenant\Models\Tenant;
use QCH\Core\Support\TenantTime;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * REQ-SS-001 / REQ-SS-002 / REQ-SS-003 coverage.
 */
final class StimulationSessionApiTest extends TestCase
{
    use RefreshDatabase;
    use WithTenantSetup;

    /** Civil "today" of the test tenants (they keep the default zone), never the UTC day. */
    private function tenantToday(): string
    {
        return TenantTime::today(Tenant::DEFAULT_TIMEZONE);
    }

    protected function tearDown(): void
    {
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        parent::tearDown();
    }

    private function makePractitioner(): PractitionerProfile
    {
        $municipality = HealthCenterFactory::defaultMunicipality();
        $healthCenter = HealthCenter::factory()->create(['municipality_id' => $municipality->id]);

        return PractitionerProfile::factory()->create(['health_center_id' => $healthCenter->id]);
    }

    private function makePatient(): Patient
    {
        return Patient::factory()->create();
    }

    private function adminToken(Tenant $tenant): string
    {
        $user = $this->makeUser($tenant);

        return $user->createToken('test', ['*'])->plainTextToken;
    }

    // ── REQ-SS-001 ──────────────────────────────────────────────────────────

    public function test_create_minimal_individual_session(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->adminToken($tenant);

        [$patient, $practitioner] = $this->inTenant($tenant, fn () => [$this->makePatient(), $this->makePractitioner()]);

        $response = $this->tenantRequest($token, $tenant)
            ->postJson('/api/stimulation_session', [
                'patient_id' => $patient->id,
                'session_date' => $this->tenantToday(),
                'practitioner_id' => $practitioner->id,
            ])
            ->assertCreated();

        $response->assertJsonPath('data.patient_id', $patient->id);
        $response->assertJsonPath('data.integration_material', null);

        $tenant->run(function () use ($tenant): void {
            $this->assertSame($tenant->id, StimulationSession::first()->tenant_id);
        });
    }

    /**
     * The session list names the practitioner: it needs the practitioner's user,
     * which was not an allowed include and rendered "—".
     */
    public function test_the_list_can_name_the_practitioner(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->adminToken($tenant);

        [$patient, $practitioner] = $this->inTenant($tenant, fn () => [$this->makePatient(), $this->makePractitioner()]);

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/stimulation_session', [
                'patient_id' => $patient->id,
                'session_date' => $this->tenantToday(),
                'practitioner_id' => $practitioner->id,
            ])
            ->assertCreated();

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/stimulation_session/search', ['includes' => [['relation' => 'practitioner.user']]])
            ->assertOk()
            ->assertJsonPath('data.0.practitioner.user.id', $practitioner->user_id);
    }

    public function test_catalog_reference_from_another_tenant_is_rejected(): void
    {
        [$tenantA, $tokenA, $tenantB] = $this->twoTenants();
        [$patient, $practitioner] = $this->inTenant($tenantA, fn () => [$this->makePatient(), $this->makePractitioner()]);
        $otherDynamic = $this->inTenant($tenantB, fn () => StimulationDynamic::factory()->create());

        $this->tenantRequest($tokenA, $tenantA)
            ->postJson('/api/stimulation_session', [
                'patient_id' => $patient->id,
                'session_date' => $this->tenantToday(),
                'practitioner_id' => $practitioner->id,
                'integration_dynamic_id' => $otherDynamic->id,
            ])
            ->assertStatus(422);
    }

    public function test_future_session_date_rejected(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->adminToken($tenant);
        [$patient, $practitioner] = $this->inTenant($tenant, fn () => [$this->makePatient(), $this->makePractitioner()]);

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/stimulation_session', [
                'patient_id' => $patient->id,
                'session_date' => now()->addDay()->toDateString(),
                'practitioner_id' => $practitioner->id,
            ])
            ->assertStatus(422);
    }

    // ── REQ-SS-002 ──────────────────────────────────────────────────────────

    public function test_subjectless_and_double_subject_payloads_rejected(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->adminToken($tenant);
        [$patient, $practitioner] = $this->inTenant($tenant, fn () => [$this->makePatient(), $this->makePractitioner()]);
        $group = $this->inTenant($tenant, fn () => StimulationGroup::factory()->create());

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/stimulation_session', [
                'session_date' => $this->tenantToday(),
                'practitioner_id' => $practitioner->id,
            ])
            ->assertStatus(422);

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/stimulation_session', [
                'patient_id' => $patient->id,
                'stimulation_group_id' => $group->id,
                'session_date' => $this->tenantToday(),
                'practitioner_id' => $practitioner->id,
            ])
            ->assertStatus(422);
    }

    public function test_visit_coherence(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->adminToken($tenant);

        [$patient, $otherPatient, $practitioner, $healthCenter] = $this->inTenant($tenant, function () {
            $municipality = HealthCenterFactory::defaultMunicipality();
            $healthCenter = HealthCenter::factory()->create(['municipality_id' => $municipality->id]);
            $practitioner = PractitionerProfile::factory()->create(['health_center_id' => $healthCenter->id]);

            return [$this->makePatient(), $this->makePatient(), $practitioner, $healthCenter];
        });

        $otherPatientVisit = $this->inTenant($tenant, fn () => Visit::factory()->create([
            'patient_id' => $otherPatient->id,
            'health_center_id' => $healthCenter->id,
            'practitioner_id' => $practitioner->id,
        ]));

        // visit belongs to a different patient
        $this->tenantRequest($token, $tenant)
            ->postJson('/api/stimulation_session', [
                'patient_id' => $patient->id,
                'visit_id' => $otherPatientVisit->id,
                'session_date' => $this->tenantToday(),
                'practitioner_id' => $practitioner->id,
            ])
            ->assertStatus(422);

        $group = $this->inTenant($tenant, fn () => StimulationGroup::factory()->create());
        $patientVisit = $this->inTenant($tenant, fn () => Visit::factory()->create([
            'patient_id' => $patient->id,
            'health_center_id' => $healthCenter->id,
            'practitioner_id' => $practitioner->id,
        ]));

        // visit_id on a group session
        $this->tenantRequest($token, $tenant)
            ->postJson('/api/stimulation_session', [
                'stimulation_group_id' => $group->id,
                'visit_id' => $patientVisit->id,
                'session_date' => $this->tenantToday(),
                'practitioner_id' => $practitioner->id,
            ])
            ->assertStatus(422);
    }

    public function test_group_session_accepted(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->adminToken($tenant);
        $practitioner = $this->inTenant($tenant, fn () => $this->makePractitioner());
        $group = $this->inTenant($tenant, fn () => StimulationGroup::factory()->create());

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/stimulation_session', [
                'stimulation_group_id' => $group->id,
                'session_date' => $this->tenantToday(),
                'practitioner_id' => $practitioner->id,
            ])
            ->assertCreated();
    }

    // ── REQ-SS-003 ──────────────────────────────────────────────────────────

    public function test_sync_lifecycle(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->adminToken($tenant);
        [$patient, $practitioner] = $this->inTenant($tenant, fn () => [$this->makePatient(), $this->makePractitioner()]);

        [$zoneA, $zoneB, $zoneC] = [BodyZone::find(BodyZone::NECK), BodyZone::find(BodyZone::HAND), BodyZone::find(BodyZone::BACK)];
        [$movementA, $movementB, $movementC] = $this->inTenant($tenant, fn () => [
            MassageMovement::factory()->create(),
            MassageMovement::factory()->create(),
            MassageMovement::factory()->create(),
        ]);

        $create = $this->tenantRequest($token, $tenant)
            ->postJson('/api/stimulation_session', [
                'patient_id' => $patient->id,
                'session_date' => $this->tenantToday(),
                'practitioner_id' => $practitioner->id,
                'movements' => [
                    ['body_zone_id' => $zoneA->id, 'massage_movement_id' => $movementA->id],
                    ['body_zone_id' => $zoneB->id, 'massage_movement_id' => $movementB->id],
                    ['body_zone_id' => $zoneC->id, 'massage_movement_id' => $movementC->id],
                ],
                'relaxation_zones' => [
                    ['body_zone_id' => $zoneA->id],
                    ['body_zone_id' => $zoneB->id],
                ],
            ])
            ->assertCreated();

        $sessionId = $create->json('data.id');

        // update: remove pair A, add a new pair with zoneC + movementA
        $this->tenantRequest($token, $tenant)
            ->putJson('/api/stimulation_session/'.$sessionId, [
                'movements' => [
                    ['body_zone_id' => $zoneB->id, 'massage_movement_id' => $movementB->id],
                    ['body_zone_id' => $zoneC->id, 'massage_movement_id' => $movementC->id],
                    ['body_zone_id' => $zoneC->id, 'massage_movement_id' => $movementA->id],
                ],
            ])
            ->assertOk();

        $tenant->run(function () use ($sessionId, $zoneA, $movementA, $zoneB, $movementB, $zoneC, $movementC): void {
            $removed = StimulationSessionMovement::withTrashed()
                ->where('session_id', $sessionId)
                ->where('body_zone_id', $zoneA->id)
                ->where('massage_movement_id', $movementA->id)
                ->first();
            $this->assertNotNull($removed);
            $this->assertTrue($removed->trashed());

            $this->assertTrue(
                StimulationSessionMovement::where('session_id', $sessionId)
                    ->where('body_zone_id', $zoneC->id)->where('massage_movement_id', $movementA->id)->exists()
            );
            $this->assertTrue(
                StimulationSessionMovement::where('session_id', $sessionId)
                    ->where('body_zone_id', $zoneB->id)->where('massage_movement_id', $movementB->id)->exists()
            );
            $this->assertTrue(
                StimulationSessionMovement::where('session_id', $sessionId)
                    ->where('body_zone_id', $zoneC->id)->where('massage_movement_id', $movementC->id)->exists()
            );
        });

        // re-add the removed pair -> restores instead of duplicating
        $this->tenantRequest($token, $tenant)
            ->putJson('/api/stimulation_session/'.$sessionId, [
                'movements' => [
                    ['body_zone_id' => $zoneA->id, 'massage_movement_id' => $movementA->id],
                    ['body_zone_id' => $zoneB->id, 'massage_movement_id' => $movementB->id],
                    ['body_zone_id' => $zoneC->id, 'massage_movement_id' => $movementC->id],
                ],
            ])
            ->assertOk();

        $tenant->run(function () use ($sessionId, $zoneA, $movementA): void {
            $this->assertSame(
                1,
                StimulationSessionMovement::withTrashed()
                    ->where('session_id', $sessionId)
                    ->where('body_zone_id', $zoneA->id)
                    ->where('massage_movement_id', $movementA->id)
                    ->count()
            );
            $this->assertTrue(
                StimulationSessionMovement::where('session_id', $sessionId)
                    ->where('body_zone_id', $zoneA->id)->where('massage_movement_id', $movementA->id)->exists()
            );
        });
    }

    public function test_duplicate_pair_in_payload_rejected(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $token = $this->adminToken($tenant);
        [$patient, $practitioner] = $this->inTenant($tenant, fn () => [$this->makePatient(), $this->makePractitioner()]);
        $zone = BodyZone::find(BodyZone::NECK);
        $movement = $this->inTenant($tenant, fn () => MassageMovement::factory()->create());

        $this->tenantRequest($token, $tenant)
            ->postJson('/api/stimulation_session', [
                'patient_id' => $patient->id,
                'session_date' => $this->tenantToday(),
                'practitioner_id' => $practitioner->id,
                'movements' => [
                    ['body_zone_id' => $zone->id, 'massage_movement_id' => $movement->id],
                    ['body_zone_id' => $zone->id, 'massage_movement_id' => $movement->id],
                ],
            ])
            ->assertStatus(422);
    }

    public function test_cross_tenant_massage_movement_rejected(): void
    {
        [$tenantA, $tokenA, $tenantB] = $this->twoTenants();
        [$patient, $practitioner] = $this->inTenant($tenantA, fn () => [$this->makePatient(), $this->makePractitioner()]);
        $otherMovement = $this->inTenant($tenantB, fn () => MassageMovement::factory()->create());

        $this->tenantRequest($tokenA, $tenantA)
            ->postJson('/api/stimulation_session', [
                'patient_id' => $patient->id,
                'session_date' => $this->tenantToday(),
                'practitioner_id' => $practitioner->id,
                'movements' => [
                    ['body_zone_id' => BodyZone::NECK, 'massage_movement_id' => $otherMovement->id],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['movements.0.massage_movement_id'])
            ->assertJsonMissingValidationErrors(['movements.0.body_zone_id']);
    }

    public function test_db_check_backstop_rejects_row_without_subject(): void
    {
        $tenant = $this->makeTenant();
        $this->seedTenant($tenant);
        $practitioner = $this->inTenant($tenant, fn () => $this->makePractitioner());

        $this->expectException(QueryException::class);

        $tenant->run(function () use ($tenant, $practitioner): void {
            DB::table('stimulation_session')->insert([
                'id' => (string) Str::uuid7(),
                'tenant_id' => $tenant->id,
                'patient_id' => null,
                'stimulation_group_id' => null,
                'session_date' => $this->tenantToday(),
                'practitioner_id' => $practitioner->id,
                'created_at' => now(),
            ]);
        });
    }
}
