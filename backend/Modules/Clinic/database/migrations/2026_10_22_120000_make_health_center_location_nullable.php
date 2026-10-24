<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The single health center is created automatically from the organization
     * name, so municipality and address are filled in by the admin afterwards.
     */
    public function up(): void
    {
        Schema::table('health_center', function (Blueprint $table) {
            $table->uuid('municipality_id')->nullable()->comment('References municipality.id (central catalog; no DB FK per D2); null until the admin completes it')->change();
            $table->string('address')->nullable()->comment('Street address of the health center; null until the admin completes it')->change();
        });
    }

    public function down(): void
    {
        Schema::table('health_center', function (Blueprint $table) {
            $table->uuid('municipality_id')->nullable(false)->comment('References municipality.id (central catalog; no DB FK per D2)')->change();
            $table->string('address')->nullable(false)->comment('Street address of the health center')->change();
        });
    }
};
