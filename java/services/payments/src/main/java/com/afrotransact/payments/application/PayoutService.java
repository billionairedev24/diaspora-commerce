package com.afrotransact.payments.application;

import com.afrotransact.platform.web.table.TableQuery;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.afrotransact.payments.port.PayoutStats;
import com.afrotransact.payments.domain.PayoutBalance;
import com.afrotransact.payments.domain.PayoutRequest;
import com.afrotransact.payments.domain.PayoutStatus;

/**
 * Payouts on request (connected accounts use the manual payout schedule): balance, request (min USD 25, one per
 * day, owner / finance only), Finance queue with approve / hold / release; payout.paid / payout.failed webhooks
 * close the request.
 */
public interface PayoutService {

    PayoutBalance balance(String orgId, String currency);

    PayoutRequest request(PayoutCommand command, String idempotencyKey);

    List<PayoutRequest> queue(PayoutStatus status, String orgId, int limit);

    /** The queue as a table reads it: searched and sorted by the database, from {@code offset}. */
    List<PayoutRequest> queue(PayoutStatus status, String orgId, TableQuery table, int offset, int limit);

    /** {@code GET /v1/payouts/requests/stats}: totals for Finance's dashboard. */
    PayoutStats stats(Instant from, Instant to);

    PayoutRequest get(UUID id);

    /** Creates the Stripe payout on the organisation's connected account. */
    PayoutRequest approve(UUID id);

    PayoutRequest hold(UUID id, String reason);

    PayoutRequest release(UUID id);

    /**
     * Asks Stripe where an in-transit payout stands and closes the request when Stripe says it was paid or failed:
     * the manual twin of the payout.paid / payout.failed webhooks, for when one was missed. Nothing changes while
     * Stripe still says pending or in transit.
     */
    PayoutRequest syncWithStripe(UUID id);
}
