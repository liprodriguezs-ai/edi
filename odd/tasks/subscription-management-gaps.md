# Subscription management gaps

Objective: close the gaps against the subscription-management skill, delegating to Stripe whatever Stripe already covers.
Branch: main (working tree has ~509 unrelated uncommitted changes; no commits made by this feature, see L3). Runner: PHP host + pint; frontend tsc. No new unit tests (user instruction L2).

## Specs

- S1 Restore tenant self-service subscription API that the frontend still calls (`config/subscription`, `/preview`, `/change-interval`, `/change-billing-plan`, `/change-billing-plan/preview`, `/portal`, `/cancel`, `/resume`), removed with `ConfigurationController` in 018c96f. Same contract as before.
- S2 Restore notification config API (`GET/PUT config/notifications`) so an organization can enable channels per event, including WhatsApp.
- S3 SaaS billing notifications (in-app, push, WhatsApp; NOT email — "olvida los emails, segun todo eso lo administra stripe"): payment failed, payment requires action (SCA), trial ending soon, upcoming renewal. Driven by Stripe webhooks.
- S4 Real WhatsApp driver (assumption: Meta WhatsApp Cloud API, template messages; no-op when not configured).
- S5 Remove notification events inherited from the condominium template (no emitters).
- S6 Document what is configured in the Stripe Dashboard instead of code (emails, Smart Retries, customer portal with cancellation reasons/retention coupon, invoices, Billing analytics).

## Tasks

- [x] T1 S1 inline — TenantSubscriptionController in SubscriptionPlan + routes (8 routes listed)
- [x] T2 S2 inline — NotificationConfigController + routes + frontend /notification-settings page; WhatsApp column in user preferences
- [x] T3 S3 inline — 4 catalog events + BillingNotificationService + webhook handlers (payment_failed deduped per invoice)
- [x] T4 S4 inline — WhatsAppChannel Meta Cloud API + config/services.php + .env.example
- [x] T5 S5 inline — migration 2026_10_22_000001 + seeder rows (Risk item 1: deletes catalog rows, cascades notification_setting)
- [x] T6 S6 inline — checklist below in this document
- [x] T7 S1-S5 delegated writer — feature tests for the new behavior (user L8: decisions are the agent's)
- [x] T8 S2 delegated docs-writer — manual pages for Canales de notificación and Suscripción

## Stripe Dashboard checklist (S6)

Configured in Stripe, not in code:

1. **Billing → Settings → Subscriptions and emails**: turn on "Send emails when card payments fail", "Send reminders 7 days before trial ends", "Send emails about upcoming renewals", "Send emails about expiring cards", and the Stripe-hosted link for payments that require 3D Secure. Stripe does not send these in test mode.
2. **Billing → Revenue recovery → Retries**: Smart Retries, then "mark the subscription as unpaid" or "cancel" after the last retry (the webhook already blocks on `customer.subscription.deleted`).
3. **Settings → Billing → Customer portal**: invoice history, update payment method, cancel **at period end** with cancellation reasons and an optional retention coupon. Leave "switch plans" OFF: the subscription has several items and the portal can't update multi-product subscriptions; plan and interval changes go through the app endpoints (S1).
4. **Webhook endpoint** (`/api/stripe/webhook`): add `invoice.payment_action_required`, `invoice.upcoming` and `customer.subscription.trial_will_end` to the events already sent. "Upcoming renewal events" controls how many days before renewal `invoice.upcoming` arrives.
5. **Billing → Analytics**: MRR, churn and retention for card subscriptions (manual payments are not included).

## Log

- L1 (2026-10-22) "necesito que hagas una analisis profuncdo de que nos falta pala cumplir con /subscription-management en el sistema de whatsapp creo que ya hay algo, analiza que noa falta por fa"
- L2 (2026-10-22) "por fa olvida los las pruebas unitarias" / "si has todo, repito si test unitarios, olvida los emails, segun todo eso lo administra stripe que no/"
- L3 Decision: no work-unit commits — main has ~509 uncommitted changes from an in-progress refactor (ChildRecord→PatientRecord) including files this feature touches (CatalogSeeder); committing would mix them.
- L4 Out of scope (need a product decision or an external contract): CFDI invoicing (needs a PAC provider), health score, pause (Stripe portal can't pause), read-only suspension, 80% quota nudges (QuotaSubjectCounter undefined: what is billed), MRR including manual payments.
- L5 Verification: existing suites tests/Feature/Billing, tests/Feature/Notifications, Modules/SubscriptionPlan/tests, Modules/Notification/tests, ReferralNotificationTest, AppointmentArrivalNotificationTest → 319 passed; webhook tests rerun after the dedupe edit → 35 passed; frontend tsc clean; route:list shows 8 + 2 routes. Independent verifier: no blockers.
- L6 Follow-up debt: NOTIFICATION_CATEGORIES in the user preferences screen still lists condominium categories (collections, access, chat, projects); WhatsApp retries Meta 4xx (invalid number / unapproved template) 3 times; invoice link not included in the WhatsApp template.
- L7 (2026-10-23) "me refiero a que quites clas clases de notificaciones de condominio" → deleted 27 condominium classes in app/Notifications/Events (kept TrialExpiredNotification), added observability classes for follow_up.referral_created, appointment.arrived and the 4 subscription.* events, NotificationObservabilityEventsTest now uses trial_expired / appointment.arrived. Notification suites: 71 passed.
- L8 (2026-10-24, user): "Decisiones tuyas, creo que son evidente lo que tienesq que hacer no?" → write the tests, delete unused code, document the manual, new landing screenshots, commit on a branch.
- L9 T7 evidence: 34 new tests (TenantSubscriptionSelfServiceTest 9, NotificationConfigApiTest 7, StripeBillingNoticeWebhookTest 8, WhatsAppChannelTest 5, CondoCleanupMigrationsTest 4); Billing+Notifications+Cleanup 348 passed; parent spot check webhook+cleanup 12 passed. No production bug found. Not covered: Stripe-calling card paths (portal URL, real cancel/resume, interval swap, card plan swap, proration previews). T8: manual landing/src/content/docs/docs/cuenta/{suscripcion,canales-de-notificacion}.mdx, astro build 11 pages, check-docs-links OK. Findings: Suscripción menu only for account owner while administrator can read it; SMS and Correo columns show "—" for every event today.
- L10 (2026-10-24) Commits on branch feat/billing-self-service-and-condo-cleanup: 56834d5 feat(billing) (T1–T8), parallel work in 32e127b. Not pushed.
