---
name: project-manual-state
description: State of the EDI end-user manual after the condo→EDI rebrand; which pages exist, cleanup status, build quirks.
metadata:
  type: project
---

As of 2026-10-22 the manual has: `docs/index.md` (portada), `docs/agenda/citas.mdx`, `docs/expediente/paciente.mdx`, `docs/expediente/prueba-edi.mdx` (sidebar group "Expediente del paciente" → dir `expediente`).

- Registry `docsRegistry.ts` keys: `agenda`, `patient`, `screening`. Other routes fall back to `/docs`.
- 2026-11-30: third org role **Profesional de salud** (slug `practitioner`, `seedPractitionerPermissions`): all clinical work, no admin, no deletes, no Anular/Verificar cálculo, home /agenda. Every "Quién puede usarlo" table now has 3 org-role columns; role explanation lives in citas.mdx (no Roles page yet). Role alone is not a practitioner: needs a profile in **Profesionales de Salud** (visit/agenda column). No Indicadores/reportes page exists yet (closed-tests-only counting rule from 7e4030d is undocumented until one does).
- Roles that matter for docs: **Administrador** (everything) and **Recepción** (slug `assistant`, `roles.csv`): agenda + patient registry, no `create.visit` (can't Iniciar atención), no screening, no nutrition. Allow-list in `RolePermissionTableSeeder::seedAssistantPermissions`.
- 2026-10-23 condo cleanup (`remove-condo-leftovers` T7): sidebar in `astro.config.mjs` now has only `Agenda` and `Expediente del paciente` (add a `group()` when a new docs dir appears); style guide §1/§6 rewritten to EDI personas (enfermera/médico, recepción, administrador del centro), EDI glossary and the example **Centro de Salud Las Palmas**; the 14 unused condo screenshots in `src/assets/docs/` were deleted. Still pending: the 7 landing bento card images (`src/assets/system/card-*.webp`, renamed to EDI names) still show the old product and need new EDI captures.
- `.claude/hooks/docs-drift-check.sh` maps Appointment→`/docs/agenda/**`, PatientRecord→`/docs/expediente/paciente`, Screening/Instrument→`/docs/expediente/prueba-edi`. It only scans `backend/`/`frontend/` when they have their own `.git`; in this flat monorepo they do not, so the hook is currently a silent no-op.
- `pnpm build` in `landing/` may fail on `pnpm-workspace.yaml` parsing; fall back to `./node_modules/.bin/astro build`.
- `check-docs-links.mjs` does not count same-page `#ancla` links; verify against `dist/.../index.html` ids.

**Why:** avoids re-discovering scope, roles and build quirks.
**How to apply:** when adding a module page, add its sidebar `group()` and registry key. See [[agenda-page-sources]], [[clinical-record-page-sources]].

- 2026-10-22: product made generic, Child→Patient (UI "Paciente(s)", route `/patient`). Manual says **paciente** for the record entity; keep "Evaluación del Desarrollo Infantil" (instrument name) and "control del niño sano" (NOM-031 term). Real check_up label is **Consulta de control**.
- 2026-12-02: added visitas, seguimientos, edad-corregida. See [[clinical-record-page-sources]].
- 2026-10-24: added group **Cuenta** (`docs/cuenta/suscripcion.mdx`, `canales-de-notificacion.mdx`, latter includes user preferences section); registry keys `subscription`, `notification-settings`, `notification-preferences`. See [[account-page-sources]].
- 2026-12-01: no sign-in page exists; the ended-session login notice + return-to-screen (`components/login-form.tsx`, `shared/auth/loginRedirect.ts`, 3-session cap) is documented as section "Si tu sesión termina" in the portada `docs/index.md`. Move it if a sign-in/account page is ever created. `landing/` has no own `.git` here: commit from the root.
- 2026-12-02 (fbbb0f6): manual does not describe the agenda color legend, the scoring-history timeline (Oficial/Simulación pills) nor login testimonials — UI changes there need no doc edit. Documented: **Cerrar día** also in Lista view (closes first day shown); follow-up panel link **Ver la Prueba EDI que lo originó** (needs `read.screening`, only if `screening_id`).
