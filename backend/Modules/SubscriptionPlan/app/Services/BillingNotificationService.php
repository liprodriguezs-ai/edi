<?php

namespace Modules\SubscriptionPlan\Services;

use App\Notifications\Concerns\DispatchesNotifications;
use App\Notifications\NotificationCategory;
use DateTimeInterface;
use Modules\SubscriptionPlan\Models\BillableModule;
use QCH\Core\Models\Role;
use QCH\Core\Support\TenantMoney;
use QCH\Core\Support\TenantTime;

/**
 * BillingNotificationService — in-app/push notifications for billing lifecycle events.
 *
 * Uses the DispatchesNotifications trait so every dispatch goes through the standard
 * notification engine (per-event channel config, in-app rows, push, user preferences).
 *
 * TENANT CONTEXT REQUIRED: all public methods on this service must be called
 * inside a tenant context ($tenant->run() or after tenancy()->initialize()).
 * Without it, userIdsWithRole() logs a warning and returns no recipients.
 *
 * DISPATCH SAFETY: notifyEvent() defers via DB::afterCommit, so calling this
 * service after a domain write (but outside a transaction) is always safe.
 */
final class BillingNotificationService
{
    use DispatchesNotifications;

    /**
     * Notify the organization administrator(s) that a module trial has expired.
     *
     * Sent once per expired trial entitlement, from the
     * billing:expire-manual-entitlements cron. The body prompts the admin to
     * add the module to the organization's subscription to avoid losing access.
     *
     * Must be called inside a tenant context ($tenant->run()).
     */
    public function notifyTrialExpired(BillableModule $module): void
    {
        $adminIds = $this->userIdsWithRole('administrator');

        if ($adminIds === []) {
            return;
        }

        $moduleName = $module->name;
        $context = ['module' => $moduleName];

        $this->notifyEvent(
            'trial_expired',
            $adminIds,
            $context,
            'Prueba de {module} vencida',
            'La prueba de {module} venció. Contrata el plan de la organización para no perder el acceso.',
            ['category' => NotificationCategory::SYSTEM],
        );
    }

    /**
     * Stripe could not charge the subscription. Stripe keeps retrying (Smart
     * Retries) and emails the customer; this is the in-app / push / WhatsApp side.
     */
    public function notifySubscriptionPaymentFailed(?string $invoiceUrl): void
    {
        $this->notifyBillingContacts(
            'subscription.payment_failed',
            [],
            'No pudimos cobrar tu suscripción',
            'El cobro de la suscripción de EDI fue rechazado. Actualiza tu método de pago para no perder el acceso.',
            $invoiceUrl,
        );
    }

    /**
     * The bank asks the customer to confirm the charge (SCA / 3D Secure). The
     * hosted invoice page is where they confirm it.
     */
    public function notifySubscriptionPaymentActionRequired(?string $invoiceUrl): void
    {
        $this->notifyBillingContacts(
            'subscription.payment_action_required',
            [],
            'Confirma el pago de tu suscripción',
            'Tu banco pide confirmar el cobro de la suscripción de EDI. Autorízalo para mantener el acceso.',
            $invoiceUrl,
        );
    }

    /**
     * The free trial ends soon (Stripe sends trial_will_end three days before).
     */
    public function notifySubscriptionTrialEnding(?DateTimeInterface $trialEndsAt): void
    {
        $this->notifyBillingContacts(
            'subscription.trial_ending',
            ['date' => $this->displayDate($trialEndsAt)],
            'Tu prueba gratuita está por terminar',
            'Tu prueba gratuita de EDI termina {date}. Ese día se hará el primer cobro con la tarjeta registrada.',
        );
    }

    /**
     * The subscription renews soon (Stripe invoice.upcoming, a few days before).
     *
     * @param  int  $amountDue  Minor units (centavos).
     */
    public function notifySubscriptionRenewalUpcoming(int $amountDue, ?DateTimeInterface $renewsAt): void
    {
        $this->notifyBillingContacts(
            'subscription.renewal_upcoming',
            ['amount' => TenantMoney::format($amountDue), 'date' => $this->displayDate($renewsAt)],
            'Próxima renovación de tu suscripción',
            'Tu suscripción de EDI se renovará {date} por {amount}.',
        );
    }

    /**
     * Send a billing event to the people who pay for the organization: the account
     * owner and the administrators. Must run inside a tenant context.
     *
     * @param  array<string, string>  $context
     */
    private function notifyBillingContacts(string $eventKey, array $context, string $title, string $body, ?string $url = null): void
    {
        $recipientIds = $this->userIdsWithRole([Role::SLUG_ACCOUNT_OWNER, Role::SLUG_ADMINISTRATOR]);

        if ($recipientIds === []) {
            return;
        }

        $data = ['category' => NotificationCategory::SYSTEM, 'click_action' => '/subscription'];

        if ($url !== null) {
            $data['url'] = $url;
        }

        $this->notifyEvent($eventKey, array_values(array_unique($recipientIds)), $context, $title, $body, $data);
    }

    /**
     * "el 25/10/2026" in the organization's time zone, or a neutral phrase when
     * Stripe did not send the timestamp. The article travels with the date so the
     * sentence reads well either way.
     */
    private function displayDate(?DateTimeInterface $moment): string
    {
        return $moment !== null
            ? 'el '.TenantTime::inTenantZone($moment)->format('d/m/Y')
            : 'en los próximos días';
    }
}
