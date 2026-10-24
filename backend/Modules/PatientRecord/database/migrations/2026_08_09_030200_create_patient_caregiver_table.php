<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use QCH\Core\Models\BaseModel;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * patient_caregiver is the pivot carrying kinship + the primary-contact
     * invariant (REQ-CH-005 / REQ-CH-006): at most one active primary per
     * patient, enforced by a DB partial unique index (never only app-level).
     */
    public function up(): void
    {
        Schema::create('patient_caregiver', function (Blueprint $table) {
            $table->comment('Pivot patient<->caregiver with kinship and primary-contact flag');
            BaseModel::columns($table, true);
            $table->uuid('patient_id')->index()->comment('FK to patient');
            $table->uuid('caregiver_id')->index()->comment('FK to caregiver (same tenant, validated)');
            $table->uuid('caregiver_relationship_id')->index()->comment('FK to tenant catalog caregiver_relationship (kinship)');
            $table->boolean('is_primary')->default(false)->comment('Primary caregiver/contact for the patient (at most one active per patient)');
        });

        DB::statement(
            'CREATE UNIQUE INDEX patient_caregiver_pair_unique ON patient_caregiver (patient_id, caregiver_id) '
            .'WHERE deleted_at IS NULL'
        );

        DB::statement(
            'CREATE UNIQUE INDEX patient_caregiver_primary_unique ON patient_caregiver (patient_id) '
            .'WHERE is_primary AND deleted_at IS NULL'
        );
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS patient_caregiver_pair_unique');
        DB::statement('DROP INDEX IF EXISTS patient_caregiver_primary_unique');
        Schema::dropIfExists('patient_caregiver');
    }
};
