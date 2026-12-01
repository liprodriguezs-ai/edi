<?php

declare(strict_types=1);

namespace Modules\Appointment\Services;

use Carbon\CarbonImmutable;
use DateTimeInterface;
use Modules\Appointment\Models\AppointmentType;
use Modules\Appointment\Models\WellPatientInterval;
use Modules\FollowUp\Models\FollowUp;
use Modules\FollowUp\Models\FollowUpStatus;
use Modules\FollowUp\Models\FollowUpType;
use Modules\PatientRecord\Models\Patient;
use Modules\PatientRecord\Models\Visit;
use QCH\Core\Support\TenantTime;

/**
 * Next-appointment proposal (odd/tasks/edi-agenda.md S7). It reads the
 * follow-ups the server already derived from the screening color, so the
 * suggestion can never disagree with the clinical conduct:
 *   amarillo -> open reassessment: its due date, as a screening appointment;
 *   rojo     -> open referral: no routine re-screen, point to the referral;
 *   verde / no screening -> well-patient interval by age (data table).
 * It only proposes; staff confirms with one click.
 */
final class AppointmentSuggestionService
{
    private const OPEN_STATUSES = [FollowUpStatus::PENDING, FollowUpStatus::OVERDUE, FollowUpStatus::IN_PROGRESS];

    /**
     * @return array{suggested_date: ?string, appointment_type_id: string, reason_key: string, reason: string, follow_up_id: ?string}
     */
    public function suggestFor(Patient $patient): array
    {
        $openFollowUps = FollowUp::query()
            ->where('patient_id', $patient->id)
            ->whereIn('follow_up_status_id', self::OPEN_STATUSES)
            ->orderBy('due_date')
            ->get();

        $reassessment = $openFollowUps->firstWhere('follow_up_type_id', FollowUpType::REASSESS_3_MONTHS);
        if ($reassessment !== null) {
            return $this->suggestion(
                $this->notBeforeTomorrow($this->civil($reassessment->due_date)),
                AppointmentType::SCREENING,
                'reassessment',
                'Resultado amarillo: el EDI se vuelve a aplicar dentro de los 3 meses siguientes, junto con estimulación temprana.',
                $reassessment->id,
            );
        }

        $referral = $openFollowUps->firstWhere('follow_up_type_id', FollowUpType::SPECIALIST_REFERRAL);
        if ($referral !== null) {
            return $this->suggestion(
                null,
                AppointmentType::CHECK_UP,
                'referral',
                'Resultado rojo: el paciente tiene una referencia a especialista pendiente; no se agenda una revaloración de rutina.',
                $referral->id,
            );
        }

        return $this->wellPatientSuggestion($patient);
    }

    /**
     * @return array{suggested_date: ?string, appointment_type_id: string, reason_key: string, reason: string, follow_up_id: ?string}
     */
    private function wellPatientSuggestion(Patient $patient): array
    {
        $today = $this->civil(TenantTime::today());
        $lastVisitDate = Visit::query()->where('patient_id', $patient->id)->max('visit_date');
        $base = $lastVisitDate !== null ? $this->civil($lastVisitDate) : $today;

        $age = $this->civil($patient->birth_date)->diff($base);
        $ageMonths = $age->invert === 1 ? 0 : $age->y * 12 + $age->m;

        $interval = WellPatientInterval::query()
            ->where('min_age_months', '<=', $ageMonths)
            ->where(fn ($query) => $query->whereNull('max_age_months')->orWhere('max_age_months', '>=', $ageMonths))
            ->orderBy('min_age_months')
            ->first();

        $intervalMonths = $interval?->interval_months ?? 6;

        return $this->suggestion(
            // Calendar months, never 30-day blocks: 6 months from 25 Oct is 25 Apr (C1).
            $this->notBeforeTomorrow($base->addMonthsNoOverflow($intervalMonths)),
            AppointmentType::SCREENING,
            'well_patient',
            'Control de salud: '.($interval?->source ?? 'cada 6 meses').'.',
            null,
        );
    }

    /**
     * Civil dates (birth_date, visit_date, due_date) are calendar days; they are
     * compared at UTC midnight and never shifted by a zone.
     */
    private function civil(mixed $value): CarbonImmutable
    {
        $date = $value instanceof DateTimeInterface ? $value->format('Y-m-d') : substr((string) $value, 0, 10);

        return CarbonImmutable::createFromFormat('!Y-m-d', $date, 'UTC');
    }

    private function notBeforeTomorrow(CarbonImmutable $date): CarbonImmutable
    {
        $tomorrow = $this->civil(TenantTime::today())->addDay();

        return $date->lessThan($tomorrow) ? $tomorrow : $date;
    }

    /**
     * @return array{suggested_date: ?string, appointment_type_id: string, reason_key: string, reason: string, follow_up_id: ?string}
     */
    private function suggestion(?CarbonImmutable $date, string $typeId, string $reasonKey, string $reason, ?string $followUpId): array
    {
        return [
            'suggested_date' => $date?->format('Y-m-d'),
            'appointment_type_id' => $typeId,
            'reason_key' => $reasonKey,
            'reason' => $reason,
            'follow_up_id' => $followUpId,
        ];
    }
}
