<?php

namespace Database\Seeders;

use App\Notifications\NotificationCategory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Modules\Appointment\Models\AppointmentStatus;
use Modules\Appointment\Models\AppointmentType;
use Modules\Appointment\Models\WellPatientInterval;
use Modules\FollowUp\Models\FollowUpStatus;
use Modules\FollowUp\Models\FollowUpType;
use Modules\Instrument\Models\ApplicationPosition;
use Modules\Instrument\Models\DevelopmentArea;
use Modules\Instrument\Models\ResultColor;
use Modules\Notification\Models\NotificationEvent;
use Modules\PatientRecord\Models\EducationLevel;
use Modules\PatientRecord\Models\Occupation;
use Modules\PatientRecord\Models\PopulationType;
use Modules\PatientRecord\Models\Sex;
use Modules\Reports\Models\ReportFrequency;
use Modules\Screening\Models\ConfirmatoryTestResult;
use Modules\Screening\Models\FindingType;
use Modules\Screening\Models\ScreeningSituation;
use Modules\Screening\Models\ScreeningStatus;
use Modules\Screening\Services\Scoring\Values\ScoringFinding;
use Modules\Screening\Services\Scoring\Values\SituationKey;
use Modules\Stimulation\Models\AttendancePaymentStatus;
use Modules\Stimulation\Models\BodyZone;
use Modules\Stimulation\Models\SessionSection;
use Modules\Stimulation\Models\StimulationArea;
use Modules\Tenant\Models\TenantPaymentType;

/**
 * Seeds the central fixed-enum catalogs (UUID-keyed, no tenant_id).
 *
 * These catalogs are shared across all tenants in the single-database
 * multi-tenant setup. Every row is idempotent (upsert by fixed id), so this
 * seeder is safe to call multiple times from both the central DatabaseSeeder
 * (migrate:fresh --seed) and from TenantDatabaseSeeder (runtime tenant
 * creation via TenantCreated -> tenants:seed).
 *
 * The EDI catalogs -- result colours, screening statuses, development areas,
 * age-group scoring rules -- are added here as their modules are built.
 */
class CatalogSeeder extends Seeder
{
    public function run(): void
    {
        // TenantPaymentType (central fixed-UUID rows -- no tenant_id)
        $this->seedTenantPaymentTypes();

        // Notification event catalog (drives the per-tenant notification settings)
        $this->seedNotificationEvents();

        // PatientRecord central catalogs (D4): CURP cross-check and future
        // official exports branch on these fixed UUIDs.
        $this->seedSexes();
        $this->seedPopulationTypes();

        // Caregiver vocabulary: central and read-only so every center reports
        // the same values (odd/tasks/central-readonly-catalogs.md).
        $this->seedEducationLevels();
        $this->seedOccupations();

        // Instrument support catalogs (D2/D3): NOT versioned -- vocabulary
        // shared by every instrument edition. instrument-catalog change.
        $this->seedResultColors();
        $this->seedDevelopmentAreas();
        $this->seedApplicationPositions();

        // Screening application catalogs (edi-screening-application D1):
        // lifecycle FSM, situation states, closed finding vocabulary,
        // confirmatory test outcomes.
        $this->seedScreeningStatuses();
        $this->seedScreeningSituations();
        $this->seedFindingTypes();
        $this->seedConfirmatoryTestResults();

        // Stimulation catalogs (edi-stimulation-sessions D4): official section
        // vocabulary, stimulation areas, attendance payment statuses.
        $this->seedSessionSections();
        $this->seedStimulationAreas();
        $this->seedAttendancePaymentStatuses();
        $this->seedBodyZones();

        // FollowUp catalogs (edi-followup-and-referral D6): conduct type and
        // lifecycle FSM. Both are central -- the creation matrix, auto-close
        // logic, and overdue command branch on these fixed UUIDs.
        $this->seedFollowUpTypes();
        $this->seedFollowUpStatuses();
        $this->seedReportFrequencies();

        // Agenda catalogs (odd/tasks/edi-agenda.md): lifecycle FSM and
        // appointment kinds -- the lifecycle service and the anti-overlap
        // constraint branch on these fixed UUIDs.
        $this->seedAppointmentStatuses();
        $this->seedAppointmentTypes();
        $this->seedWellPatientIntervals();
    }

