<?php

declare(strict_types=1);

namespace Tests\Feature\Notifications;

use App\Models\Role;
use App\Models\User;
use App\Notifications\Channels\LogChannel;
use App\Notifications\Concerns\DispatchesNotifications;
use App\Notifications\Contracts\NotificationChannelInterface;
use App\Notifications\Services\NotificationDispatcher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Modules\Tenant\Models\Tenant;
use Spatie\Permission\PermissionRegistrar;
use Stancl\Tenancy\Events\TenantCreated;
use Tests\TestCase;

/**
 * Tenant-scoped role fan-out (cross-tenant leak pattern). Spatie roles are GLOBAL
 * in this project, so resolving recipients by role alone notifies the same role across ALL organizations. The canonical contract:
 *
 *   NotificationDispatcher::tenantRoleUserIds($tenant, $roles)  → membership ∩ role
 *   NotificationDispatcher::toTenantRole($tenant, $roles, ...)  → resolve + dispatch
 *   DispatchesNotifications::userIdsWithRole($roles)                  → same, current tenant
 *
 * An assistant/administrator of ANOTHER tenant with the same global role must NEVER be a
 * recipient.
 */
final class NotificationFanOutTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<string> */
    protected $connectionsToTransact = [];

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['assistant', 'administrator'] as $slug) {
            Role::firstOrCreate(['name' => $slug, 'guard_name' => 'api']);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    protected function tearDown(): void
    {
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        parent::tearDown();
    }

    private function makeTenant(string $name): Tenant
    {
        return Event::fakeFor(
            static fn (): Tenant => Tenant::create([
                'id' => (string) Str::uuid7(),
                'name' => $name,
                'status' => Tenant::STATUS_ACTIVO,
            ]),
            [TenantCreated::class],
        );
    }

    private function makeMember(Tenant $tenant, ?string $roleSlug = null): User
    {
        $user = User::withoutGlobalScopes()->create([
            'id' => (string) Str::uuid7(),
            'name' => 'FanOut '.Str::random(5),
            'email' => Str::random(10).'@test.com',
            'password' => Hash::make('secret1234'),
            'auth_active' => true,
        ]);

        $user->tenants()->attach($tenant->id);

        if ($roleSlug !== null) {
            $user->assignRole($roleSlug);
        }

        return $user;
    }

    /**
     * @return object{recipients: array<int, mixed>}
     */
    private function spyLogChannel(): object
    {
        $spy = new class implements NotificationChannelInterface
        {
            /** @var array<int, mixed> */
            public array $recipients = [];

            public function send(array $recipients, string $title, string $body, array $data = []): void
            {
                $this->recipients = array_merge($this->recipients, $recipients);
            }
        };

        $this->app->instance(LogChannel::class, $spy);

        return $spy;
    }

    /**
     * @return object harness exposing DispatchesNotifications::userIdsWithRole
     */
    private function roleResolverHarness(): object
    {
        return new class
        {
            use DispatchesNotifications;

            /**
             * @param  string|array<int, string>  $roles
             * @return array<int, string>
             */
            public function resolve(string|array $roles): array
            {
                return $this->userIdsWithRole($roles);
            }
        };
    }

    public function test_tenant_role_user_ids_only_returns_members_of_the_given_tenant(): void
    {
        $tenantA = $this->makeTenant('Organization A');
        $tenantB = $this->makeTenant('Organization B');

        $assistantA = $this->makeMember($tenantA, 'assistant');
        $assistantB = $this->makeMember($tenantB, 'assistant');
        $this->makeMember($tenantA); // member without the role — must not match

        $ids = app(NotificationDispatcher::class)->tenantRoleUserIds($tenantA, 'assistant');

        $this->assertSame([$assistantA->id], $ids);
        $this->assertNotContains($assistantB->id, $ids, 'Same global role in ANOTHER tenant must not resolve');
    }

    public function test_tenant_role_user_ids_accepts_tenant_id_string_and_multiple_roles(): void
    {
        $tenantA = $this->makeTenant('Organization A');
        $tenantB = $this->makeTenant('Organization B');

        $administratorA = $this->makeMember($tenantA, 'administrator');
        $assistantA = $this->makeMember($tenantA, 'assistant');
        $this->makeMember($tenantB, 'administrator');

        $ids = app(NotificationDispatcher::class)
            ->tenantRoleUserIds((string) $tenantA->id, ['administrator', 'assistant']);

        $this->assertEqualsCanonicalizing([$administratorA->id, $assistantA->id], $ids);
    }

    public function test_tenant_role_user_ids_with_unknown_role_returns_empty(): void
    {
        $tenantA = $this->makeTenant('Organization A');
        $this->makeMember($tenantA, 'assistant');

        $this->assertSame(
            [],
            app(NotificationDispatcher::class)->tenantRoleUserIds($tenantA, 'nonexistent_role'),
        );
    }

    public function test_to_tenant_role_dispatches_only_to_tenant_members(): void
    {
        $spy = $this->spyLogChannel();

        $tenantA = $this->makeTenant('Organization A');
        $tenantB = $this->makeTenant('Organization B');

        $assistantA = $this->makeMember($tenantA, 'assistant');
        $assistantB = $this->makeMember($tenantB, 'assistant');

        $delivered = app(NotificationDispatcher::class)->toTenantRole(
            $tenantA,
            'assistant',
            'Cita cancelada',
            'Se canceló una cita de la agenda.',
            ['category' => 'system'],
            ['log'],
        );

        $this->assertSame([$assistantA->id], $delivered);
        $this->assertContains($assistantA->id, $spy->recipients);
        $this->assertNotContains($assistantB->id, $spy->recipients, 'Cross-tenant assistant must not receive the dispatch');
    }

    public function test_to_tenant_role_without_recipients_dispatches_nothing(): void
    {
        $spy = $this->spyLogChannel();
        $tenantA = $this->makeTenant('Organization A');

        $delivered = app(NotificationDispatcher::class)->toTenantRole(
            $tenantA, 'assistant', 'Título', 'Cuerpo', [], ['log'],
        );

        $this->assertSame([], $delivered);
        $this->assertSame([], $spy->recipients);
    }

    // =========================================================================
    // DispatchesNotifications::userIdsWithRole — the shared helper every emitter uses
    // =========================================================================

    public function test_user_ids_with_role_is_scoped_to_the_current_tenant(): void
    {
        $tenantA = $this->makeTenant('Organization A');
        $tenantB = $this->makeTenant('Organization B');

        $assistantA = $this->makeMember($tenantA, 'assistant');
        $assistantB = $this->makeMember($tenantB, 'assistant');

        $ids = null;
        $tenantA->run(function () use (&$ids): void {
            $ids = $this->roleResolverHarness()->resolve('assistant');
        });

        $this->assertSame([$assistantA->id], $ids);
        $this->assertNotContains($assistantB->id, $ids);
    }

    public function test_user_ids_with_role_without_tenant_context_resolves_nobody(): void
    {
        $tenantA = $this->makeTenant('Organization A');
        $this->makeMember($tenantA, 'assistant');

        $this->assertSame(
            [],
            $this->roleResolverHarness()->resolve('assistant'),
            'Without a tenant context the helper must never fan out platform-wide',
        );
    }
}
