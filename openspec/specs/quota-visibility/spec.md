# quota-visibility Specification

**Change:** `trial-usage-quotas` · **Status:** spec · **Date:** 2026-08-07 · **Revised:** 2026-10-23 (`remove-condo-leftovers`)

## Purpose

Surfacing quota state to the frontend: remaining quota in the subscription-config endpoint, and the shared business code in the API client. No dedicated quota screen.

> **Current state (2026-10-23).** `PlanQuota::RESOURCES` is empty, so the quota list
> in the payload is empty and the quota error is unreachable. `screening` in the
> scenarios is an **illustrative** resource.

## Requirements

### Requirement: REQ-QV-01 — `GET /config/subscription` exposes remaining quota

The subscription-config endpoint (`TenantSubscriptionController::summary`, key `quotas` from `QuotaService::summary()`) MUST include, for each `PlanQuota::RESOURCES` entry, the resolved limit for the tenant's current scope, the current usage, and whether it is unlimited — enough for the UI to warn before the wall. Unlimited (`-1` or no resolvable row) MUST be represented explicitly, not as a fake large number.

#### Scenario: trial tenant sees its quota state

- GIVEN a trial tenant with `screening` quota 5 and 3 consumed
- WHEN the frontend fetches `GET /config/subscription`
- THEN the payload reports `screening` with limit 5 and usage 3
- AND resources with `-1` are reported as unlimited

### Requirement: REQ-QV-02 — The quota code has ONE shared home shared by front and back

The stable quota-exceeded code MUST live in a single shared frontend constant (`BUSINESS_CODES.QUOTA_EXCEEDED` in `frontend/src/shared/api/businessCodes.ts`), byte-identical to the code the backend emits. A hand-typed literal that drifts from the backend silently disables the branch it gates.

The backend's 422 message MUST be user-presentable Mexican Spanish on its own, so the generic error surface conveys the real reason without any quota-specific frontend branch.

#### Scenario: quota 422 reaches the user with the real reason

- GIVEN a trial tenant at its `screening` quota
- WHEN the form submits and the backend answers 422 with the quota code
- THEN the user sees the backend's Mexican-Spanish quota message naming the resource and the limit
- AND the code string the frontend holds is byte-identical to the one the backend emitted

> **Follow-up, required before any quota is switched on:** add a quota branch with
> an upgrade path to the form of the guarded flow, so a blocked user gets a route to
> fix it instead of only being told no.
