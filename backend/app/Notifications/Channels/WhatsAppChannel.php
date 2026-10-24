<?php

namespace App\Notifications\Channels;

use App\Notifications\Contracts\NotificationChannelInterface;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * WhatsAppChannel — delivery through the Meta WhatsApp Cloud API.
 *
 * Business-initiated messages must use a template approved by Meta, so every
 * notification goes out through ONE generic utility template whose body has two
 * positional variables: {{1}} = title, {{2}} = body. Create and approve it in
 * WhatsApp Manager with the name/language configured below.
 *
 * Reads:
 *   config('services.whatsapp.token')            — permanent system-user access token
 *   config('services.whatsapp.phone_number_id')  — sender phone number id
 *   config('services.whatsapp.api_version')      — Graph API version (e.g. v23.0)
 *   config('services.whatsapp.template')         — approved template name
 *   config('services.whatsapp.language')         — template language code (es_MX)
 *   config('services.whatsapp.default_country_code') — prefix for 10-digit numbers
 *
 * No-ops with a warning when credentials are absent, so enabling the WhatsApp
 * toggle for an event never breaks delivery on the other channels.
 */
class WhatsAppChannel implements NotificationChannelInterface
{
    /** Meta rejects template text parameters longer than this. */
    private const MAX_PARAMETER_LENGTH = 1024;

    public function send(array $recipients, string $title, string $body, array $data = []): void
    {
        $token = config('services.whatsapp.token');
        $phoneNumberId = config('services.whatsapp.phone_number_id');

        if (! $token || ! $phoneNumberId) {
            Log::warning('[NotificationChannel:whatsapp] Credentials not configured — skipping WhatsApp dispatch.', [
                'recipient_count' => count($recipients),
            ]);

            return;
        }

        $endpoint = sprintf(
            'https://graph.facebook.com/%s/%s/messages',
            config('services.whatsapp.api_version', 'v23.0'),
            $phoneNumberId,
        );

        // Errors PROPAGATE on purpose: this runs inside DeliverChannelMessageJob, so
        // a Meta failure must surface for the job to retry (same contract as
        // SmsChannel). ->throw() turns a 4xx/5xx response into an exception.
        foreach ($recipients as $phone) {
            $to = $this->normalizePhone((string) $phone);

            if ($to === null) {
                Log::warning('[NotificationChannel:whatsapp] Recipient phone is not a valid number — skipped.');

                continue;
            }

            Http::withToken((string) $token)
                ->acceptJson()
                ->throw()
                ->post($endpoint, [
                    'messaging_product' => 'whatsapp',
                    'to' => $to,
                    'type' => 'template',
                    'template' => [
                        'name' => config('services.whatsapp.template', 'edi_notification'),
                        'language' => ['code' => config('services.whatsapp.language', 'es_MX')],
                        'components' => [
                            [
                                'type' => 'body',
                                'parameters' => [
                                    ['type' => 'text', 'text' => $this->templateText($title)],
                                    ['type' => 'text', 'text' => $this->templateText($body)],
                                ],
                            ],
                        ],
                    ],
                ]);
        }
    }

    /**
     * Digits-only international number as Meta expects it (no "+"). A 10-digit
     * national number gets the default country code (52, Mexico). Anything
     * shorter is not a dialable mobile number.
     */
    private function normalizePhone(string $phone): ?string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';

        if (strlen($digits) === 10) {
            $digits = config('services.whatsapp.default_country_code', '52').$digits;
        }

        return strlen($digits) >= 11 ? $digits : null;
    }

    /**
     * Template parameters cannot contain newlines, tabs or more than four
     * consecutive spaces, and have a length cap.
     */
    private function templateText(string $text): string
    {
        $singleLine = trim(preg_replace('/\s+/u', ' ', $text) ?? '');

        return mb_substr($singleLine, 0, self::MAX_PARAMETER_LENGTH);
    }
}
