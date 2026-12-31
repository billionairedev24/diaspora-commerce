package com.afrotransact.payments.domain;

/**
 * What a run does for one seller, and why. Money is sent only when every condition holds.
 *
 * @param reason machine key shown to staff and the seller; null when it is simply paid
 */
public record PayoutDecision(Outcome outcome, String reason, long amountMinor) {

    public enum Outcome {
        PAY, REVIEW, SKIP, FAILED
    }

    /** Everything a decision rests on, read before deciding. */
    public record Facts(long availableMinor, long stripeAvailableMinor, boolean retail, boolean blocked,
                        boolean sellerOnRequest, boolean paused, boolean connected, boolean payoutsEnabled,
                        boolean openDispute, boolean bankChangedRecently, boolean newSeller, boolean requestWaiting,
                        boolean requestedToday, boolean everPaid, boolean lastFailed) {
    }

    public static PayoutDecision of(Facts f, PayoutAutomation s) {
        String stop = stop(f, s);
        if (stop != null) {
            return new PayoutDecision(Outcome.SKIP, stop, Math.max(0, f.availableMinor()));
        }
        long amount = Math.min(f.availableMinor(), f.stripeAvailableMinor());
        if (!f.everPaid()) {
            return new PayoutDecision(Outcome.REVIEW, "first_payout", amount);
        }
        if (s.reviewLimitMinor() != null && amount >= s.reviewLimitMinor()) {
            return new PayoutDecision(Outcome.REVIEW, "over_review_limit", amount);
        }
        return new PayoutDecision(Outcome.PAY, null, amount);
    }

    private static String stop(Facts f, PayoutAutomation s) {
        if (f.retail()) {
            return "retail";
        }
        if (f.blocked()) {
            return "blocked_by_finance";
        }
        if (f.sellerOnRequest()) {
            return "seller_on_request";
        }
        if (f.availableMinor() < s.minimumMinor()) {
            return "below_minimum";
        }
        if (f.paused()) {
            return "payouts_paused";
        }
        if (!f.connected()) {
            return "no_connected_account";
        }
        if (!f.payoutsEnabled()) {
            return "stripe_payouts_disabled";
        }
        if (s.skipDisputes() && f.openDispute()) {
            return "open_dispute";
        }
        if (f.bankChangedRecently()) {
            return "bank_recently_changed";
        }
        if (f.newSeller()) {
            return "new_seller";
        }
        if (f.lastFailed()) {
            return "last_payout_failed";
        }
        if (f.requestWaiting()) {
            return "request_waiting";
        }
        if (f.requestedToday()) {
            return "already_requested_today";
        }
        return f.stripeAvailableMinor() < s.minimumMinor() ? "funds_pending_at_stripe" : null;
    }
}
