<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Drops the condominium-template columns `tenant.type` (physical layout:
 * horizontal/vertical/mixed) and `tenant.uses_ownership_share` (indiviso charge
 * distribution). EDI organizations are health centers: nothing reads or writes
 * either column.
 */
return new class extends Migration
{
    public function up(): void
    {
        $columns = array_values(array_filter(
            ['type', 'uses_ownership_share'],
            static fn (string $column): bool => Schema::hasColumn('tenant', $column),
        ));

        if ($columns === []) {
            return;
        }

        Schema::table('tenant', function (Blueprint $table) use ($columns) {
            $table->dropColumn($columns);
        });
    }

    public function down(): void
    {
        Schema::table('tenant', function (Blueprint $table) {
            if (! Schema::hasColumn('tenant', 'type')) {
                $table->string('type')->nullable()->after('currency')->comment('Physical layout type of the organization: horizontal, vertical, or mixed.');
            }
            if (! Schema::hasColumn('tenant', 'uses_ownership_share')) {
                $table->boolean('uses_ownership_share')->default(false)->after('type')->comment('Whether charges are distributed proportionally by unit ownership_share (indiviso).');
            }
        });
    }
};
