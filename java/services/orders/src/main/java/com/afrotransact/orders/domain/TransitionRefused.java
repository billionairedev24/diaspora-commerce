package com.afrotransact.orders.domain;

import java.time.Instant;

/**
 * A shipment transition was refused by the state machine: either the actor never owns that step for this
 * fulfilment type ({@link #forbidden()}, HTTP 403) or the step is not reachable from the current status (HTTP 409).
 */
public class TransitionRefused extends RuntimeException {

    public static final String FORBIDDEN = "orders.transition-forbidden";
    public static final String INVALID = "orders.invalid-transition";
    public static final String CANCEL_WINDOW_CLOSED = "orders.cancel-window-closed";
    /** S272: pre-order shipments are cancellable by the customer only until the window closes. */
    public static final String PREORDER_CLOSED = "orders.preorder-closed";

    private static final long serialVersionUID = 1L;

    private final String code;
    private final boolean forbidden;

    private TransitionRefused(String code, String message, boolean forbidden) {
        super(message);
        this.code = code;
        this.forbidden = forbidden;
    }

    public static TransitionRefused forbidden(ActorKind actor, ShipmentStatus to, FulfilmentType type) {
        return new TransitionRefused(FORBIDDEN, actorLabel(actor) + " may not set a " + label(type)
                + " shipment to " + to.wire(), true);
    }

    public static TransitionRefused forbidden(String message) {
        return new TransitionRefused(FORBIDDEN, message, true);
    }

    public static TransitionRefused invalid(ShipmentStatus from, ShipmentStatus to) {
        return new TransitionRefused(INVALID, "A shipment cannot move from " + from.wire() + " to " + to.wire(),
                false);
    }

    public static TransitionRefused cancelWindowClosed(ShipmentStatus from) {
        return new TransitionRefused(CANCEL_WINDOW_CLOSED, "This shipment is already " + from.wire()
                + "; it can only be cancelled before it is shipped", false);
    }

    public static TransitionRefused cancelWindowExpired(Instant placedAt) {
        return new TransitionRefused(CANCEL_WINDOW_CLOSED, "This order was placed at " + placedAt
                + "; it can only be cancelled within the cancellation window", false);
    }

    public static TransitionRefused preorderClosed(Instant closesAt) {
        return new TransitionRefused(PREORDER_CLOSED, "The pre-order closed at " + closesAt
                + "; pre-order items can only be cancelled while the window is open", false);
    }

    public String code() {
        return code;
    }

    public boolean forbidden() {
        return forbidden;
    }

    private static String actorLabel(ActorKind actor) {
        return switch (actor) {
            case CUSTOMER -> "The customer";
            case SELLER -> "The seller";
            case PLATFORM_ADMIN -> "Platform admins";
            case FULFILMENT_OPS -> "Fulfilment ops";
            case CARRIER -> "Carriers";
            case DELIVERY_STAFF -> "Delivery staff";
            case ADMIN_OVERRIDE -> "An administrator";
            case COURIER -> "AfroTransact Delivery couriers";
            case PICKUP_POINT -> "Pickup points";
            case SYSTEM -> "The checkout saga";
        };
    }

    private static String label(FulfilmentType type) {
        return switch (type) {
            case SELLER_FULFILLED -> "seller-fulfilled";
            case FBA_AFROTRANSACT -> "Fulfilled-by-AfroTransact";
            case RETAIL_1P -> "AfroTransact Retail";
            case PREORDER -> "pre-order";
        };
    }
}