    // =========================================================================
    // Helper
    // =========================================================================

    /**
     * Idempotent catalog seed: INSERT ... ON CONFLICT (id) DO UPDATE.
     * No SELECT, so it is immune to the Cachable stale-lookup that made the
     * previous foreach+updateOrCreate throw a duplicate PK on re-seed (plan 040).
     * Resets deleted_at so a soft-deleted catalog row is restored; never overwrites
     * created_at on conflict.
     *
     * @param  class-string<Model>  $model
     * @param  array<int, array<string, mixed>>  $rows
     */
    private function upsertCatalog(string $model, array $rows): void
    {
        if ($rows === []) {
            return;
        }

        $rows = array_map(static fn (array $r): array => $r + ['deleted_at' => null], $rows);
        $updateColumns = array_values(array_diff(array_keys($rows[0]), ['id', 'created_at']));
        $model::upsert($rows, ['id'], $updateColumns);
    }

    // =========================================================================
    // Tenant payment types (central, fixed UUID)
    // =========================================================================

    private function seedTenantPaymentTypes(): void
    {
        $this->upsertCatalog(TenantPaymentType::class, [
            ['id' => TenantPaymentType::CASH, 'name' => 'Efectivo', 'description' => 'Pago en efectivo'],
            ['id' => TenantPaymentType::SUBSCRIPTION, 'name' => 'Suscripción', 'description' => 'Pago por suscripción'],
            ['id' => TenantPaymentType::BANK_TRANSFER, 'name' => 'Transferencia bancaria', 'description' => 'Pago por transferencia bancaria'],
        ]);
    }

    // =========================================================================
    // PatientRecord catalogs (central, fixed UUID)
    // =========================================================================

    private function seedSexes(): void
    {
        $this->upsertCatalog(Sex::class, [
            ['id' => Sex::MALE, 'key' => 'male', 'name' => 'Masculino', 'description' => null],
            ['id' => Sex::FEMALE, 'key' => 'female', 'name' => 'Femenino', 'description' => null],
        ]);
    }

    private function seedEducationLevels(): void
    {
        $this->upsertCatalog(EducationLevel::class, [
            ['id' => EducationLevel::NONE, 'key' => 'none', 'name' => 'Ninguna', 'description' => null, 'sort_order' => 1],
            ['id' => EducationLevel::INCOMPLETE_PRIMARY, 'key' => 'incomplete_primary', 'name' => 'Primaria incompleta', 'description' => null, 'sort_order' => 2],
            ['id' => EducationLevel::PRIMARY, 'key' => 'primary', 'name' => 'Primaria', 'description' => null, 'sort_order' => 3],
            ['id' => EducationLevel::SECONDARY, 'key' => 'secondary', 'name' => 'Secundaria', 'description' => null, 'sort_order' => 4],
            ['id' => EducationLevel::HIGH_SCHOOL, 'key' => 'high_school', 'name' => 'Bachillerato', 'description' => null, 'sort_order' => 5],
            ['id' => EducationLevel::BACHELOR, 'key' => 'bachelor', 'name' => 'Licenciatura', 'description' => null, 'sort_order' => 6],
            ['id' => EducationLevel::POSTGRADUATE, 'key' => 'postgraduate', 'name' => 'Posgrado', 'description' => null, 'sort_order' => 7],
        ]);
    }

