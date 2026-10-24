<?php

declare(strict_types=1);

namespace Tests\Feature\Billing;

use App\Listeners\StripeWebhookListener;
use App\Models\Role as AppRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Laravel\Cashier\Events\WebhookReceived;
use Modules\Notification\Models\Notification;
use Modules\Notification\Models\NotificationUser;
use Modules\Tenant\Models\Tenant;
use QCH\Core\Models\Role;
use QCH\Core\Support\TenantMoney;
use Spatie\Permission\PermissionRegistrar;
use Tests\Feature\Billing\Concerns\BillingMatrixFixtures;
use Tests\TestCase;

/**
 * SaaS billing notices driven by Stripe webhooks (S3): payment failed (deduped
 * per invoice), payment requires action (SCA), upcoming renewal and trial ending.
 * Each notice is an in-app notification for the account owner and the
 * administrators; only payment_failed changes the organization status.
 *
 * The listener is invoked directly with a crafted WebhookReceived payload — no
 * Stripe round-trip. Push delivery is queued, so the queue is faked.
 */
final class StripeBillingNoticeWebhookTest extends TestCase
{
    use BillingMatrixFixtures;
    use RefreshDatabase;

    /** @var array<string> */
    protected $connectionsToTransact = [];

    private const CUSTOMER_ID = 'cus_billing_notice';

    private Tenant $tenant;

    private User $owner;

    private User $administrator;

    private User $assistant;

