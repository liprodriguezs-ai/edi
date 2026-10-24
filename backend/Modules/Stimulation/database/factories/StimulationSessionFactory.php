<?php

namespace Modules\Stimulation\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\Clinic\Models\PractitionerProfile;
use Modules\PatientRecord\Models\Patient;
use Modules\Stimulation\Models\StimulationSession;

/**
 * @extends Factory<StimulationSession>
 */
class StimulationSessionFactory extends Factory
{
    protected $model = StimulationSession::class;

    public function definition(): array
    {
        return [
            'patient_id' => fn () => Patient::factory()->create()->id,
            'stimulation_group_id' => null,
            'visit_id' => null,
            'session_date' => $this->faker->dateTimeBetween('-1 month', 'now')->format('Y-m-d'),
            'practitioner_id' => fn () => PractitionerProfile::factory()->create()->id,
        ];
    }

    /**
     * Builds a patient with a default health center matching the project
     * fixture convention (see HealthCenterFactory::defaultMunicipality).
     */
    public function withDefaultPatient(): static
    {
        return $this->state(fn (): array => [
            'patient_id' => fn () => Patient::factory()->create()->id,
        ]);
    }
}
