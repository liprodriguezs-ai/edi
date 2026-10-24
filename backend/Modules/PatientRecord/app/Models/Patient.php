<?php

namespace Modules\PatientRecord\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Modules\Clinic\Models\HealthCenter;
use Modules\PatientRecord\Database\Factories\PatientFactory;
use Modules\PatientRecord\Services\PatientRecordNumberService;
use QCH\Core\Models\BaseModel;
use QCH\Core\Models\GlobalObserver;
use QCH\Core\Support\TenantTime;
use Stancl\Tenancy\Database\Concerns\BelongsToTenant;

/**
 * Sensitive PII of a minor (REQ-XC-005). Audited in full (old/new values live
 * in `audits`, access-gated by read.audit) — never excluded via
 * $auditExclude, since the audit trail itself is the required control here.
 */
#[ObservedBy([GlobalObserver::class])]
class Patient extends BaseModel
{
    use BelongsToTenant;
    use HasFactory;

    protected $table = 'patient';

    protected $fillable = [
        'first_name',
        'last_name_paternal',
        'last_name_maternal',
        'birth_date',
        'sex_id',
        'curp',
        'curp_mismatch',
        'external_id',
        'institutional_code',
        'health_center_id',
        'is_schooled',
        'notes',
    ];

    /**
     * external_id is an internal migration marker (`legacy:N`), never shown.
     * record_number is deliberately NOT fillable: only the server assigns it.
     */
    protected $hidden = [
        'external_id',
    ];

    /** Computed on the server so every client shows the same age. */
    protected $appends = [
        'age_label',
    ];

    /**
     * "No. Expediente": a new patient takes the tenant's next number; a
     * migrated patient arrives with its legacy number, which is reserved so
     * the counter continues after it.
     */
    protected static function booted(): void
    {
        static::creating(function (Patient $patient): void {
            $numbers = app(PatientRecordNumberService::class);
            $tenantId = (string) $patient->tenant_id;

            if ($patient->record_number === null) {
                $patient->record_number = $numbers->next($tenantId);
            } else {
                $numbers->reserve($tenantId, (int) $patient->record_number);
            }
        });
    }

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'record_number' => 'integer',
            'is_schooled' => 'boolean',
            'curp_mismatch' => 'boolean',
        ];
    }

    /**
     * Calendar age as of the tenant's today: "3 años 7 meses 12 días". Zero
     * units are omitted; the birth date itself reads "0 días".
     */
    protected function ageLabel(): Attribute
    {
        return Attribute::get(function (): ?string {
            if ($this->birth_date === null) {
                return null;
            }

            $age = CarbonImmutable::parse($this->birth_date->format('Y-m-d'))
                ->diff(CarbonImmutable::parse(TenantTime::today()));

            $parts = array_filter([
                $age->y > 0 ? $age->y.' '.($age->y === 1 ? 'año' : 'años') : null,
                $age->m > 0 ? $age->m.' '.($age->m === 1 ? 'mes' : 'meses') : null,
                $age->d > 0 ? $age->d.' '.($age->d === 1 ? 'día' : 'días') : null,
            ]);

            return $parts === [] ? '0 días' : implode(' ', $parts);
        });
    }

    public function sex(): BelongsTo
    {
        return $this->belongsTo(Sex::class, 'sex_id');
    }

    public function health_center(): BelongsTo
    {
        return $this->belongsTo(HealthCenter::class, 'health_center_id');
    }

    public function birth_record(): HasOne
    {
        return $this->hasOne(BirthRecord::class, 'patient_id');
    }

    public function patient_caregivers(): HasMany
    {
        return $this->hasMany(PatientCaregiver::class, 'patient_id');
    }

    public function visits(): HasMany
    {
        return $this->hasMany(Visit::class, 'patient_id');
    }

    protected static function newFactory(): PatientFactory
    {
        return PatientFactory::new();
    }

    /**
     * REQ-RPT-007 -- registry export columns (map key 'Patient'). Reads ONLY
     * the eager-loaded `sex`/`health_center` relations (design D9).
     */
    public function reportColumns(): array
    {
        return [
            'No. Expediente' => fn ($r) => $r->record_number,
            'Código institucional' => fn ($r) => $r->institutional_code ?? '',
            'Nombre(s)' => fn ($r) => $r->first_name,
            'Primer apellido' => fn ($r) => $r->last_name_paternal,
            'Segundo apellido' => fn ($r) => $r->last_name_maternal,
            'CURP' => fn ($r) => $r->curp ?? '',
            'Fecha de nacimiento' => fn ($r) => $r->birth_date ? $r->birth_date->format('d/m/Y') : '',
            'Sexo' => fn ($r) => $r->sex?->name ?? '',
            'Centro de salud' => fn ($r) => $r->health_center?->name ?? '',
            'Escolarizado' => fn ($r) => $r->is_schooled ? 'Sí' : 'No',
            'F. registro' => fn ($r) => $r->created_at ? $r->created_at->format('d/m/Y') : '',
        ];
    }
}
