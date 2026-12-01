<?php

namespace Modules\Screening\Services\Scoring;

use Modules\Screening\Services\Scoring\Exceptions\ScreeningNotApplicableException;
use Modules\Screening\Services\Scoring\Values\AgeGroupDefinition;
use Modules\Screening\Services\Scoring\Values\RuleSet;
use Modules\Screening\Services\Scoring\Values\ScoringFinding;

/**
 * Selects the official group whose MONTH range contains the age in completed
 * months; substitutes the corrected-age group when it exists and differs
 * (design D7 / REQ-SCO-003). The official groups are written in months
 * ("49 a 59 meses"), so a child of 59 months and 15 days is in Grupo 14 no
 * matter how many days that is (QA 2026-10-25 C1). An age outside 1-71 months,
 * or a corrected age under 1 month (open decision Q3), refuses loudly.
 */
final class AgeGroupResolver
{
    private const MIN_AGE_MONTHS = 1;

    private const MAX_AGE_MONTHS = 71;

    /**
     * @param  ?int  $correctedAgeDays  only words the "not yet" message of a corrected age under 1 month
     * @return array{applied_group_code: string, substituted: bool, findings: array<int, ScoringFinding>}
     */
    public function resolveGroup(
        RuleSet $ruleSet,
        int $chronologicalAgeMonths,
        ?int $correctedAgeMonths,
        ?int $correctedAgeDays = null,
    ): array {
        if ($chronologicalAgeMonths < self::MIN_AGE_MONTHS || $chronologicalAgeMonths > self::MAX_AGE_MONTHS) {
            throw new ScreeningNotApplicableException(
                'La prueba EDI aplica de 1 mes a 5 años 11 meses de edad. La edad calculada es de '
                .self::monthsLabel($chronologicalAgeMonths).'; revisa la fecha de nacimiento y la fecha de la visita.'
            );
        }

        $chronologicalGroup = $this->findOfficialGroup($ruleSet, $chronologicalAgeMonths);

        if ($correctedAgeMonths === null) {
            return ['applied_group_code' => $chronologicalGroup->code, 'substituted' => false, 'findings' => []];
        }

        if ($correctedAgeMonths < self::MIN_AGE_MONTHS) {
            $age = $correctedAgeDays !== null ? "{$correctedAgeDays} días" : 'menos de 1 mes';

            throw new ScreeningNotApplicableException(
                "La edad corregida por prematurez es de {$age}. Aplica la Prueba EDI cuando su edad corregida cumpla 1 mes."
            );
        }

        $correctedGroup = $this->findOfficialGroup($ruleSet, $correctedAgeMonths);

        if ($correctedGroup->code === $chronologicalGroup->code) {
            return ['applied_group_code' => $chronologicalGroup->code, 'substituted' => false, 'findings' => []];
        }

        $finding = new ScoringFinding(ScoringFinding::AGE_GROUP_SUBSTITUTED_BY_CORRECTED_AGE, [
            'chronological_group_code' => $chronologicalGroup->code,
            'corrected_group_code' => $correctedGroup->code,
        ]);

        return ['applied_group_code' => $correctedGroup->code, 'substituted' => true, 'findings' => [$finding]];
    }

    /**
     * The official group of an age in completed months, or null when none covers it.
     */
    public function officialGroupFor(RuleSet $ruleSet, int $completedMonths): ?AgeGroupDefinition
    {
        return array_find(
            $ruleSet->officialGroups(),
            fn (AgeGroupDefinition $group): bool => $group->containsMonths($completedMonths),
        );
    }

    private function findOfficialGroup(RuleSet $ruleSet, int $completedMonths): AgeGroupDefinition
    {
        return $this->officialGroupFor($ruleSet, $completedMonths)
            ?? throw new ScreeningNotApplicableException(
                'Ningún grupo de edad de la prueba cubre '.self::monthsLabel($completedMonths).'.'
            );
    }

    /** "menos de 1 mes", "11 meses", "4 años 11 meses", "6 años". */
    private static function monthsLabel(int $months): string
    {
        if ($months < 1) {
            return 'menos de 1 mes';
        }

        $years = intdiv($months, 12);
        $rest = $months % 12;
        $restLabel = $rest === 1 ? '1 mes' : "{$rest} meses";

        if ($years === 0) {
            return $restLabel;
        }

        $yearsLabel = $years === 1 ? '1 año' : "{$years} años";

        return $rest === 0 ? $yearsLabel : "{$yearsLabel} {$restLabel}";
    }
}
