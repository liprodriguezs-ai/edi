<?php

namespace Modules\Dashboard\Services;

use App\Models\User;
use Modules\Clinic\Models\PractitionerProfile;
use Modules\Clinic\Services\CurrentHealthCenter;

class OnboardingChecklistService
{
    /**
     * Required total (informational constant; optional items excluded).
     */
    public const REQUIRED_TOTAL = 2;

    /**
     * Returns the full checklist payload for the given user.
     *
     * Non-admin users receive a short-circuited "complete" response with no
     * items, so the frontend can safely show the dashboard without hitting the
     * individual predicates.
     *
     * @return array{
     *   items: list<array{id:string,title:string,description:string,details:string,route:string,required:bool,completed:bool,count:int}>,
     *   required_total: int,
     *   required_completed: int,
     *   progress_percentage: int,
     *   is_complete: bool
     * }
     */
    public function checklist(User $user): array
    {
        if (! $user->hasAnyRole(['administrator', 'account.owner'])) {
            return [
                'items' => [],
                'required_total' => 0,
                'required_completed' => 0,
                'progress_percentage' => 100,
                'is_complete' => true,
            ];
        }

        $items = $this->buildItems();

        $requiredCompleted = collect($items)
            ->filter(fn (array $item) => $item['required'] && $item['completed'])
            ->count();

        $progressPercentage = self::REQUIRED_TOTAL > 0
            ? (int) round(($requiredCompleted / self::REQUIRED_TOTAL) * 100)
            : 100;

        $isComplete = $requiredCompleted === self::REQUIRED_TOTAL;

        return [
            'items' => array_values($items),
            'required_total' => self::REQUIRED_TOTAL,
            'required_completed' => $requiredCompleted,
            'progress_percentage' => $progressPercentage,
            'is_complete' => $isComplete,
        ];
    }

    /**
     * Build the ordered item list with completed flags derived from live tenant data.
     *
     * @return list<array{id:string,title:string,description:string,details:string,route:string,required:bool,completed:bool,count:int}>
     */
    /**
     * Build the ordered item list with completed flags derived from live tenant data.
     *
     * Only the domain-agnostic step exists today. Add one item per EDI setup
     * step as its module lands, and bump REQUIRED_TOTAL to match.
     *
     * @return list<array{id:string,title:string,description:string,details:string,route:string,required:bool,completed:bool,count:int}>
     */
    private function buildItems(): array
    {
        return [
            $this->item(
                id: 'health_center',
                title: 'Datos de tu centro de salud',
                description: 'Confirma los datos de la unidad médica donde trabajas.',
                details: 'Registra la CLUES, el municipio y la dirección del centro de salud.',
                route: '/my-center',
                required: true,
                completed: $this->healthCenterIsComplete(),
            ),
            $this->item(
                id: 'practitioner',
                title: 'Profesionales que aplican la Prueba EDI',
                description: 'Registra al menos un profesional de salud.',
                details: 'Cada Prueba EDI se firma con el profesional que la aplica: sin uno registrado no se puede empezar ninguna.',
                route: '/practitioner',
                required: true,
                completed: PractitionerProfile::query()->exists(),
            ),
        ];
    }

    /**
     * The center is created automatically with only its name, so it counts as
     * confirmed once the admin fills in its location.
     */
    private function healthCenterIsComplete(): bool
    {
        $center = app(CurrentHealthCenter::class)->get();

        return filled($center->name) && filled($center->municipality_id) && filled($center->address);
    }

    private function item(
        string $id,
        string $title,
        string $description,
        string $details,
        string $route,
        bool $required,
        bool $completed,
    ): array {
        return [
            'id' => $id,
            'title' => $title,
            'description' => $description,
            'details' => $details,
            'route' => $route,
            'required' => $required,
            'completed' => $completed,
            'count' => 0,
        ];
    }
}
