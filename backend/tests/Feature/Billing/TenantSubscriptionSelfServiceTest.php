<?php

declare(strict_types=1);

namespace Tests\Feature\Billing;

use App\Models\Role as AppRole;
use App\Models\Subscription as CashierSubscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Modules\SubscriptionPlan\Models\BillableModule;
use Modules\SubscriptionPlan\Models\BillingPackage;
use Modules\SubscriptionPlan\Models\PlanModulePrice;
use Modules\SubscriptionPlan\Models\TenantEntitlement;
use Modules\Tenant\Models\Tenant;
use QCH\Core\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\Feature\Billing\Concerns\BillingMatrixFixtures;
use Tests\TestCase;

/**
 * Tenant self-service subscription API (api/config/subscription*), restored in
 * TenantSubscriptionController.
 *
 * Covers the guard paths that run BEFORE any Stripe call (ability, account-owner
 * gate, missing / non-cancelled subscription, no live multi-item subscription,
 * validation) plus the MANUAL plan change, which never touches Stripe. The card
 * paths that call Stripe (portal URL, cancel, resume, swap) are not exercised here.
 */
final class TenantSubscriptionSelfServiceTest extends TestCase
{
    use BillingMatrixFixtures;
    use RefreshDatabase;

    /** @var array<string> */
    protected $connectionsToTransact = [];

    private Tenant $tenant;

    private User $owner;

    private User $administrator;

    private BillingPackage $plan;

    private BillableModule $base;

    protected function setUp(): void
    {
        parent::setUp();

        AppRole::firstOrCreate(['name' => Role::SLUG_ACCOUNT_OWNER, 'guard_name' => 'api']);
        AppRole::firstOrCreate(['name' => Role::SLUG_ADMINISTRATOR, 'guard_name' => 'api']);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->tenant = $this->makeTenant(['payment_method' => Tenant::PAYMENT_METHOD_TRANSFER]);
        $this->owner = $this->makeMember(Role::SLUG_ACCOUNT_OWNER);
        $this->administrator = $this->makeMember(Role::SLUG_ADMINISTRATOR);

        $this->base = $this->makeBillableModule('base', 'Plan Base', [], isBase: true);
        $this->plan = $this->makePlan('esencial');
        $this->makePlanModulePrice($this->plan, $this->base, PlanModulePrice::INTERVAL_MONTH, 95000);
    }

    protected function tearDown(): void
    {
        $this->cleanBillingTables();
        DB::table('subscriptions')->delete();

        if (tenancy()->initialized) {
            tenancy()->end();
        }

        parent::tearDown();
    }

    // =========================================================================
    // GET config/subscription
    // =========================================================================

    public function test_summary_requires_manage_subscription(): void
    {
        $this->actingRequest($this->owner, ['read.setting'])
            ->getJson('/api/config/subscription')
            ->assertForbidden();
    }

    public function test_summary_returns_the_manual_plan_without_a_stripe_subscription(): void
    {
        $this->grantManualBase();

        $response = $this->actingRequest($this->administrator)
            ->getJson('/api/config/subscription')
            ->assertOk()
            ->assertJsonStructure(['data' => ['status', 'current_plan', 'subscription', 'multi_item', 'is_multi_item', 'trials', 'quotas']]);

        $this->assertSame(Tenant::STATUS_ACTIVO, $response->json('data.status'));
        $this->assertSame('esencial', $response->json('data.current_plan.key'));
        $this->assertSame(TenantEntitlement::SOURCE_MANUAL, $response->json('data.current_plan.source'));
        $this->assertSame(PlanModulePrice::INTERVAL_MONTH, $response->json('data.current_plan.interval'));
        $this->assertSame(95000, $response->json('data.current_plan.total'));
        $this->assertSame('MXN', $response->json('data.current_plan.currency'));
        $this->assertNull($response->json('data.subscription'));
        $this->assertNull($response->json('data.multi_item'));
        $this->assertFalse($response->json('data.is_multi_item'));
        $this->assertSame([], $response->json('data.trials'));
    }

    // =========================================================================
    // Account-owner gate on billing mutations
    // =========================================================================

    public function test_billing_mutations_reject_a_caller_who_is_not_the_account_owner(): void
    {
        $this->grantManualBase();
        $this->makePublicPlan('profesional', 120000);

        $requests = [
            ['GET', '/api/config/subscription/portal', []],
            ['POST', '/api/config/subscription/cancel', []],
            ['POST', '/api/config/subscription/resume', []],
            ['POST', '/api/config/subscription/change-billing-plan', ['plan_key' => 'profesional']],
        ];

        foreach ($requests as [$method, $uri, $body]) {
            $this->actingRequest($this->administrator)
                ->json($method, $uri, $body)
                ->assertForbidden()
                ->assertJsonPath('code', 'not_account_owner');
        }

        // The rejected plan change wrote nothing.
        $this->assertSame($this->plan->id, $this->entitlement()->billing_package_id);
    }

