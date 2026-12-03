---
name: clinical-record-page-sources
description: Code backing /docs/expediente/paciente and /docs/expediente/prueba-edi (patient record sidebar menu, NewScreeningDialog, screening flow labels).
metadata:
  type: reference
---

- `/docs/expediente/paciente`: `frontend/src/modules/patient/PatientDetailPage.tsx` (header: title = section name, name · age), `patient/recordSections.ts` (menu groups/labels/permissions, `?tab=` values resumen/datos/perinatales/pruebas/nutricion/citas/seguimientos/visitas), `patient/components/PatientRecordNav.tsx` (sidebar record menu), `patient/components/*SummaryCards.tsx`, `screening/components/{NewScreeningDialog,ChildScreeningsPanel,ApplyModeFields}.tsx`.
- `/docs/expediente/prueba-edi`: `screening/utils/statusCopy.ts` (status labels + 3 steps), `screening/{ScreeningApplyPage,ScreeningDetail}.tsx`, `components/{ScreeningReview,CloseScreeningAction,ScreeningMoreActions,RescoreModal,InvalidateModal}.tsx`.
- Old labels renamed 2026-10-21: Recalcular→Verificar cálculo, Invalidar→Anular prueba; appointment type "Tamizaje EDI"→"Prueba EDI" (`CatalogSeeder`).
- Menu (2026-10-21): Agenda · Pacientes · Edad corregida · Seguimientos; groups Estimulación · Reportes (incl. Prueba EDI) · Configuración. Pinned by `backend/tests/Feature/System/ClinicalMenuTest.php`.

- 2026-10-22: record tabs replaced by a record menu in the app sidebar (groups Expediente/Evaluaciones/Atención). Manual says "opción **X** del menú del expediente", never "pestaña". Section label is **Prueba EDI** (old tab was "Pruebas EDI"). Headings on paciente.mdx: `#el-menu-del-expediente`, `#las-pruebas-edi-del-paciente`, `#empezar-una-prueba-edi` (linked from prueba-edi.mdx). Recepción lacks read.follow_up → no Seguimientos.

- 2026-10-22 (later): start flow is direct. **Nueva Prueba EDI** → capture by age. Menu **Prueba EDI a elección** → `ChosenGroupStep` panel rendered INSIDE the record's pruebas section (`PatientDetailPage.tsx`), replacing the list; **Cancelar** back to list, creates nothing; visit resolved only on **Empezar Prueba EDI**. Visit logic: `screening/utils/screeningStart.ts` + `hooks/useStartScreening.ts` (reuse free visit / continue today's test with toast / create with own practitioner). `NewScreeningDialog` only when no visit today AND no own practitioner (field **Profesional que aplica**, no Centro de salud; group picked again).

- 2026-10-23: record panels (`patient/recordPanels.ts`, `?panel=editar-paciente` | `?panel=seguimiento&ref=<id>`): **Editar** opens `PatientFormSheet` (Cancelar/Actualizar); follow-ups open in a Sheet from Seguimientos and the Resumen card (actions Iniciar/Completar/Cancelar seguimiento/Registrar referencia). Back closes; link/reload reopens. Record menu stays visible on screening apply/result. New anchors on paciente.mdx: `#los-seguimientos-del-paciente`, `#los-paneles-del-expediente`.
- Build quirk: `pnpm build` in landing fails parsing `pnpm-workspace.yaml` (`audit: true`, pnpm version mismatch); use `./node_modules/.bin/astro build`.

- Same-day warning on "Nueva Prueba EDI"/"a elección" (2026-11-30): `screening/hooks/useStartScreening.ts` + `screening/utils/screeningStart.ts` (`resolveScreeningStart`, `findToday`). Draft/scored = continue capture; closed = dialog "Ya tiene una Prueba EDI hoy"; invalidated ignored. Documented in /docs/expediente/paciente#empezar-una-prueba-edi.