    private function seedOccupations(): void
    {
        $this->upsertCatalog(Occupation::class, [
            ['id' => Occupation::HOME, 'key' => 'home', 'name' => 'Hogar', 'description' => null, 'sort_order' => 1],
            ['id' => Occupation::EMPLOYEE, 'key' => 'employee', 'name' => 'Empleada/o', 'description' => null, 'sort_order' => 2],
            ['id' => Occupation::MERCHANT, 'key' => 'merchant', 'name' => 'Comerciante', 'description' => null, 'sort_order' => 3],
            ['id' => Occupation::FARMING, 'key' => 'farming', 'name' => 'Campo', 'description' => null, 'sort_order' => 4],
            ['id' => Occupation::STUDENT, 'key' => 'student', 'name' => 'Estudiante', 'description' => null, 'sort_order' => 5],
            ['id' => Occupation::UNEMPLOYED, 'key' => 'unemployed', 'name' => 'Desempleada/o', 'description' => null, 'sort_order' => 6],
            ['id' => Occupation::OTHER, 'key' => 'other', 'name' => 'Otra', 'description' => null, 'sort_order' => 7],
        ]);
    }

    private function seedPopulationTypes(): void
    {
        $this->upsertCatalog(PopulationType::class, [
            ['id' => PopulationType::URBAN, 'key' => 'urban', 'name' => 'Urbana', 'description' => null],
            ['id' => PopulationType::RURAL, 'key' => 'rural', 'name' => 'Rural', 'description' => null],
            ['id' => PopulationType::INDIGENOUS, 'key' => 'indigenous', 'name' => 'Indígena', 'description' => null],
        ]);
    }

    // =========================================================================
    // Instrument support catalogs (central, fixed UUID, D2/D3 -- NOT versioned)
    // =========================================================================

    private function seedResultColors(): void
    {
        $this->upsertCatalog(ResultColor::class, [
            ['id' => ResultColor::GREEN, 'key' => 'green', 'name' => 'Verde', 'sort_order' => 1],
            ['id' => ResultColor::YELLOW, 'key' => 'yellow', 'name' => 'Amarillo', 'sort_order' => 2],
            ['id' => ResultColor::RED, 'key' => 'red', 'name' => 'Rojo', 'sort_order' => 3],
        ]);
    }

    private function seedDevelopmentAreas(): void
    {
        $semaphore = DevelopmentArea::SCORING_KIND_SEMAPHORE;
        $counter = DevelopmentArea::SCORING_KIND_COUNTER;

        $this->upsertCatalog(DevelopmentArea::class, [
            ['id' => DevelopmentArea::MG, 'code' => 'MG', 'name' => 'Motriz gruesa', 'scoring_kind' => $semaphore, 'is_development_axis' => true, 'sort_order' => 1],
            ['id' => DevelopmentArea::MF, 'code' => 'MF', 'name' => 'Motriz fina', 'scoring_kind' => $semaphore, 'is_development_axis' => true, 'sort_order' => 2],
            ['id' => DevelopmentArea::LE, 'code' => 'LE', 'name' => 'Lenguaje', 'scoring_kind' => $semaphore, 'is_development_axis' => true, 'sort_order' => 3],
            ['id' => DevelopmentArea::SO, 'code' => 'SO', 'name' => 'Social', 'scoring_kind' => $semaphore, 'is_development_axis' => true, 'sort_order' => 4],
            ['id' => DevelopmentArea::CO, 'code' => 'CO', 'name' => 'Conocimiento', 'scoring_kind' => $semaphore, 'is_development_axis' => true, 'sort_order' => 5],
            ['id' => DevelopmentArea::EN, 'code' => 'EN', 'name' => 'Exploración Neurológica', 'scoring_kind' => $semaphore, 'is_development_axis' => false, 'sort_order' => 6],
            ['id' => DevelopmentArea::ALA, 'code' => 'ALA', 'name' => 'Señales de Alarma', 'scoring_kind' => $semaphore, 'is_development_axis' => false, 'sort_order' => 7],
            ['id' => DevelopmentArea::ALE, 'code' => 'ALE', 'name' => 'Señales de Alerta', 'scoring_kind' => $counter, 'is_development_axis' => false, 'sort_order' => 8],
        ]);
    }

