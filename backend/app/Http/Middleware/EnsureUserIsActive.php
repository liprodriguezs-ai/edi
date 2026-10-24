<?php

namespace App\Http\Middleware;

use App\Services\ImpersonationService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Enforces `auth_active` on EVERY authenticated request (sec-authn-10, §5.4 r4).
 *
 * Before this, auth_active was only checked at login/refresh, so a user
 * deactivated by an admin kept a working access token for up to 60 minutes.
 *
 * Also re-checks the super admin behind an impersonation token: an admin who
 * is deleted, deactivated or loses the role ends the impersonation at once.
 *
 * Must run AFTER auth:sanctum in the route middleware chain.
 */
class EnsureUserIsActive
{
    public function __construct(private readonly ImpersonationService $impersonation) {}

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && ! $user->auth_active) {
            return response()->json(['message' => 'Cuenta desactivada'], 403);
        }

        $token = $user?->currentAccessToken();
        if ($this->impersonation->isImpersonation($token) && ! $this->impersonation->hasValidImpersonator($token)) {
            $token->delete();

            return response()->json(['message' => 'La sesión de impersonación ya no es válida.'], 401);
        }

        return $next($request);
    }
}
