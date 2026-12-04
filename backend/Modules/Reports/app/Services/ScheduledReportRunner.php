<?php

namespace Modules\Reports\Services;

use App\Notifications\Concerns\DispatchesNotifications;
use Illuminate\Support\Str;
use Maatwebsite\Excel\Facades\Excel;
use Modules\PatientRecord\Models\Patient;
use Modules\Reports\Exports\ScheduledReportExport;
use Modules\Reports\Models\ScheduledReport;
use Modules\Reports\Models\ScreeningIndicatorSnapshot;
use Modules\Screening\Models\Screening;
use QCH\Core\Support\TenantTime;

/**
 * Generates one saved report and delivers it in-app (REQ-RPT-013).
 *
 * Runs INSIDE the owning organization's tenancy — the caller switches first — so
 * every query here is already scoped and the export cannot reach another
 * organization's rows.
 */
class ScheduledReportRunner
{
    use DispatchesNotifications;

    /**
     * Mirrors ReportController::REPORT_MODEL_MAP. The `with` lists are the N+1
     * firewall: reportColumns() closures may only read these relations, so they
     * must be eager-loaded before the export iterates.
     *
     * @var array<string, array{class: class-string, with: array<int, string>}>
     */
    private const MODELS = [
        'Screening' => [
            'class' => Screening::class,
            'with' => [
                'patient.sex', 'visit.health_center', 'visit.practitioner',
                'age_group', 'applied_age_group', 'result_color', 'situation', 'screening_status',
                'area_results.development_area', 'area_results.result_color',
            ],
        ],
        'Patient' => [
            'class' => Patient::class,
            'with' => ['sex', 'health_center'],
        ],
        'ScreeningIndicator' => [
            'class' => ScreeningIndicatorSnapshot::class,
            'with' => ['health_center'],
        ],
    ];

    private const DIRECTORY = 'reports/scheduled';

    /** These files hold patients' data: never on the public disk, whose files need no session. */
    public static function disk(): string
    {
        $default = config('filesystems.default');

        return $default === 'public' ? 'local' : $default;
    }

    public static function filePath(string $scheduleId, string $file): string
    {
        return self::DIRECTORY."/{$scheduleId}/{$file}";
    }

    public function run(ScheduledReport $schedule): void
    {
        $config = self::MODELS[$schedule->report_model_key]
            ?? throw new \InvalidArgumentException("Modelo de reporte desconocido: {$schedule->report_model_key}");

        $model = app($config['class']);
        $columns = $model->reportColumns();

        $rows = $model->newQuery()->with($config['with'])->get();

        $file = (Str::slug($schedule->name) ?: 'reporte').'-'.TenantTime::inTenantZone(now())->format('Ymd-His').'.xlsx';

        $isStored = Excel::store(new ScheduledReportExport($rows, $columns), self::filePath($schedule->id, $file), self::disk());

        if (! $isStored) {
            throw new \RuntimeException("No se pudo guardar el reporte programado {$schedule->id}.");
        }

        // Only its recipient, and a screen of the app: the download asks for their session.
        $this->notifyUsers(
            [$schedule->recipient_user_id],
            'Reporte programado listo',
            "Tu reporte «{$schedule->name}» ya está disponible para descargar.",
            ['click_action' => "/reports/scheduled/{$schedule->id}/{$file}"],
        );

        // Stamped LAST and quietly: last_run_at is the idempotency anchor, and it
        // must only move once the report actually exists and was delivered.
        $schedule->forceFill(['last_run_at' => now()])->saveQuietly();
    }
}
