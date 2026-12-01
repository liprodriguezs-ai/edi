<?php

declare(strict_types=1);

namespace Modules\Screening\Tests\Unit;

use Modules\Screening\Services\RuleSetLoading\CsvRuleSetLoader;
use Modules\Screening\Services\Scoring\AgeGroupResolver;
use Modules\Screening\Services\Scoring\AgeResolver;
use Modules\Screening\Services\Scoring\Exceptions\ScreeningNotApplicableException;
use Modules\Screening\Services\Scoring\Values\RuleSet;
use Modules\Screening\Services\Scoring\Values\ScoringFinding;
use PHPUnit\Framework\TestCase;

/**
 * REQ-SCO-003 / design D7.
 */
final class AgeGroupResolverTest extends TestCase
{
    private AgeGroupResolver $resolver;

    private RuleSet $ruleSet;

    /** Official month ranges (age_group.csv min/max_age_months). @var array<string, array{0: int, 1: int}> */
    private const OFFICIAL_MONTHS = [
        'G1' => [1, 1], 'G2' => [2, 2], 'G3' => [3, 3], 'G4' => [4, 4],
        'G5' => [5, 6], 'G6' => [7, 9], 'G7' => [10, 12], 'G8' => [13, 15],
        'G9' => [16, 18], 'G10' => [19, 24], 'G11' => [25, 30], 'G12' => [31, 36],
        'G13' => [37, 48], 'G14' => [49, 59], 'G15' => [60, 71],
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $this->resolver = new AgeGroupResolver;
        $this->ruleSet = (new CsvRuleSetLoader)->build('edi-legacy-2013', AgeResolver::MODE_THIRTY_DAY_MONTH);
    }

    public function test_all_fifteen_official_ranges_resolve_to_their_group(): void
    {
        foreach (self::OFFICIAL_MONTHS as $groupCode => [$min, $max]) {
            foreach ([$min, $max] as $months) {
                $result = $this->resolver->resolveGroup($this->ruleSet, $months, null);
                $this->assertSame($groupCode, $result['applied_group_code'], "month {$months} should resolve to {$groupCode}");
                $this->assertFalse($result['substituted']);
                $this->assertSame([], $result['findings']);
            }
        }
    }

    /**
     * The legacy day ranges are months x 30, so choosing by days / 30 in the
     * thirty-day-month version is exactly what choosing by day ranges was:
     * the 99.9% legacy parity cannot move (QA 2026-10-25 C1).
     */
    public function test_legacy_day_ranges_are_the_month_ranges_times_thirty(): void
    {
        foreach ($this->ruleSet->officialGroups() as $group) {
            $this->assertSame($group->minAgeMonths * 30, $group->minAgeDays, "{$group->code} min");
            $this->assertSame(($group->maxAgeMonths + 1) * 30 - 1, $group->maxAgeDays, "{$group->code} max");
        }
    }

    public function test_fifty_nine_months_is_group_fourteen_and_seventy_one_is_group_fifteen(): void
    {
        $this->assertSame('G14', $this->resolver->resolveGroup($this->ruleSet, 59, null)['applied_group_code']);
        $this->assertSame('G15', $this->resolver->resolveGroup($this->ruleSet, 71, null)['applied_group_code']);
    }

    public function test_premature_substitution_moves_g3_to_g1(): void
    {
        $result = $this->resolver->resolveGroup($this->ruleSet, 3, 1);

        $this->assertSame('G1', $result['applied_group_code']);
        $this->assertTrue($result['substituted']);
        $this->assertCount(1, $result['findings']);
        $this->assertSame(ScoringFinding::AGE_GROUP_SUBSTITUTED_BY_CORRECTED_AGE, $result['findings'][0]->key);
        $this->assertSame('G3', $result['findings'][0]->context['chronological_group_code']);
        $this->assertSame('G1', $result['findings'][0]->context['corrected_group_code']);
    }

    public function test_corrected_age_in_the_same_group_does_not_substitute(): void
    {
        $result = $this->resolver->resolveGroup($this->ruleSet, 6, 5);

        $this->assertSame('G5', $result['applied_group_code']);
        $this->assertFalse($result['substituted']);
        $this->assertSame([], $result['findings']);
    }

    public function test_an_age_under_one_month_throws(): void
    {
        $this->expectException(ScreeningNotApplicableException::class);
        $this->resolver->resolveGroup($this->ruleSet, 0, null);
    }

    public function test_seventy_two_months_throws_with_the_age_in_years(): void
    {
        $this->expectException(ScreeningNotApplicableException::class);
        $this->expectExceptionMessage('La edad calculada es de 6 años;');
        $this->resolver->resolveGroup($this->ruleSet, 72, null);
    }

    public function test_corrected_age_under_one_month_throws(): void
    {
        $this->expectException(ScreeningNotApplicableException::class);
        $this->expectExceptionMessage('La edad corregida por prematurez es de 20 días.');
        $this->resolver->resolveGroup($this->ruleSet, 2, 0, 20);
    }
}
