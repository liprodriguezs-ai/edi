# quota-consumption-tracking Specification

**Change:** `trial-usage-quotas` · **Status:** spec · **Date:** 2026-08-07 · **Revised:** 2026-10-23 (`remove-condo-leftovers`)

## Purpose

Lifetime consumption accounting for quota resources. Every resource in `PlanQuota::RESOURCES` is ACCUMULATING: a lifetime counter in `tenant_quota_usage`. Spent is spent.

> **Current state (2026-10-23).** `PlanQuota::RESOURCES` is empty, so no flow
> consumes quota today. The scenarios use `screening` (one Prueba EDI started) as an
> **illustrative** resource; each real resource, when added, names its own
> consuming flow in its change.

## Requirements

### Requirement: REQ-CT-01 — Lifetime counter per tenant and resource

The system MUST maintain a per-tenant, per-resource lifetime consumption count for every quota resource, incremented by exactly 1 each time the resource is successfully created (`QuotaService::consume()` / `assertAndConsume()`).

#### Scenario: starting a screening consumes one

- GIVEN a trial tenant with 2 consumed `screening`
- WHEN a practitioner successfully starts a Prueba EDI
- THEN the tenant's `screening` consumption becomes 3

### Requirement: REQ-CT-02 — A rolled-back transaction consumes zero quota

The consumption increment MUST be atomic with the creation of the resource it accounts for: if the creating transaction rolls back for ANY reason, the counter MUST remain unchanged. This is the highest-risk correctness property of quotas and MUST have an explicit automated test.

#### Scenario: failed creation leaves the counter untouched

- GIVEN a trial tenant with 2 consumed `screening`
- WHEN a screening creation fails after the quota check (the enclosing transaction rolls back)
- THEN no screening exists
- AND the tenant's `screening` consumption is still 2

### Requirement: REQ-CT-03 — Deletion never refunds consumption

Deleting, cancelling or invalidating a consumed resource MUST NOT decrement the counter. Otherwise delete/recreate would stretch a trial forever (locked user decision).

#### Scenario: invalidating a screening does not free quota

- GIVEN a trial tenant at its `screening` limit
- WHEN an admin invalidates an existing screening
- THEN the tenant's `screening` consumption is unchanged
- AND starting a new screening is still blocked

### Requirement: REQ-CT-04 — One creation = one consumption

Only the act that creates the resource consumes quota. Later updates, re-scoring or status transitions on the same resource MUST NOT consume again.

#### Scenario: answering and re-scoring cost nothing

- GIVEN a practitioner started a screening (1 consumed)
- WHEN the answers are captured, scored and later re-scored
- THEN the tenant's `screening` consumption is still 1

### Requirement: REQ-CT-05 — Concurrent consumption cannot over-admit

Two concurrent creation attempts MUST NOT both be admitted when only one slot remains: increments for the same (tenant, resource) MUST be serialized so the counter never under-counts admitted resources.

#### Scenario: one slot, two racers, one winner

- GIVEN a trial tenant with quota 3 and 2 consumed `screening`
- WHEN two screening creations race concurrently
- THEN exactly one succeeds and the other is rejected with the quota error
- AND the final consumption is 3
