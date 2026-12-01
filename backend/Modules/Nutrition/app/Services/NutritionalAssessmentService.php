<?php

namespace Modules\Nutrition\Services;

use DateTimeImmutable;
use Illuminate\Validation\ValidationException;
use Modules\Nutrition\Models\NutritionalAssessment;
use Modules\Nutrition\Models\NutritionalStatus;
use Modules\PatientRecord\Models\BirthRecord;
use Modules\PatientRecord\Models\Patient;
use Modules\PatientRecord\Models\Sex;
use Modules\PatientRecord\Models\Visit;
use Modules\PatientRecord\Support\AgeLabel;
use Modules\Screening\Models\Screening;
use Modules\Screening\Services\Scoring\AgeResolver;
use Modules\Screening\Support\PerinatalPlausibilityFilter;
use Stancl\Tenancy\Database\TenantScope;

/**
 * S5 -- business rules of nutritional_assessment. The age and the three
 * statuses are derived here from the patient's birth date and sex and the
 * measures; nothing status-like is ever taken from the client.
 *
 * A patient born before 37 weeks and under 2 years is classified with the
 * CORRECTED age (QA 2026-10-25 C3: pediatric growth charts are read with the
 * corrected age until 24 months). The rule is the Prueba EDI's own
 * {@see AgeResolver}, so the test and the nutritional status of the same visit
 * never use two different ages.
 */
class NutritionalAssessmentService
{
    private const SEX_KEYS = [
        Sex::MALE => 'male',
        Sex::FEMALE => 'female',
    ];

    public function __construct(
        private readonly NutritionalStatusClassifier $classifier,
        private readonly AgeResolver $ageResolver = new AgeResolver,
    ) {}

    /**
     * Server-computed classification without persisting anything.
     *
     * @return array{age_months: int, age_label: string, corrected_age_months: ?int, corrected_age_label: ?string, weight_for_height_status: ?NutritionalStatus, weight_for_age_status: ?NutritionalStatus, height_for_age_status: ?NutritionalStatus}
     */
    public function preview(Patient $patient, string $measuredOn, ?int $weightGrams, ?int $heightMm): array
    {
        $this->assertMeasuredAfterBirth($patient, $measuredOn);
        $evaluation = $this->evaluate($patient, $measuredOn, $weightGrams, $heightMm);
        $keys = $evaluation['statuses'];
        $offsetDays = $evaluation['prematurity_offset_days'];

        $statuses = NutritionalStatus::query()
            ->whereIn('id', array_filter(array_map(NutritionalStatus::idForKey(...), $keys)))
            ->get(['id', 'key', 'name'])
            ->keyBy('key');

        return [
            'age_months' => $evaluation['age_months'],
            'age_label' => AgeLabel::between($patient->birth_date->toDateString(), $measuredOn),
            'corrected_age_months' => $evaluation['corrected_age_months'],
            'corrected_age_label' => $offsetDays === null
                ? null
                : AgeLabel::between(self::correctedBirthDate($patient->birth_date->toDateString(), $offsetDays), $measuredOn),
            'weight_for_height_status' => $keys['weight_for_height'] === null ? null : $statuses->get($keys['weight_for_height']),
            'weight_for_age_status' => $keys['weight_for_age'] === null ? null : $statuses->get($keys['weight_for_age']),
            'height_for_age_status' => $keys['height_for_age'] === null ? null : $statuses->get($keys['height_for_age']),
        ];
    }

    /**
     * Writes the measures plus the derived age/statuses onto $assessment
     * (not saved). Throws a 422 when the measurement predates the birth or
     * carries no measure at all.
     */
    public function fill(NutritionalAssessment $assessment, Patient $patient, string $measuredOn, ?int $weightGrams, ?int $heightMm): void
    {
        if ($weightGrams === null && $heightMm === null) {
            throw ValidationException::withMessages([
                'weight_grams' => 'Captura al menos el peso o la talla.',
            ]);
        }

        $this->assertMeasuredAfterBirth($patient, $measuredOn);
        $this->apply($assessment, $patient, $measuredOn, $weightGrams, $heightMm);
    }

