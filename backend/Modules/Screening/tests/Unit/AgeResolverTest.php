<?php

declare(strict_types=1);

namespace Modules\Screening\Tests\Unit;

use DateTimeImmutable;
use Modules\Screening\Services\Scoring\AgeResolver;
use PHPUnit\Framework\TestCase;

/**
 * REQ-SCO-003 / design D6 -- chronological + corrected age.
 */
final class AgeResolverTest extends TestCase
{
    private AgeResolver $resolver;

    protected function setUp(): void
    {
        parent::setUp();
        $this->resolver = new AgeResolver;
    }

    public function test_calendar_mode_is_exact_day_difference(): void
    {
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2023-01-15'),
            new DateTimeImmutable('2023-02-10'),
            AgeResolver::MODE_CALENDAR,
            null,
        );

        $this->assertSame(26, $ages['chronological_age_days']);
    }

    public function test_thirty_day_month_borrows_days_from_the_month(): void
    {
        // Calendar truth is 26 days; thirty_day_month treats January as a
        // 30-day month, so the borrow yields 25.
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2023-01-15'),
            new DateTimeImmutable('2023-02-10'),
            AgeResolver::MODE_THIRTY_DAY_MONTH,
            null,
        );

        $this->assertSame(25, $ages['chronological_age_days']);
    }

    public function test_thirty_day_month_borrows_a_year_too(): void
    {
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2020-06-20'),
            new DateTimeImmutable('2021-02-10'),
            AgeResolver::MODE_THIRTY_DAY_MONTH,
            null,
        );

        $this->assertSame(230, $ages['chronological_age_days']);
    }

    public function test_thirty_day_month_treats_every_month_as_thirty_days(): void
    {
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2023-01-01'),
            new DateTimeImmutable('2024-01-01'),
            AgeResolver::MODE_THIRTY_DAY_MONTH,
            null,
        );

        $this->assertSame(360, $ages['chronological_age_days']);
    }

    public function test_no_gestational_age_means_no_corrected_age(): void
    {
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2023-01-01'),
            new DateTimeImmutable('2023-06-01'),
            AgeResolver::MODE_THIRTY_DAY_MONTH,
            null,
        );

        $this->assertNull($ages['corrected_age_days']);
    }

    public function test_correction_applies_within_all_three_gates(): void
    {
        // 100 days chronological (thirty_day_month), 32 weeks gestational.
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2023-01-01'),
            new DateTimeImmutable('2023-04-11'), // 100 days in thirty_day_month
            AgeResolver::MODE_THIRTY_DAY_MONTH,
            32,
        );

        $this->assertSame(100, $ages['chronological_age_days']);
        $this->assertSame(44, $ages['corrected_age_days']); // 100 - (40-32)*7 = 44
    }

    public function test_a_premature_baby_is_corrected_even_at_fifty_nine_days(): void
    {
        // Manual EDI 2021 p.9 and the DGIS instructivo set no minimum age: every
        // patient born before 37 weeks and under 2 years is corrected.
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2021-01-05'),
            new DateTimeImmutable('2021-03-04'), // exactly 59 days, thirty_day_month
            AgeResolver::MODE_THIRTY_DAY_MONTH,
            30,
        );

        $this->assertSame(59, $ages['chronological_age_days']);
        $this->assertSame(-11, $ages['corrected_age_days']); // 59 - (40-30)*7
    }

    public function test_gestational_age_at_the_thirty_seven_week_gate_blocks_correction(): void
    {
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2023-01-01'),
            new DateTimeImmutable('2023-04-11'), // 100 days
            AgeResolver::MODE_THIRTY_DAY_MONTH,
            37,
        );

        $this->assertNull($ages['corrected_age_days']);
    }

    public function test_thirty_day_month_two_years_gate_blocks_at_seven_hundred_twenty_days(): void
    {
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2021-01-05'),
            new DateTimeImmutable('2023-01-05'), // exactly 720 days, thirty_day_month
            AgeResolver::MODE_THIRTY_DAY_MONTH,
            30,
        );

        $this->assertSame(720, $ages['chronological_age_days']);
        $this->assertNull($ages['corrected_age_days']);
    }

    public function test_thirty_day_month_two_years_gate_allows_at_seven_hundred_nineteen_days(): void
    {
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2021-01-05'),
            new DateTimeImmutable('2023-01-04'), // 719 days, thirty_day_month
            AgeResolver::MODE_THIRTY_DAY_MONTH,
            30,
        );

        $this->assertSame(719, $ages['chronological_age_days']);
        $this->assertNotNull($ages['corrected_age_days']);
    }

    public function test_calendar_two_years_gate_uses_calendar_months_not_a_day_count(): void
    {
        $birth = new DateTimeImmutable('2021-01-10');

        $atGate = $this->resolver->resolveAges($birth, $birth->modify('+24 months'), AgeResolver::MODE_CALENDAR, 30);
        $this->assertNull($atGate['corrected_age_days']);

        $beforeGate = $this->resolver->resolveAges($birth, $birth->modify('+24 months')->modify('-1 day'), AgeResolver::MODE_CALENDAR, 30);
        $this->assertNotNull($beforeGate['corrected_age_days']);
    }

    public function test_unknown_age_calculation_mode_throws(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->resolver->resolveAges(new DateTimeImmutable('2023-01-01'), new DateTimeImmutable('2023-02-01'), 'bogus_mode', null);
    }

    /**
     * DateInterval::$days is always non-negative -- the direction lives in
     * ->invert. Reading it raw turned a visit dated BEFORE birth into a large
     * positive age, so an 11-month-old was scored as a five-year-old against the
     * wrong item bank, and the result looked perfectly ordinary.
     */
    public function test_a_test_date_before_birth_yields_a_negative_age(): void
    {
        $ages = (new AgeResolver)->resolveAges(
            new DateTimeImmutable('2025-08-27'),
            new DateTimeImmutable('2020-01-01'),
            AgeResolver::MODE_CALENDAR,
            null,
        );

        $this->assertLessThan(0, $ages['chronological_age_days']);
    }

    /**
     * QA 2026-10-25 C1: 4 years 11 months 15 days is 59 completed months
     * (Grupo 14) although it is 1810 calendar days -- more than 59 x 30.
     */
    public function test_calendar_mode_counts_completed_calendar_months(): void
    {
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2021-11-10'),
            new DateTimeImmutable('2026-10-25'),
            AgeResolver::MODE_CALENDAR,
            null,
        );

        $this->assertSame(1810, $ages['chronological_age_days']);
        $this->assertSame(59, $ages['chronological_age_months']);
        $this->assertNull($ages['corrected_age_months']);
    }

    public function test_calendar_mode_seventy_one_months_and_a_half(): void
    {
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2020-11-10'),
            new DateTimeImmutable('2026-10-25'),
            AgeResolver::MODE_CALENDAR,
            null,
        );

        $this->assertSame(71, $ages['chronological_age_months']);
    }

    public function test_calendar_corrected_months_count_from_the_corrected_birth_date(): void
    {
        // 32 weeks: 8 weeks (56 days) of correction. Born 2026-04-15, the
        // corrected birth date is 2026-06-10; on 2026-10-25 that is 4 months 15 days.
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2026-04-15'),
            new DateTimeImmutable('2026-10-25'),
            AgeResolver::MODE_CALENDAR,
            32,
        );

        $this->assertSame(6, $ages['chronological_age_months']);
        $this->assertSame(4, $ages['corrected_age_months']);
        $this->assertSame(193 - 56, $ages['corrected_age_days']);
    }

    public function test_thirty_day_month_mode_months_are_days_over_thirty(): void
    {
        $ages = $this->resolver->resolveAges(
            new DateTimeImmutable('2021-11-10'),
            new DateTimeImmutable('2026-10-25'),
            AgeResolver::MODE_THIRTY_DAY_MONTH,
            null,
        );

        $this->assertSame(4 * 360 + 11 * 30 + 15, $ages['chronological_age_days']);
        $this->assertSame(59, $ages['chronological_age_months']);
    }

    public function test_breakdown_before_the_reference_date_has_no_months(): void
    {
        $breakdown = $this->resolver->breakdown(
            new DateTimeImmutable('2026-10-01'),
            new DateTimeImmutable('2026-10-25'),
            AgeResolver::MODE_CALENDAR,
            40,
        );

        $this->assertSame(['months' => 0, 'days' => -16], $breakdown);
    }
}
