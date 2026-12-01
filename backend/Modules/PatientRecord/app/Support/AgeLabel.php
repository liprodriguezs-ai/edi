<?php

declare(strict_types=1);

namespace Modules\PatientRecord\Support;

use Carbon\CarbonImmutable;

/**
 * Patient age as shown everywhere in the UI and the exports: calendar years,
 * months and days, zero units omitted ("4 años 11 meses 15 días", "6 meses",
 * "0 días"). The ONE wording of an age (QA 2026-10-25 D9: the same patient
 * read "6 meses 10 días", "6 meses 13 días" and "0 año(s), 6 mes(es) y 10
 * día(s)" on three screens). The frontend mirror is `formatCivilAge`.
 */
final class AgeLabel
{
    public static function fromParts(int $years, int $months, int $days): string
    {
        $parts = array_filter([
            $years > 0 ? $years.' '.($years === 1 ? 'año' : 'años') : null,
            $months > 0 ? $months.' '.($months === 1 ? 'mes' : 'meses') : null,
            $days > 0 ? $days.' '.($days === 1 ? 'día' : 'días') : null,
        ]);

        return $parts === [] ? '0 días' : implode(' ', $parts);
    }

    /**
     * Age of someone born on $birthDate at $onDate (both civil `Y-m-d` dates).
     * A date before birth (a corrected age before the due date) reads in days: "-12 días".
     */
    public static function between(string $birthDate, string $onDate): string
    {
        $age = CarbonImmutable::parse($birthDate)->diff(CarbonImmutable::parse($onDate));

        if ($age->invert === 1) {
            return '-'.(int) $age->days.' días';
        }

        return self::fromParts($age->y, $age->m, $age->d);
    }
}
