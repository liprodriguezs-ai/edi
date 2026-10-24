# Central read-only catalogs: education level, occupation, body zone

Objective: move `education_level`, `occupation` and `body_zone` from tenant-scoped admin-editable catalogs to central read-only catalogs.
Branch: main (working tree carries an uncommitted ChildRecord→PatientRecord rename touching the same files, so no work-unit commits; the user commits). Test runner: PHPUnit (host PHP, DB 5451) + Vitest/tsc.

## Specs

- S1 — "Escolaridades, zonas corporales, y ocupaciones pasarlo a tablas centrales": the three tables lose `tenant_id`/`BelongsToTenant`, get fixed UUID constants, a unique `key` and `sort_order`, and are seeded once by `CatalogSeeder`; they leave `TenantCatalogSeeder`.
- S2 — "solo lectura, quita pantallas, permisos y menú": remove the Orion CRUD controllers + routes, the 18 permissions, the menu modules and their role grants, the frontend catalog pages, routes and breadcrumbs. The catalogs stay readable through `/selects` for the caregiver and stimulation session forms.
- S3 — Validation of `education_level_id`, `occupation_id`, `body_zone_id` checks existence without a tenant filter.
- S4 — `AGENTS.md` rule 4 documents the exception (central for fixed official vocabulary, even without branching).
- Assumption: pre-production (no deploy workflows), so the original migrations are edited in place instead of adding conversion migrations.

## Tasks

- T1 — S1, S3: backend schema, models, seeders, validation, factories, tests — inline — done (RED 8 failing → GREEN 88/88 module tests; no commit, see header)
- T2 — S2: backend CRUD/permission/menu removal — inline — done (3 modules, 3 menu rows, 18 permissions, 3 controllers, 3 factories)
- T3 — S2: frontend pages/routes/breadcrumbs + select params — inline — done (vitest green; tsc has 1 pre-existing error in ScreeningApplyPage.test.tsx)
- T4 — S4: AGENTS.md + .project-context docs — inline — done

## Log

- L1 (2026-10-22): "creo que, Escolaridades, , zonas corporales, y ocupaciones p asarlo a base de datos central" / "quise decir a tablas centrales"
- L2 (2026-10-22): user decision: "solo lectura, quita pantallas, permisos y menú"
- L3 (2026-10-22): UUID prefixes ed100003 (education_level), ed100004 (occupation), ed400004 (body_zone); `is_active` dropped (read-only), `sort_order` added. Existing dev DBs need `./start.sh --fresh` (edited migrations; stale permission rows are not deleted by the seeders).
- L4 (2026-10-22): user: "lo sigo viendo en el menu" → dev DB still had the old schema (edited migrations never re-run). User: "corre la migracion vato". Added guarded conversion migration `2026_10_22_130000_convert_readonly_catalogs_to_central` (no-op on fresh DBs; rebuilds tables, repoints references by name, deletes stale permissions/modules). Dry-run on a pg_dump copy, then applied to dev DB: 0 stale modules, 0 tenant_id, 1423 patients kept.
