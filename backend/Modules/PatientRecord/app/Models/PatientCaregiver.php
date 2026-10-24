<?php

namespace Modules\PatientRecord\Models;

use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\PatientRecord\Database\Factories\PatientCaregiverFactory;
use QCH\Core\Models\BaseModel;
use QCH\Core\Models\GlobalObserver;
use Stancl\Tenancy\Database\Concerns\BelongsToTenant;

/**
 * Pivot patient<->caregiver with kinship and primary-contact flag. The
 * exactly-one-primary invariant (REQ-CH-006) is enforced by PatientCaregiverService.
 */
#[ObservedBy([GlobalObserver::class])]
class PatientCaregiver extends BaseModel
{
    use BelongsToTenant;
    use HasFactory;

    protected $table = 'patient_caregiver';

    protected $fillable = [
        'patient_id',
        'caregiver_id',
        'caregiver_relationship_id',
        'is_primary',
    ];

    protected function casts(): array
    {
        return [
            'is_primary' => 'boolean',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class, 'patient_id');
    }

    public function caregiver(): BelongsTo
    {
        return $this->belongsTo(Caregiver::class, 'caregiver_id');
    }

    public function caregiver_relationship(): BelongsTo
    {
        return $this->belongsTo(CaregiverRelationship::class, 'caregiver_relationship_id');
    }

    protected static function newFactory(): PatientCaregiverFactory
    {
        return PatientCaregiverFactory::new();
    }
}