    private function seedApplicationPositions(): void
    {
        $this->upsertCatalog(ApplicationPosition::class, [
            ['id' => ApplicationPosition::SUPINE, 'key' => 'supine', 'name' => 'Supina', 'legacy_id' => 1],
            ['id' => ApplicationPosition::PRONE, 'key' => 'prone', 'name' => 'Prona', 'legacy_id' => 2],
            ['id' => ApplicationPosition::SITTING, 'key' => 'sitting', 'name' => 'Sentado', 'legacy_id' => 3],
            ['id' => ApplicationPosition::ON_FLOOR, 'key' => 'on_floor', 'name' => 'En piso', 'legacy_id' => 4],
            ['id' => ApplicationPosition::STANDING, 'key' => 'standing', 'name' => 'De pie', 'legacy_id' => 5],
            ['id' => ApplicationPosition::NOT_APPLICABLE, 'key' => 'not_applicable', 'name' => 'No aplica', 'legacy_id' => 6],
        ]);
    }

    private function seedNotificationEvents(): void
    {
        $this->upsertCatalog(NotificationEvent::class, [
            [
                'id' => NotificationEvent::TRIAL_EXPIRED,
                'key' => 'trial_expired',
                'name' => 'Prueba de módulo vencida',
                'description' => 'Se envía al administrador de la organización cuando la prueba gratuita de un módulo adicional vence y requiere ser incluida en el cobro.',
                'category' => NotificationCategory::SYSTEM,
                'audience' => 'staff',
                'supports_email' => false,
                'supports_push' => true,
                'supports_whatsapp' => false,
                'default_channels' => json_encode(['log', 'firebase_push']),
                'order' => 11,
                'is_active' => true,
                'is_mandatory' => false,
                'is_hidden' => true,
            ],
            // ── Subscription billing (odd/tasks/subscription-management-gaps.md S3) ──
            // Raised from Stripe webhooks to the account owner and administrators.
            // No email: Stripe sends its own customer emails for these moments.
            [
                'id' => NotificationEvent::SUBSCRIPTION_PAYMENT_FAILED,
                'key' => 'subscription.payment_failed',
                'name' => 'Pago de suscripción rechazado',
                'description' => 'Se envía al propietario de la cuenta y a los administradores cuando Stripe no pudo cobrar la suscripción.',
                'category' => NotificationCategory::SYSTEM,
                'audience' => 'staff',
                'supports_email' => false,
                'supports_push' => true,
                'supports_whatsapp' => true,
                'default_channels' => json_encode(['log', 'firebase_push']),
                'order' => 12,
                'is_active' => true,
                'is_mandatory' => true,
                'is_hidden' => false,
            ],
            [
                'id' => NotificationEvent::SUBSCRIPTION_PAYMENT_ACTION_REQUIRED,
                'key' => 'subscription.payment_action_required',
                'name' => 'Pago de suscripción pendiente de autorizar',
                'description' => 'Se envía cuando el banco pide confirmar el cobro de la suscripción (autenticación 3D Secure).',
                'category' => NotificationCategory::SYSTEM,
                'audience' => 'staff',
                'supports_email' => false,
                'supports_push' => true,
                'supports_whatsapp' => true,
                'default_channels' => json_encode(['log', 'firebase_push']),
                'order' => 13,
                'is_active' => true,
                'is_mandatory' => true,
                'is_hidden' => false,
            ],
            [
                'id' => NotificationEvent::SUBSCRIPTION_TRIAL_ENDING,
                'key' => 'subscription.trial_ending',
                'name' => 'Prueba gratuita por terminar',
                'description' => 'Se envía unos días antes de que termine la prueba gratuita y se haga el primer cobro.',
                'category' => NotificationCategory::SYSTEM,
                'audience' => 'staff',
                'supports_email' => false,
                'supports_push' => true,
                'supports_whatsapp' => true,
                'default_channels' => json_encode(['log', 'firebase_push']),
                'order' => 14,
                'is_active' => true,
                'is_mandatory' => false,
                'is_hidden' => false,
            ],
            [
                'id' => NotificationEvent::SUBSCRIPTION_RENEWAL_UPCOMING,
                'key' => 'subscription.renewal_upcoming',
                'name' => 'Próxima renovación de la suscripción',
                'description' => 'Se envía unos días antes de que se renueve y cobre la suscripción.',
                'category' => NotificationCategory::SYSTEM,
                'audience' => 'staff',
                'supports_email' => false,
                'supports_push' => true,
                'supports_whatsapp' => true,
                'default_channels' => json_encode(['log']),
                'order' => 15,
                'is_active' => true,
                'is_mandatory' => false,
                'is_hidden' => false,
            ],
            // ── FollowUp (edi-followup-and-referral D8) ────────────────────────────
            // Reuses the existing engine, no new channel: log + push only (v1,
            // supports_email=false). NotificationSettingService::resolve() falls
            // back to these default_channels when a tenant has no setting row.
            [
                'id' => NotificationEvent::REFERRAL_CREATED,
                'key' => 'follow_up.referral_created',
                'name' => 'Referencia a especialista creada',
                'description' => 'Se envía a los administradores de la organización cuando se crea una referencia a especialista.',
                'category' => NotificationCategory::FOLLOW_UP,
                'audience' => 'staff',
                'supports_email' => false,
                'supports_push' => true,
                'supports_whatsapp' => false,
                'default_channels' => json_encode(['log', 'firebase_push']),
                'order' => 28,
                'is_active' => true,
                'is_mandatory' => false,
                'is_hidden' => false,
            ],
            // ── Agenda (odd/tasks/edi-agenda.md S5) ───────────────────────────────
            [
                'id' => NotificationEvent::APPOINTMENT_ARRIVED,
                'key' => 'appointment.arrived',
                'name' => 'Paciente en espera',
                'description' => 'Se envía al profesional cuando recepción marca que su paciente llegó.',
                'category' => NotificationCategory::APPOINTMENT,
                'audience' => 'staff',
                'supports_email' => false,
                'supports_push' => true,
                'supports_whatsapp' => false,
                'default_channels' => json_encode(['log', 'firebase_push']),
                'order' => 29,
                'is_active' => true,
                'is_mandatory' => false,
                'is_hidden' => false,
            ],
        ]);
    }

