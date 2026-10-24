<?php

namespace Modules\PatientRecord\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\PatientRecord\Models\Caregiver;
use Modules\PatientRecord\Models\EducationLevel;
use Modules\PatientRecord\Models\Occupation;
use Modules\PatientRecord\Models\PopulationType;

/**
 * @extends Factory<Caregiver>
 */
class CaregiverFactory extends Factory
{
    protected $model = Caregiver::class;

    public function definition(): array
    {
        return [
            'first_name' => $this->faker->firstName(),
            'last_name_paternal' => $this->faker->lastName(),
            'last_name_maternal' => $this->faker->lastName(),
            'birth_date' => $this->faker->dateTimeBetween('-60 years', '-16 years')->format('Y-m-d'),
            'education_level_id' => $this->faker->randomElement([
                EducationLevel::PRIMARY, EducationLevel::SECONDARY, EducationLevel::HIGH_SCHOOL,
            ]),
            'occupation_id' => $this->faker->randomElement([
                Occupation::HOME, Occupation::EMPLOYEE, Occupation::MERCHANT,
            ]),
            'population_type_id' => $this->faker->randomElement([
                PopulationType::URBAN, PopulationType::RURAL, PopulationType::INDIGENOUS,
            ]),
            'phone' => $this->faker->numerify('##########'),
            'email' => $this->faker->optional()->safeEmail(),
            'has_social_program' => false,
        ];
    }
}
