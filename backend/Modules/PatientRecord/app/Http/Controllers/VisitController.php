<?php

namespace Modules\PatientRecord\Http\Controllers;

use Illuminate\Database\Eloquent\Model;
use Modules\Clinic\Services\CurrentHealthCenter;
use Modules\PatientRecord\Http\Requests\VisitCreateRequest;
use Modules\PatientRecord\Http\Requests\VisitUpdateRequest;
use Modules\PatientRecord\Models\Visit;
use Modules\PatientRecord\Services\VisitService;
use Orion\Http\Requests\Request;
use QCH\Core\Http\Controllers\Controller;

class VisitController extends Controller
{
    protected $model = Visit::class;

    protected $keyForPermission = 'visit';

    public function includes(): array
    {
        // practitioner.user: a practitioner's NAME lives on their user, so every
        // screen showing "Profesional" reads practitioner.user.name. Without the
        // nested relation that resolved to undefined and rendered a dash on every
        // row while the data was there all along.
        return ['patient', 'health_center', 'practitioner', 'practitioner.user'];
    }

    public function sortableBy(): array
    {
        return ['visit_date', 'receipt_number', 'created_at'];
    }

    public function searchableBy(): array
    {
        return [
            'receipt_number', 'physical_receipt_number',
            'patient.first_name', 'patient.last_name_paternal', 'patient.last_name_maternal', 'patient.curp',
        ];
    }

    /**
     * REQ-CH-008 — patient visit history is served by the composite index
     * (tenant_id, patient_id, visit_date DESC): filter by patient_id and sort by
     * visit_date desc.
     */
    public function filterableBy(): array
    {
        return ['patient_id', 'health_center_id', 'practitioner_id'];
    }

    protected function performStore(Request $request, Model $entity, array $attributes): void
    {
        $validated = app(VisitCreateRequest::class)->validated();
        $validated['health_center_id'] = app(CurrentHealthCenter::class)->id();
        $created = app(VisitService::class)->create($validated);
        $entity->setRawAttributes($created->getAttributes());
        $entity->syncOriginal();
        $entity->exists = true;
    }

    protected function performUpdate(Request $request, Model $entity, array $attributes): void
    {
        $validated = app(VisitUpdateRequest::class)->validated();
        app(VisitService::class)->update($entity, $validated);
    }
}
