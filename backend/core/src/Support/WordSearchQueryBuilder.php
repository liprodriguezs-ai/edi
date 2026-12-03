<?php

namespace QCH\Core\Support;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Arr;
use Orion\Contracts\ParamsValidator;
use Orion\Contracts\RelationsResolver;
use Orion\Contracts\SearchBuilder;
use Orion\Drivers\Standard\QueryBuilder;
use Orion\Http\Requests\Request;

/**
 * Orion's search compares the whole text with each field, so "Sofía García" never
 * matches a name split in columns. Here every word must appear in some field, and
 * neither case nor accents matter.
 */
class WordSearchQueryBuilder extends QueryBuilder
{
    private const MAX_WORDS = 8;

    private const ACCENTED = 'áàäâãéèëêíìïîóòöôõúùüûñç';

    private const PLAIN = 'aaaaaeeeeiiiiooooouuuunc';

    /** Same parameter names as the parent: Orion builds it by name. */
    public function __construct(
        private string $resourceModelClass,
        private ParamsValidator $paramsValidator,
        private RelationsResolver $relationsResolver,
        private SearchBuilder $searchBuilder,
        bool $intermediateMode = false
    ) {
        parent::__construct($resourceModelClass, $paramsValidator, $relationsResolver, $searchBuilder, $intermediateMode);
    }

    public function applySearchingToQuery($query, Request $request): void
    {
        $search = $request->get('search');

        if (! $search || Arr::get($search, 'case_sensitive')) {
            parent::applySearchingToQuery($query, $request);

            return;
        }

        $this->paramsValidator->validateSearch($request);

        $searchables = $this->searchBuilder->searchableBy();
        $words = preg_split('/\s+/u', trim((string) Arr::get($search, 'value')), -1, PREG_SPLIT_NO_EMPTY) ?: [];

        if ($searchables === []) {
            return;
        }

        foreach (array_slice($words, 0, self::MAX_WORDS) as $word) {
            $term = '%'.addcslashes($this->plain($word), '%_\\').'%';

            $query->where(function ($anyField) use ($searchables, $term) {
                foreach ($searchables as $searchable) {
                    $this->orWhereMatches($anyField, $searchable, $term);
                }
            });
        }
    }

    /**
     * @param  Builder<Model>  $query
     */
    private function orWhereMatches($query, string $searchable, string $term): void
    {
        if (! str_contains($searchable, '.')) {
            $query->orWhereRaw($this->condition($this->getQualifiedFieldName($searchable)), [$term]);

            return;
        }

        $relation = $this->relationsResolver->relationFromParamConstraint($searchable);
        $field = $this->relationsResolver->getQualifiedRelationFieldName(
            (new $this->resourceModelClass)->{$relation}(),
            $this->relationsResolver->relationFieldFromParamConstraint($searchable)
        );

        $query->orWhereHas($relation, fn ($related) => $related->whereRaw($this->condition($field), [$term]));
    }

    private function condition(string $field): string
    {
        return sprintf("translate(lower(%s), '%s', '%s') like ?", $field, self::ACCENTED, self::PLAIN);
    }

    private function plain(string $word): string
    {
        return strtr(mb_strtolower($word), array_combine(mb_str_split(self::ACCENTED), mb_str_split(self::PLAIN)));
    }
}
