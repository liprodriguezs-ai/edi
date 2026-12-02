---
name: agenda-page-sources
description: Which code backs /docs/agenda/citas (Agenda module) — labels, rules, suggestion logic.
metadata:
  type: reference
---

`/docs/agenda/citas` is backed by:
- UI labels: `frontend/src/modules/appointment/{AgendaPage.tsx, components/*}`; action visibility in `utils/appointmentStatus.ts` (Llegó only on appointment day; No asistió only after start time; Cancelar also from En espera).
- Lifecycle + messages: `backend/Modules/Appointment/app/Services/AppointmentLifecycleService.php` (start allowed without "Llegó" on the appointment day; Cerrar día skips arrived).
- Next-appointment suggestion: `AppointmentSuggestionService.php`; intervals in `CatalogSeeder::seedWellChildIntervals` (NOM-031).
- Status/type labels and durations: `CatalogSeeder.php` (~line 793–807).
- Entry points: `child/ChildDetailPage.tsx` + `ChildAppointmentsPanel.tsx` (tab Citas, row action via `AppointmentRowAction`), `screening/components/CloseScreeningAction.tsx` (Cerrar prueba y agendar cita), `NextAppointmentButton` (Agendar próxima cita). Views/KPIs: `utils/agendaView.ts`, `AgendaToolbar`, `AgendaTodaySummary`, `AgendaListView`; default center `utils/defaultAgendaCenter.ts`.
- Permissions: Administrador + Recepción (no Iniciar atención); start needs update.appointment + create.visit.
- Landing route per role: `frontend/src/shared/interfaces/Entity.ts::roleRoutes` — Administrador → /dashboard, Recepción → /agenda (don't claim Agenda is everyone's home). Assignable roles: `Role::ORGANIZATION_SLUGS`.
- The booking form has NO health-center field (center derives from practitioner); the S13 422 "El profesional no atiende en ese centro de salud." is API-only, not documented.

- Same-day warning on "Iniciar atención"/"Atender" for Prueba EDI appointments (2026-11-30): `appointment/hooks/useStartCareGuard.ts`, `appointment/components/SameDayStartDialog.tsx`, `screening/components/SameDayScreeningDialog.tsx`. Documented in /docs/agenda/citas under "Atender una cita".
- "¿No aparece? Nuevo paciente" link under Paciente in the booking/walk-in form (2026-12-01): `AppointmentFormSheet.tsx` (gated by `create.patient` — all 3 org roles have it — and hidden when prefill.patient), opens `patient/components/PatientFormSheet.tsx` (title **Nuevo paciente**, save **Registrar**). The patient registration form itself has no manual section yet.
