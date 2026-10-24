<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Drops `user_invitation.unit_relationship_id`, a condominium-template leftover
 * (relationship a resident invitee would hold on a unit). The column was a bare
 * uuid with no foreign key nor index, so dropping it needs no constraint work.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('user_invitation', 'unit_relationship_id')) {
            return;
        }

        Schema::table('user_invitation', function (Blueprint $table): void {
            $table->dropColumn('unit_relationship_id');
        });
    }

    public function down(): void
    {
        if (Schema::hasColumn('user_invitation', 'unit_relationship_id')) {
            return;
        }

        Schema::table('user_invitation', function (Blueprint $table): void {
            $table->uuid('unit_relationship_id')->nullable()->after('inviteable_id')
                ->comment('FK (bare uuid) to unit_relationship: relationship the invitee will hold (family_resident/renter/co_owner/billing_contact). Null for non-resident invitations.');
        });
    }
};
