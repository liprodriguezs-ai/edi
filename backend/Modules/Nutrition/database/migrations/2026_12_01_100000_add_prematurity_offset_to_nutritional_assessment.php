<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * QA 2026-10-25 C3: a preterm patient under 2 years is classified with the
     * corrected age, as the Prueba EDI already does. Existing rows keep the
     * classification they were saved with (NULL = chronological age).
     */
    public function up(): void
    {
        Schema::table('nutritional_assessment', function (Blueprint $table) {
            $table->smallInteger('prematurity_offset_days')->nullable()->after('age_months')
                ->comment('Days subtracted for prematurity ((40 - gestational weeks) x 7) when the statuses were classified with the corrected age; NULL = classified with the chronological age_months');
        });
    }

    public function down(): void
    {
        Schema::table('nutritional_assessment', function (Blueprint $table) {
            $table->dropColumn('prematurity_offset_days');
        });
    }
};
