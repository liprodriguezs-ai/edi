<?php

namespace Modules\Reports\Http\Controllers;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Modules\Reports\Http\Requests\ScheduledReportCreateRequest;
use Modules\Reports\Http\Requests\ScheduledReportUpdateRequest;
use Modules\Reports\Models\ScheduledReport;
use Modules\Reports\Services\ScheduledReportRunner;
use QCH\Core\Http\Controllers\Controller;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * CRUD for saved reports the nightly runner regenerates (REQ-RPT-013).
 *
 * `last_run_at` is deliberately absent from every request: it is the runner's
 * idempotency anchor, and a client able to set it could force a redelivery or
 * suppress one silently.
 */
class ScheduledReportController extends Controller
{
    protected $model = ScheduledReport::class;

    protected $keyForPermission = 'scheduled_report';

    public function includes(): array
    {
        return ['report_frequency', 'recipient'];
    }

    public function filterableBy(): array
    {
        return ['report_frequency_id', 'recipient_user_id', 'is_active', 'report_model_key'];
    }

    public function sortableBy(): array
    {
        return ['name', 'last_run_at', 'created_at'];
    }

    public function searchableBy(): array
    {
        return ['name'];
    }

    protected function performStore(Request $request, Model $entity, array $attributes): void
    {
        $entity->fill(app(ScheduledReportCreateRequest::class)->validated());
        $entity->save();
    }

    protected function performUpdate(Request $request, Model $entity, array $attributes): void
    {
        $entity->fill(app(ScheduledReportUpdateRequest::class)->validated());
        $entity->save();
    }

    /**
     * GET /api/reports/scheduled/{scheduledReport}/file/{file} — only for its recipient;
     * for anyone else the file does not exist.
     */
    public function download(Request $request, ScheduledReport $scheduledReport, string $file): StreamedResponse
    {
        $path = ScheduledReportRunner::filePath($scheduledReport->id, $file);
        $disk = Storage::disk(ScheduledReportRunner::disk());

        abort_unless($scheduledReport->recipient_user_id === $request->user()->id && $disk->exists($path), 404);

        return $disk->download($path, $file);
    }
}
