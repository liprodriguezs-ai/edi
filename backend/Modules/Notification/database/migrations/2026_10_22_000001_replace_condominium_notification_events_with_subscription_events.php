<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Condominium-template events with no emitter in EDI. Deleting them cascades
     * their per-tenant notification_setting rows (FK ON DELETE CASCADE).
     *
     * @var array<int, string>
     */
    private const CONDOMINIUM_EVENT_KEYS = [
        'payment_due_reminder',
        'payment_registered',
        'payment_accepted',
        'payment_rejected',
        'charge_overdue',
        'charge_created',
        'visitor_at_gate',
        'new_board',
        'payment_registered_direct',
        'project_contribution_reminder',
        'amenity_reservation.created',
        'amenity_reservation.approved',
        'amenity_reservation.rejected',
        'amenity_reservation.payment_required',
        'amenity_reservation.deposit_confirmed',
        'amenity_reservation.payment_confirmed',
        'amenity_reservation.payment_rejected',
        'amenity_reservation.cancelled',
        'amenity_reservation.surcharge_added',
        'amenity_reservation.payment_reminder',
        'amenity_reservation.expired',
        'complaint_created',
        'complaint_assigned',
        'complaint_status_changed',
        'complaint_message',
    ];

    /**
     * Existing databases: drop the condominium events and add the subscription
     * billing events. A fresh database gets the same end state from CatalogSeeder
     * (source of truth for the rows); insertOrIgnore keeps both paths idempotent.
     */
    public function up(): void
    {
        DB::table('notification_event')
            ->whereIn('key', self::CONDOMINIUM_EVENT_KEYS)
            ->delete();

        $now = now();

        $billingEvent = fn (string $id, string $key, string $name, string $description, array $channels, int $order, bool $mandatory): array => [
            'id' => $id,
            'key' => $key,
            'name' => $name,
            'description' => $description,
            'category' => 'system',
            'audience' => 'board',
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
     * The deleted condominium rows are not restored (they have no emitter); only
     * the billing events added here are removed.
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
