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
     * Adds the read-only "No. Expediente" (patient.record_number). Existing
     * patients are backfilled: migrated legacy patients (external_id
     * `legacy:N`) keep N; every other patient is numbered per tenant after the
     * highest number in that tenant, in creation order. The per-tenant counter
     * then starts from that highest number.
     */
    public function up(): void
    {
        Schema::table('patient', function (Blueprint $table) {
            $table->unsignedBigInteger('record_number')->nullable()->comment('Read-only record number (No. Expediente): legacy id for migrated patients, per-tenant auto-increment otherwise');
        });

        DB::statement(
            "UPDATE patient SET record_number = CAST(SUBSTRING(external_id FROM 8) AS BIGINT) WHERE external_id ~ '^legacy:[0-9]+$'"
        );

        DB::statement(<<<'SQL'
            WITH tenant_max AS (
                SELECT tenant_id, COALESCE(MAX(record_number), 0) AS max_number
                FROM patient GROUP BY tenant_id
            ), pending AS (
                SELECT id, tenant_id, ROW_NUMBER() OVER (PARTITION BY tenant_id ORDER BY created_at, id) AS position
                FROM patient WHERE record_number IS NULL
            )
            UPDATE patient SET record_number = tenant_max.max_number + pending.position
            FROM pending JOIN tenant_max ON tenant_max.tenant_id = pending.tenant_id
            WHERE patient.id = pending.id
            SQL);

        Schema::table('patient', function (Blueprint $table) {
            $table->unsignedBigInteger('record_number')->nullable(false)->change();
            $table->unique(['tenant_id', 'record_number']);
        });

        Schema::create('patient_record_sequence', function (Blueprint $table) {
            $table->comment('Per-tenant counter backing patient record_number (No. Expediente) generation');
            BaseModel::columns($table, true);
            $table->unsignedBigInteger('last_number')->default(0)->comment('Highest record number issued or reserved for this tenant');
            $table->unique('tenant_id');
        });

        DB::statement(
            'INSERT INTO patient_record_sequence (tenant_id, last_number) '
            .'SELECT tenant_id, MAX(record_number) FROM patient GROUP BY tenant_id'
        );
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('patient_record_sequence');

        Schema::table('patient', function (Blueprint $table) {
            $table->dropUnique(['tenant_id', 'record_number']);
            $table->dropColumn('record_number');
        });
    }
};
