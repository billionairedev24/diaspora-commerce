package com.afrotransact.trustops.port;

import java.time.LocalDate;
import java.util.List;

/** Claims added up in the database: how many are under review now, and what was refunded in a range. */
public record ClaimStats(long underReview, List<Day> byDay) {

    /** Decided on one UTC day with a refund. */
    public record Day(LocalDate day, long refundMinor) {
    }
}
