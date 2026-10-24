<?php

use Illuminate\Support\Facades\Route;
use Modules\PatientRecord\Http\Controllers\BirthRecordController;
use Modules\PatientRecord\Http\Controllers\CaregiverController;
use Modules\PatientRecord\Http\Controllers\CaregiverRelationshipController;
use Modules\PatientRecord\Http\Controllers\PatientCaregiverController;
use Modules\PatientRecord\Http\Controllers\PatientController;
use Modules\PatientRecord\Http\Controllers\PopulationTypeController;
use Modules\PatientRecord\Http\Controllers\SexController;
use Modules\PatientRecord\Http\Controllers\VisitController;
use Orion\Facades\Orion;

Route::middleware('throttle:api')->group(function () {
    // Catalogs (Phase 2)
    Orion::resource('sex', SexController::class)
        ->withSoftDeletes()
        ->middleware(['auth:sanctum', 'rejectRefreshToken', 'authActive', 'initializeTenancy']);

    Orion::resource('population_type', PopulationTypeController::class)
        ->withSoftDeletes()
        ->middleware(['auth:sanctum', 'rejectRefreshToken', 'authActive', 'initializeTenancy']);

    Orion::resource('caregiver_relationship', CaregiverRelationshipController::class)
        ->withSoftDeletes()
        ->middleware(['auth:sanctum', 'rejectRefreshToken', 'authActive', 'initializeTenancy']);

    // education_level and occupation are central read-only catalogs with no
    // CRUD endpoint: forms read them through POST /selects.

    // Core entities (Phase 3)
    Orion::resource('patient', PatientController::class)
        ->withSoftDeletes()
        ->middleware(['auth:sanctum', 'rejectRefreshToken', 'authActive', 'initializeTenancy']);

    Orion::resource('caregiver', CaregiverController::class)
        ->withSoftDeletes()
        ->middleware(['auth:sanctum', 'rejectRefreshToken', 'authActive', 'initializeTenancy']);

    Orion::resource('patient_caregiver', PatientCaregiverController::class)
        ->withSoftDeletes()
        ->middleware(['auth:sanctum', 'rejectRefreshToken', 'authActive', 'initializeTenancy']);

    Orion::resource('birth_record', BirthRecordController::class)
        ->withSoftDeletes()
        ->middleware(['auth:sanctum', 'rejectRefreshToken', 'authActive', 'initializeTenancy']);

    // Visit (Phase 4)
    Orion::resource('visit', VisitController::class)
        ->withSoftDeletes()
        ->middleware(['auth:sanctum', 'rejectRefreshToken', 'authActive', 'initializeTenancy']);
});