    // =========================================================================
    // Screening application catalogs (edi-screening-application D1)
    // =========================================================================

    private function seedScreeningStatuses(): void
    {
        $this->upsertCatalog(ScreeningStatus::class, [
            ['id' => ScreeningStatus::DRAFT, 'key' => 'draft', 'name' => 'Borrador', 'sort_order' => 1],
            ['id' => ScreeningStatus::SCORED, 'key' => 'scored', 'name' => 'Calificada', 'sort_order' => 2],
            ['id' => ScreeningStatus::COMPLETED, 'key' => 'completed', 'name' => 'Cerrada', 'sort_order' => 3],
            ['id' => ScreeningStatus::INVALIDATED, 'key' => 'invalidated', 'name' => 'Anulada', 'sort_order' => 4],
        ]);
    }

    private function seedScreeningSituations(): void
    {
        $this->upsertCatalog(ScreeningSituation::class, [
            ['id' => ScreeningSituation::FIRST_TIME_GREEN, 'key' => SituationKey::FIRST_TIME_GREEN, 'name' => 'Primera vez verde', 'sis_code' => 1, 'sort_order' => 1],
            ['id' => ScreeningSituation::FIRST_TIME_YELLOW, 'key' => SituationKey::FIRST_TIME_YELLOW, 'name' => 'Primera vez amarillo', 'sis_code' => 2, 'sort_order' => 2],
            ['id' => ScreeningSituation::FIRST_TIME_RED, 'key' => SituationKey::FIRST_TIME_RED, 'name' => 'Primera vez rojo', 'sis_code' => 3, 'sort_order' => 3],
            ['id' => ScreeningSituation::RECOVERED_FROM_YELLOW, 'key' => SituationKey::RECOVERED_FROM_YELLOW, 'name' => 'Recuperado de amarillo', 'sis_code' => 4, 'sort_order' => 4],
            ['id' => ScreeningSituation::RECOVERED_FROM_RED, 'key' => SituationKey::RECOVERED_FROM_RED, 'name' => 'Recuperado de rojo', 'sis_code' => 5, 'sort_order' => 5],
            ['id' => ScreeningSituation::UNCHANGED, 'key' => SituationKey::UNCHANGED, 'name' => 'Sin cambio', 'sis_code' => 6, 'sort_order' => 6],
            ['id' => ScreeningSituation::WORSENED, 'key' => SituationKey::WORSENED, 'name' => 'Empeoró', 'sis_code' => 6, 'sort_order' => 7],
        ]);
    }

