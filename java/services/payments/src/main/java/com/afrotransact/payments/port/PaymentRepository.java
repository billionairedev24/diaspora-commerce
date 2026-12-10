package com.afrotransact.payments.port;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.afrotransact.payments.domain.Capture;
import com.afrotransact.payments.domain.Payment;
import com.afrotransact.payments.domain.Refund;

/** Payments with their lines, captures and refunds. */
public interface PaymentRepository {

    /** Inserts the payment and its lines; false when the order already has a (primary) payment, or an off-session
     *  charge with the same id exists. */
    boolean claim(Payment payment);

    /**
     * Records the one-way choice to refund the card part as credit (who, why, when). Call with the payment locked; it
     * touches nothing else of the row, so it never races with the payment's own version.
     */
    void markCardRefundsAsCredit(UUID paymentId, String by, String reason, Instant at);

    Optional<Payment> findById(UUID id);

    /** The order's primary payment (not its off-session follow-up charges). */
    Optional<Payment> findByOrderId(String orderId);

    /** Off-session follow-up charges of a payment, oldest first. */
    List<Payment> children(UUID parentPaymentId);

    Optional<Payment> findByIntentId(String intentId);

    /** SELECT … FOR UPDATE. */
    Optional<Payment> lockById(UUID id);

    Optional<Payment> lockByIntentId(String intentId);

    /** Writes header and line state (optimistic: version must match) and returns it with version + 1. */
    Payment update(Payment payment);

    void insertCapture(Capture capture);

    Optional<Capture> findCapture(UUID captureId);

    Optional<Capture> findCapture(UUID paymentId, String shipmentId);

    List<Capture> captures(UUID paymentId);

    /** Every capture made against one Stripe charge (a multicapture charge has several). */
    List<Capture> capturesOfCharge(String chargeId);

    void insertRefund(Refund refund);

    void updateRefund(Refund refund);

    Optional<Refund> findRefund(UUID refundId);

    List<Refund> refunds(UUID paymentId);
}
