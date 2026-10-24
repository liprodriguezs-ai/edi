<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * "Código institucional": free-text code the patient carries in the
     * institution (legacy tran_beneficiarios.codigo_institucional). Editable,
     * optional and not unique — legacy data repeats values such as "CEREDI".
     */
    public function up(): void
    {
        Schema::table('patient', function (Blueprint $table) {
            $table->string('institutional_code', 200)->nullable()->comment('Free-text institutional code (Código institucional); editable, optional, not unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('patient', function (Blueprint $table) {
            $table->dropColumn('institutional_code');
        });
    }
};
