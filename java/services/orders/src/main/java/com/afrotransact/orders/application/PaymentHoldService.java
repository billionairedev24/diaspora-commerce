package com.afrotransact.orders.application;

/**
 * Watches the card holds of placed orders: warns the sellers as the deadline nears and cancels what has not been collected
 * before the money can no longer be taken, so goods are never handed over unpaid.
 */
public interface PaymentHoldService {

    /** Handles the orders that are due; returns how many were looked at. */
    int runDue();
}
