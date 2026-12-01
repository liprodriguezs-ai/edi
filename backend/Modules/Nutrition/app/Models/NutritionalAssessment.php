<?php

namespace Modules\Nutrition\Models;

use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Nutrition\Services\NutritionalAssessmentService;
use Modules\PatientRecord\Models\Patient;
use Modules\PatientRecord\Support\AgeLabel;
use Modules\Screening\Models\Screening;
use QCH\Core\Models\BaseModel;
use QCH\Core\Models\GlobalObserver;
use Stancl\Tenancy\Database\Concerns\BelongsToTenant;

/**
 * One somatometry measurement of a patient with its WHO nutritional status
 * (S5). The statuses and age_months are NEVER client-writable: $fillable is
 * only `notes`; everything else is written via forceFill by
 * NutritionalAssessmentService.
 */
#[ObservedBy([GlobalObserver::class])]
class NutritionalAssessment extends BaseModel
{
    use BelongsToTenant;

    protected $table = 'nutritional_assessment';

    protected $fillable = [
        'notes',
    ];

    /** @var list<string> */
    protected $appends = ['age_label', 'corrected_age_label'];

    protected function casts(): array
    {
        return [
            'measured_on' => 'date:Y-m-d',
            'age_months' => 'integer',
            'prematurity_offset_days' => 'integer',
            'weight_grams' => 'integer',
            'height_mm' => 'integer',
        ];
    }

    /**
     * Age at the measurement in years, months and days, ready to render. The
     * controller always eager-loads `patient`, so lists stay N+1 free.
     */
    protected function ageLabel(): Attribute
    {
        return Attribute::get(function (): ?string {
            $birthDate = $this->patient?->birth_date;

            return $birthDate === null || $this->measured_on === null
                ? null
                : AgeLabel::between($birthDate->toDateString(), $this->measured_on->toDateString());
        });
    }

    /**
     * Corrected age at the measurement when the statuses were classified with
     * it (born before 37 weeks, under 2 years -- QA 2026-10-25 C3); null otherwise.
     */
    protected function correctedAgeLabel(): Attribute
    {
        return Attribute::get(function (): ?string {
            $birthDate = $this->patient?->birth_date;

            if ($birthDate === null || $this->measured_on === null || $this->prematurity_offset_days === null) {
                return null;
            }

            return AgeLabel::between(
                NutritionalAssessmentService::correctedBirthDate($birthDate->toDateString(), $this->prematurity_offset_days),
                $this->measured_on->toDateString(),
            );
        });
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class, 'patient_id');
    }

    public function screening(): BelongsTo
    {
        return $this->belongsTo(Screening::class, 'screening_id');
    }

    public function weight_for_height_status(): BelongsTo
    {
        return $this->belongsTo(NutritionalStatus::class, 'weight_for_height_status_id');
    }

    public function weight_for_age_status(): BelongsTo
    {
        return $this->belongsTo(NutritionalStatus::class, 'weight_for_age_status_id');
    }

    public function height_for_age_status(): BelongsTo
    {
        return $this->belongsTo(NutritionalStatus::class, 'height_for_age_status_id');
    }
}