    protected function setUp(): void
    {
        parent::setUp();

        Queue::fake();

        foreach ([Role::SLUG_ACCOUNT_OWNER, Role::SLUG_ADMINISTRATOR, 'assistant'] as $slug) {
            AppRole::firstOrCreate(['name' => $slug, 'guard_name' => 'api']);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->tenant = $this->makeTenant();
        $this->owner = $this->makeMember(Role::SLUG_ACCOUNT_OWNER);
        $this->owner->forceFill(['stripe_id' => self::CUSTOMER_ID])->save();
        $this->administrator = $this->makeMember(Role::SLUG_ADMINISTRATOR);
        $this->assistant = $this->makeMember('assistant');
    }

    protected function tearDown(): void
    {
        $this->cleanBillingTables();

        if (tenancy()->initialized) {
            tenancy()->end();
        }

        parent::tearDown();
    }

    // =========================================================================
    // invoice.payment_failed
    // =========================================================================

    public function test_payment_failed_blocks_the_organization_and_notifies_billing_contacts(): void
    {
        $this->dispatchWebhook('invoice.payment_failed', $this->invoice('in_failed_1', ['hosted_invoice_url' => 'https://invoice.stripe.com/i/in_failed_1']));

        $this->assertSame(Tenant::STATUS_PENDIENTE_PAGO, $this->tenant->fresh()->status);

        $this->assertNoticeCount('No pudimos cobrar tu suscripción', 1);
        // Owner + administrator; the assistant is not a billing contact.
        $this->assertEqualsCanonicalizing(
            [$this->administrator->id, $this->owner->id],
            $this->recipientsOf('No pudimos cobrar tu suscripción'),
        );
    }

    public function test_payment_failed_notifies_once_per_invoice(): void
    {
        $this->dispatchWebhook('invoice.payment_failed', $this->invoice('in_failed_retry'));
        // A Smart Retry of the SAME invoice arrives as a new event id.
        $this->dispatchWebhook('invoice.payment_failed', $this->invoice('in_failed_retry'));

        $this->assertNoticeCount('No pudimos cobrar tu suscripción', 1);

        $this->dispatchWebhook('invoice.payment_failed', $this->invoice('in_failed_other'));

        $this->assertNoticeCount('No pudimos cobrar tu suscripción', 2);
    }

    public function test_payment_failed_resolves_the_tenant_from_the_stripe_customer(): void
    {
        $this->dispatchWebhook('invoice.payment_failed', [
            'object' => ['id' => 'in_failed_customer', 'customer' => self::CUSTOMER_ID],
        ]);

        $this->assertSame(Tenant::STATUS_PENDIENTE_PAGO, $this->tenant->fresh()->status);
        $this->assertNoticeCount('No pudimos cobrar tu suscripción', 1);
    }

    // =========================================================================
    // Notification-only events
    // =========================================================================

    public function test_payment_action_required_notifies_without_changing_status(): void
    {
        $this->dispatchWebhook('invoice.payment_action_required', $this->invoice('in_sca'));

        $this->assertSame(Tenant::STATUS_ACTIVO, $this->tenant->fresh()->status);
        $this->assertNoticeCount('Confirma el pago de tu suscripción', 1);
    }

    public function test_upcoming_invoice_with_an_amount_sends_a_renewal_notice(): void
    {
        $this->dispatchWebhook('invoice.upcoming', $this->invoice(null, [
            'amount_due' => 150000,
            'next_payment_attempt' => now()->addDays(3)->timestamp,
        ]));

        $this->assertNoticeCount('Próxima renovación de tu suscripción', 1);

        $expectedAmount = $this->inTenant(static fn (): string => TenantMoney::format(150000));
        $message = $this->inTenant(fn (): ?string => Notification::query()
            ->where('title', 'Próxima renovación de tu suscripción')
            ->value('message'));

        $this->assertStringContainsString($expectedAmount, (string) $message);
        $this->assertSame(Tenant::STATUS_ACTIVO, $this->tenant->fresh()->status);
    }

    public function test_upcoming_invoice_with_nothing_due_sends_nothing(): void
    {
        $this->dispatchWebhook('invoice.upcoming', $this->invoice(null, ['amount_due' => 0]));

        $this->assertNoticeCount('Próxima renovación de tu suscripción', 0);
    }

    public function test_trial_will_end_sends_a_trial_notice(): void
    {
        $this->dispatchWebhook('customer.subscription.trial_will_end', [
            'object' => [
                'id' => 'sub_trial_notice',
                'customer' => self::CUSTOMER_ID,
                'metadata' => ['tenant_id' => $this->tenant->id],
                'trial_end' => now()->addDays(3)->timestamp,
            ],
        ]);

        $this->assertNoticeCount('Tu prueba gratuita está por terminar', 1);
    }

    public function test_unresolvable_tenant_sends_nothing_and_does_not_throw(): void
    {
        $this->dispatchWebhook('invoice.payment_failed', [
            'object' => ['id' => 'in_orphan', 'customer' => 'cus_unknown'],
        ]);

        $this->assertSame(Tenant::STATUS_ACTIVO, $this->tenant->fresh()->status);
        $this->assertSame(0, Notification::withoutGlobalScopes()->where('tenant_id', $this->tenant->id)->count());
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    private function makeMember(string $roleSlug): User
    {
        $user = User::create([
            'id' => (string) Str::uuid7(),
            'name' => 'Miembro '.Str::random(5),
            'email' => Str::lower(Str::random(10)).'@test.com',
            'auth_active' => true,
        ]);

        $user->tenants()->attach($this->tenant->id);
        $user->assignRole($roleSlug);

        return $user;
    }

    /**
     * Invoice webhook data whose subscription metadata points at the tenant.
     *
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    private function invoice(?string $invoiceId, array $extra = []): array
    {
        return [
            'object' => array_merge([
                'id' => $invoiceId,
                'customer' => self::CUSTOMER_ID,
                'subscription_details' => ['metadata' => ['tenant_id' => $this->tenant->id]],
            ], $extra),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function dispatchWebhook(string $type, array $data): void
    {
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        app(StripeWebhookListener::class)->handle(new WebhookReceived([
            'id' => 'evt_'.Str::lower(Str::random(16)),
            'type' => $type,
            'data' => $data,
        ]));
    }

    private function assertNoticeCount(string $title, int $expected): void
    {
        $count = Notification::withoutGlobalScopes()
            ->where('tenant_id', $this->tenant->id)
            ->where('title', $title)
            ->count();

        $this->assertSame($expected, $count, "Expected {$expected} '{$title}' notification(s).");
    }

    /**
     * Recipient user ids of the notification with that title.
     *
     * @return array<int, string>
     */
    private function recipientsOf(string $title): array
    {
        $notificationId = Notification::withoutGlobalScopes()
            ->where('tenant_id', $this->tenant->id)
            ->where('title', $title)
            ->value('id');

        return NotificationUser::withoutGlobalScopes()
            ->where('notification_id', $notificationId)
            ->pluck('user_id')
            ->all();
    }

    private function inTenant(callable $callback): mixed
    {
        $result = null;

        $this->tenant->run(function () use ($callback, &$result): void {
            $result = $callback();
        });

        return $result;
    }
}
