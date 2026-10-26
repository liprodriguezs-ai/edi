<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\System\Models\System;

class SystemTableSeeder extends Seeder
{
    public function run(): void
    {
        $this->seedSystems();
        $this->seedModuleSystems();
        $this->seedModulePermissionEntities();
        $this->seedModuleRoutes();
        $this->seedModuleVisibility();
        $this->seedModuleIcons();
    }

    private function seedSystems(): void
    {
        $file = base_path('database/seeders/csv/systems.csv');
        $rows = array_map('str_getcsv', file($file));
        $header = array_shift($rows);

        foreach ($rows as $row) {
            if (count($row) < count($header)) {
                continue;
            }

            $data = array_combine($header, $row);

            System::updateOrCreate(
                ['id' => $data['id']],
                [
                    'name' => $data['name'],
                    'slug' => $data['slug'],
                    'description' => $data['description'],
                    'icon' => $data['icon'],
                    'sort_order' => (int) $data['sort_order'],
                    'is_active' => true,
                ]
            );
        }
    }

    private function seedModuleSystems(): void
    {
        $file = base_path('database/seeders/csv/module_system.csv');
        $rows = array_map('str_getcsv', file($file));
        $header = array_shift($rows);

        DB::table('module_system')->truncate();

        $existingModuleIds = DB::table('module')->pluck('id')->flip()->all();
        $existingSystemIds = DB::table('system')->pluck('id')->flip()->all();
        $skipped = 0;

        foreach ($rows as $row) {
            if (count($row) < count($header)) {
                continue;
            }

            $data = array_combine($header, $row);

            if (! isset($existingModuleIds[$data['module_id']]) || ! isset($existingSystemIds[$data['system_id']])) {
                $skipped++;

                continue;
            }

            DB::table('module_system')->insert([
                'id' => Str::uuid7()->toString(),
                'module_id' => $data['module_id'],
                'system_id' => $data['system_id'],
                'sort_order' => (int) $data['sort_order'],
                'group_label' => $data['group_label'] !== '' ? $data['group_label'] : null,
                'group_icon' => $data['group_icon'] !== '' ? $data['group_icon'] : null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        if ($skipped > 0) {
            $this->command->warn("SystemTableSeeder: {$skipped} module_system rows skipped (modules not yet seeded).");
        }
    }

    /**
     * Actualiza la columna permission_entity de los modulos.
     * Keys must match exactly the `name` values in modules.csv.
     */
    private function seedModulePermissionEntities(): void
    {
        $mapping = [
            'Dashboard' => 'dashboard',
            'Usuarios' => 'user',
            'Roles' => 'role',
            'Empresas' => 'company',
            'Ajustes de Plataforma' => 'setting',
            'Organizaciones' => 'tenant',
            'Auditoría' => 'audit',
            'Correos' => 'email',
            'Notificaciones' => 'notification',
            // Reports (Module 11)
            'Reportes Programados' => 'scheduled_report',
            // Billing v2 plan admin (Core / super admin)
            'Planes y Precios' => 'billing_package',
            // PatientRecord / Clinic (EDI clinic-and-patient-registry). Cuidadores has
            // permissions but no sidebar page (D11/D17): managed from the Patient
            // detail. Sex/PopulationType are central FSM-adjacent catalogs
            // (read-only for tenant roles); the three tenant-scoped catalogs use
            // the 'update:' gate like every other autoadministrable catalog.
            'Centros de Salud' => 'health_center',
            'Profesionales de Salud' => 'practitioner_profile',
            'Pacientes' => 'patient',
            'Cuidadores' => 'caregiver',
            'Visitas' => 'visit',
            // Agenda (odd/tasks/edi-agenda.md)
            'Agenda' => 'appointment',
            'Sexos' => 'sex',
            'Tipos de Población' => 'population_type',
            'Parentescos' => 'update:caregiver_relationship',
            // Instrument (EDI instrument catalog): read-only, super-admin-only
            // (Core system). See RolePermissionTableSeeder $permissionsOnlySuperAdmin.
            'Instrumento EDI' => 'instrument',
            // Screening application (edi-screening-application D21). Tamizajes
            // is visible since edi-screening-ui; Pruebas Confirmatorias stays
            // hidden (see seedModuleVisibility below).
            'Prueba EDI' => 'screening',
            'Pruebas Confirmatorias' => 'confirmatory_test',
            // Stimulation (edi-stimulation-sessions). The 6 tenant catalogs use
            // 'update:' like every other autoadministrable catalog; the 3
            // central catalogs (session_section/stimulation_area/
            // attendance_payment_status) are plain entities, read-only for
            // tenant roles (RolePermissionTableSeeder $centralCatalogs) and
            // hidden module rows (seedModuleVisibility below).
            'Sesiones de Estimulación' => 'stimulation_session',
            'Grupos de Estimulación' => 'stimulation_group',
            'Dinámicas de Estimulación' => 'update:stimulation_dynamic',
            'Movimientos de Masaje' => 'update:massage_movement',
            'Materiales Didácticos' => 'update:didactic_material',
            'Canciones' => 'update:song',
            'Tipos de Grupo' => 'update:stimulation_group_type',
            'Secciones de Sesión' => 'session_section',
            'Áreas de Estimulación' => 'stimulation_area',
            'Estatus de Pago de Asistencia' => 'attendance_payment_status',
            // FollowUp (edi-followup-and-referral). Referencias has no
            // standalone page (managed from the follow-up detail) and stays
            // hidden (see seedModuleVisibility below); Especialidades de
            // Referencia is a tenant catalog, 'update:' gate like every
            // other autoadministrable catalog.
            'Seguimientos' => 'follow_up',
            'Referencias' => 'referral',
            'Especialidades de Referencia' => 'update:referral_specialty',
            // Reports (edi-reports-and-indicators D7/D12). Aggregate vs
            // nominal are DIFFERENT permission entities so the menu split
            // mirrors the PII boundary: clinical staff can see the
            // dashboard without ever seeing the nominal/PII page.
            'Indicadores' => 'screening_indicator',
            'Listado nominal' => 'nominal_report',
            // EDI legacy parity (odd/tasks/edi-legacy-parity.md)
            'Concentrado EDI' => 'edi_concentrate',
            'Reporte general' => 'general_report',
            'Edad corregida' => 'corrected_age',
            'Estado nutricional' => 'nutritional_assessment',
        ];

        foreach ($mapping as $moduleName => $entity) {
            DB::table('module')->where('name', $moduleName)->update([
                'permission_entity' => $entity,
            ]);
        }
    }

    private function seedModuleRoutes(): void
    {
        $routes = [
            'Usuarios' => '/user',
            'Roles' => '/role',
            'Organizaciones' => '/tenant',
            'Auditoría' => '/audit',
            'Empresas' => '/company',
            'Dashboard' => '/dashboard',
            'Correos' => '/email',
            'Notificaciones' => '/notification',
            // Reports (Module 11)
            'Reportes Programados' => '/scheduled-reports',
            // Billing v2 plan admin (Core / super admin)
            'Planes y Precios' => '/billing-package',
            // PatientRecord / Clinic. Hidden modules (Cuidadores, Sexos, Tipos de
            // Población) need no route.
            'Centros de Salud' => '/health-center',
            'Profesionales de Salud' => '/practitioner',
            'Pacientes' => '/patient',
            'Visitas' => '/visit',
            'Agenda' => '/agenda',
            'Parentescos' => '/caregiver-relationship',
            // Instrument (EDI instrument catalog)
            'Instrumento EDI' => '/instrument',
            // Screening application (D21) — Pruebas Confirmatorias has no route:
            // hidden module, managed from the screening detail (edi-screening-ui).
            'Prueba EDI' => '/screening',
            // Stimulation (edi-stimulation-sessions). Hidden modules (Secciones
            // de Sesión, Áreas de Estimulación, Estatus de Pago de Asistencia)
            // need no route.
            'Sesiones de Estimulación' => '/stimulation-session',
            'Grupos de Estimulación' => '/stimulation-group',
            'Dinámicas de Estimulación' => '/stimulation-dynamic',
            'Movimientos de Masaje' => '/massage-movement',
            'Materiales Didácticos' => '/didactic-material',
            'Canciones' => '/song',
            'Tipos de Grupo' => '/stimulation-group-type',
            // FollowUp (edi-followup-and-referral). Referencias has no route
            // (hidden module, managed from the follow-up detail).
            'Seguimientos' => '/follow-up',
            'Especialidades de Referencia' => '/referral-specialty',
            // Reports (edi-reports-and-indicators)
            'Indicadores' => '/reports/indicators',
            'Listado nominal' => '/reports/nominal',
            // EDI legacy parity — Estado nutricional lives in the patient record (hidden row).
            'Concentrado EDI' => '/reports/edi-concentrate',
            'Reporte general' => '/reports/general',
            'Edad corregida' => '/corrected-age',
        ];

        foreach ($routes as $moduleName => $route) {
            DB::table('module')->where('name', $moduleName)->update([
                'route' => $route,
            ]);
        }
    }

    private function seedModuleVisibility(): void
    {
        // All modules visible by default.
        DB::table('module')->update(['visible' => true]);

        // Módulos internos ocultos del sidebar. Los catálogos CENTRALES (FSM /
        // selectores de comportamiento, solo lectura para el tenant) se quedan
        // aquí; los 12 catálogos AUTOADMINISTRABLES son visibles y se filtran
        // por 'update:entidad' en MenuController (solo los ve quien los gestiona).
        $hidden = [
            // Legacy CRM: módulo Setting (Core) sin página en la app React.
            'Ajustes de Plataforma',
            // Reports catalogs — internal
            'Reportes Programados',
            // PatientRecord / Clinic (D11/D17): Cuidadores is managed from the
            // Patient detail, not a standalone page. Sex/PopulationType are
            // central catalogs, read-only for tenant roles.
            'Cuidadores',
            'Sexos',
            'Tipos de Población',
            // Screening application (D21). Tamizajes shipped its frontend in
            // edi-screening-ui (REQ-SCR-013 delta) — no longer hidden.
            // Pruebas Confirmatorias has no standalone page (managed from the
            // screening detail, REQ-SUI-010) and stays hidden.
            'Pruebas Confirmatorias',
            // Stimulation (edi-stimulation-sessions). The 3 central catalogs
            // are read-only for tenant roles — hidden module rows, same as
            // Sex/PopulationType above.
            'Secciones de Sesión',
            'Áreas de Estimulación',
            'Estatus de Pago de Asistencia',
            // FollowUp (edi-followup-and-referral). Referrals live inside
            // the follow-up detail page — a menu row would 404.
            'Referencias',
            // EDI legacy parity: Estado nutricional is a tab of the patient record.
            'Estado nutricional',
            // Clinical record (odd/tasks/edi-clinical-record.md S5): visits are
            // worked from the patient record; the /visit route stays reachable.
            'Visitas',
            // One health center per organization: it is edited from "Mi centro"
            // in the user menu (/my-center), not from a catalog page.
            'Centros de Salud',
            // Company is no longer a product concept; the health center replaced it.
            'Empresas',
        ];

        DB::table('module')->whereIn('name', $hidden)->update(['visible' => false]);
    }

    private function seedModuleIcons(): void
    {
        $icons = [
            'Dashboard' => 'IconDashboard',
            'Usuarios' => 'IconUser',
            'Roles' => 'IconShield',
            'Empresas' => 'IconBuilding',
            'Ajustes de Plataforma' => 'IconSettings',
            'Organizaciones' => 'IconBuilding',
            'Auditoría' => 'IconClipboardCheck',
            'Correos' => 'IconMail',
            'Notificaciones' => 'IconBell',
            // Reports (Module 11)
            'Reportes Programados' => 'IconCalendarEvent',
            // Billing v2 plan admin (Core / super admin)
            'Planes y Precios' => 'IconTags',
            // PatientRecord / Clinic
            'Centros de Salud' => 'IconBuilding',
            'Profesionales de Salud' => 'IconUserCheck',
            'Pacientes' => 'IconUsers',
            'Cuidadores' => 'IconUsers',
            'Visitas' => 'IconCalendarEvent',
            'Agenda' => 'IconCalendar',
            'Sexos' => 'IconCategory',
            'Tipos de Población' => 'IconCategory',
            'Parentescos' => 'IconUsers',
            // Instrument (EDI instrument catalog)
            'Instrumento EDI' => 'IconClipboardHeart',
            // Screening application (D21)
            'Prueba EDI' => 'IconReportMedical',
            'Pruebas Confirmatorias' => 'IconChecklist',
            // Stimulation (edi-stimulation-sessions)
            'Sesiones de Estimulación' => 'IconHeartHandshake',
            'Grupos de Estimulación' => 'IconUsersGroup',
            'Dinámicas de Estimulación' => 'IconCategory',
            'Movimientos de Masaje' => 'IconMassage',
            'Materiales Didácticos' => 'IconPackage',
            'Canciones' => 'IconMusic',
            'Tipos de Grupo' => 'IconCategory',
            'Secciones de Sesión' => 'IconCategory',
            'Áreas de Estimulación' => 'IconCategory',
            'Estatus de Pago de Asistencia' => 'IconCategory',
            // FollowUp (edi-followup-and-referral)
            'Seguimientos' => 'IconClipboardList',
            'Referencias' => 'IconUserPlus',
            'Especialidades de Referencia' => 'IconCategory',
            // Reports (edi-reports-and-indicators)
            'Indicadores' => 'IconChartBar',
            'Listado nominal' => 'IconReportMedical',
            'Concentrado EDI' => 'IconTable',
            'Reporte general' => 'IconFileSpreadsheet',
            'Edad corregida' => 'IconCalendarStats',
            'Estado nutricional' => 'IconScale',
        ];

        foreach ($icons as $moduleName => $icon) {
            DB::table('module')->where('name', $moduleName)->update(['icon' => $icon]);
        }
    }
}
