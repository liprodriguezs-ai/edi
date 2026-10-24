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
     * CENTRAL read-only catalog (odd/tasks/central-readonly-catalogs.md): caregiver
     * education levels. Fixed UUIDs, seeded once by CatalogSeeder; tenants
     * cannot edit it so every center reports the same vocabulary.
     */
    public function up(): void
    {
        Schema::create('education_level', function (Blueprint $table) {
            $table->comment('Central read-only catalog of caregiver education levels (fixed UUIDs)');
            BaseModel::columns($table, false);
            $table->string('key')->unique()->comment("Machine-readable slug ('none'/'primary'/'secondary'/...).");
            $table->string('name')->comment('Education level label shown in the UI (e.g. Primaria, Secundaria).');
            $table->string('description')->nullable()->comment('Optional free-text description.');
            $table->unsignedSmallInteger('sort_order')->default(0)->comment('Display order in selects.');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('education_level');
    }
};
