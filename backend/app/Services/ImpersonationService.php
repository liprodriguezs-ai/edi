<?php

namespace App\Services;

use App\Models\Scopes\UserTenantScope;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;
use QCH\Core\Models\Role;

/**
 * Super-admin impersonation ("iniciar sesión como").
 *
 * The admin receives a short-lived ACCESS token of the target user. No refresh
 * token is minted and no cookie is set, so the admin's own refresh cookie stays
 * intact: discarding the in-memory token (leave, reload, expiry) returns the
 * browser to the admin's session. The token name carries the admin id, which
 * is how every later request knows it is being impersonated and by whom.
 */
class ImpersonationService
{
    public const TOKEN_PREFIX = 'impersonation:';

    /**
     * @return array{access_token: string, expires_in: int}
     */
    public function start(User $admin, User $target): array
    {
        if ($admin->is($target)) {
            throw ValidationException::withMessages(['user' => 'No puedes iniciar sesión como tú mismo.']);
        }

        if ($target->hasRole(Role::SLUG_SUPER_ADMIN)) {
            throw ValidationException::withMessages(['user' => 'No puedes iniciar sesión como otro super administrador.']);
        }

        if (! $target->auth_active) {
            throw ValidationException::withMessages(['user' => 'La cuenta del usuario está desactivada.']);
        }

        $minutes = (int) config('sanctum.expiration_impersonation_minutes', 60);

        // Named outside 'auth_token' on purpose: AuthController::pruneExcessTokens
        // only caps 'auth_token'/'refresh_token', so impersonating never displaces
        // one of the target's own device sessions.
        $accessToken = $target->createToken(
            self::TOKEN_PREFIX.$admin->id,
            $target->getPermissionsViaRoles()->pluck('name')->toArray(),
            now()->addMinutes($minutes),
        )->plainTextToken;

        Log::notice('Impersonation started', [
            'admin_id' => $admin->id,
            'admin_email' => $admin->email,
            'target_id' => $target->id,
            'target_email' => $target->email,
        ]);

        return [
            'access_token' => $accessToken,
            'expires_in' => $minutes * 60,
        ];
    }

    /**
     * Revokes the impersonation token in use. Returns false when the current
     * token is a regular session, which must not be ended through this path.
     */
    public function stop(?PersonalAccessToken $token): bool
    {
        $adminId = $this->impersonatorId($token);
        if ($adminId === null) {
            return false;
        }

        Log::notice('Impersonation ended', [
            'admin_id' => $adminId,
            'target_id' => $token->tokenable_id,
        ]);

        $token->delete();

        return true;
    }

    /**
     * An impersonation stays valid only while its admin still exists, is active
     * and is still a super admin: revoking the admin ends the impersonation now,
     * not when the token expires.
     */
    public function hasValidImpersonator(mixed $token): bool
    {
        $admin = $this->impersonator($token);

        return $admin !== null && $admin->auth_active && $admin->hasRole(Role::SLUG_SUPER_ADMIN);
    }

    public function isImpersonation(mixed $token): bool
    {
        return $this->impersonatorId($token) !== null;
    }

    /**
     * The admin behind an impersonation token, or null for a regular session.
     */
    public function impersonator(mixed $token): ?User
    {
        $adminId = $this->impersonatorId($token);

        return $adminId === null ? null : User::withoutGlobalScope(UserTenantScope::class)->find($adminId);
    }

    private function impersonatorId(mixed $token): ?string
    {
        if (! $token instanceof PersonalAccessToken || ! str_starts_with($token->name, self::TOKEN_PREFIX)) {
            return null;
        }

        $adminId = substr($token->name, strlen(self::TOKEN_PREFIX));

        return $adminId === '' ? null : $adminId;
    }
}
