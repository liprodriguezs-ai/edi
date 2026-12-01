<?php

declare(strict_types=1);

namespace Tests\Feature\Security;

use App\Models\Role as SpatieRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use QCH\Core\Models\Role;
use Tests\TestCase;

/**
 * Role::assignableSlugsFor() is the security boundary for granting roles
 * (POST/PUT /api/user). EDI organizations only hand out `administrator` and
 * `assistant`; nobody below the administrator tier may grant anything.
 */
final class AssignableRolesTest extends TestCase
{
    use RefreshDatabase;

    private function makeUserWithRole(string $role): User
    {
        SpatieRole::firstOrCreate(['name' => $role, 'guard_name' => 'api']);

        $user = User::create([
            'name' => 'Test '.Str::random(5),
            'email' => Str::random(10).'@test.com',
            'password' => Hash::make('secret1234'),
            'auth_active' => true,
        ]);
        $user->assignRole($role);

        return $user;
    }

    public function test_administrator_may_grant_only_the_edi_organization_roles(): void
    {
        $admin = $this->makeUserWithRole(Role::SLUG_ADMINISTRATOR);

        $this->assertSame(
            [Role::SLUG_ADMINISTRATOR, Role::SLUG_PRACTITIONER, Role::SLUG_ASSISTANT],
            Role::assignableSlugsFor($admin),
        );
    }

    public function test_a_non_admin_may_grant_no_role(): void
    {
        $assistant = $this->makeUserWithRole(Role::SLUG_ASSISTANT);

        $this->assertSame([], Role::assignableSlugsFor($assistant));
        $this->assertFalse(Role::canAssignSlug($assistant, Role::SLUG_ASSISTANT));
    }

    public function test_no_actor_may_grant_no_role(): void
    {
        $this->assertSame([], Role::assignableSlugsFor(null));
    }

    public function test_condominium_roles_are_not_assignable_even_by_the_super_admin(): void
    {
        $superAdmin = $this->makeUserWithRole(Role::SLUG_SUPER_ADMIN);

        $assignable = Role::assignableSlugsFor($superAdmin);

        foreach (['president', 'treasurer', 'secretary', 'vocal', 'oversight_committee', 'security', 'operations_staff', 'resident', 'renter'] as $condoSlug) {
            $this->assertNotContains($condoSlug, $assignable);
        }
    }
}