    private function seedFindingTypes(): void
    {
        $this->upsertCatalog(FindingType::class, [
            ['id' => FindingType::AGE_GROUP_SUBSTITUTED_BY_CORRECTED_AGE, 'key' => ScoringFinding::AGE_GROUP_SUBSTITUTED_BY_CORRECTED_AGE, 'name' => 'Grupo de edad sustituido por edad corregida', 'sort_order' => 1],
            ['id' => FindingType::UNKNOWN_PERINATAL_INPUT, 'key' => ScoringFinding::UNKNOWN_PERINATAL_INPUT, 'name' => 'Dato perinatal desconocido', 'sort_order' => 2],
            ['id' => FindingType::AUTO_ANSWER_OVERRODE_MANUAL, 'key' => ScoringFinding::AUTO_ANSWER_OVERRODE_MANUAL, 'name' => 'Respuesta automática sobrescribió respuesta manual', 'sort_order' => 3],
            ['id' => FindingType::UNANSWERED_ITEM, 'key' => ScoringFinding::UNANSWERED_ITEM, 'name' => 'Reactivo sin contestar', 'sort_order' => 4],
            ['id' => FindingType::MISSING_PERCENTILE_REFERENCE, 'key' => ScoringFinding::MISSING_PERCENTILE_REFERENCE, 'name' => 'Referencia percentilar faltante', 'sort_order' => 5],
        ]);
    }

    private function seedConfirmatoryTestResults(): void
    {
        $this->upsertCatalog(ConfirmatoryTestResult::class, [
            ['id' => ConfirmatoryTestResult::DELAY_CONFIRMED, 'key' => 'delay_confirmed', 'name' => 'Retraso confirmado', 'sort_order' => 1],
            ['id' => ConfirmatoryTestResult::DELAY_RULED_OUT, 'key' => 'delay_ruled_out', 'name' => 'Retraso descartado', 'sort_order' => 2],
            ['id' => ConfirmatoryTestResult::INCONCLUSIVE, 'key' => 'inconclusive', 'name' => 'No concluyente', 'sort_order' => 3],
        ]);
    }

    // =========================================================================
    // Stimulation catalogs (central, fixed UUID, edi-stimulation-sessions D4)
    // =========================================================================

    private function seedSessionSections(): void
    {
        $this->upsertCatalog(SessionSection::class, [
            ['id' => SessionSection::INTEGRATION, 'key' => 'integration', 'name' => 'Integración', 'sort_order' => 1],
            ['id' => SessionSection::PREPARATION, 'key' => 'preparation', 'name' => 'Preparación', 'sort_order' => 2],
            ['id' => SessionSection::CORE, 'key' => 'core', 'name' => 'Actividad central', 'sort_order' => 3],
            ['id' => SessionSection::RELAXATION, 'key' => 'relaxation', 'name' => 'Relajación', 'sort_order' => 4],
        ]);
    }

