<?php

declare(strict_types=1);

namespace Tests\Feature\Notifications;

use App\Models\User;
use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Notification\Models\NotificationEvent;
use Modules\Notification\Models\NotificationSetting;
use Modules\Tenant\Models\Tenant;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * Per-organization notification configuration (GET/PUT api/config/notifications):
 * ability gates, hidden events, and the server-side rules the
 * NotificationSettingService enforces on save (unsupported channels stay off,
 * mandatory events stay active, hidden events are never configurable).
 */
final class NotificationConfigApiTest extends TestCase
{
    use RefreshDatabase;
    use WithTenantSetup;

    /** @var array<string> */
    protected $connectionsToTransact = [];

    private Tenant $tenant;

    private User $member;

    protected function setUp(): void
    {
        parent::setUp();

        (new CatalogSeeder)->run();

        $this->tenant = $this->makeTenant('Notification Config Organization');
        $this->member = $this->makeUser($this->tenant);
    }

    public function test_get_requires_read_setting(): void
    {
        $this->tenantRequest($this->token(['update.setting']), $this->tenant)
            ->getJson('/api/config/notifications')
            ->assertForbidden();
    }

    public function test_put_requires_update_setting(): void
    {
        $this->tenantRequest($this->token(['read.setting']), $this->tenant)
            ->putJson('/api/config/notifications', ['events' => [$this->entry('subscription.trial_ending', whatsapp: true)]])
            ->assertForbidden();

        $this->assertSame(0, $this->settingCount());
    }

    public function test_get_lists_visible_events_with_defaults_and_hides_system_events(): void
    {
        $response = $this->tenantRequest($this->token(['read.setting']), $this->tenant)
            ->getJson('/api/config/notifications')
            ->assertOk();

        $events = collect($response->json('data.events'))->keyBy('key');

        $this->assertFalse($events->has('trial_expired'));
        $this->assertTrue($events->has('subscription.payment_failed'));

        $trialEnding = $events->get('subscription.trial_ending');
        $this->assertTrue($trialEnding['is_active']);
        $this->assertTrue($trialEnding['channel_push']);
        $this->assertFalse($trialEnding['channel_email']);
        $this->assertFalse($trialEnding['channel_whatsapp']);
        $this->assertTrue($trialEnding['supports_whatsapp']);
        $this->assertFalse($trialEnding['supports_email']);
    }

    public function test_put_persists_channel_toggles(): void
    {
        $response = $this->tenantRequest($this->token(['update.setting']), $this->tenant)
            ->putJson('/api/config/notifications', [
                'events' => [$this->entry('subscription.trial_ending', isActive: false, push: false, whatsapp: true)],
            ])
            ->assertOk()
            ->assertJsonPath('message', 'Configuración de notificaciones actualizada.');

        $returned = collect($response->json('data.events'))->firstWhere('key', 'subscription.trial_ending');
        $this->assertFalse($returned['is_active']);
        $this->assertFalse($returned['channel_push']);
        $this->assertTrue($returned['channel_whatsapp']);

        $setting = $this->setting(NotificationEvent::SUBSCRIPTION_TRIAL_ENDING);
        $this->assertFalse((bool) $setting->is_active);
        $this->assertFalse((bool) $setting->channel_push);
        $this->assertTrue((bool) $setting->channel_whatsapp);
        $this->assertFalse((bool) $setting->channel_email);
    }

    public function test_put_never_enables_a_channel_the_event_does_not_support(): void
    {
        $this->tenantRequest($this->token(['update.setting']), $this->tenant)
            ->putJson('/api/config/notifications', [
                'events' => [$this->entry('subscription.renewal_upcoming', email: true)],
            ])
            ->assertOk();

        $this->assertFalse((bool) $this->setting(NotificationEvent::SUBSCRIPTION_RENEWAL_UPCOMING)->channel_email);
    }

    public function test_put_cannot_deactivate_a_mandatory_event(): void
    {
        $this->tenantRequest($this->token(['update.setting']), $this->tenant)
            ->putJson('/api/config/notifications', [
                'events' => [$this->entry('subscription.payment_failed', isActive: false)],
            ])
            ->assertOk();

        $this->assertTrue((bool) $this->setting(NotificationEvent::SUBSCRIPTION_PAYMENT_FAILED)->is_active);
    }

    public function test_put_ignores_a_hidden_event_key(): void
    {
        $this->tenantRequest($this->token(['update.setting']), $this->tenant)
            ->putJson('/api/config/notifications', [
                'events' => [$this->entry('trial_expired', isActive: false)],
            ])
            ->assertOk();

        $this->assertSame(0, $this->settingCount());
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    /**
     * @param  array<int, string>  $abilities
     */
    private function token(array $abilities): string
    {
        return $this->member->createToken('test', $abilities)->plainTextToken;
    }

    /**
     * @return array{key: string, is_active: bool, channel_email: bool, channel_push: bool, channel_whatsapp: bool}
     */
    private function entry(string $key, bool $isActive = true, bool $email = false, bool $push = true, bool $whatsapp = false): array
    {
        return [
            'key' => $key,
            'is_active' => $isActive,
            'channel_email' => $email,
            'channel_push' => $push,
            'channel_whatsapp' => $whatsapp,
        ];
    }

    private function setting(string $eventId): NotificationSetting
    {
        return NotificationSetting::withoutGlobalScopes()
            ->where('tenant_id', $this->tenant->id)
            ->where('notification_event_id', $eventId)
            ->firstOrFail();
    }

    private function settingCount(): int
    {
        return NotificationSetting::withoutGlobalScopes()
            ->where('tenant_id', $this->tenant->id)
            ->count();
    }
}
