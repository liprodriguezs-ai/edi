<?php

namespace Modules\PatientRecord\Models;

use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use QCH\Core\Models\CentralCatalogModel;
use QCH\Core\Models\GlobalObserver;

/**
 * Central read-only catalog of caregiver education levels. Rows are seeded once
 * by CatalogSeeder::seedEducationLevels() and are read-only for tenant roles.
 */
#[ObservedBy([GlobalObserver::class])]
class EducationLevel extends CentralCatalogModel
{
    protected $table = 'education_level';

    public const NONE = 'ed100003-0000-4000-8000-000000000001';

    public const INCOMPLETE_PRIMARY = 'ed100003-0000-4000-8000-000000000002';

    public const PRIMARY = 'ed100003-0000-4000-8000-000000000003';

    public const SECONDARY = 'ed100003-0000-4000-8000-000000000004';

    public const HIGH_SCHOOL = 'ed100003-0000-4000-8000-000000000005';

    public const BACHELOR = 'ed100003-0000-4000-8000-000000000006';

    public const POSTGRADUATE = 'ed100003-0000-4000-8000-000000000007';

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
