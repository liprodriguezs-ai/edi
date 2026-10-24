<?php

declare(strict_types=1);

namespace Modules\PatientRecord\Services;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Modules\PatientRecord\Models\PatientRecordSequence;

/**
 * Issues the read-only "No. Expediente" (patient.record_number) as a
 * per-tenant auto-increment under a row lock, mirroring VisitService's
 * lock-then-recheck pattern. Migrated legacy patients bring their own number;
 * reserving it moves the counter so new patients always continue after it.
 */
class PatientRecordNumberService
{
    public function next(string $tenantId): int
    {
        return DB::transaction(function () use ($tenantId): int {
            $row = $this->lockedRow($tenantId);
            $row->last_number = (int) $row->getAttributes()['last_number'] + 1;
            $row->save();

            return (int) $row->last_number;
        });
    }

    public function reserve(string $tenantId, int $recordNumber): void
    {
        DB::transaction(function () use ($tenantId, $recordNumber): void {
            $row = $this->lockedRow($tenantId);
            if ($recordNumber > (int) $row->getAttributes()['last_number']) {
                $row->last_number = $recordNumber;
                $row->save();
            }
        });
    }

    private function lockedRow(string $tenantId): PatientRecordSequence
    {
        $row = $this->query($tenantId)->lockForUpdate()->first();
        if ($row !== null) {
            return $row;
        }

        // Nested transaction (Postgres SAVEPOINT): a concurrent winner's unique
        // violation aborts only the savepoint; the row is then re-read under lock.
        try {
            DB::transaction(function () use ($tenantId): void {
                PatientRecordSequence::withoutGlobalScopes()->create(['tenant_id' => $tenantId, 'last_number' => 0]);
            });
        } catch (UniqueConstraintViolationException) {
            // A concurrent request created the row first — fall through to re-read it.
        }

        return $this->query($tenantId)->lockForUpdate()->firstOrFail();
    }

    /** @return Builder<PatientRecordSequence> */
    private function query(string $tenantId)
    {
        return PatientRecordSequence::withoutGlobalScopes()->where('tenant_id', $tenantId);
    }
}
