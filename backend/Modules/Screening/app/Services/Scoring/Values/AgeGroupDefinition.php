<?php

namespace Modules\Screening\Services\Scoring\Values;

/**
 * One age_group row inside a {@see RuleSet} (design §3). Official groups
 * carry non-null month (and day) ranges and (except G1) an `alternateGroupCode`;
 * alternates carry null ranges and are reached ONLY via that pointer, never
 * by age lookup (instrument D8).
 */
final readonly class AgeGroupDefinition
{
    public function __construct(
        public string $code,
        public bool $isAlternate,
        public ?int $minAgeDays,
        public ?int $maxAgeDays,
        public ?string $alternateGroupCode,
        public ?int $legacyId,
        public ?int $minAgeMonths = null,
        public ?int $maxAgeMonths = null,
    ) {}

    /**
     * The official definition: "de 49 a 59 meses" holds every age from 49
     * completed months up to 59 months and any days (QA 2026-10-25 C1).
     */
    public function containsMonths(int $completedMonths): bool
    {
        return $this->minAgeMonths !== null
            && $this->maxAgeMonths !== null
            && $completedMonths >= $this->minAgeMonths
            && $completedMonths <= $this->maxAgeMonths;
    }
}
