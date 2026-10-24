---
name: account-page-sources
description: Code backing /docs/cuenta/suscripcion and /docs/cuenta/canales-de-notificacion, plus defects/quirks found documenting them (2026-10-24).
metadata:
  type: reference
---

Sidebar group **Cuenta** (dir `cuenta`). Registry keys: `subscription`, `notification-settings`, `notification-preferences` (→ `#preferencias-personales`).

- Suscripción: `frontend/src/modules/user/SubscriptionPage.tsx` (title "Mi suscripción"), `components/MultiItemSubscription{Card,Manager}.tsx`, `ChangeIntervalModal`, `ProrationPreviewPanel`, `CancelSubscriptionModal`, `subscriptionPresentation.tsx` (status labels), `TrialExpiryBanner`; backend `Modules/SubscriptionPlan/.../TenantSubscriptionController.php` (owner-only mutations, cancel = at period end, resume only on grace period). Prices: `PlanModuleMatrixSeeder` (Básico $100/mes, anual = 12×0.95 = $1,140).
- Canales: `frontend/src/modules/notification/NotificationConfigPage.tsx`; backend `NotificationConfigController` + `NotificationSettingService`; events in `CatalogSeeder::seedNotificationEvents`. Gate `read.setting`/`update.setting` → Propietario, Admin Empresa, Administrador; not Recepción.
- Preferencias: `frontend/src/modules/user/NotificationPreferencesPage.tsx`, `hooks/useNotificationPreferences.ts`; filter in `app/Notifications/Services/NotificationDispatcher.php`.

Quirks reported to the human (not fixed):
- Administrador holds `manage.subscription` (read-only view) but the menu item **Suscripción** is owner-only, so admins only reach it by URL.
- **SMS** column in user preferences has no effect: no event supports SMS. Documented with a note.
- No event supports **Correo** today: the column shows "—" everywhere.
- UI voseo on NotificationPreferencesPage: "mientras tenés la app abierta" (breaks AGENTS rule 2).
