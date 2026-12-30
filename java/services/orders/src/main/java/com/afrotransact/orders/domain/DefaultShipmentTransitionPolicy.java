package com.afrotransact.orders.domain;

import java.util.Collections;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Architecture §17c "Who can do what", enforced here rather than in any UI:
 * <ul>
 *   <li><b>Seller-fulfilled</b>: only the seller confirms, packs and marks ready, and hands a pickup order to the
 *       customer at its own shop. Seller self-shipping is not supported: a seller never marks an order shipped or
 *       delivered (a legacy carrier parcel already in flight is the one exception). Carriers (webhooks) and AfroTransact Delivery couriers move the transit steps.
 *       Platform admins may confirm delivery, record a failure, process returns or cancel — never "packed" (nor
 *       confirmed / ready).</li>
 *   <li><b>Fulfilled by AfroTransact / AfroTransact Retail</b>: admins and fulfilment ops own every step; carriers
 *       and couriers still report the transit steps.</li>
 *   <li><b>Customers</b> may cancel a delivery shipment until it is shipped (before {@code PICKED_UP}), and a pickup
 *       shipment before it is ready ({@code PLACED}, {@code CONFIRMED}, {@code PACKED}).</li>
 *   <li><b>Carriers and couriers</b> only move forward: an event for an earlier step than the current one is ignored,
 *       never applied (a failed delivery may be re-attempted).</li>
 *   <li><b>Pre-order pickup points</b> (S264): the run's AfroTransact driver moves a PREORDER pickup shipment through
 *       the transit steps and hands it over with the customer's code, exactly as at a doorstep.</li>
 *   <li><b>Pickup points</b> ({@code carrier.pickup.ready}) only mark a pickup shipment ready: from confirmed or
 *       packed; a shipment already ready or further along is left as it is.</li>
 * </ul>
 */
public final class DefaultShipmentTransitionPolicy implements ShipmentTransitionPolicy {

    private static final Set<ShipmentStatus> TRANSIT_TARGETS = EnumSet.of(ShipmentStatus.PICKED_UP,
            ShipmentStatus.IN_TRANSIT, ShipmentStatus.OUT_FOR_DELIVERY, ShipmentStatus.DELIVERED,
            ShipmentStatus.DELIVERY_FAILED, ShipmentStatus.RETURNED);
    private static final Set<ShipmentStatus> ON_THE_WAY = EnumSet.of(ShipmentStatus.PICKED_UP,
            ShipmentStatus.IN_TRANSIT, ShipmentStatus.OUT_FOR_DELIVERY, ShipmentStatus.DELIVERY_FAILED);
    private static final Set<ShipmentStatus> BEFORE_PICKUP = EnumSet.of(ShipmentStatus.PLACED,
            ShipmentStatus.CONFIRMED, ShipmentStatus.PACKED, ShipmentStatus.READY);

    private static Set<ShipmentStatus> systemCancellable() {
        Set<ShipmentStatus> from = EnumSet.copyOf(BEFORE_PICKUP);
        from.add(ShipmentStatus.PENDING_PAYMENT);
        return from;
    }

    @Override
    public TransitionDecision decide(Shipment shipment, ShipmentStatus to, ActorKind actor) {
        if (actor == ActorKind.CARRIER || actor == ActorKind.COURIER) {
            return transit(shipment, to, actor);
        }
        if (actor == ActorKind.PICKUP_POINT) {
            return pickupReady(shipment, to);
        }
        if (actor == ActorKind.ADMIN_OVERRIDE) {
            return override(shipment, to);
        }
        if (actor == ActorKind.DELIVERY_STAFF && !shipment.fulfilmentMode().staffDelivers()) {
            throw TransitionRefused.forbidden("AfroTransact only delivers shipments Fulfilled by AfroTransact; this "
                    + "one is not (it is a pickup order or an old seller-shipped one)");
        }
        if (actor == ActorKind.SELLER && shipment.fulfilmentMode().legacy()
                && shipment.deliveryMethod() != DeliveryMethod.CARRIER) {
            throw TransitionRefused.forbidden("Sellers can no longer ship orders themselves. This order is history; "
                    + "AfroTransact staff finish it");
        }
        Map<ShipmentStatus, Set<ShipmentStatus>> rules = rules(actor, shipment.fulfilmentType(),
                shipment.deliveryMethod());
        Set<ShipmentStatus> from = rules.get(to);
        if (from == null) {
            throw TransitionRefused.forbidden(actor, to, shipment.fulfilmentType());
        }
        if (actor == ActorKind.SELLER && to == ShipmentStatus.PICKED_UP && shipment.status() != to
                && shipment.deliveryMethod() == DeliveryMethod.CARRIER
                && (shipment.trackingNumber() == null || shipment.trackingNumber().isBlank())) {
            throw TransitionRefused.forbidden("Buy a shipping label before marking the order shipped");
        }
        if (shipment.status() == to) {
            return TransitionDecision.unchanged();
        }
        if (!from.contains(shipment.status())) {
            if (actor == ActorKind.CUSTOMER && to == ShipmentStatus.CANCELLED) {
                throw TransitionRefused.cancelWindowClosed(shipment.status());
            }
            throw TransitionRefused.invalid(shipment.status(), to);
        }
        return TransitionDecision.allow();
    }

