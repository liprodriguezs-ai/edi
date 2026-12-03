<?php

declare(strict_types=1);

namespace Modules\Reports\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Reports\Tests\Support\WithReportsFixtures;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * A malformed id in the URL is a record that does not exist (404), not a server error.
 */
final class MalformedIdTest extends TestCase
{
    use RefreshDatabase;
    use WithReportsFixtures;

    protected function tearDown(): void
    {
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        parent::tearDown();
    }

    /** One request per test: the rejected query aborts the test's transaction. */
    #[DataProvider('resources')]
    public function test_a_malformed_id_answers_not_found_without_sql(string $resource): void
    {
        $this->seedPlatformRegistry();
        [$tenant, $token] = $this->administeredTenant();

        $response = $this->tenantRequest($token, $tenant)->getJson("/api/{$resource}/no-existe");

        $response->assertNotFound();
        $this->assertStringNotContainsString('SQLSTATE', (string) $response->json('message'));
    }

    public function test_a_malformed_id_in_a_search_filter_is_an_invalid_request(): void
    {
        $this->seedPlatformRegistry();
        [$tenant, $token] = $this->administeredTenant();

        $response = $this->tenantRequest($token, $tenant)->postJson('/api/screening/search', [
            'filters' => [['field' => 'patient_id', 'operator' => '=', 'value' => 'no-existe']],
        ]);

        $response->assertUnprocessable();
        $this->assertStringNotContainsString('SQLSTATE', (string) $response->json('message'));
    }

    /**
     * @return array<string, array{string}>
     */
    public static function resources(): array
    {
        return [
            'patient' => ['patient'],
            'follow-up' => ['follow_up'],
            'stimulation group' => ['stimulation_group'],
            'screening' => ['screening'],
        ];
    }
}
