package com.afrotransact.orders.port;

/** How many orders are in each state; {@code open} is paid and not yet complete, which is what needs attention. */
public record OrderCounts(long pendingPayment, long placed, long inProgress, long completed, long cancelled,
                          long open) {
}
