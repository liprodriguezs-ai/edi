<?php

namespace Modules\Notification\Models;

use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use QCH\Core\Models\CentralCatalogModel;
use QCH\Core\Models\GlobalObserver;

/**
 * Central catalog of all notifiable events in EDI.
 *
 * Rows are seeded once by CatalogSeeder::seedNotificationEvents() and
 * are read-only for tenant/organization roles. Code references events by the
 * stable UUID constants (e.g. NotificationEvent::APPOINTMENT_ARRIVED).
 *
 * @property string $id
 * @property string $key
 * @property string $name
 * @property string|null $description
 * @property string $category
 * @property string $audience recipient vocabulary of the catalog row (EDI events use 'board' = organization staff)
 * @property bool $supports_email
 * @property bool $supports_push
 * @property bool $supports_whatsapp
 * @property array<int, string> $default_channels
 * @property int $order
 * @property bool $is_active
 * @property bool $is_mandatory
 * @property bool $is_hidden
 */
#[ObservedBy([GlobalObserver::class])]
class NotificationEvent extends CentralCatalogModel
{
    use HasFactory;

    protected $table = 'notification_event';

    // ── Stable UUID constants ─────────────────────────────────────────────────

    /** Notification sent to the organization administrator(s) when a module trial expires. */
    public const TRIAL_EXPIRED = '2f3a4b5c-6d7e-4f8a-9b0c-1d2e3f4a5b6c';

    // ── Historical (template leftovers) ───────────────────────────────────────
    // These events are not seeded nor emitted by EDI. The constants survive only
    // because an already-shipped migration references them by name.

    /** @deprecated Referenced only by historical migration 2026_07_19_000001; do not use. */
    public const AMENITY_RESERVATION_CREATED = 'dd670ac6-a9ab-4f71-bb35-c865555fabf0';

    /** @deprecated Referenced only by historical migration 2026_07_19_000001; do not use. */
    public const AMENITY_RESERVATION_APPROVED = 'c7d5496e-c4fe-4858-9a77-fcc7b95081dd';

    /** @deprecated Referenced only by historical migration 2026_07_19_000001; do not use. */
    public const AMENITY_RESERVATION_PAYMENT_CONFIRMED = '20d7525e-fa8f-4687-8e07-328c5a031cf4';

    /** @deprecated Referenced only by historical migration 2026_07_19_000001; do not use. */
    public const AMENITY_RESERVATION_PAYMENT_REJECTED = '292eb906-b145-45c1-9b7a-c07fbe8adf46';

    /** @deprecated Referenced only by historical migration 2026_07_19_000001; do not use. */
    public const AMENITY_RESERVATION_SURCHARGE_ADDED = '2055aa61-bd3f-4408-9785-0fba454f8015';

    // ── FollowUp (edi-followup-and-referral) ──────────────────────────────────

    /** Notification to organization administrators when a referral to a specialist is created. */
    public const REFERRAL_CREATED = 'ed500003-0000-4000-8000-000000000001';

    // ── Agenda (odd/tasks/edi-agenda.md) ──────────────────────────────────────

    /** Notification to the practitioner when front desk marks their patient as arrived. */
    public const APPOINTMENT_ARRIVED = 'ed600004-0000-4000-8000-000000000001';

    // ── Subscription billing (odd/tasks/subscription-management-gaps.md S3) ───

    /** Stripe could not charge the organization's subscription. */
    public const SUBSCRIPTION_PAYMENT_FAILED = 'ed700005-0000-4000-8000-000000000001';

    /** The bank requires the customer to confirm the subscription charge (SCA / 3D Secure). */
    public const SUBSCRIPTION_PAYMENT_ACTION_REQUIRED = 'ed700005-0000-4000-8000-000000000002';

    /** The free trial ends in a few days and the first charge follows. */
    public const SUBSCRIPTION_TRIAL_ENDING = 'ed700005-0000-4000-8000-000000000003';

    /** The subscription renews (and is charged) in a few days. */
    public const SUBSCRIPTION_RENEWAL_UPCOMING = 'ed700005-0000-4000-8000-000000000004';

    // ── Model definition ──────────────────────────────────────────────────────

    protected $fillable = [
        'id',
        'key',
        'name',
        'description',
        'category',
        'audience',
        'supports_email',
        'supports_push',
        'supports_whatsapp',
        'default_channels',
        'order',
        'is_active',
        'is_mandatory',
        'is_hidden',
    ];

    protected function casts(): array
    {
        return [
            'supports_email' => 'boolean',
            'supports_push' => 'boolean',
            'supports_whatsapp' => 'boolean',
            'default_channels' => 'array',
            'order' => 'integer',
            'is_active' => 'boolean',
            'is_mandatory' => 'boolean',
            'is_hidden' => 'boolean',
        ];
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    /**
     * Look up a notification event by its machine-readable key slug.
     *
     * Since NotificationEvent extends CentralCatalogModel (Cachable), repeated
     * calls with the same key are served from cache when caching is enabled.
     */
    public static function findByKey(string $key): ?self
    {
        return static::where('key', $key)->first();
    }

    // ── Relationships ─────────────────────────────────────────────────────────

    /**
     * Per-organization notification settings for this event.
     *
     * WARNING — TenantScope is not applied here because NotificationEvent is a
     * central model (no BelongsToTenant). The HasMany crosses into the tenant-scoped
     * notification_setting table, which DOES carry tenant_id, but without an active
     * tenant context (e.g. queued jobs or super-admin requests without X-Tenant-Id)
     * this relation returns rows from ALL tenants.
     *
     * Always call this relation inside an initialized tenant context, or scope it
     * explicitly: `$event->settings()->where('tenant_id', tenant('id'))->get()`.
     */
    public function settings(): HasMany
    {
        return $this->hasMany(NotificationSetting::class, 'notification_event_id');
    }
}