    /**
     * Keeps the assessment linked to a screening (Prueba EDI) in sync with its
     * somatometry. Runs from the Screening observer, so it filters by the
     * screening's tenant explicitly instead of trusting the ambient scope.
     */
    public function syncFromScreening(Screening $screening): void
    {
        $existing = NutritionalAssessment::withoutGlobalScope(TenantScope::class)
            ->where('tenant_id', $screening->tenant_id)
            ->where('screening_id', $screening->id)
            ->first();

        if ($screening->weight_grams === null && $screening->height_mm === null) {
            $existing?->delete();

            return;
        }

        $patient = Patient::withoutGlobalScope(TenantScope::class)
            ->where('tenant_id', $screening->tenant_id)
            ->find($screening->patient_id);

        $visitDate = Visit::withoutGlobalScope(TenantScope::class)
            ->where('tenant_id', $screening->tenant_id)
            ->whereKey($screening->visit_id)
            ->value('visit_date');

        if ($patient === null || $visitDate === null) {
            return;
        }

        $assessment = $existing ?? new NutritionalAssessment;
        $assessment->forceFill([
            'tenant_id' => $screening->tenant_id,
            'screening_id' => $screening->id,
        ]);
        $this->apply($assessment, $patient, substr((string) $visitDate, 0, 10), $screening->weight_grams, $screening->height_mm);
        $assessment->save();
    }

    public function deleteForScreening(Screening $screening): void
    {
        NutritionalAssessment::withoutGlobalScope(TenantScope::class)
            ->where('tenant_id', $screening->tenant_id)
            ->where('screening_id', $screening->id)
            ->get()
            ->each->delete();
    }

    private function apply(NutritionalAssessment $assessment, Patient $patient, string $measuredOn, ?int $weightGrams, ?int $heightMm): void
    {
        $evaluation = $this->evaluate($patient, $measuredOn, $weightGrams, $heightMm);
        $keys = $evaluation['statuses'];

        $assessment->forceFill([
            'patient_id' => $patient->id,
            'measured_on' => $measuredOn,
            'age_months' => $evaluation['age_months'],
            'prematurity_offset_days' => $evaluation['prematurity_offset_days'],
            'weight_grams' => $weightGrams,
            'height_mm' => $heightMm,
            'weight_for_height_status_id' => NutritionalStatus::idForKey($keys['weight_for_height']),
            'weight_for_age_status_id' => NutritionalStatus::idForKey($keys['weight_for_age']),
            'height_for_age_status_id' => NutritionalStatus::idForKey($keys['height_for_age']),
        ]);
    }

    /**
     * @return array{
     *     age_months: int,
     *     corrected_age_months: ?int,
     *     prematurity_offset_days: ?int,
     *     statuses: array{weight_for_height: ?string, weight_for_age: ?string, height_for_age: ?string},
     * }
     */
    private function evaluate(Patient $patient, string $measuredOn, ?int $weightGrams, ?int $heightMm): array
    {
        $birthDate = $patient->birth_date->toDateString();
        $ages = $this->ageResolver->resolveAges(
            new DateTimeImmutable($birthDate),
            new DateTimeImmutable($measuredOn),
            AgeResolver::MODE_CALENDAR,
            $this->gestationalAgeWeeks($patient),
        );

        $ageMonths = max(0, $ages['chronological_age_months']);
        $correctedAgeMonths = $ages['corrected_age_months'];
        $offsetDays = $ages['corrected_age_days'] === null
            ? null
            : $ages['chronological_age_days'] - $ages['corrected_age_days'];

        $sexKey = self::SEX_KEYS[$patient->sex_id] ?? '';

        return [
            'age_months' => $ageMonths,
            'corrected_age_months' => $correctedAgeMonths,
            'prematurity_offset_days' => $offsetDays,
            'statuses' => $this->classifier->classify($sexKey, $correctedAgeMonths ?? $ageMonths, $weightGrams, $heightMm),
        ];
    }

    /** Birth date moved forward by the prematurity offset, as `Y-m-d`. */
    public static function correctedBirthDate(string $birthDate, int $offsetDays): string
    {
        return (new DateTimeImmutable($birthDate))->modify("+{$offsetDays} days")->format('Y-m-d');
    }

    /**
     * Gestational weeks from the birth record, filtered like the Prueba EDI
     * does (an implausible value is ignored, never coerced). Queried with an
     * explicit tenant because the screening observer runs without ambient scope.
     */
    private function gestationalAgeWeeks(Patient $patient): ?int
    {
        $weeks = BirthRecord::withoutGlobalScope(TenantScope::class)
            ->where('tenant_id', $patient->tenant_id)
            ->where('patient_id', $patient->id)
            ->value('gestational_age_weeks');

        return PerinatalPlausibilityFilter::gestationalAgeWeeks($weeks === null ? null : (int) $weeks);
    }

    private function assertMeasuredAfterBirth(Patient $patient, string $measuredOn): void
    {
        if ($measuredOn < $patient->birth_date->toDateString()) {
            throw ValidationException::withMessages([
                'measured_on' => 'La fecha de medición no puede ser anterior a la fecha de nacimiento.',
            ]);
        }
    }
}