    @Override
    public Set<ShipmentStatus> nextFor(Shipment shipment, ActorKind actor) {
        Set<ShipmentStatus> out = EnumSet.noneOf(ShipmentStatus.class);
        for (ShipmentStatus to : ShipmentStatus.values()) {
            try {
                if (decide(shipment, to, actor).kind() == TransitionDecision.Kind.ALLOW) {
                    out.add(to);
                }
            } catch (TransitionRefused refused) {
                // not available to this actor
            }
        }
        return Collections.unmodifiableSet(out);
    }

    /** Carrier webhooks and AfroTransact Delivery couriers: transit steps only, forward only. */
    private static TransitionDecision transit(Shipment s, ShipmentStatus to, ActorKind actor) {
        if (!TRANSIT_TARGETS.contains(to)) {
            throw TransitionRefused.forbidden(actor, to, s.fulfilmentType());
        }
        DeliveryMethod expected = actor == ActorKind.CARRIER ? DeliveryMethod.CARRIER
                : DeliveryMethod.AFROTRANSACT_DELIVERY;
        // A run's driver also hands pre-order packages to their customers at the window's pickup point (S264).
        boolean runPickupDrop = actor == ActorKind.COURIER && s.fulfilmentType() == FulfilmentType.PREORDER
                && s.deliveryMethod() == DeliveryMethod.PICKUP;
        if (s.deliveryMethod() != expected && !runPickupDrop) {
            throw TransitionRefused.forbidden((actor == ActorKind.CARRIER ? "Carrier events" : "Courier events")
                    + " only apply to " + expected.name().toLowerCase(Locale.ROOT).replace('_', ' ')
                    + " shipments");
        }
        ShipmentStatus from = s.status();
        if (from.terminal()) {
            return TransitionDecision.ignore("shipment is already " + from.wire());
        }
        if (from == ShipmentStatus.PENDING_PAYMENT || from == ShipmentStatus.PLACED) {
            throw TransitionRefused.invalid(from, to);
        }
        if (from == to) {
            return TransitionDecision.unchanged();
        }
        boolean reattempt = from == ShipmentStatus.DELIVERY_FAILED
                && (to == ShipmentStatus.IN_TRANSIT || to == ShipmentStatus.OUT_FOR_DELIVERY);
        if (!reattempt && to.rank() <= from.rank()) {
            return TransitionDecision.ignore("out-of-order event: " + to.wire() + " is behind " + from.wire());
        }
        return TransitionDecision.allow();
    }

    /** carrier.pickup.ready: a pickup shipment that is confirmed or packed becomes ready; never moves backwards. */
    private static TransitionDecision pickupReady(Shipment s, ShipmentStatus to) {
        if (to != ShipmentStatus.READY) {
            throw TransitionRefused.forbidden(ActorKind.PICKUP_POINT, to, s.fulfilmentType());
        }
        if (s.deliveryMethod() != DeliveryMethod.PICKUP) {
            throw TransitionRefused.forbidden("Pickup-ready notices only apply to pickup shipments");
        }
        ShipmentStatus from = s.status();
        if (from == ShipmentStatus.READY) {
            return TransitionDecision.unchanged();
        }
        if (from.terminal() || from.rank() > ShipmentStatus.READY.rank()) {
            return TransitionDecision.ignore("shipment is already " + from.wire());
        }
        if (from != ShipmentStatus.CONFIRMED && from != ShipmentStatus.PACKED) {
            throw TransitionRefused.invalid(from, to);
        }
        return TransitionDecision.allow();
    }

