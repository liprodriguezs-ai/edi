<?php

namespace Modules\PatientRecord\Http\Controllers;

use Illuminate\Database\Eloquent\Model;
use Modules\PatientRecord\Http\Requests\BirthRecordCreateRequest;
use Modules\PatientRecord\Http\Requests\BirthRecordUpdateRequest;
use Modules\PatientRecord\Models\BirthRecord;
use Orion\Http\Requests\Request;
use QCH\Core\Http\Controllers\Controller;

/**
 * D11 — birth_record is a sub-resource of the patient clinical record. It has its
 * OWN permission (odd/tasks/edi-agenda.md S16): perinatal history is clinical,
 * so the front desk can manage the patient registry without editing it.
 */
class BirthRecordController extends Controller
{
    protected $model = BirthRecord::class;

    protected $keyForPermission = 'birth_record';

    public function includes(): array
    {
        return ['patient'];
    }

    public function filterableBy(): array
    {
        return ['patient_id'];
    }

    protected function performStore(Request $request, Model $entity, array $attributes): void
    {
        $validated = app(BirthRecordCreateRequest::class)->validated();
        $entity->fill($validated);
        $entity->save();
    }

    protected function performUpdate(Request $request, Model $entity, array $attributes): void
    {
        $validated = app(BirthRecordUpdateRequest::class)->validated();
        $entity->fill($validated);
        $entity->save();
    }
}
