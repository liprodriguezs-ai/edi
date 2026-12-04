<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Adds the subscription billing events. CatalogSeeder is the source of truth
     * for the rows; insertOrIgnore keeps both paths idempotent.
     */
    public function up(): void
    {
        $now = now();

        $billingEvent = fn (string $id, string $key, string $name, string $description, array $channels, int $order, bool $mandatory): array => [
            'id' => $id,
            'key' => $key,
            'name' => $name,
            'description' => $description,
            'category' => 'system',
            'audience' => 'staff',
            'supports_email' => false,
            'supports_push' => true,
            'supports_whatsapp' => true,
            'default_channels' => json_encode($channels),
            'order' => $order,
            'is_active' => true,
            'is_mandatory' => $mandatory,
            'is_hidden' => false,
            'created_at' => $now,
            'updated_at' => $now,
        ];

        DB::table('notification_event')->insertOrIgnore([
            $billingEvent('ed700005-0000-4000-8000-000000000001', 'subscription.payment_failed', 'Pago de suscripción rechazado', 'Se envía al propietario de la cuenta y a los administradores cuando Stripe no pudo cobrar la suscripción.', ['log', 'firebase_push'], 12, true),
            $billingEvent('ed700005-0000-4000-8000-000000000002', 'subscription.payment_action_required', 'Pago de suscripción pendiente de autorizar', 'Se envía cuando el banco pide confirmar el cobro de la suscripción (autenticación 3D Secure).', ['log', 'firebase_push'], 13, true),
            $billingEvent('ed700005-0000-4000-8000-000000000003', 'subscription.trial_ending', 'Prueba gratuita por terminar', 'Se envía unos días antes de que termine la prueba gratuita y se haga el primer cobro.', ['log', 'firebase_push'], 14, false),
            $billingEvent('ed700005-0000-4000-8000-000000000004', 'subscription.renewal_upcoming', 'Próxima renovación de la suscripción', 'Se envía unos días antes de que se renueve y cobre la suscripción.', ['log'], 15, false),
        ]);
    }

    /**
     * Removes the billing events added here.
     */
    public function down(): void
    {
        DB::table('notification_event')
            ->whereIn('id', [
                'ed700005-0000-4000-8000-000000000001',
                'ed700005-0000-4000-8000-000000000002',
                'ed700005-0000-4000-8000-000000000003',
                'ed700005-0000-4000-8000-000000000004',
            ])
            ->delete();
    }
};
