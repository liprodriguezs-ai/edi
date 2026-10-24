<?php

declare(strict_types=1);

namespace Tests\Feature\Core;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\PatientRecord\Models\Patient;
use Tests\Support\WithTenantSetup;
use Tests\TestCase;

/**
 * GlobalObserver audit stamping: who created a row is written once, on insert;
 * later saves only stamp who updated it, and a save with nothing changed writes
 * nothing at all.
 */
final class AuditStampTest extends TestCase
{
    use RefreshDatabase;
    use WithTenantSetup;

    protected function tearDown(): void
    {
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        parent::tearDown();
    }

    public function test_create_stamps_the_creator_as_creator_and_updater(): void
    {
        $tenant = $this->makeTenant();
        $creator = $this->makeUser($tenant);

        $this->actingAs($creator);
        $patient = $this->inTenant($tenant, fn () => Patient::factory()->create());

        $this->assertSame($creator->id, $patient->fresh()->user_created_id);
        $this->assertSame($creator->id, $patient->fresh()->user_updated_id);
    }

    public function test_update_keeps_the_creator_and_stamps_the_updater(): void
    {
        $tenant = $this->makeTenant();
        $creator = $this->makeUser($tenant);
        $editor = $this->makeUser($tenant);

        $this->actingAs($creator);
        $patient = $this->inTenant($tenant, fn () => Patient::factory()->create(['notes' => null]));

        $this->actingAs($editor);
        $this->inTenant($tenant, fn () => Patient::findOrFail($patient->id)->update(['notes' => 'Revisar lenguaje']));

        $stored = $this->inTenant($tenant, fn () => Patient::findOrFail($patient->id));
        $this->assertSame($creator->id, $stored->user_created_id);
        $this->assertSame($editor->id, $stored->user_updated_id);
        $this->assertSame('Revisar lenguaje', $stored->notes);
    }

    public function test_saving_without_changes_writes_nothing(): void
    {
        $tenant = $this->makeTenant();
        $creator = $this->makeUser($tenant);
        $editor = $this->makeUser($tenant);

        $this->actingAs($creator);
        $patient = $this->inTenant($tenant, fn () => Patient::factory()->create());
        $before = $this->inTenant($tenant, fn () => Patient::findOrFail($patient->id));

        $this->travel(5)->minutes();
        $this->actingAs($editor);

        DB::enableQueryLog();
        $this->inTenant($tenant, fn () => Patient::findOrFail($patient->id)->save());
        $updates = collect(DB::getQueryLog())->filter(fn (array $query) => str_starts_with(strtolower($query['query']), 'update'));
        DB::disableQueryLog();

        $after = $this->inTenant($tenant, fn () => Patient::findOrFail($patient->id));
        $this->assertCount(0, $updates, 'A save with nothing changed must not run an UPDATE.');
        $this->assertSame($creator->id, $after->user_created_id);
        $this->assertSame($creator->id, $after->user_updated_id);
        $this->assertTrue($before->updated_at->equalTo($after->updated_at));
    }
}
