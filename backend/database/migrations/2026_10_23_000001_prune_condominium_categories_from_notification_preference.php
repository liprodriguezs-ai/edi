<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Removes the condominium notification categories (collections, announcements,
 * access, chat, projects, amenities, complaints) from every user's
 * `notification_preference.channels` JSON map. Those categories no longer exist
 * in App\Notifications\NotificationCategory, so the keys are dead toggles.
 *
 * Done row by row in PHP (not with JSON operators) so the map is decoded and
 * re-encoded exactly like the model's `array` cast does. Rows without any
 * condominium key are left untouched. Irreversible: the removed toggles have
 * no consumer to restore them for.
 */
return new class extends Migration
{
    /** @var array<int, string> */
    private const CONDOMINIUM_CATEGORIES = [
        'collections',
        'announcements',
        'access',
        'chat',
        'projects',
        'amenities',
        'complaints',
    ];

    public function up(): void
    {
        DB::table('notification_preference')
            ->whereNotNull('channels')
            ->orderBy('id')
            ->chunkById(200, function ($rows): void {
                foreach ($rows as $row) {
                    $channels = json_decode((string) $row->channels, true);

                    if (! is_array($channels)) {
                        continue;
                    }

                    $pruned = array_diff_key($channels, array_flip(self::CONDOMINIUM_CATEGORIES));

                    if (count($pruned) === count($channels)) {
                        continue;
                    }

                    DB::table('notification_preference')
                        ->where('id', $row->id)
                        ->update(['channels' => $pruned === [] ? null : json_encode($pruned)]);
                }
            });
    }

    public function down(): void
    {
        // Irreversible: the pruned categories no longer exist.
    }
};
