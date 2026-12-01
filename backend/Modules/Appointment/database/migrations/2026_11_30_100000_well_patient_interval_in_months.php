<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\Appointment\Models\WellPatientInterval;

return new class extends Migration
{
    /**
     * NOM-031-SSA2-1999 writes the recall in months and years ("cada 2 meses",
     * "cada 6 meses", "a partir de los 5 años"). Stored as days, "6 months" was
     * 180 days and a 1-year band started at day 365 (QA 2026-10-25 C1). The
     * three seeded rows are converted in place; CatalogSeeder writes the same.
     */
    public function up(): void
    {
        Schema::table('well_patient_interval', function (Blueprint $table) {
            $table->integer('min_age_months')->nullable()->comment('Inclusive lower bound of the age band, in completed calendar months.');
            $table->integer('max_age_months')->nullable()->comment('Inclusive upper bound of the age band, in completed calendar months; NULL = no upper bound.');
            $table->integer('interval_months')->nullable()->comment('Calendar months between consecutive well-patient visits for this band.');
        });

        foreach ([
            WellPatientInterval::UNDER_ONE_YEAR => [0, 11, 2],
            WellPatientInterval::ONE_TO_FOUR_YEARS => [12, 59, 6],
            WellPatientInterval::FIVE_YEARS_AND_OVER => [60, null, 12],
        ] as $id => [$min, $max, $interval]) {
            DB::table('well_patient_interval')->where('id', $id)->update([
                'min_age_months' => $min,
                'max_age_months' => $max,
                'interval_months' => $interval,
            ]);
        }

        Schema::table('well_patient_interval', function (Blueprint $table) {
            $table->integer('min_age_months')->nullable(false)->change();
            $table->integer('interval_months')->nullable(false)->change();
            $table->dropColumn(['min_age_days', 'max_age_days', 'interval_days']);
        });
    }

    public function down(): void
    {
        Schema::table('well_patient_interval', function (Blueprint $table) {
            $table->integer('min_age_days')->default(0)->comment('Inclusive lower bound of the age band, in days of chronological age.');
            $table->integer('max_age_days')->nullable()->comment('Inclusive upper bound of the age band, in days; NULL = no upper bound.');
            $table->integer('interval_days')->default(180)->comment('Days between consecutive well-patient visits for this band.');
        });

        foreach ([
            WellPatientInterval::UNDER_ONE_YEAR => [0, 364, 60],
            WellPatientInterval::ONE_TO_FOUR_YEARS => [365, 1824, 180],
            WellPatientInterval::FIVE_YEARS_AND_OVER => [1825, null, 365],
        ] as $id => [$min, $max, $interval]) {
            DB::table('well_patient_interval')->where('id', $id)->update([
                'min_age_days' => $min,
                'max_age_days' => $max,
                'interval_days' => $interval,
            ]);
        }

        Schema::table('well_patient_interval', function (Blueprint $table) {
            $table->dropColumn(['min_age_months', 'max_age_months', 'interval_months']);
        });
    }
};
