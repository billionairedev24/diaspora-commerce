package com.afrotransact.payments.domain;

import java.time.Instant;

/**
 * The settings of automatic payouts. {@code reportOnly} lists what a run would pay and pays nothing, whatever the mode.
 *
 * @param reviewLimitMinor a payout of this amount or more waits for a person; null means no limit
 */
public record PayoutAutomation(Mode mode, boolean reportOnly, String cron, String zone, long minimumMinor,
                               Long reviewLimitMinor, int newSellerDays, int bankChangeDays, boolean skipDisputes,
                               Instant lastRunAt, String updatedBy, Instant updatedAt, long version) {

    public enum Mode {
        ON_REQUEST, AUTOMATIC
    }

    /** Whether a scheduled run happens at all: to report, or to pay. */
    public boolean runs() {
        return reportOnly || mode == Mode.AUTOMATIC;
    }

    public boolean pays() {
        return !reportOnly && mode == Mode.AUTOMATIC;
    }

    /**
     * Whether {@code next} lets more money out than these settings, the schedule aside (the caller knows how often a
     * schedule runs). Such a change needs a second person. Switching the mode does not.
     */
    public boolean looserThan(PayoutAutomation next) {
        boolean limitRaised = reviewLimitMinor != null
                && (next.reviewLimitMinor == null || next.reviewLimitMinor > reviewLimitMinor);
        return limitRaised || next.minimumMinor < minimumMinor || next.newSellerDays < newSellerDays
                || next.bankChangeDays < bankChangeDays || (skipDisputes && !next.skipDisputes)
                || (reportOnly && !next.reportOnly);
    }
}
