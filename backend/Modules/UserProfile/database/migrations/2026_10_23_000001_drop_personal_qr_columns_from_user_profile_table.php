<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Drops the condominium-template "Mi QR" columns (`personal_qr_token`,
 * `personal_qr_expires_at`): a rotating gate-entry credential for residents.
 * EDI has no access control, so nothing reads or writes them. The unique
 * index on the token is dropped first.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('user_profile', 'personal_qr_token')) {
            Schema::table('user_profile', function (Blueprint $table): void {
                $table->dropUnique(['personal_qr_token']);
                $table->dropColumn('personal_qr_token');
            });
        }

        if (Schema::hasColumn('user_profile', 'personal_qr_expires_at')) {
            Schema::table('user_profile', function (Blueprint $table): void {
                $table->dropColumn('personal_qr_expires_at');
            });
        }
    }

    public function down(): void
    {
        Schema::table('user_profile', function (Blueprint $table): void {
            if (! Schema::hasColumn('user_profile', 'personal_qr_token')) {
                $table->string('personal_qr_token', 64)->nullable()->unique()
                    ->comment('Live rotating personal entry credential (RES- prefixed); regenerated every 60s on read. Treat as a secret. UNIQUE so the app-level generation loop has a DB-level atomicity guarantee.');
            }
            if (! Schema::hasColumn('user_profile', 'personal_qr_expires_at')) {
                $table->timestamp('personal_qr_expires_at')->nullable()
                    ->comment('UTC expiry of personal_qr_token; when past, the next /access/my-qr read rotates the token.');
            }
        });
    }
};
