<?php

namespace Modules\Appointment\Models;

use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use QCH\Core\Models\CentralCatalogModel;
use QCH\Core\Models\GlobalObserver;

/**
 * Central recall interval by age band, seeded by CatalogSeeder from
 * NOM-031-SSA2-1999 (8.4.2 / 8.4.3). Bands and intervals are in calendar
 * months, as the norm writes them (QA 2026-10-25 C1).
 */
#[ObservedBy([GlobalObserver::class])]
class WellPatientInterval extends CentralCatalogModel
{
    protected $table = 'well_patient_interval';

    public const UNDER_ONE_YEAR = 'ed600003-0000-4000-8000-000000000001';

    public const ONE_TO_FOUR_YEARS = 'ed600003-0000-4000-8000-000000000002';

    public const FIVE_YEARS_AND_OVER = 'ed600003-0000-4000-8000-000000000003';

    protected $fillable = [
        'id',
        'min_age_months',
        'max_age_months',
        'interval_months',
        'source',
    ];

    protected function casts(): array
    {
        return [
            'min_age_months' => 'integer',
            'max_age_months' => 'integer',
            'interval_months' => 'integer',
        ];
    }
}
