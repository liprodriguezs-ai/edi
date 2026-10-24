<?php

namespace Modules\PatientRecord\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\PatientRecord\Models\Caregiver;
use Modules\PatientRecord\Models\CaregiverRelationship;
use Modules\PatientRecord\Models\Patient;
use Modules\PatientRecord\Models\PatientCaregiver;

/**
 * @extends Factory<PatientCaregiver>
 */
class PatientCaregiverFactory extends Factory
{
    protected $model = PatientCaregiver::class;

    public function definition(): array
    {
        return [
            'patient_id' => fn () => Patient::factory()->create()->id,
            'caregiver_id' => fn () => Caregiver::factory()->create()->id,
            'caregiver_relationship_id' => fn () => CaregiverRelationship::factory()->create()->id,
            'is_primary' => false,
        ];
    }
}
