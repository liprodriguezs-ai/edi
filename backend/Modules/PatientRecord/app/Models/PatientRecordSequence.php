<?php

namespace Modules\PatientRecord\Models;

use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use QCH\Core\Models\BaseModel;
use QCH\Core\Models\GlobalObserver;
use Stancl\Tenancy\Database\Concerns\BelongsToTenant;

/**
 * Consumed only by PatientRecordNumberService under lockForUpdate() — never
 * exposed via an Orion resource.
 */
#[ObservedBy([GlobalObserver::class])]
class PatientRecordSequence extends BaseModel
{
    use BelongsToTenant;

    protected $table = 'patient_record_sequence';

    protected $fillable = [
        'tenant_id',
        'last_number',
    ];
}
