package com.afrotransact.payments.application;

import com.afrotransact.payments.domain.PayoutBalance;
import com.afrotransact.payments.domain.PayoutRequest;

/**
 * What a payout request and an automatic run share, without the caller checks: the balance they pay from and the one
 * way money is sent. Only call inside a money transaction.
 */
interface PayoutLedger {

    PayoutBalance compute(String orgId, String currency);

    /** Creates the Stripe payout for a REQUESTED payout, or takes over the one already made for it. */
    PayoutRequest send(PayoutRequest request, String by);

    /** Asks Stripe where an in-transit payout stands and closes it when Stripe says paid or failed. */
    PayoutRequest refresh(PayoutRequest request);
}
