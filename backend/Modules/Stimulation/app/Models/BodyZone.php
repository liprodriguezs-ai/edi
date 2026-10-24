<?php

namespace Modules\Stimulation\Models;

use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use QCH\Core\Models\CentralCatalogModel;
use QCH\Core\Models\GlobalObserver;

/**
 * Central read-only catalog of the body zones used in the massage/relaxation
 * sections of a stimulation session. Rows are seeded once by
 * CatalogSeeder::seedBodyZones() and are read-only for tenant roles.
 */
#[ObservedBy([GlobalObserver::class])]
class BodyZone extends CentralCatalogModel
{
    protected $table = 'body_zone';

    public const NECK = 'ed400004-0000-4000-8000-000000000001';

    public const SHOULDER_ARM = 'ed400004-0000-4000-8000-000000000002';

    public const HAND = 'ed400004-0000-4000-8000-000000000003';

    public const TRUNK = 'ed400004-0000-4000-8000-000000000004';

    public const LEG = 'ed400004-0000-4000-8000-000000000005';

    public const FOOT = 'ed400004-0000-4000-8000-000000000006';

    public const FACE = 'ed400004-0000-4000-8000-000000000007';

    public const CHEST_ABDOMEN = 'ed400004-0000-4000-8000-000000000008';

    public const BACK = 'ed400004-0000-4000-8000-000000000009';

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
