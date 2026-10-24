<?php

namespace Modules\Clinic\Services;

use Illuminate\Support\Facades\DB;
use Modules\Clinic\Models\HealthCenter;

/**
 * For now every organization operates a single health center. This resolves
 * it for the current tenant, creating it from the organization name the first
 * time it is needed (the admin completes CLUES, municipality and address later).
 */
class CurrentHealthCenter
{
    public function get(): HealthCenter
    {
        $existing = $this->oldest();
        if ($existing !== null) {
            return $existing;
        }

        return DB::transaction(function (): HealthCenter {
            // Serializes the first-time creation per tenant so two concurrent
            // requests cannot each create a center.
            DB::select('SELECT pg_advisory_xact_lock(hashtext(?))', ['health_center:'.tenant('id')]);

            return $this->oldest() ?? HealthCenter::query()->create([
                'name' => tenant('name') ?: 'Centro de salud',
                'is_active' => true,
            ]);
        });
    }

    public function id(): string
    {
        return $this->get()->getKey();
    }

    public function exists(): bool
    {
        return HealthCenter::query()->exists();
    }

    private function oldest(): ?HealthCenter
    {
        return HealthCenter::query()->oldest()->oldest('id')->first();
    }
}
