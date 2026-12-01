<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use QCH\Core\Models\Role;

class RolePermissionTableSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        if (env('DB_CONNECTION') === 'sqlite') {
            \DB::statement('DELETE FROM role_has_permissions');
        } else {
            \DB::statement('TRUNCATE TABLE role_has_permissions');
        }

        // Central fixed-enum catalogs (UUID-keyed, BaseModel::columns($table, false),
        // shared across ALL tenants). Mutating one row would hit every organization at
        // once (e.g. soft-deleting a screening status breaks scoring platform-wide),
        // so write verbs are platform-exclusive and tenant roles keep read access only.
        //
        // Tenant-scoped catalogs (BelongsToTenant + TenantCatalogSeeder) do NOT go
        // here: their writes flow to owner/company_admin/administrator via whereNotIn,
        // bounded to the tenant's own rows by TenantScope.
        $centralCatalogs = [
            // PatientRecord (EDI): sex/population_type are FSM-adjacent central catalogs
            // (D4 in edi-clinic-and-patient-registry design) — CURP cross-check and the
            // future Secretaría export branch on them, so writes stay super-admin only.
            'sex', 'population_type',
            // Screening application (edi-screening-application D1): the 4 new
            // central catalogs (FSM/behavior-branching rows) — mutations become
            // super-admin exclusives, tenant roles keep read via $commonPermissions.
            'screening_status', 'screening_situation', 'finding_type', 'confirmatory_test_result',
            // Stimulation (edi-stimulation-sessions REQ-XC-002): the 3 central
            // catalogs — mutations become super-admin exclusives, tenant roles
            // keep read via $commonPermissions.
            'session_section', 'stimulation_area', 'attendance_payment_status',
            // FollowUp (edi-followup-and-referral D6): the 2 central catalogs
            // (conduct type + lifecycle FSM) — mutations become super-admin
            // exclusives, tenant roles keep read via $commonPermissions.
            'follow_up_type', 'follow_up_status',
            // Agenda (odd/tasks/edi-agenda.md): lifecycle FSM + appointment kinds.
            'appointment_status', 'appointment_type',
        ];

        $centralCatalogWrites = [];
        foreach ($centralCatalogs as $catalog) {
            foreach (['create', 'update', 'delete', 'restore'] as $verb) {
                $centralCatalogWrites[] = "{$verb}.{$catalog}";
            }
        }

        // Permissions that are exclusively for super-admin (platform administration).
        $permissionsOnlySuperAdmin = array_merge([
            'read.email', 'update.email', 'delete.email', 'create.email', 'restore.email', 'report.email',
            'read.tenant', 'update.tenant', 'delete.tenant', 'create.tenant', 'restore.tenant', 'report.tenant',
            'read.role', 'update.role', 'delete.role', 'create.role', 'restore.role', 'report.role',
            'read.permission', 'update.permission', 'delete.permission', 'create.permission', 'restore.permission', 'report.permission',
            'read.module', 'update.module', 'delete.module', 'create.module', 'restore.module', 'report.module',
            // Billing v2 plan admin (plan catalog + price matrix): platform-exclusive.
            'read.billing_package', 'update.billing_package', 'delete.billing_package', 'create.billing_package', 'restore.billing_package', 'report.billing_package',
            // The audit log is append-only for tenant roles (spec §18.2.1): they may
            // read/report it, never write it.
            'create.audit', 'update.audit', 'delete.audit', 'restore.audit',
            // Instrument (EDI instrument catalog, D22/D23): platform content,
            // read-only API (index/show only), super-admin-exclusive. Content
            // enters ONLY via InstrumentSeeder -- no tenant role gets ANY verb,
            // including read, because the inspector is a super-admin tool; the
            // Screening module will serve tenant-facing reads through its own
            // endpoints, never by browsing the raw instrument. MUST NOT be added
            // to $mapperSelects/CatalogType (D22) -- deliberately absent.
            'read.instrument', 'create.instrument', 'update.instrument', 'delete.instrument', 'restore.instrument', 'report.instrument',
        ], $centralCatalogWrites);

        // Base permission catalog consumed ONLY by the super-admin grant below
        // (exclusives + this list). Tenant roles receive their permissions via the
        // whereNotIn queries / the EDI role sets, so entries here that also
        // appear in $permissionsOnlySuperAdmin stay platform-exclusive.
        $commonPermissions = [
            'read.user', 'update.user', 'delete.user', 'create.user', 'restore.user', 'report.user',
            'read.audit', 'update.audit', 'delete.audit', 'create.audit', 'restore.audit', 'report.audit',
            'read.dashboard', 'update.dashboard', 'delete.dashboard', 'create.dashboard', 'restore.dashboard', 'report.dashboard',
            'read.company', 'update.company', 'delete.company', 'create.company', 'restore.company', 'report.company',
            'read.user_profile', 'update.user_profile', 'delete.user_profile', 'create.user_profile', 'restore.user_profile', 'report.user_profile',
            // Reports (Module 11)
            'read.report', 'update.report', 'delete.report', 'create.report', 'restore.report', 'report.report',
            'read.scheduled_report', 'update.scheduled_report', 'delete.scheduled_report', 'create.scheduled_report', 'restore.scheduled_report', 'report.scheduled_report',
            // Subscription self-management (spec §16.2 'Gestionar suscripción: Adm ✅').
            'manage.subscription',
            // PatientRecord / Clinic (edi-clinic-and-patient-registry)
            // One health center per organization for now: it is provisioned
            // automatically, so there are no create/delete/restore abilities.
            'read.health_center', 'update.health_center', 'report.health_center',
            'read.practitioner_profile', 'update.practitioner_profile', 'delete.practitioner_profile', 'create.practitioner_profile', 'restore.practitioner_profile', 'report.practitioner_profile',
            'read.patient', 'update.patient', 'delete.patient', 'create.patient', 'restore.patient', 'report.patient',
            // Perinatal history has its own permission (odd/tasks/edi-agenda.md S16).
            'read.birth_record', 'update.birth_record', 'delete.birth_record', 'create.birth_record', 'restore.birth_record', 'report.birth_record',
            'read.caregiver', 'update.caregiver', 'delete.caregiver', 'create.caregiver', 'restore.caregiver', 'report.caregiver',
            'read.visit', 'update.visit', 'delete.visit', 'create.visit', 'restore.visit', 'report.visit',
            'read.sex', 'update.sex', 'delete.sex', 'create.sex', 'restore.sex', 'report.sex',
            'read.population_type', 'update.population_type', 'delete.population_type', 'create.population_type', 'restore.population_type', 'report.population_type',
            'read.caregiver_relationship', 'update.caregiver_relationship', 'delete.caregiver_relationship', 'create.caregiver_relationship', 'restore.caregiver_relationship', 'report.caregiver_relationship',
            // Screening application (edi-screening-application). rescore.screening
            // is a 13th standalone ability (D21/Q7) — common for now (tenant roles
            // receive it), tighten with product input in a later permissions pass.
            'read.screening', 'update.screening', 'delete.screening', 'create.screening', 'restore.screening', 'report.screening',
            'rescore.screening',
            'read.confirmatory_test', 'update.confirmatory_test', 'delete.confirmatory_test', 'create.confirmatory_test', 'restore.confirmatory_test', 'report.confirmatory_test',
            'read.screening_status', 'update.screening_status', 'delete.screening_status', 'create.screening_status', 'restore.screening_status', 'report.screening_status',
            'read.screening_situation', 'update.screening_situation', 'delete.screening_situation', 'create.screening_situation', 'restore.screening_situation', 'report.screening_situation',
            'read.finding_type', 'update.finding_type', 'delete.finding_type', 'create.finding_type', 'restore.finding_type', 'report.finding_type',
            'read.confirmatory_test_result', 'update.confirmatory_test_result', 'delete.confirmatory_test_result', 'create.confirmatory_test_result', 'restore.confirmatory_test_result', 'report.confirmatory_test_result',
            // Stimulation (edi-stimulation-sessions)
            'read.stimulation_session', 'update.stimulation_session', 'delete.stimulation_session', 'create.stimulation_session', 'restore.stimulation_session', 'report.stimulation_session',
            'read.stimulation_group', 'update.stimulation_group', 'delete.stimulation_group', 'create.stimulation_group', 'restore.stimulation_group', 'report.stimulation_group',
            'read.stimulation_dynamic', 'update.stimulation_dynamic', 'delete.stimulation_dynamic', 'create.stimulation_dynamic', 'restore.stimulation_dynamic', 'report.stimulation_dynamic',
            'read.massage_movement', 'update.massage_movement', 'delete.massage_movement', 'create.massage_movement', 'restore.massage_movement', 'report.massage_movement',
            'read.didactic_material', 'update.didactic_material', 'delete.didactic_material', 'create.didactic_material', 'restore.didactic_material', 'report.didactic_material',
            'read.song', 'update.song', 'delete.song', 'create.song', 'restore.song', 'report.song',
            'read.stimulation_group_type', 'update.stimulation_group_type', 'delete.stimulation_group_type', 'create.stimulation_group_type', 'restore.stimulation_group_type', 'report.stimulation_group_type',
            'read.session_section', 'update.session_section', 'delete.session_section', 'create.session_section', 'restore.session_section', 'report.session_section',
            'read.stimulation_area', 'update.stimulation_area', 'delete.stimulation_area', 'create.stimulation_area', 'restore.stimulation_area', 'report.stimulation_area',
            'read.attendance_payment_status', 'update.attendance_payment_status', 'delete.attendance_payment_status', 'create.attendance_payment_status', 'restore.attendance_payment_status', 'report.attendance_payment_status',
            // FollowUp (edi-followup-and-referral)
            'read.follow_up', 'update.follow_up', 'delete.follow_up', 'create.follow_up', 'restore.follow_up', 'report.follow_up',
            'read.referral', 'update.referral', 'delete.referral', 'create.referral', 'restore.referral', 'report.referral',
            'read.referral_specialty', 'update.referral_specialty', 'delete.referral_specialty', 'create.referral_specialty', 'restore.referral_specialty', 'report.referral_specialty',
            'read.follow_up_type', 'update.follow_up_type', 'delete.follow_up_type', 'create.follow_up_type', 'restore.follow_up_type', 'report.follow_up_type',
            'read.follow_up_status', 'update.follow_up_status', 'delete.follow_up_status', 'create.follow_up_status', 'restore.follow_up_status', 'report.follow_up_status',
            // Agenda (odd/tasks/edi-agenda.md)
            'read.appointment', 'update.appointment', 'delete.appointment', 'create.appointment', 'restore.appointment', 'report.appointment',
            'read.appointment_status', 'update.appointment_status', 'delete.appointment_status', 'create.appointment_status', 'restore.appointment_status', 'report.appointment_status',
            'read.appointment_type', 'update.appointment_type', 'delete.appointment_type', 'create.appointment_type', 'restore.appointment_type', 'report.appointment_type',
            // Reports (edi-reports-and-indicators, REQ-RPT-008). Both entities
            // are common permissions here because this codebase's ONLY
            // non-super-admin tenant role is Role::ADMINISTRATOR
            // (seedEDIRolePermissions below) -- there is no separate
            // "clinical-only" tenant role to withhold the nominal/export
            // abilities from. The permission-boundary tests build a
            // purpose-built role holding ONLY read.screening_indicator to
            // prove the nominal surface stays gated independently.
            'read.screening_indicator', 'update.screening_indicator', 'delete.screening_indicator', 'create.screening_indicator', 'restore.screening_indicator', 'report.screening_indicator',
            'read.nominal_report', 'update.nominal_report', 'delete.nominal_report', 'create.nominal_report', 'restore.nominal_report', 'report.nominal_report',
            // EDI legacy parity (odd/tasks/edi-legacy-parity.md)
            'read.edi_concentrate', 'create.edi_concentrate', 'update.edi_concentrate', 'delete.edi_concentrate', 'restore.edi_concentrate', 'report.edi_concentrate',
            'read.general_report', 'create.general_report', 'update.general_report', 'delete.general_report', 'restore.general_report', 'report.general_report',
            'read.corrected_age', 'create.corrected_age', 'update.corrected_age', 'delete.corrected_age', 'restore.corrected_age', 'report.corrected_age',
            'read.nutritional_assessment', 'create.nutritional_assessment', 'update.nutritional_assessment', 'delete.nutritional_assessment', 'restore.nutritional_assessment', 'report.nutritional_assessment',
        ];

        // Super admin: only their exclusive permissions + common ones.
        $superAdminPermissions = DB::table('permissions')->select(
            'uuid AS permission_id',
            DB::raw("'".Role::SUPER_ADMIN."' as role_id")
        )
            ->whereIn('name', array_merge($permissionsOnlySuperAdmin, $commonPermissions))
            ->get()
            ->map(fn ($x) => (array) $x)
            ->toArray();

        if (! empty($superAdminPermissions)) {
            \DB::table('role_has_permissions')->insert($superAdminPermissions);
        }

        // Account owner: all permissions EXCEPT super-admin exclusives.
        $permissionsAccountOwner = DB::table('permissions')->select('uuid AS permission_id')
            ->whereNotIn('name', $permissionsOnlySuperAdmin)
            ->get()
            ->map(function ($x) {
                $array = (array) $x;
                $array['role_id'] = Role::ACCOUNT_OWNER;

                return $array;
            })
            ->toArray();

        if (! empty($permissionsAccountOwner)) {
            \DB::table('role_has_permissions')->insert($permissionsAccountOwner);
        }

        // Company admin: operational — can read company but not mutate billing/roles/modules.
        $companyAdminExcluded = array_merge($permissionsOnlySuperAdmin, [
            'read.audit',   'create.audit',   'update.audit',   'delete.audit',   'restore.audit',   'report.audit',
            'read.role',    'create.role',    'update.role',    'delete.role',    'restore.role',    'report.role',
            'read.permission', 'create.permission', 'update.permission', 'delete.permission', 'restore.permission', 'report.permission',
            'read.module',  'create.module',  'update.module',  'delete.module',  'restore.module',  'report.module',
            'manage.subscription',
            'create.company', 'update.company', 'delete.company', 'restore.company', 'report.company',
        ]);

        $permissionsCompanyAdmin = DB::table('permissions')->select('uuid AS permission_id')
            ->whereNotIn('name', $companyAdminExcluded)
            ->get()
            ->map(function ($x) {
                $array = (array) $x;
                $array['role_id'] = Role::COMPANY_ADMIN;

                return $array;
            })
            ->toArray();

        if (! empty($permissionsCompanyAdmin)) {
            \DB::table('role_has_permissions')->insert($permissionsCompanyAdmin);
        }

        // Organization administrator: every permission except the platform exclusives.
        $this->seedEDIRolePermissions($permissionsOnlySuperAdmin);

        $this->seedAssistantPermissions();
        $this->seedPractitionerPermissions();
    }

    /**
     * Clinical role (Role::PRACTITIONER, QA 2026-10-25 D1). An explicit
     * allow-list like the front desk's: new modules stay closed until someone
     * decides otherwise. It attends patients end to end -- agenda, starting
     * care, the Prueba EDI, perinatal history, nutrition, follow-ups,
     * referrals, stimulation -- and reads the clinical reports.
     *
     * Deliberately absent: users, roles, billing, audit, the center and the
     * practitioner roster (it reads them through /selects), scheduled reports,
     * editing the tenant catalogs, every delete -- which also keeps
     * "Anular prueba" (delete.screening) with the administrator -- and
     * rescore.screening (re-scoring against another instrument version is an
     * administrator check).
     */
    private function seedPractitionerPermissions(): void
    {
        $readOnly = [
            'sex', 'population_type', 'caregiver_relationship',
            'appointment_status', 'appointment_type',
            'screening_status', 'screening_situation', 'finding_type', 'confirmatory_test_result',
            'follow_up_type', 'follow_up_status', 'referral_specialty',
            'session_section', 'stimulation_area', 'attendance_payment_status',
            'stimulation_dynamic', 'massage_movement', 'didactic_material', 'song', 'stimulation_group_type',
            'dashboard',
        ];
        $readWrite = [
            'appointment', 'patient', 'caregiver', 'birth_record', 'visit',
            'screening', 'confirmatory_test', 'corrected_age', 'nutritional_assessment',
            'follow_up', 'referral', 'stimulation_session', 'stimulation_group',
        ];
        $reports = ['screening_indicator', 'nominal_report', 'edi_concentrate', 'general_report'];

        $allowed = ['read.notification', 'update.notification', 'read.user_profile', 'update.user_profile'];
        foreach ($readOnly as $entity) {
            $allowed[] = "read.{$entity}";
        }
        foreach ($readWrite as $entity) {
            array_push($allowed, "read.{$entity}", "create.{$entity}", "update.{$entity}");
        }
        foreach ($reports as $entity) {
            array_push($allowed, "read.{$entity}", "report.{$entity}");
        }

        $rows = DB::table('permissions')
            ->whereIn('name', $allowed)
            ->pluck('uuid')
            ->map(fn (string $permissionId): array => ['permission_id' => $permissionId, 'role_id' => Role::PRACTITIONER])
            ->all();

        if ($rows !== []) {
            DB::table('role_has_permissions')->insert($rows);
        }
    }

    /**
     * Front desk (Role::ASSISTANT, odd/tasks/edi-agenda.md S14). An explicit
     * allow-list, never "everything minus": new modules stay closed to the role
     * until someone decides otherwise. Deliberately absent: create.visit (starting
     * care creates the visit and its folio), every screening/follow-up ability,
     * writes to the perinatal history, every delete, and the dashboard plus the
     * health-center / practitioner screens (S17: the menu shows only what the
     * front desk operates; the agenda reads those catalogs through /selects).
     */
    private function seedAssistantPermissions(): void
    {
        $allowed = [
            'read.notification', 'update.notification',
            'read.user_profile', 'update.user_profile',
            'read.appointment', 'create.appointment', 'update.appointment',
            'read.appointment_status', 'read.appointment_type',
            'read.patient', 'create.patient', 'update.patient',
            'read.caregiver', 'create.caregiver', 'update.caregiver',
            // Perinatal history is clinical: read-only for the front desk (S16).
            'read.birth_record',
            'read.visit',
            'read.sex', 'read.population_type', 'read.caregiver_relationship',
        ];

        $rows = DB::table('permissions')
            ->whereIn('name', $allowed)
            ->pluck('uuid')
            ->map(fn (string $permissionId): array => ['permission_id' => $permissionId, 'role_id' => Role::ASSISTANT])
            ->all();

        if ($rows !== []) {
            DB::table('role_has_permissions')->insert($rows);
        }
    }

    /**
     * Assign the tenant-facing permission set to the organization administrator.
     *
     * Without this, a real login yields a Sanctum token with ZERO abilities
     * (AuthController::getPermissions derives token abilities from the role's
     * permissions), so every endpoint 403s.
     *
     * EDI tenant roles are `administrator` (this full set) and `assistant`
     * (seedAssistantPermissions); any further role gets its array here.
     *
     * @param  string[]  $superAdminExclusives  Permissions the platform reserves for the super admin.
     */
    private function seedEDIRolePermissions(array $superAdminExclusives): void
    {
        $permissionIds = DB::table('permissions')
            ->whereNotIn('name', $superAdminExclusives)
            ->pluck('uuid', 'name');

        $rows = [];
        foreach ($permissionIds as $permissionId) {
            $rows[] = [
                'permission_id' => $permissionId,
                'role_id' => Role::ADMINISTRATOR,
            ];
        }

        if (! empty($rows)) {
            foreach (array_chunk($rows, 500) as $chunk) {
                \DB::table('role_has_permissions')->insert($chunk);
            }
        }
    }
}
