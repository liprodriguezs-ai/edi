# quota-enforcement Specification

**Change:** `trial-usage-quotas` · **Status:** spec · **Date:** 2026-08-07 · **Revised:** 2026-10-23 (`remove-condo-leftovers`)

## Purpose

The guard: where quotas block, how scope is chosen, the fail-open rule, the error contract, and the safety/regression properties.

> **Current state (2026-10-23).** `PlanQuota::RESOURCES` is empty and no flow is
> guarded. The template's guarded flows and its plan-band guard were removed. The
> scenarios use `screening` (starting a Prueba EDI) as an **illustrative** resource.

## Requirements

### Requirement: REQ-QE-01 — Only flows registered for a resource are guarded

Quota MUST be enforced only on the creation flow each `PlanQuota::RESOURCES` entry declares (today: none). No other flow may be quota-checked. Consuming up to the limit exactly MUST succeed; the attempt that would exceed it MUST be rejected.

#### Scenario: reaching the limit succeeds, exceeding blocks

- GIVEN a trial tenant with `screening` quota 2 and 1 consumed
- WHEN a practitioner starts a Prueba EDI
- THEN it succeeds (2 consumed)
- AND the next attempt is rejected with the quota error

### Requirement: REQ-QE-02 — Scope follows the authoritative subscription state

While the tenant is in trial, `trial`-scope rows apply; once the tenant is paying, `active`-scope rows apply. The trial/active signal MUST come from the existing authoritative subscription-state source (established by `stripe-native-subscription-controls`) and MUST NOT be re-derived independently by the quota guard.

#### Scenario: quotas stop applying when the trial ends

- GIVEN a tenant blocked at its `trial` quota of 3 `screening`
- AND no `active`-scope row limits `screening` (or its row is `-1`)
- WHEN the tenant becomes a paying subscriber and retries
- THEN the screening is created

### Requirement: REQ-QE-03 — Blocked attempts return 422 with a stable machine contract

A quota rejection MUST return HTTP 422 with the stable machine `code` `QUOTA_EXCEEDED` and a payload carrying `resource`, `limit`, `used`, `scope`, and `plan_name`. The human message MUST be Mexican Spanish (tú-form) and MUST name the concrete resource and limit. A quota block is an expected business outcome and MUST NOT be reported as an application error/alert.

#### Scenario: rejection payload is complete

- GIVEN a trial tenant on plan Básico at its `screening` quota of 3
- WHEN a screening is attempted
- THEN the response is 422 with the stable code
- AND the payload carries resource `screening`, limit 3, used 3, scope `trial`, plan name "Básico"
- AND the message is tú-form Mexican Spanish naming the resource and the limit

### Requirement: REQ-QE-04 — Fail-open: misconfiguration never bricks operations

When tenancy is not initialized, or no quota row resolves for (plan, scope, resource), the guard MUST allow the operation. This is deliberate — daily clinical operations MUST never be blocked by a missing or broken quota configuration. Implementations MUST NOT harden this to fail-closed.

#### Scenario: no resolvable quota allows

- GIVEN a trial tenant whose plan and the global level have NO row for (`trial`, `screening`)
- WHEN a practitioner starts a Prueba EDI
- THEN the operation is allowed

#### Scenario: no tenancy allows

- GIVEN a code path running without an initialized tenant context
- WHEN the guard is consulted
- THEN the operation is allowed

### Requirement: REQ-QE-05 — Safety property: shipped seeds change nothing

With the shipped seed values (`-1` for every resource in `trial` scope; none today), EVERY existing flow MUST behave exactly as before quotas existed — same admissions, same rejections, same payloads. Automated tests MUST seed their own quota values (e.g. 2) to exercise blocking, and an explicit test MUST pin that `-1` never blocks.

#### Scenario: seeded system is behaviorally invisible

- GIVEN a fresh system with only the shipped seed rows
- WHEN a trial tenant creates guarded resources at any volume
- THEN every operation succeeds or fails exactly as it would without quotas

### Requirement: REQ-QE-06 — Regression floor

The `Billing` backend suites and the frontend `pnpm vitest run` / `pnpm lint` MUST stay green whenever quota code changes, and each change that adds a resource MUST keep the suite of the module that owns the guarded flow green (single test process against the shared testing DB).
