<?php

namespace Modules\Reports\Http\Controllers;

use Illuminate\Database\Eloquent\Builder;
use Modules\Reports\Services\IndicatorAggregationQuery;
use Modules\Screening\Models\Screening;
use QCH\Core\Http\Controllers\Controller;

/**
 * PII-bearing nominal listing (design D8, REQ-RPT-006). A Reports-owned
 * Orion resource over the Screening model, gated by `nominal_report` --
 * DIFFERENT from `read.screening` (Screening CRUD stays under
 * `/api/screening`). Only `index`/`search`/`show` are registered; this is a
 * read-only reporting surface, never a write path.
 */
class NominalReportController extends Controller
{
    protected $model = Screening::class;

    protected $keyForPermission = 'nominal_report';

    /**
     * Base query is the indicators' counted set (REQ-RPT-002/006): the list
     * behind a number shows exactly the tests that number counts.
     */
    public function newModelQuery(): Builder
    {
        return IndicatorAggregationQuery::countedScreenings()
            ->select('screening.*');
    }

    public function includes(): array
    {
        return [
            'patient', 'patient.sex',
            'visit', 'visit.health_center', 'visit.practitioner', 'visit.practitioner.user',
            'applied_age_group', 'result_color', 'situation',
            'area_results', 'area_results.development_area', 'area_results.result_color',
        ];
    }

    public function alwaysIncludes(): array
    {
        return $this->includes();
    }

    public function filterableBy(): array
    {
        return [
            'visit.visit_date',
            'visit.health_center_id',
            'result_color_id',
            'situation_id',
            'applied_age_group_id',
        ];
    }

    public function searchableBy(): array
    {
        return ['patient.first_name', 'patient.last_name_paternal', 'patient.last_name_maternal', 'patient.curp'];
    }

    public function sortableBy(): array
    {
        return ['visit.visit_date'];
    }
}
