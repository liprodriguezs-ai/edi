<?php

namespace Modules\PatientRecord\Http\Controllers;

use Illuminate\Database\Eloquent\Model;
use Modules\PatientRecord\Http\Requests\PatientCaregiverCreateRequest;
use Modules\PatientRecord\Http\Requests\PatientCaregiverUpdateRequest;
use Modules\PatientRecord\Models\PatientCaregiver;
use Modules\PatientRecord\Services\PatientCaregiverService;
use Orion\Http\Requests\Request;
use QCH\Core\Http\Controllers\Controller;

/**
 * D11 — patient_caregiver is a sub-resource of the patient clinical record and
 * authorizes under the SAME permission as `patient`.
 */
class PatientCaregiverController extends Controller
{
    protected $model = PatientCaregiver::class;

    protected $keyForPermission = 'patient';

    public function includes(): array
    {
        return ['patient', 'caregiver', 'caregiver_relationship'];
    }

    public function filterableBy(): array
    {
        return ['patient_id', 'caregiver_id'];
    }

    protected function performStore(Request $request, Model $entity, array $attributes): void
    {
        $validated = app(PatientCaregiverCreateRequest::class)->validated();
        $created = app(PatientCaregiverService::class)->create($validated);
        $entity->setRawAttributes($created->getAttributes());
        $entity->syncOriginal();
        $entity->exists = true;
    }

    protected function performUpdate(Request $request, Model $entity, array $attributes): void
    {
        $validated = app(PatientCaregiverUpdateRequest::class)->validated();
        app(PatientCaregiverService::class)->update($entity, $validated);
    }

    protected function performDestroy(Model $entity): void
    {
        app(PatientCaregiverService::class)->delete($entity);
    }
}
