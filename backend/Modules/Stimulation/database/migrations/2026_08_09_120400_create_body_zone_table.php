<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use QCH\Core\Models\BaseModel;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * CENTRAL read-only catalog (odd/tasks/central-readonly-catalogs.md): body
     * zones of the stimulation protocol used in the massage (preparation) and
     * relaxation sections (Cuello, Hombro/brazo, Mano, Tronco, Pierna, Pie,
     * Cara, Pecho y abdomen, Espalda). Fixed UUIDs, seeded once by CatalogSeeder.
     */
    public function up(): void
    {
        Schema::create('body_zone', function (Blueprint $table) {
            $table->comment('Central read-only catalog of body zones used in the massage/relaxation sections (fixed UUIDs)');
            BaseModel::columns($table, false);
            $table->string('key')->unique()->comment("Machine-readable slug ('neck'/'shoulder_arm'/'hand'/...).");
            $table->string('name')->comment('Body zone name shown in the UI (e.g. Cuello, Espalda).');
            $table->string('description')->nullable()->comment('Optional free-text description.');
            $table->unsignedSmallInteger('sort_order')->default(0)->comment('Display order in selects.');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('body_zone');
    }
};
