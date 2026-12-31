package com.afrotransact.payments.port;

import java.time.LocalDate;
import java.util.List;

/** Payout requests added up in the database: what waits for approval now, and what was asked for in a range. */
public record PayoutStats(long queuedCount, long queuedMinor, List<Day> byDay) {

    /** Requested on one UTC day; failed payouts are not counted. */
    public record Day(LocalDate day, long amountMinor) {
    }
}
