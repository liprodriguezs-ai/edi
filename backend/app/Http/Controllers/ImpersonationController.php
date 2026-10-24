<?php

namespace App\Http\Controllers;

use App\Models\Scopes\UserTenantScope;
use App\Models\User;
use App\Services\ImpersonationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use QCH\Core\Models\Role;

/**
 * Super-admin "iniciar sesión como" from the user list.
 */
class ImpersonationController extends Controller
{
    public function __construct(private readonly ImpersonationService $impersonation) {}

    /**
     * Issues a short-lived access token of the target user. Only a super admin
     * on its OWN session may do it: an impersonation token cannot chain into
     * another impersonation.
     */
    public function start(Request $request, string $userId): JsonResponse
    {
        $admin = $request->user();

        if (! $admin->hasRole(Role::SLUG_SUPER_ADMIN)
            || $this->impersonation->isImpersonation($admin->currentAccessToken())) {
            return response()->json(['message' => 'No tienes permisos para realizar esta acción.'], 403);
        }

        // The super admin operates platform-wide, not inside one organization.
        $target = User::withoutGlobalScope(UserTenantScope::class)->findOrFail($userId);

        return response()->json(['data' => $this->impersonation->start($admin, $target)]);
    }

    /**
     * Ends the impersonation: revokes only the impersonation token. The admin's
     * refresh cookie is untouched, so the client recovers the admin session
     * with a regular auth/refresh.
     */
    public function stop(Request $request): JsonResponse
    {
        if (! $this->impersonation->stop($request->user()->currentAccessToken())) {
            return response()->json(['message' => 'La sesión actual no es una impersonación.'], 422);
        }

        return response()->json(['message' => 'Impersonación finalizada.']);
    }
}