    private function seedStimulationAreas(): void
    {
        $this->upsertCatalog(StimulationArea::class, [
            ['id' => StimulationArea::SENSORY, 'key' => 'sensory', 'name' => 'Sensorial', 'description' => null],
            ['id' => StimulationArea::COGNITIVE, 'key' => 'cognitive', 'name' => 'Cognitiva', 'description' => null],
            ['id' => StimulationArea::SOCIO_AFFECTIVE, 'key' => 'socio_affective', 'name' => 'Socioafectiva', 'description' => null],
            ['id' => StimulationArea::LANGUAGE, 'key' => 'language', 'name' => 'Lenguaje', 'description' => null],
            ['id' => StimulationArea::MOTOR, 'key' => 'motor', 'name' => 'Motora', 'description' => null],
        ]);
    }

    private function seedAttendancePaymentStatuses(): void
    {
        $this->upsertCatalog(AttendancePaymentStatus::class, [
            ['id' => AttendancePaymentStatus::SCHOLARSHIP, 'key' => 'scholarship', 'name' => 'Beca', 'description' => null],
            ['id' => AttendancePaymentStatus::PAID, 'key' => 'paid', 'name' => 'Pagado', 'description' => null],
            ['id' => AttendancePaymentStatus::UNPAID, 'key' => 'unpaid', 'name' => 'No pagado', 'description' => null],
        ]);
    }

    private function seedBodyZones(): void
    {
        $this->upsertCatalog(BodyZone::class, [
            ['id' => BodyZone::NECK, 'key' => 'neck', 'name' => 'Cuello', 'description' => null, 'sort_order' => 1],
            ['id' => BodyZone::SHOULDER_ARM, 'key' => 'shoulder_arm', 'name' => 'Hombro/brazo', 'description' => null, 'sort_order' => 2],
            ['id' => BodyZone::HAND, 'key' => 'hand', 'name' => 'Mano', 'description' => null, 'sort_order' => 3],
            ['id' => BodyZone::TRUNK, 'key' => 'trunk', 'name' => 'Tronco', 'description' => null, 'sort_order' => 4],
            ['id' => BodyZone::LEG, 'key' => 'leg', 'name' => 'Pierna', 'description' => null, 'sort_order' => 5],
            ['id' => BodyZone::FOOT, 'key' => 'foot', 'name' => 'Pie', 'description' => null, 'sort_order' => 6],
            ['id' => BodyZone::FACE, 'key' => 'face', 'name' => 'Cara', 'description' => null, 'sort_order' => 7],
            ['id' => BodyZone::CHEST_ABDOMEN, 'key' => 'chest_abdomen', 'name' => 'Pecho y abdomen', 'description' => null, 'sort_order' => 8],
            ['id' => BodyZone::BACK, 'key' => 'back', 'name' => 'Espalda', 'description' => null, 'sort_order' => 9],
        ]);
    }

    // =========================================================================
    // FollowUp catalogs (central, fixed UUID, edi-followup-and-referral D6)
    // =========================================================================

    private function seedFollowUpTypes(): void
    {
        $this->upsertCatalog(FollowUpType::class, [
            ['id' => FollowUpType::REASSESS_3_MONTHS, 'key' => 'reassess_3_months', 'name' => 'Reaplicación a 3 meses', 'sort_order' => 1],
            ['id' => FollowUpType::SPECIALIST_REFERRAL, 'key' => 'specialist_referral', 'name' => 'Referencia a especialista', 'sort_order' => 2],
            ['id' => FollowUpType::CONFIRMATORY_TEST, 'key' => 'confirmatory_test', 'name' => 'Prueba confirmatoria', 'sort_order' => 3],
        ]);
    }

    private function seedFollowUpStatuses(): void
    {
        $this->upsertCatalog(FollowUpStatus::class, [
            ['id' => FollowUpStatus::PENDING, 'key' => 'pending', 'name' => 'Pendiente', 'sort_order' => 1],
            ['id' => FollowUpStatus::IN_PROGRESS, 'key' => 'in_progress', 'name' => 'En proceso', 'sort_order' => 2],
            ['id' => FollowUpStatus::COMPLETED, 'key' => 'completed', 'name' => 'Completado', 'sort_order' => 3],
            ['id' => FollowUpStatus::OVERDUE, 'key' => 'overdue', 'name' => 'Vencido', 'sort_order' => 4],
            ['id' => FollowUpStatus::CANCELLED, 'key' => 'cancelled', 'name' => 'Cancelado', 'sort_order' => 5],
        ]);
    }

