<?php

declare(strict_types=1);

namespace Tests\Feature\Cleanup;

use Illuminate\Database\Migrations\Migration;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * Data migrations that remove the condominium-template leftovers: notification
 * events, per-tenant `setting` rows, user notification-preference categories and
 * plan / base-module copy.
 * Each test seeds condominium and EDI rows, runs the migration's up() and checks
 * that only the condominium data is gone.
 */
final class CondoCleanupMigrationsTest extends TestCase
{
    use RefreshDatabase;
    use WithTenantSetup;

    private const SUBSCRIPTION_EVENT_KEYS = [
        'subscription.payment_failed',
        'subscription.payment_action_required',
        'subscription.trial_ending',
        'subscription.renewal_upcoming',
    ];

    public function test_events_migration_replaces_condominium_events_with_subscription_events(): void
    {
        DB::table('notification_event')->insert([
            'id' => (string) Str::uuid7(),
            'key' => 'visitor_at_gate',
            'name' => 'Visitante en caseta',
            'description' => 'Evento del condominio',
            'category' => 'access',
            'audience' => 'resident',
            'supports_email' => true,
            'supports_push' => true,
            'supports_whatsapp' => false,
            'default_channels' => json_encode(['log']),
            'order' => 99,
            'is_active' => true,
            'is_mandatory' => false,
            'is_hidden' => false,
        ]);

        $this->migration('Modules/Notification/database/migrations/2026_10_22_000001_replace_condominium_notification_events_with_subscription_events.php')->up();

        $this->assertFalse(DB::table('notification_event')->where('key', 'visitor_at_gate')->exists());
        $this->assertSame(
            4,
            DB::table('notification_event')->whereIn('key', self::SUBSCRIPTION_EVENT_KEYS)->count(),
        );
    }

    public function test_setting_migration_deletes_condominium_slugs_and_keeps_edi_slugs(): void
    {
        $tenant = $this->makeTenant('Cleanup Organization');

        $slugs = [
            'amenity_reservations.max_per_month',
            'collections.late_fee_percent',
            'package.notify_resident',
            'notification_template.visitor_at_gate',
            'appointments.reminder_hours',
            'notification_template.appointment.arrived',
            // Literal prefix match: an underscore in the prefix is not a wildcard.
            'amenityXreservations.max_per_month',
        ];

        foreach ($slugs as $slug) {
            DB::table('setting')->insert([
                'id' => (string) Str::uuid7(),
                'tenant_id' => $tenant->id,
                'name' => $slug,
                'slug' => $slug,
                'value' => '1',
                'type' => 'string',
            ]);
        }

        $this->migration('Modules/Setting/database/migrations/2026_10_23_000001_delete_condominium_setting_rows.php')->up();

        $remaining = DB::table('setting')->where('tenant_id', $tenant->id)->pluck('slug')->sort()->values()->all();

        $this->assertSame([
            'amenityXreservations.max_per_month',
            'appointments.reminder_hours',
            'notification_template.appointment.arrived',
        ], $remaining);
    }

    public function test_preference_migration_prunes_condominium_categories(): void
    {
        $mixed = $this->insertPreference(['collections' => ['push' => false], 'appointment' => ['push' => true]]);
        $condoOnly = $this->insertPreference(['amenities' => ['email' => false], 'chat' => ['push' => false]]);
        $ediOnly = $this->insertPreference(['follow_up' => ['push' => false]]);
        $allEnabled = $this->insertPreference(null);

        $this->migration('database/migrations/2026_10_23_000001_prune_condominium_categories_from_notification_preference.php')->up();

        $this->assertSame(['appointment' => ['push' => true]], $this->channelsOf($mixed));
        $this->assertNull($this->channelsOf($condoOnly));
        $this->assertSame(['follow_up' => ['push' => false]], $this->channelsOf($ediOnly));
        $this->assertNull($this->channelsOf($allEnabled));
    }

    public function test_plan_texts_migration_replaces_condominium_copy(): void
    {
        $basico = $this->insertPlan('basico', 'Plan Básico (1 a 25 casas).');
        $retired = $this->insertPlan('inicial', 'Plan Inicial (hasta 10 casas).');

        DB::table('billable_module')->insert([
            'id' => (string) Str::uuid7(),
            'key' => 'base',
            'name' => 'Base condominio',
            'description' => 'Cobranza, accesos y amenidades para tu condominio con casas.',
            'features' => json_encode(['Cobranza de cuotas por casa', 'Control de accesos']),
            'sort_order' => 0,
            'is_active' => true,
            'is_base' => true,
        ]);

        $this->migration('Modules/SubscriptionPlan/database/migrations/2026_10_24_000001_replace_condominium_plan_texts.php')->up();

        $this->assertSame(
            'Todo EDI para tu centro de salud: pacientes, Prueba EDI, agenda, estimulación temprana, seguimientos y reportes.',
            DB::table('billing_package')->where('id', $basico)->value('description'),
        );
        $this->assertSame(
            'Plan retirado: ya no se ofrece a nuevas organizaciones.',
            DB::table('billing_package')->where('id', $retired)->value('description'),
        );

        $base = DB::table('billable_module')->where('key', 'base')->first();
        $this->assertSame('Plan Base', $base->name);
        $this->assertSame(
            'Todo incluido: pacientes, prueba EDI, agenda, estimulación temprana, seguimientos, referencias y reportes.',
            $base->description,
        );
        $this->assertSame([
            'Expediente de pacientes de 1 a 71 meses',
            'Prueba EDI con resultado en semáforo calculado automáticamente',
            'Agenda de citas y control de asistencia',
            'Sesiones de estimulación temprana individuales y grupales',
            'Seguimientos y referencias a especialistas',
            'Reportes de tamizaje para el centro de salud',
        ], json_decode((string) $base->features, true));

        $texts = DB::table('billing_package')->pluck('description')
            ->merge([$base->description, (string) $base->features])
            ->implode(' ');
        $this->assertStringNotContainsStringIgnoringCase('casa', $texts);
    }

    private function insertPlan(string $key, string $description): string
    {
        $id = (string) Str::uuid7();

        DB::table('billing_package')->insert([
            'id' => $id,
            'key' => $key,
            'name' => ucfirst($key),
            'description' => $description,
            'sort_order' => 0,
            'is_active' => true,
            'is_public' => true,
        ]);

        return $id;
    }

    private function migration(string $relativePath): Migration
    {
        return require base_path($relativePath);
    }

    /**
     * @param  array<string, array<string, bool>>|null  $channels
     */
    private function insertPreference(?array $channels): string
    {
        $id = (string) Str::uuid7();

        DB::table('notification_preference')->insert([
            'id' => $id,
            'user_id' => (string) Str::uuid7(),
            'channels' => $channels === null ? null : json_encode($channels),
        ]);

        return $id;
    }

    /**
     * @return array<string, array<string, bool>>|null
     */
    private function channelsOf(string $id): ?array
    {
        $raw = DB::table('notification_preference')->where('id', $id)->value('channels');

        return $raw === null ? null : json_decode((string) $raw, true);
    }
}
