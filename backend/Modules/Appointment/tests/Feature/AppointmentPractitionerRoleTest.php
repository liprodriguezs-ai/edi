<?php

declare(strict_types=1);

namespace Modules\Appointment\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Appointment\Tests\Support\WithAppointmentFixtures;
use Modules\PatientRecord\Models\BirthRecord;
use Modules\Tenant\Models\Tenant;
use QCH\Core\Models\Role;
use Tests\TestCase;

/**
 * QA 2026-10-25 D1 — the clinical role ("Profesional de salud") attends
 * patients without administering the organization: it starts care, applies
 * and closes the Prueba EDI and writes the clinical record, but never manages
 * users, billing or the center, and never deletes.
 */
final class AppointmentPractitionerRoleTest extends TestCase
{
    use RefreshDatabase;
    use WithAppointmentFixtures;

    private function practitionerToken(Tenant $tenant): string
    {
        $user = $this->inTenant($tenant, fn () => $this->makeUser($tenant));
        $user->assignRole(Role::SLUG_PRACTITIONER);

        return $user->createToken('practitioner', $user->getPermissionsViaRoles()->pluck('name')->toArray())->plainTextToken;
    }

    public function test_practitioner_starts_care_and_applies_the_screening(): void
    {
        ['tenant' => $tenant] = $this->bootTenant();
        $token = $this->practitionerToken($tenant);
        $fx = $this->inTenant($tenant, fn () => $this->makePatientAndPractitioner());
        $api = fn () => $this->tenantRequest($token, $tenant);

        $today = $this->inTenant($tenant, fn () => $this->makeAppointment($fx['patient'], $fx['practitioner'], $this->clinicTime(0, 23, 30)));
        $visitId = $api()->postJson("/api/appointment/{$today->id}/start")->assertOk()->json('data.visit_id');

        $screeningId = $api()->postJson('/api/screening', ['visit_id' => $visitId])->assertCreated()->json('data.id');
        $api()->getJson("/api/screening/{$screeningId}/items")->assertOk();

        $api()->postJson('/api/birth_record', ['patient_id' => $fx['patient']->id, 'gestational_age_weeks' => 38])->assertCreated();
        $api()->getJson('/api/follow_up')->assertOk();
        $api()->getJson('/api/reports/indicators/summary')->assertOk();
    }

    public function test_practitioner_cannot_administer_nor_delete(): void
    {
        ['tenant' => $tenant] = $this->bootTenant();
        $token = $this->practitionerToken($tenant);
        $fx = $this->inTenant($tenant, fn () => $this->makePatientAndPractitioner());
        $record = $this->inTenant($tenant, fn () => BirthRecord::factory()->create(['patient_id' => $fx['patient']->id]));
        $api = fn () => $this->tenantRequest($token, $tenant);

        $api()->getJson('/api/user')->assertForbidden();
        $api()->getJson('/api/reports/scheduled')->assertForbidden();
        $api()->deleteJson("/api/patient/{$fx['patient']->id}")->assertForbidden();
        $api()->deleteJson("/api/birth_record/{$record->id}")->assertForbidden();
        $api()->putJson("/api/health_center/{$fx['patient']->health_center_id}", ['name' => 'Otro'])->assertForbidden();
    }

    public function test_practitioner_menu_shows_the_clinic_but_not_the_administration(): void
    {
        ['tenant' => $tenant] = $this->bootTenant();
        $token = $this->practitionerToken($tenant);

        $names = collect($this->tenantRequest($token, $tenant)->getJson('/api/menu')->assertOk()->json('data'))
            ->flatMap(fn ($sys) => collect($sys['items'] ?? [])->flatMap(
                fn ($item) => ($item['type'] ?? null) === 'group' ? $item['modules'] : [$item]
            ))
            ->pluck('name')
            ->all();

        $this->assertContains('Agenda', $names);
        $this->assertContains('Pacientes', $names);
        $this->assertNotContains('Usuarios', $names);
        $this->assertNotContains('Centros de Salud', $names);
        $this->assertNotContains('Profesionales de Salud', $names);
    }

    public function test_administrator_can_hand_out_the_practitioner_role(): void
    {
        ['tenant' => $tenant, 'token' => $token] = $this->bootTenant();

        $response = $this->tenantRequest($token, $tenant)->postJson('/api/selects', ['role' => []])->assertOk();
        $roles = $response->json('data.role') ?? $response->json('role') ?? [];

        $this->assertContains(Role::SLUG_PRACTITIONER, array_column($roles, 'name'));
    }
}
