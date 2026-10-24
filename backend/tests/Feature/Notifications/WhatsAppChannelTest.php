<?php

declare(strict_types=1);

namespace Tests\Feature\Notifications;

use App\Notifications\Channels\WhatsAppChannel;
use Illuminate\Http\Client\Request;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * WhatsApp delivery through the Meta WhatsApp Cloud API (S4): one approved
 * template message per recipient with {{1}} = title and {{2}} = body. Never hits
 * Meta — every request goes through Http::fake().
 */
final class WhatsAppChannelTest extends TestCase
{
    private const ENDPOINT = 'https://graph.facebook.com/v23.0/1234567890/messages';

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
    }

    public function test_it_sends_nothing_without_credentials(): void
    {
        config(['services.whatsapp.token' => null, 'services.whatsapp.phone_number_id' => null]);
        Http::fake();

        (new WhatsAppChannel)->send(['5512345678'], 'Título', 'Cuerpo');

        Http::assertNothingSent();
    }

    public function test_it_posts_a_template_message_with_title_and_body(): void
    {
        $this->configureWhatsApp();
        Http::fake([self::ENDPOINT => Http::response(['messages' => [['id' => 'wamid.1']]])]);

        (new WhatsAppChannel)->send(['525512345678'], "Pago\nrechazado", "Actualiza tu\n\nmétodo   de pago.");

        Http::assertSentCount(1);
        Http::assertSent(function (Request $request): bool {
            return $request->url() === self::ENDPOINT
                && $request->method() === 'POST'
                && $request->hasHeader('Authorization', 'Bearer test-token')
                && $request['messaging_product'] === 'whatsapp'
                && $request['to'] === '525512345678'
                && $request['type'] === 'template'
                && $request['template']['name'] === 'edi_notification'
                && $request['template']['language'] === ['code' => 'es_MX']
                && $request['template']['components'] === [[
                    'type' => 'body',
                    'parameters' => [
                        ['type' => 'text', 'text' => 'Pago rechazado'],
                        ['type' => 'text', 'text' => 'Actualiza tu método de pago.'],
                    ],
                ]];
        });
    }

    public function test_a_ten_digit_number_gets_the_default_country_code(): void
    {
        $this->configureWhatsApp();
        Http::fake([self::ENDPOINT => Http::response([])]);

        (new WhatsAppChannel)->send(['(55) 1234-5678'], 'Título', 'Cuerpo');

        Http::assertSent(fn (Request $request): bool => $request['to'] === '525512345678');
    }

    public function test_an_invalid_number_is_skipped(): void
    {
        $this->configureWhatsApp();
        Http::fake([self::ENDPOINT => Http::response([])]);

        (new WhatsAppChannel)->send(['12345', '5512345678'], 'Título', 'Cuerpo');

        Http::assertSentCount(1);
        Http::assertSent(fn (Request $request): bool => $request['to'] === '525512345678');
    }

    public function test_a_client_error_response_throws_so_the_job_retries(): void
    {
        $this->configureWhatsApp();
        Http::fake([self::ENDPOINT => Http::response(['error' => ['message' => 'Invalid template']], 400)]);

        $this->expectException(RequestException::class);

        (new WhatsAppChannel)->send(['5512345678'], 'Título', 'Cuerpo');
    }

    private function configureWhatsApp(): void
    {
        config([
            'services.whatsapp.token' => 'test-token',
            'services.whatsapp.phone_number_id' => '1234567890',
            'services.whatsapp.api_version' => 'v23.0',
            'services.whatsapp.template' => 'edi_notification',
            'services.whatsapp.language' => 'es_MX',
            'services.whatsapp.default_country_code' => '52',
        ]);
    }
}
