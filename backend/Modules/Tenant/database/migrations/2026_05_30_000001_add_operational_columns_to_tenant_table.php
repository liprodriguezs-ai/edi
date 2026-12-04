<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenant', function (Blueprint $table) {
            $table->string('timezone')->default('America/Mexico_City')->after('data')->comment('IANA timezone identifier for the organization (e.g. America/Mexico_City).');
            $table->string('currency', 3)->default('MXN')->after('timezone')->comment('ISO 4217 currency code used by the organization (e.g. MXN).');
        });
    }

    public function down(): void
    {
        Schema::table('tenant', function (Blueprint $table) {
            $table->dropColumn(['timezone', 'currency']);
        });
    }
};
