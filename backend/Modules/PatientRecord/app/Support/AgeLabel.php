<?php

declare(strict_types=1);

namespace Modules\PatientRecord\Support;

use Carbon\CarbonImmutable;

/**
 * Patient age as shown in the UI ("2 año(s), 1 mes(es) y 20 día(s)"). The
 * API always sends this label ready to render; clients never compute it.
 */
final class AgeLabel
{
    public static function fromParts(int $years, int $months, int $days): string
    {
        return "{$years} año(s), {$months} mes(es) y {$days} día(s)";
    }

    /** Age of someone born on $birthDate at $onDate (both civil `Y-m-d` dates). */
    public static function between(string $birthDate, string $onDate): string
    {
        $age = CarbonImmutable::parse($birthDate)->diff(CarbonImmutable::parse($onDate));

        return self::fromParts($age->y, $age->m, $age->d);
    }
}
