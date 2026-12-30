package com.afrotransact.orders.application;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import com.afrotransact.orders.domain.Order;
import com.afrotransact.orders.domain.Shipment;
import com.afrotransact.orders.domain.ShipmentStatus;
import com.afrotransact.orders.domain.TransitionActor;
import com.afrotransact.orders.domain.TransitionSource;
import com.afrotransact.orders.port.OrderRepository;
import com.afrotransact.orders.port.PaymentHoldRepository;
import com.afrotransact.orders.port.PaymentsClient;
import com.afrotransact.platform.events.DomainEventPublisher;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
class PaymentHoldServiceImpl implements PaymentHoldService {

    private static final Logger LOG = LoggerFactory.getLogger(PaymentHoldServiceImpl.class);

    static final String REASON = "Cancelled automatically: the order was not collected before the card hold ran out";
    private static final Set<String> HELD = Set.of("AUTHORIZED", "PARTIALLY_CAPTURED");
    private static final int BATCH = 50;

    private final PaymentHoldRepository holds;
    private final OrderRepository orders;
    private final PaymentsClient payments;
    private final ShipmentTransitions transitions;
    private final DomainEventPublisher events;
    private final TransactionTemplate tx;
    private final Clock clock;
    private final Duration window;
    private final Duration cancelBefore;
    private final List<Integer> warnDays;

    PaymentHoldServiceImpl(PaymentHoldRepository holds, OrderRepository orders, PaymentsClient payments,
                           ShipmentTransitions transitions, DomainEventPublisher events, TransactionTemplate tx,
                           Clock clock, @Value("${at.orders.payment-hold.window:7d}") Duration window,
                           @Value("${at.orders.payment-hold.cancel-before:12h}") Duration cancelBefore,
                           @Value("${at.orders.payment-hold.warn-days:3,1}") List<Integer> warnDays) {
        this.holds = holds;
        this.orders = orders;
        this.payments = payments;
        this.transitions = transitions;
        this.events = events;
        this.tx = tx;
        this.clock = clock;
        this.window = window;
        this.cancelBefore = cancelBefore;
        this.warnDays = warnDays.stream().sorted().toList();
    }

    @Override
    public int runDue() {
        Instant now = Instant.now(clock);
        List<String> due = holds.due(now, BATCH);
        for (String orderId : due) {
            try {
                check(orderId, now);
            } catch (RuntimeException e) {
                // One order's trouble (payments unreachable, say) must not stop the others; it is looked at again soon.
                LOG.warn("Card hold of order {} not checked; will retry: {}", orderId, e.getMessage());
                holds.find(orderId).ifPresent(h -> holds.save(h, now.plus(Duration.ofMinutes(15)), false));
            }
        }
        return due.size();
    }

    private void check(String orderId, Instant now) {
        Order order = orders.findById(orderId).orElseThrow();
        PaymentsClient.Intent intent = payments.get(order.paymentId(), true);
        Optional<PaymentHoldRepository.Hold> stored = holds.find(orderId);
        Instant deadline = stored.map(PaymentHoldRepository.Hold::deadline)
                .orElseGet(() -> payments.holdExpiresAt(order.paymentId())
                        .orElseGet(() -> order.placedAt().plus(window)));
        Integer warned = stored.map(PaymentHoldRepository.Hold::warnedDays).orElse(null);
        boolean gone = "CANCELED".equals(intent.status());
        if (!gone && !HELD.contains(intent.status())) {
            // The money is already taken (or nothing was held): there is no deadline to watch.
            holds.save(new PaymentHoldRepository.Hold(orderId, deadline, warned), now, true);
            return;
        }
        if (gone || !now.isBefore(deadline.minus(cancelBefore))) {
            boolean allDone = cancelUncollected(order);
            holds.save(new PaymentHoldRepository.Hold(orderId, deadline, warned),
                    now.plus(Duration.ofHours(1)), allDone);
            return;
        }
        Duration left = Duration.between(now, deadline);
        // The closest warning whose time has come and has not been sent.
        for (int days : warnDays) {
            if (left.compareTo(Duration.ofDays(days)) <= 0 && (warned == null || days < warned)) {
                warned = days;
                warn(order, deadline, days);
                break;
            }
        }
        holds.save(new PaymentHoldRepository.Hold(orderId, deadline, warned), nextCheck(now, deadline, warned), false);
    }

    /** At the next warning or at cancellation, and at least daily (a hold can be released early). */
    private Instant nextCheck(Instant now, Instant deadline, Integer warned) {
        Instant next = deadline.minus(cancelBefore);
        for (int days : warnDays) {
            Instant at = deadline.minus(Duration.ofDays(days));
            if ((warned == null || days < warned) && at.isAfter(now) && at.isBefore(next)) {
                next = at;
            }
        }
        Instant daily = now.plus(Duration.ofDays(1));
        return next.isBefore(daily) ? next : daily;
    }

    private void warn(Order order, Instant deadline, int days) {
        tx.executeWithoutResult(status -> events.publish(OrdersEvents.PAYMENT_HOLD_EXPIRING, OrdersEvents.AGGREGATE,
                order.id(), new OrdersEventPayloads.PaymentHoldExpiring(order.id(), order.number(),
                        order.shipments().stream().filter(PaymentHoldServiceImpl::uncollected)
                                .map(Shipment::sellerOrgId).distinct().collect(Collectors.toList()),
                        deadline, days)));
    }

    private static boolean uncollected(Shipment s) {
        return !s.captured() && (s.status() == ShipmentStatus.PLACED || s.status() == ShipmentStatus.CONFIRMED
                || s.status() == ShipmentStatus.PACKED || s.status() == ShipmentStatus.READY);
    }

    /** Cancels what has not been collected; true when nothing uncollected is left. */
    private boolean cancelUncollected(Order order) {
        boolean done = true;
        for (Shipment s : order.shipments().stream().filter(PaymentHoldServiceImpl::uncollected).toList()) {
            try {
                tx.executeWithoutResult(status -> transitions.apply(new ShipmentTransitions.Request(s.id(),
                        ShipmentStatus.CANCELLED, (o, shipment) -> TransitionActor.system(), REASON,
                        TransitionSource.SYSTEM, "payment-hold:" + s.id(), null, null, null)));
                LOG.info("Cancelled shipment {} of order {}: its card hold is running out", s.id(), order.number());
            } catch (RuntimeException e) {
                LOG.error("Could not cancel shipment {} of order {} before its card hold runs out", s.id(),
                        order.number(), e);
                done = false;
            }
        }
        return done;
    }
}