    /**
     * An administrator with orders:override-shipment correcting a shipment Fulfilled by AfroTransact, or an old
     * seller-shipped one (legacy history): any later step, never backwards, never a terminal shipment (a delivered one
     * can still be marked returned). A reason is required by the use case. It never applies to pickup or pre-order
     * shipments, whose steps are theirs.
     */
    private static TransitionDecision override(Shipment s, ShipmentStatus to) {
        if (!s.overridable()) {
            throw TransitionRefused.forbidden("Only a shipment Fulfilled by AfroTransact (or an old seller-shipped "
                    + "one) can be overridden; pickup orders move with the pickup steps");
        }
        ShipmentStatus from = s.status();
        if (from == to) {
            return TransitionDecision.unchanged();
        }
        boolean returnAfterDelivery = from == ShipmentStatus.DELIVERED && to == ShipmentStatus.RETURNED;
        boolean forward = to != ShipmentStatus.CANCELLED && to.rank() > from.rank() && !from.terminal()
                && from != ShipmentStatus.PENDING_PAYMENT && to.rank() >= ShipmentStatus.CONFIRMED.rank();
        boolean cancel = to == ShipmentStatus.CANCELLED && BEFORE_PICKUP.contains(from);
        if (!(forward || returnAfterDelivery || cancel)) {
            throw TransitionRefused.invalid(from, to);
        }
        return TransitionDecision.allow();
    }

    private static Map<ShipmentStatus, Set<ShipmentStatus>> rules(ActorKind actor, FulfilmentType type,
                                                                  DeliveryMethod method) {
        return switch (actor) {
            case CUSTOMER -> Map.of(ShipmentStatus.CANCELLED,
                    method == DeliveryMethod.PICKUP
                            ? EnumSet.of(ShipmentStatus.PLACED, ShipmentStatus.CONFIRMED, ShipmentStatus.PACKED)
                            : EnumSet.copyOf(BEFORE_PICKUP));
            case SYSTEM -> Map.of(ShipmentStatus.PLACED, EnumSet.of(ShipmentStatus.PENDING_PAYMENT),
                    // Also before collection: the card hold that pays for the order is running out (PaymentHoldService).
                    ShipmentStatus.CANCELLED, systemCancellable());
            case SELLER -> type == FulfilmentType.SELLER_FULFILLED ? sellerSteps(method) : Map.of();
            case PLATFORM_ADMIN -> type == FulfilmentType.SELLER_FULFILLED ? oversight(method) : everyStep(method);
            case FULFILMENT_OPS -> type == FulfilmentType.SELLER_FULFILLED ? Map.of() : everyStep(method);
            case DELIVERY_STAFF -> deliveryStaffSteps();
            case CARRIER, COURIER, PICKUP_POINT, ADMIN_OVERRIDE -> Map.of();
        };
    }

    /** Seller-fulfilled: the seller prepares the parcel (and hands pickup orders over at its own shop). */
    private static Map<ShipmentStatus, Set<ShipmentStatus>> sellerSteps(DeliveryMethod method) {
        Map<ShipmentStatus, Set<ShipmentStatus>> m = new EnumMap<>(ShipmentStatus.class);
        m.put(ShipmentStatus.CONFIRMED, EnumSet.of(ShipmentStatus.PLACED));
        m.put(ShipmentStatus.PACKED, EnumSet.of(ShipmentStatus.CONFIRMED));
        m.put(ShipmentStatus.READY, EnumSet.of(ShipmentStatus.PACKED));
        if (method == DeliveryMethod.PICKUP) {
            m.put(ShipmentStatus.DELIVERED, EnumSet.of(ShipmentStatus.READY));
        }
        if (method == DeliveryMethod.SELLER_SELF_SHIPS) {
            // Behind the staff switch: "Shipped" (the seller sends it; tracking or handover details are checked by the use
            // case) and "Delivered" (the seller confirms it). Never reaches an AfroTransact driver or staff queue.
            m.put(ShipmentStatus.PICKED_UP, EnumSet.of(ShipmentStatus.PACKED, ShipmentStatus.READY));
            m.put(ShipmentStatus.DELIVERED, EnumSet.of(ShipmentStatus.PICKED_UP, ShipmentStatus.IN_TRANSIT,
                    ShipmentStatus.OUT_FOR_DELIVERY));
        }
        if (method == DeliveryMethod.CARRIER) {
            // LEGACY parcels already in flight; no new carrier shipment is created (self-shipping is retired).
            // "Shipped": the parcel with its label is handed to the carrier; the carrier's tracking moves it on.
            m.put(ShipmentStatus.PICKED_UP, EnumSet.of(ShipmentStatus.READY));
            // "Delivered": the carrier's tracking normally reports it; when it does not (no webhook, a tracking gap)
            // the seller confirms it so the order does not sit "in progress" for ever. Later carrier events for a
            // delivered shipment are ignored.
            m.put(ShipmentStatus.DELIVERED, EnumSet.of(ShipmentStatus.PICKED_UP, ShipmentStatus.IN_TRANSIT,
                    ShipmentStatus.OUT_FOR_DELIVERY));
        }
        return m;
    }