## Estado nutricional (section `#el-estado-nutricional` in paciente.mdx)
- UI: `frontend/src/modules/nutrition/components/{PatientNutritionTab,NutritionalAssessmentFormModal,ScreeningNutritionalStatus}.tsx`; age copy `measurementAgeCopy` in `modules/nutrition/schema.ts`.
- Rule: `NutritionalAssessmentService::evaluate` uses Screening `AgeResolver` (<37 sem y <24 meses → edad corregida); weeks from birth record field **Edad gestacional (semanas)**; missing/implausible → chronological.
- No dedicated nutrition page exists; the manual's only nutrition text is that section.

## Seguimientos: completar referencia a especialista (2026-12-01)
- Rule: `FollowUpLifecycleService` + `FollowUpDomainException` (backend/Modules/FollowUp): type Referencia a especialista needs ≥1 referral before **Completar**; otherwise cancel with motivo. Form `frontend/src/modules/followUp/ReferralFormModal.tsx` (Especialidad*, Fecha de referencia*, Institución, Notas de resultado). Documented in `paciente.mdx#completar-una-referencia-a-especialista`.

## Edad corregida en encabezado y tarjeta del paciente (2026-12-02)
- `patient/hooks/usePatientCorrectedAge.ts` (GET /screening/corrected-age; needs `read.corrected_age`, weeks 20–36, server decides <24 meses), used by `PatientDetailPage.tsx` header and `PatientRecordNav.tsx` card: "edad · corregida X". Documented in `paciente.mdx#el-encabezado` (card bullet links there).
- Session-ended notice also on reload/return (`shared/auth/useSession.ts` logout `sessionEnded`): `index.md#si-tu-sesión-termina`.

## Navegación del expediente (2026-12-02)
- `patient/recordOrigin.ts` (ORIGIN_SCREENS labels), `recordTrail.ts` (test "Volver"), `components/{RecordMobileBar,PatientRecordLink,PatientVisitsPanel}.tsx`, `components/{header-breadcrumb,command-palette}.tsx`, `shared/components/{UnsavedChangesGuard,CloseOnBack}.tsx`. Documented in `paciente.mdx#volver-a-donde-estabas`, `#si-hay-cambios-sin-guardar`, `index.md#buscar-un-paciente-o-una-pantalla`.
- Pages `visitas.mdx`, `seguimientos.mdx`, `edad-corregida.mdx` (2026-12-02) in group expediente; registry keys `visit`, `follow-up`, `corrected-age`. Sources: `modules/visit`, `modules/followUp` + backend `Modules/FollowUp` (Listener, CreationService, Lifecycle, ReferralService), `modules/corrected-age` + `CorrectedAgeCalculator`/`AgeResolver`. Specialist-referral steps stay only in `paciente.mdx#completar-una-referencia-a-especialista`.
- `/visit` has no link anywhere (hidden from menu, so from ⌘K too): only by URL.
- Gaps: no UI to edit a visit or follow-up; follow-up search is per column (no full name) and accent-sensitive; stimulation group/attendance pages link to the record but are NOT in `ORIGIN_SCREENS`, so "Volver a…" does not return there (documented: use Atrás).
- Fixed and documented 2026-12-02: follow-up search, Vencidos only open, 100 visits in the record, visit cards with text buttons, origin kept on reload (sessionStorage per tab and user).
- Unsaved-changes notice covers every side form (`Modal.tsx` `isDirty`, or `useReportModalDirty`; `ModalCancelButton`), plus page guards in StimulationSessionFormPage and MyHealthCenterPage. Explained only in `paciente.mdx#si-hay-cambios-sin-guardar`.
- Unsaved notice also: reason dialogs (`ConfirmDialog.tsx` `isDirty`), EDI capture only when `syncStatus` is offline (tab close/reload asks for any pending answer), links inside `Modal`, the search, **Salir** (`nav-user.tsx`, page forms only). Core: `NavigationHolder.tsx`/`navigationHolds.ts`.
