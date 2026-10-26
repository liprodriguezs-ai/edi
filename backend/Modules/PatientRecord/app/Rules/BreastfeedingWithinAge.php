<?php

namespace Modules\PatientRecord\Rules;

use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Modules\PatientRecord\Models\Patient;
use QCH\Core\Support\TenantTime;

/**
 * Months of breastfeeding cannot exceed the completed months of life of the
 * patient (a 6-month-old breastfed for 12 months is a capture error). Without
 * a known patient or birth date the rule stays silent.
 */
class BreastfeedingWithinAge implements ValidationRule
{
    public function __construct(private readonly ?Patient $patient) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_numeric($value) || $this->patient?->birth_date === null) {
            return;
        }

        $born = CarbonImmutable::parse($this->patient->birth_date)->startOfDay();
        $ageMonths = (int) $born->diffInMonths(CarbonImmutable::parse(TenantTime::today()));

        if ((int) $value > $ageMonths) {
            $fail("Los meses de lactancia no pueden superar la edad del paciente ({$ageMonths} ".($ageMonths === 1 ? 'mes' : 'meses').').');
        }
    }
}
