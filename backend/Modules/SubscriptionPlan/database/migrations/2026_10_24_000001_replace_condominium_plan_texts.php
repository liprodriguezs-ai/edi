<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Modules\SubscriptionPlan\Services\PlanPricingService;

/**
 * Replace the condominium copy still stored in existing databases: plan
 * descriptions ("Plan Básico (1 a 25 casas).") and the base module's description
 * and feature bullets (cobranza, accesos, amenidades…). The plans were retired by
 * 2026_10_22_200000, which changed prices and flags but not the texts.
 *
 * The values are a snapshot of PlanModuleMatrixSeeder (source of truth for a
 * fresh database, where this migration is a no-op because the rows do not exist
 * yet). Data-only migration — no schema change, so no columns to comment.
 *
 * Not reversible: down() does not restore the condominium copy.
 */
return new class extends Migration
{
    private const BASIC_DESCRIPTION = 'Todo EDI para tu centro de salud: pacientes, Prueba EDI, agenda, estimulación temprana, seguimientos y reportes.';

    private const RETIRED_DESCRIPTION = 'Plan retirado: ya no se ofrece a nuevas organizaciones.';

    /** @var list<string> */
    private const RETIRED_KEYS = ['inicial', 'esencial', 'avanzado', 'premium', 'a_medida'];

    private const BASE_MODULE_DESCRIPTION = 'Todo incluido: pacientes, prueba EDI, agenda, estimulación temprana, seguimientos, referencias y reportes.';

    /** @var list<string> */
    private const BASE_FEATURES = [
        'Expediente de pacientes de 1 a 71 meses',
        'Prueba EDI con resultado en semáforo calculado automáticamente',
        'Agenda de citas y control de asistencia',
        'Sesiones de estimulación temprana individuales y grupales',
        'Seguimientos y referencias a especialistas',
        'Reportes de tamizaje para el centro de salud',
    ];

    public function up(): void
    {
        $now = now();

        DB::table('billing_package')
            ->where('key', 'basico')
            ->update(['description' => self::BASIC_DESCRIPTION, 'updated_at' => $now]);

        DB::table('billing_package')
            ->whereIn('key', self::RETIRED_KEYS)
            ->update(['description' => self::RETIRED_DESCRIPTION, 'updated_at' => $now]);

        DB::table('billable_module')
            ->where('key', 'base')
            ->update([
                'name' => 'Plan Base',
                'description' => self::BASE_MODULE_DESCRIPTION,
                'features' => json_encode(self::BASE_FEATURES, JSON_UNESCAPED_UNICODE),
                'updated_at' => $now,
            ]);

        Cache::forget(PlanPricingService::PLAN_CATALOG_CACHE_KEY);
    }

    /**
     * The condominium copy is intentionally not restored.
     */
    public function down(): void {}
};