    public function test_cancel_returns_404_when_the_owner_has_no_subscription(): void
    {
        $this->actingRequest($this->owner)
            ->postJson('/api/config/subscription/cancel')
            ->assertNotFound()
            ->assertJsonPath('message', 'No hay una suscripción para cancelar.');
    }

    public function test_resume_returns_409_when_the_subscription_is_not_on_grace_period(): void
    {
        CashierSubscription::create([
            'user_id' => $this->owner->id,
            'type' => 'default',
            'stripe_id' => 'sub_self_service_active',
            'stripe_status' => 'active',
            'stripe_price' => 'price_self_service',
            'quantity' => 1,
        ]);

        $this->actingRequest($this->owner)
            ->postJson('/api/config/subscription/resume')
            ->assertStatus(409)
            ->assertJsonPath('message', 'La suscripción no se puede reactivar. Inicia una nueva suscripción.');

        $this->assertDatabaseHas('subscriptions', [
            'stripe_id' => 'sub_self_service_active',
            'stripe_status' => 'active',
            'ends_at' => null,
        ]);
    }

    // =========================================================================
    // Interval change / preview
    // =========================================================================

    public function test_change_interval_returns_409_without_a_live_multi_item_subscription(): void
    {
        $this->grantManualBase();

        $this->actingRequest($this->owner)
            ->postJson('/api/config/subscription/change-interval', ['interval' => PlanModulePrice::INTERVAL_YEAR])
            ->assertStatus(409)
            ->assertJsonPath('code', 'no_multi_item_subscription');

        $this->assertSame(PlanModulePrice::INTERVAL_MONTH, $this->entitlement()->interval);
    }

    public function test_preview_rejects_an_unknown_change_type(): void
    {
        $this->actingRequest($this->owner)
            ->postJson('/api/config/subscription/preview', ['change_type' => 'change_plan', 'interval' => PlanModulePrice::INTERVAL_YEAR])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['change_type']);
    }

    // =========================================================================
    // Billing plan change (manual organization — no Stripe)
    // =========================================================================

    public function test_change_billing_plan_repoints_a_manual_organization_to_another_public_plan(): void
    {
        $this->grantManualBase();
        $target = $this->makePublicPlan('profesional', 120000);

        $this->actingRequest($this->owner)
            ->postJson('/api/config/subscription/change-billing-plan', ['plan_key' => 'profesional'])
            ->assertOk()
            ->assertJsonPath('message', 'Plan actualizado.')
            ->assertJsonPath('data.billing_package_id', $target->id)
            ->assertJsonPath('data.subscription', null);

        $this->assertSame($target->id, $this->tenant->fresh()->billing_package_id);

        $entitlement = $this->entitlement();
        $this->assertSame($target->id, $entitlement->billing_package_id);
        $this->assertSame(TenantEntitlement::SOURCE_MANUAL, $entitlement->source);
    }

    public function test_change_billing_plan_rejects_a_hidden_or_unknown_plan(): void
    {
        $this->grantManualBase();
        $this->makePublicPlan('esencial_pref', 31500, ['is_public' => false]);

        foreach (['esencial_pref', 'no_existe'] as $planKey) {
            $this->actingRequest($this->owner)
                ->postJson('/api/config/subscription/change-billing-plan', ['plan_key' => $planKey])
                ->assertUnprocessable()
                ->assertJsonPath('message', 'El plan seleccionado no está disponible.');
        }

        $this->assertSame($this->plan->id, $this->entitlement()->billing_package_id);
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
            'password' => Hash::make('secret1234'),
            'auth_active' => true,
        ]);

        $user->tenants()->attach($this->tenant->id);
        $user->assignRole($roleSlug);

        return $user;
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function makePublicPlan(string $key, int $monthAmount, array $overrides = []): BillingPackage
    {
        $plan = $this->makePlan($key, $overrides);
        $this->makePlanModulePrice($plan, $this->base, PlanModulePrice::INTERVAL_MONTH, $monthAmount);

        return $plan;
    }

    private function grantManualBase(): TenantEntitlement
    {
        return TenantEntitlement::create([
            'tenant_id' => $this->tenant->id,
            'billable_module_id' => $this->base->id,
            'billing_package_id' => $this->plan->id,
            'source' => TenantEntitlement::SOURCE_MANUAL,
            'interval' => PlanModulePrice::INTERVAL_MONTH,
            'quantity' => 1,
            'expires_at' => now()->addMonth(),
        ]);
    }

    private function entitlement(): TenantEntitlement
    {
        return TenantEntitlement::query()
            ->where('tenant_id', $this->tenant->id)
            ->where('billable_module_id', $this->base->id)
            ->firstOrFail();
    }

    /**
     * Tenant-scoped, token-authenticated request. Guards are flushed so every
     * call re-resolves its own bearer token.
     *
     * @param  array<int, string>  $abilities
     */
    private function actingRequest(User $user, array $abilities = ['manage.subscription']): self
    {
        $this->app['auth']->forgetGuards();

        if (tenancy()->initialized) {
            tenancy()->end();
        }

        $token = $user->createToken('test', $abilities)->plainTextToken;

        return $this->withToken($token)->withHeader('X-Tenant-Id', $this->tenant->id);
    }
}
