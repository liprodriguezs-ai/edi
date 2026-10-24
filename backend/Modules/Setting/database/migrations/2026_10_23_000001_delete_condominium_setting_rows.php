<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Deletes the per-tenant `setting` rows left behind by the condominium template
 * (amenity reservations, collections/delinquency, packages, access control,
 * complaints, …) plus the notification templates of the condominium events that
 * 2026_10_22_000001 already removed from the catalog. EDI never reads these slugs.
 *
 * Irreversible by design: the rows are dead configuration, there is nothing to
 * restore them into.
 */
return new class extends Migration
{
    /**
     * Slug prefixes owned by condominium modules. Matched literally (LIKE wildcards
     * escaped), so `collections.` never matches an unrelated slug.
     *
     * @var array<int, string>
     */
    private const CONDOMINIUM_SLUG_PREFIXES = [
        'amenity_reservations.',
        'amenities.',
        'collections.',
        'delinquency.',
        'treasury.',
        'package.',
        'packages.',
        'access.',
        'visitors.',
        'complaint.',
        'complaints.',
        'announcements.',
        'chat.',
        'projects.',
        'housing.',
        'board.',
    ];

    /**
     * Condominium notification event keys (same list as
     * 2026_10_22_000001_replace_condominium_notification_events_with_subscription_events).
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

    public function up(): void
    {
        $templateSlugs = array_map(
            static fn (string $key): string => 'notification_template.'.$key,
            self::CONDOMINIUM_EVENT_KEYS,
        );

        DB::table('setting')
            ->where(function ($query) use ($templateSlugs): void {
                $query->whereIn('slug', $templateSlugs);

                foreach (self::CONDOMINIUM_SLUG_PREFIXES as $prefix) {
                    $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $prefix);
                    $query->orWhere('slug', 'like', $escaped.'%');
                }
            })
            ->delete();
    }

    public function down(): void
    {
        // Irreversible: deleted condominium configuration has no EDI consumer.
    }
};