    /**
     * Cadences the scheduled-report runner branches on (REQ-RPT-013). Central and
     * fixed-UUID because the code decides "is this due tonight?" from the key.
     */
    private function seedReportFrequencies(): void
    {
        $this->upsertCatalog(ReportFrequency::class, [
            ['id' => ReportFrequency::DAILY, 'key' => 'daily', 'name' => 'Diario', 'sort_order' => 1],
            ['id' => ReportFrequency::WEEKLY, 'key' => 'weekly', 'name' => 'Semanal', 'sort_order' => 2],
            ['id' => ReportFrequency::MONTHLY, 'key' => 'monthly', 'name' => 'Mensual', 'sort_order' => 3],
        ]);
    }

    // =========================================================================
    // Agenda catalogs (central, fixed UUID, odd/tasks/edi-agenda.md)
    // =========================================================================

    private function seedAppointmentStatuses(): void
    {
        $this->upsertCatalog(AppointmentStatus::class, [
            ['id' => AppointmentStatus::SCHEDULED, 'key' => 'scheduled', 'name' => 'Agendada', 'sort_order' => 1],
            ['id' => AppointmentStatus::CONFIRMED, 'key' => 'confirmed', 'name' => 'Confirmada', 'sort_order' => 2],
            ['id' => AppointmentStatus::ARRIVED, 'key' => 'arrived', 'name' => 'En espera', 'sort_order' => 3],
            ['id' => AppointmentStatus::FULFILLED, 'key' => 'fulfilled', 'name' => 'Atendida', 'sort_order' => 4],
            ['id' => AppointmentStatus::CANCELLED, 'key' => 'cancelled', 'name' => 'Cancelada', 'sort_order' => 5],
            ['id' => AppointmentStatus::NO_SHOW, 'key' => 'no_show', 'name' => 'No asistió', 'sort_order' => 6],
        ]);
    }

    private function seedAppointmentTypes(): void
    {
        $this->upsertCatalog(AppointmentType::class, [
            ['id' => AppointmentType::SCREENING, 'key' => 'screening', 'name' => 'Prueba EDI', 'default_duration_minutes' => 30, 'sort_order' => 1],
            ['id' => AppointmentType::STIMULATION, 'key' => 'stimulation', 'name' => 'Estimulación temprana', 'default_duration_minutes' => 60, 'sort_order' => 2],
            ['id' => AppointmentType::CHECK_UP, 'key' => 'check_up', 'name' => 'Consulta de control', 'default_duration_minutes' => 20, 'sort_order' => 3],
        ]);
    }

    /**
     * Well-patient recall bands from NOM-031-SSA2-1999 (8.4.2: six visits a year
     * under 1 year; 8.4.3: at least every 6 months from 1 to 4 years).
     */
    private function seedWellPatientIntervals(): void
    {
        $this->upsertCatalog(WellPatientInterval::class, [
            ['id' => WellPatientInterval::UNDER_ONE_YEAR, 'min_age_months' => 0, 'max_age_months' => 11, 'interval_months' => 2, 'source' => 'cada 2 meses en menores de 1 año (NOM-031-SSA2-1999, 8.4.2)'],
            ['id' => WellPatientInterval::ONE_TO_FOUR_YEARS, 'min_age_months' => 12, 'max_age_months' => 59, 'interval_months' => 6, 'source' => 'cada 6 meses de 1 a 4 años (NOM-031-SSA2-1999, 8.4.3)'],
            ['id' => WellPatientInterval::FIVE_YEARS_AND_OVER, 'min_age_months' => 60, 'max_age_months' => null, 'interval_months' => 12, 'source' => 'una vez al año a partir de los 5 años'],
        ]);
    }
}
