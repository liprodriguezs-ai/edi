<?php

namespace Modules\Reports\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Maatwebsite\Excel\Facades\Excel;
use Modules\Reports\Exports\PatientReportExport;
use Modules\Reports\Http\Requests\PatientReportRequest;
use Modules\Reports\Services\PatientReportService;
use Modules\Reports\Services\PatientReportSheet;
use Modules\Reports\Services\ImpactAxisCatalog;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * Per-patient reports (S4/S5): Concentrado EDI and Reporte general. Not Orion
 * resources — each row is a projection over several modules. Listing is
 * gated by `read.<entity>`, the Excel export by `report.<entity>` (routes).
 * Responses use the Orion/Laravel paginated envelope (data, links, meta).
 */
class PatientReportController
{
    public function __construct(
        private readonly PatientReportService $service,
        private readonly PatientReportSheet $sheet,
        private readonly ImpactAxisCatalog $axes,
    ) {}

    public function ediConcentrate(PatientReportRequest $request): JsonResponse
    {
        $paginator = $this->service->paginateConcentrate($request->filters(), $this->perPage($request), $this->page($request));

        return JsonResource::collection($paginator)
            ->additional(['meta' => ['impact_axes' => $this->axes->publicAxes()]])
            ->response();
    }

    public function ediConcentrateExport(PatientReportRequest $request): BinaryFileResponse
    {
        $lines = [];
        foreach ($this->service->concentrateRows($request->filters()) as $index => $row) {
            $lines[] = $this->sheet->concentrateLine($index + 1, $row);
        }

        return Excel::download(new PatientReportExport($this->sheet->concentrateHeadings(), $lines), 'concentrado_edi.xlsx');
    }

    public function general(PatientReportRequest $request): JsonResponse
    {
        $paginator = $this->service->paginateGeneral($request->filters(), $this->perPage($request), $this->page($request));

        return JsonResource::collection($paginator)->response();
    }

    public function generalExport(PatientReportRequest $request): BinaryFileResponse
    {
        $lines = [];
        foreach ($this->service->generalRows($request->filters()) as $index => $row) {
            $lines[] = $this->sheet->generalLine($index + 1, $row);
        }

        return Excel::download(new PatientReportExport($this->sheet->generalHeadings(), $lines), 'reporte_general.xlsx');
    }

    private function perPage(PatientReportRequest $request): int
    {
        return (int) ($request->validated('limit') ?? 20);
    }

    private function page(PatientReportRequest $request): int
    {
        return (int) ($request->validated('page') ?? 1);
    }
}
