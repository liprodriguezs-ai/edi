<?php

namespace Modules\PatientRecord\Models;

use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use QCH\Core\Models\CentralCatalogModel;
use QCH\Core\Models\GlobalObserver;

/**
 * Central read-only catalog of caregiver occupations. Rows are seeded once by
 * CatalogSeeder::seedOccupations() and are read-only for tenant roles.
 */
#[ObservedBy([GlobalObserver::class])]
class Occupation extends CentralCatalogModel
{
    protected $table = 'occupation';

    public const HOME = 'ed100004-0000-4000-8000-000000000001';

    public const EMPLOYEE = 'ed100004-0000-4000-8000-000000000002';

    public const MERCHANT = 'ed100004-0000-4000-8000-000000000003';

    public const FARMING = 'ed100004-0000-4000-8000-000000000004';

    public const STUDENT = 'ed100004-0000-4000-8000-000000000005';

    public const UNEMPLOYED = 'ed100004-0000-4000-8000-000000000006';

    public const OTHER = 'ed100004-0000-4000-8000-000000000007';

    protected $fillable = [
        'id',
        'key',
        'name',
        'description',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
        ];
    }
}