    /** Platform admins on seller-fulfilled shipments: confirm delivery, record failure, returns, cancel. */
    private static Map<ShipmentStatus, Set<ShipmentStatus>> oversight(DeliveryMethod method) {
        Map<ShipmentStatus, Set<ShipmentStatus>> m = new EnumMap<>(ShipmentStatus.class);
        Set<ShipmentStatus> deliverFrom = EnumSet.copyOf(ON_THE_WAY);
        if (method == DeliveryMethod.PICKUP) {
            deliverFrom.add(ShipmentStatus.READY);
        }
        m.put(ShipmentStatus.DELIVERED, deliverFrom);
        m.put(ShipmentStatus.DELIVERY_FAILED, EnumSet.of(ShipmentStatus.PICKED_UP, ShipmentStatus.IN_TRANSIT,
                ShipmentStatus.OUT_FOR_DELIVERY));
        m.put(ShipmentStatus.RETURNED, EnumSet.of(ShipmentStatus.IN_TRANSIT, ShipmentStatus.OUT_FOR_DELIVERY,
                ShipmentStatus.DELIVERY_FAILED, ShipmentStatus.DELIVERED));
        m.put(ShipmentStatus.CANCELLED, EnumSet.copyOf(BEFORE_PICKUP));
        if (method == DeliveryMethod.PICKUP) {
            // Store pickup: staff can say it is ready when the shop has not (the seller's own step otherwise) and that
            // nobody came: "not collected" is a return of the order to the seller, refunded through Returns.
            m.put(ShipmentStatus.READY, EnumSet.of(ShipmentStatus.CONFIRMED, ShipmentStatus.PACKED));
            m.get(ShipmentStatus.RETURNED).add(ShipmentStatus.READY);
        }
        return m;
    }

    /**
     * Delivery staff (Delivery module, delivery:manage): the steps after the package is ready: picked up from the
     * seller, in transit (optional), out for delivery, delivered (with proof), failed (with a reason). A failed attempt
     * is tried again (out for delivery from delivery failed) or the parcel is returned. Nothing can be skipped.
     * Cancellations and returns of a delivered order stay with orders:manage.
     */
    private static Map<ShipmentStatus, Set<ShipmentStatus>> deliveryStaffSteps() {
        Map<ShipmentStatus, Set<ShipmentStatus>> m = new EnumMap<>(ShipmentStatus.class);
        m.put(ShipmentStatus.PICKED_UP, EnumSet.of(ShipmentStatus.READY));
        // In transit is optional (a short local run goes straight from picked up to out for delivery).
        m.put(ShipmentStatus.IN_TRANSIT, EnumSet.of(ShipmentStatus.PICKED_UP));
        m.put(ShipmentStatus.OUT_FOR_DELIVERY, EnumSet.of(ShipmentStatus.PICKED_UP, ShipmentStatus.IN_TRANSIT,
                ShipmentStatus.DELIVERY_FAILED));
        m.put(ShipmentStatus.DELIVERED, EnumSet.of(ShipmentStatus.OUT_FOR_DELIVERY));
        // A parcel that cannot be delivered after a failed attempt goes back to the seller.
        m.put(ShipmentStatus.RETURNED, EnumSet.of(ShipmentStatus.DELIVERY_FAILED));
        m.put(ShipmentStatus.DELIVERY_FAILED, EnumSet.of(ShipmentStatus.PICKED_UP, ShipmentStatus.IN_TRANSIT,
                ShipmentStatus.OUT_FOR_DELIVERY));
        return m;
    }

    /** AfroTransact-fulfilled: admins and fulfilment ops own every step. */
    private static Map<ShipmentStatus, Set<ShipmentStatus>> everyStep(DeliveryMethod method) {
        Map<ShipmentStatus, Set<ShipmentStatus>> m = oversight(method);
        m.put(ShipmentStatus.CONFIRMED, EnumSet.of(ShipmentStatus.PLACED));
        m.put(ShipmentStatus.PACKED, EnumSet.of(ShipmentStatus.CONFIRMED));
        m.put(ShipmentStatus.READY, EnumSet.of(ShipmentStatus.PACKED));
        m.put(ShipmentStatus.PICKED_UP, EnumSet.of(ShipmentStatus.READY));
        m.put(ShipmentStatus.IN_TRANSIT, EnumSet.of(ShipmentStatus.PICKED_UP, ShipmentStatus.DELIVERY_FAILED));
        m.put(ShipmentStatus.OUT_FOR_DELIVERY, EnumSet.of(ShipmentStatus.PICKED_UP, ShipmentStatus.IN_TRANSIT,
                ShipmentStatus.DELIVERY_FAILED));
        return m;
    }
}
