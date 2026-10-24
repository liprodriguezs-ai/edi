<?php

declare(strict_types=1);

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Modules\Tenant\Models\Tenant;
use QCH\Core\Models\Role;
use Stancl\Tenancy\Events\TenantCreated;
use Tests\TestCase;

/**
 * Super-admin impersonation: the platform admin signs in as a chosen user
 * with a short-lived access token, without touching either account's
 * refresh tokens, and can leave at any time.
 */
final class ImpersonationTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<string> */
    protected $connectionsToTransact = [];

    private function makeTenant(): Tenant
    {
        return Event::fakeFor(
            static fn (): Tenant => Tenant::create([
                'id' => (string) Str::uuid7(),
                'name' => 'Impersonation Tenant '.Str::random(4),
                'status' => Tenant::STATUS_ACTIVO,
            ]),
            [TenantCreated::class],
        );
    }

    private function makeUser(string $roleSlug, ?Tenant $tenant = null, bool $active = true): User
    {
        \App\Models\Role::firstOrCreate(['name' => $roleSlug, 'guard_name' => 'api']);

        $user = User::create([
            'name' => 'User '.Str::random(4),
            'email' => fake()->unique()->safeEmail(),
            'password' => Hash::make('secret1234'),
            'auth_active' => $active,
        ]);

        if ($tenant) {
            $user->tenants()->attach($tenant->id);
        }
        $user->assignRole($roleSlug);

        return $user;
    }

    private function adminToken(User $admin): string
    {
        return $admin->createToken('auth_token', ['*'], now()->addHour())->plainTextToken;
    }

    private function resetAuthState(): void
    {
        $this->app['auth']->forgetGuards();
        session()->flush();
    }

    public function test_super_admin_can_impersonate_a_user_and_me_reports_the_impersonator(): void
    {
        $admin = $this->makeUser(Role::SLUG_SUPER_ADMIN);
        $target = $this->makeUser(Role::SLUG_ACCOUNT_OWNER, $this->makeTenant());

        $response = $this->withToken($this->adminToken($admin))
            ->postJson("/api/user/{$target->id}/impersonate")
            ->assertOk()
            ->assertJsonStructure(['data' => ['access_token', 'expires_in']]);

        $token = $response->json('data.access_token');

        $this->resetAuthState();
        $this->withToken($token)
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.id', $target->id)
            ->assertJsonPath('data.impersonator.id', $admin->id)
            ->assertJsonPath('data.impersonator.name', $admin->name);

        // No refresh token is issued to the target and no cookie is set.
        $response->assertCookieMissing(config('sanctum.refresh_cookie.name', 'refresh_token'));
        $this->assertSame(0, $target->tokens()->where('name', 'refresh_token')->count());
    }

    public function test_regular_session_reports_no_impersonator(): void
    {
        $user = $this->makeUser(Role::SLUG_ACCOUNT_OWNER, $this->makeTenant());

        $this->withToken($this->adminToken($user))
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.impersonator', null);
    }

    public function test_non_super_admin_cannot_impersonate(): void
    {
        $tenant = $this->makeTenant();
        $owner = $this->makeUser(Role::SLUG_ACCOUNT_OWNER, $tenant);
        $target = $this->makeUser(Role::SLUG_ACCOUNT_OWNER, $tenant);

        $this->withToken($this->adminToken($owner))
            ->postJson("/api/user/{$target->id}/impersonate")
            ->assertForbidden();

        $this->assertSame(0, $target->tokens()->count());
    }

    public function test_super_admin_cannot_impersonate_another_super_admin_or_self(): void
    {
        $admin = $this->makeUser(Role::SLUG_SUPER_ADMIN);
        $otherAdmin = $this->makeUser(Role::SLUG_SUPER_ADMIN);
        $token = $this->adminToken($admin);

        $this->withToken($token)
            ->postJson("/api/user/{$otherAdmin->id}/impersonate")
            ->assertStatus(422);

        $this->withToken($token)
            ->postJson("/api/user/{$admin->id}/impersonate")
            ->assertStatus(422);

        $this->assertSame(0, $otherAdmin->tokens()->count());
    }

    public function test_cannot_impersonate_a_deactivated_user(): void
    {
        $admin = $this->makeUser(Role::SLUG_SUPER_ADMIN);
        $target = $this->makeUser(Role::SLUG_ACCOUNT_OWNER, $this->makeTenant(), active: false);

        $this->withToken($this->adminToken($admin))
            ->postJson("/api/user/{$target->id}/impersonate")
            ->assertStatus(422);

        $this->assertSame(0, $target->tokens()->count());
    }

    public function test_impersonating_does_not_displace_the_target_own_sessions(): void
    {
        $admin = $this->makeUser(Role::SLUG_SUPER_ADMIN);
        $target = $this->makeUser(Role::SLUG_ACCOUNT_OWNER, $this->makeTenant());

        for ($i = 0; $i < 3; $i++) {
            $target->createToken('auth_token', ['*'], now()->addHour());
            $target->createToken('refresh_token', ['refresh'], now()->addDays(7));
        }

        $this->withToken($this->adminToken($admin))
            ->postJson("/api/user/{$target->id}/impersonate")
            ->assertOk();

        $this->assertSame(3, $target->tokens()->where('name', 'auth_token')->count());
        $this->assertSame(3, $target->tokens()->where('name', 'refresh_token')->count());
    }

    public function test_stop_revokes_only_the_impersonation_token(): void
    {
        $admin = $this->makeUser(Role::SLUG_SUPER_ADMIN);
        $target = $this->makeUser(Role::SLUG_ACCOUNT_OWNER, $this->makeTenant());
        $target->createToken('refresh_token', ['refresh'], now()->addDays(7));
        $adminToken = $this->adminToken($admin);

        $token = $this->withToken($adminToken)
            ->postJson("/api/user/{$target->id}/impersonate")
            ->json('data.access_token');

        $this->resetAuthState();
        $this->withToken($token)
            ->postJson('/api/auth/impersonation/stop')
            ->assertOk()
            ->assertCookieMissing(config('sanctum.refresh_cookie.name', 'refresh_token'));

        $this->resetAuthState();
        $this->withToken($token)->getJson('/api/auth/me')->assertUnauthorized();

        $this->assertSame(1, $target->tokens()->where('name', 'refresh_token')->count());

        $this->resetAuthState();
        $this->withToken($adminToken)->getJson('/api/auth/me')->assertOk()
            ->assertJsonPath('data.user.id', $admin->id);
    }

    public function test_stop_is_rejected_for_a_regular_session(): void
    {
        $user = $this->makeUser(Role::SLUG_ACCOUNT_OWNER, $this->makeTenant());
        $token = $this->adminToken($user);

        $this->withToken($token)->postJson('/api/auth/impersonation/stop')->assertStatus(422);

        $this->assertSame(1, $user->tokens()->count());
    }

    public function test_logout_with_impersonation_token_keeps_target_refresh_tokens_and_admin_cookie(): void
    {
        $admin = $this->makeUser(Role::SLUG_SUPER_ADMIN);
        $target = $this->makeUser(Role::SLUG_ACCOUNT_OWNER, $this->makeTenant());
        $target->createToken('refresh_token', ['refresh'], now()->addDays(7));
        $adminRefresh = $admin->createToken('refresh_token', ['refresh'], now()->addDays(7))->plainTextToken;

        $token = $this->withToken($this->adminToken($admin))
            ->postJson("/api/user/{$target->id}/impersonate")
            ->json('data.access_token');

        $cookieName = config('sanctum.refresh_cookie.name', 'refresh_token');

        $this->resetAuthState();
        $this->withToken($token)
            ->withUnencryptedCookie($cookieName, $adminRefresh)
            ->postJson('/api/auth/logout')
            ->assertOk()
            ->assertCookieMissing($cookieName);

        $this->assertSame(1, $target->tokens()->where('name', 'refresh_token')->count());
        $this->assertSame(1, $admin->tokens()->where('name', 'refresh_token')->count());
        $this->assertSame(0, $target->tokens()->where('name', 'like', 'impersonation:%')->count());
    }

    public function test_impersonation_token_cannot_start_another_impersonation(): void
    {
        $admin = $this->makeUser(Role::SLUG_SUPER_ADMIN);
        $tenant = $this->makeTenant();
        $target = $this->makeUser(Role::SLUG_ACCOUNT_OWNER, $tenant);
        $other = $this->makeUser(Role::SLUG_ACCOUNT_OWNER, $tenant);

        $token = $this->withToken($this->adminToken($admin))
            ->postJson("/api/user/{$target->id}/impersonate")
            ->json('data.access_token');

        $this->resetAuthState();
        $this->withToken($token)
            ->postJson("/api/user/{$other->id}/impersonate")
            ->assertForbidden();
    }

    /**
     * @return array{0: User, 1: User, 2: string}
     */
    private function startImpersonation(): array
    {
        $admin = $this->makeUser(Role::SLUG_SUPER_ADMIN);
        $target = $this->makeUser(Role::SLUG_ACCOUNT_OWNER, $this->makeTenant());

        $token = $this->withToken($this->adminToken($admin))
            ->postJson("/api/user/{$target->id}/impersonate")
            ->json('data.access_token');

        $this->resetAuthState();

        return [$admin, $target, $token];
    }

    public function test_impersonation_ends_when_the_admin_loses_the_super_admin_role(): void
    {
        [$admin, $target, $token] = $this->startImpersonation();

        $admin->removeRole(Role::SLUG_SUPER_ADMIN);

        $this->withToken($token)->getJson('/api/auth/me')->assertUnauthorized();
        $this->assertSame(0, $target->tokens()->where('name', 'like', 'impersonation:%')->count());
    }

    public function test_impersonation_ends_when_the_admin_is_deactivated(): void
    {
        [$admin, , $token] = $this->startImpersonation();

        $admin->forceFill(['auth_active' => false])->save();
        // The save runs GlobalObserver, which resolves (and caches) the guard.
        $this->resetAuthState();

        $this->withToken($token)->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_impersonation_ends_when_the_admin_is_deleted(): void
    {
        [$admin, , $token] = $this->startImpersonation();

        $admin->delete();
        $this->resetAuthState();

        $this->withToken($token)->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_impersonation_token_cannot_be_used_to_refresh(): void
    {
        [, , $token] = $this->startImpersonation();

        $this->withToken($token)->postJson('/api/auth/refresh')->assertUnauthorized();
    }

    public function test_impersonation_token_expires(): void
    {
        [, , $token] = $this->startImpersonation();

        $this->travel((int) config('sanctum.expiration_impersonation_minutes', 60) + 1)->minutes();

        $this->withToken($token)->getJson('/api/auth/me')->assertUnauthorized();
    }
}
