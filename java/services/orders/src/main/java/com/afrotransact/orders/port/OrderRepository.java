package com.afrotransact.orders.port;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import com.afrotransact.orders.domain.CourierProof;
import com.afrotransact.orders.domain.Order;
import com.afrotransact.orders.domain.OrderStatus;
import com.afrotransact.orders.domain.ShipTo;
import com.afrotransact.orders.domain.Shipment;
import com.afrotransact.orders.domain.ShipmentStatus;
import com.afrotransact.orders.domain.StatusChange;

/** Orders, shipments, lines and the shipment status history. */
public interface OrderRepository {

    void insert(Order order);

    Optional<Order> findById(String orderId);

    Optional<Order> findByNumber(String number);

    /** Loads the order with {@code SELECT … FOR UPDATE}: transitions of one order's shipments are serialised. */
    Optional<Order> lockById(String orderId);

    Optional<String> orderIdOfShipment(String shipmentId);

    /** Shipment id of a carrier parcel. */
    Optional<String> shipmentByTracking(String carrier, String trackingNumber);

    /** Writes the order header and every shipment; optimistic version check on the order. */
    void update(Order order);

    /** True when this (shipment, event id) was already applied. */
    boolean seen(String shipmentId, String eventId);

    void appendHistory(StatusChange change, CourierProof proof);

    List<StatusChange> history(String orderId);

    Page<Order> byCustomer(String customerId, int offset, int limit);

    Page<SellerShipment> sellerShipments(String sellerOrgId, ShipmentStatus status, TableQuery table,
                                         int offset, int limit);

    OrderCounts counts();

    /** The range's sales figures, added up in the database. */
    OrderStats stats(Instant from, Instant to);

    /** Recomputes the hourly totals of every hour whose orders changed since the last run; returns how many hours. */
    int refreshStats();

    /** As {@link #search} ({@code offset} 0), continuing after the order last shown: costs the same on any page. */
    Page<Order> searchAfter(Search q, Instant createdAt, String orderId, int limit);

    Page<Order> search(Search criteria, int offset, int limit);

    /**
     * S324: the most recent delivered shipment of {@code customerId} with a line for the product ATIN, if any. A
     * shipment counts once its status is DELIVERED (returned and cancelled shipments do not).
     */
    Optional<DeliveredPurchase> deliveredPurchase(String customerId, String productAtin);

    /**
     * S324: a delivered purchase of a product.
     *
     * @param orderId     the order that delivered it
     * @param orderNumber the order number shown to the customer
     * @param shipmentId  the delivered shipment
     * @param deliveredAt when the shipment was delivered (null for rows delivered before the time was kept)
     */
    record DeliveredPurchase(String orderId, String orderNumber, String shipmentId, Instant deliveredAt) {
    }

    /**
     * S272: ids of placed PREORDER shipments whose delivery date ({@code promisedBy}) is before {@code today}, not
     * delivered, returned or cancelled and not yet flagged as missed.
     */
    List<String> preorderShipmentsPastDue(LocalDate today, int limit);

    /**
     * ADR 0005: ids of every PREORDER shipment of a pre-order window (any status), oldest first. Used to cancel a
     * window: cancellation is idempotent per shipment, so already cancelled ones are skipped by the caller.
     */
    List<String> preorderShipmentsOfWindow(String windowId);

    /** S272: ids of late pre-order adds still waiting for their payment (payment link or customer authentication). */
    List<String> lateAddsAwaitingPayment(int limit);

    /** A shipment in a seller's queue with what the seller needs to ship it. */
    record SellerShipment(Shipment shipment, String orderNumber, OrderStatus orderStatus, ShipTo shipTo,
                          Instant placedAt, int shipmentCount, Instant collectBy) {
    }

    /** Staff search filters; null means "any". */
    record Search(String number, String customerId, String sellerOrgId, OrderStatus status,
                  ShipmentStatus shipmentStatus, Instant from, Instant to, TableQuery table) {
    }
}
