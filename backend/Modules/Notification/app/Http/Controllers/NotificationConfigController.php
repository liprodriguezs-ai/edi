<?php

namespace Modules\Notification\Http\Controllers;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\Notification\Services\NotificationSettingService;
use QCH\Core\Http\Controllers\Controller;

/**
 * Per-organization notification configuration (api/config/notifications).
 *
 * Lets an organization decide, per event, whether it is active and which
 * delivery channels it uses (email, push, WhatsApp). Restored from the former
 * Configuration module (deleted in 018c96f) with the same body contract; gated by the tenant settings abilities
 * (read.setting / update.setting) because read/update.configuration no longer
 * exist in the permission catalog.
 *
 * Custom-action controller: it does NOT call parent::__construct() (no Orion
 * model), and its actions avoid Orion's CRUD method names.
 */
class NotificationConfigController extends Controller
{
    public function __construct(private readonly NotificationSettingService $settingService) {}

    /**
     * GET /config/notifications — every visible event with the organization's
     * channels (event defaults when the organization has no row).
     */
    public function current(): JsonResponse
    {
        $this->requireAbility('read.setting');

        return response()->json(['data' => $this->settingService->allForTenant()]);
    }

    /**
     * PUT /config/notifications — upsert per-event configuration.
     * Body: { events: [ { key, is_active, channel_email, channel_push,
     * channel_whatsapp } ] }. Hidden events and channels the event does not
     * support are ignored by NotificationSettingService.
     */
    public function save(Request $request): JsonResponse
    {
        $this->requireAbility('update.setting');

        $validated = $request->validate([
            'events' => ['required', 'array'],
            'events.*.key' => ['required', 'string'],
            'events.*.is_active' => ['required', 'boolean'],
            'events.*.channel_email' => ['required', 'boolean'],
            'events.*.channel_push' => ['required', 'boolean'],
            'events.*.channel_whatsapp' => ['required', 'boolean'],
        ]);

        $this->settingService->updateForTenant($validated['events']);

        return response()->json([
            'message' => 'Configuración de notificaciones actualizada.',
            'data' => $this->settingService->allForTenant(),
        ]);
    }

    /**
     * @throws AuthorizationException
     */
    private function requireAbility(string $ability): void
    {
        $user = auth()->guard('sanctum')->user();

        if (! $user || ! ($user->tokenCan($ability) || $user->tokenCan('*'))) {
            throw new AuthorizationException('Unauthorized action.');
        }
    }
}
