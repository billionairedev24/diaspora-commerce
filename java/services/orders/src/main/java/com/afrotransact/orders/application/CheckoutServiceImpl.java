package com.afrotransact.orders.application;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import com.afrotransact.orders.domain.Order;
import com.afrotransact.orders.domain.OrderLine;
import com.afrotransact.orders.domain.OrderNumberGenerator;
import com.afrotransact.orders.domain.OrdersRuleViolation;
import com.afrotransact.orders.domain.ShipTo;
import com.afrotransact.orders.domain.Shipment;
import com.afrotransact.orders.port.AddressBook;
import com.afrotransact.orders.port.CartClient;
import com.afrotransact.orders.port.CheckoutRequestRepository;
import com.afrotransact.orders.port.CheckoutRequestRepository.CheckoutRequest;
import com.afrotransact.orders.port.DeliveryQuoteRepository;
import com.afrotransact.orders.port.HandoverCodeVault;
import com.afrotransact.orders.port.OrderRepository;
import com.afrotransact.orders.port.PaymentsClient;
import com.afrotransact.orders.port.ProductFactsClient;
import com.afrotransact.orders.port.UpstreamFailure;
import com.afrotransact.platform.security.Actor;
import com.afrotransact.platform.web.error.ConflictException;
import com.afrotransact.platform.web.error.NotFoundException;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Idempotency: (customer, Idempotency-Key) is claimed first and fixes the order id, order number and workflow id, so
 * a retry — even a concurrent one — attaches to the same saga. The claim is released when the saga could not be
 * started (cart or address unreachable), so the shopper can retry with the same key.
 *
 * <p>One open checkout per customer (unique index on the open-checkout slot): a checkout under another key while one
 * is still started or awaiting payment
 * <ul>
 *   <li>with the same cart fingerprint resumes the open one (same order, same PaymentIntent and client secret);</li>
 *   <li>with another cart supersedes it first: its PaymentIntent is cancelled at Stripe (payments' deterministic key
 *       {@code <orderId>:cancel}, so it can never be confirmed or captured afterwards), its saga is told the payment
 *       failed and releases the stock and voids the order, and only then the new checkout claims the slot. If the
 *       open checkout turns out to be paid it is placed instead and the new attempt is refused (409
 *       orders.previous-checkout-paid); a payment still processing is 409 orders.checkout-in-progress.</li>
 * </ul>
 * So a customer never has two payable PaymentIntents for checkouts, whatever keys the clients send.
 */
@Service
class CheckoutServiceImpl implements CheckoutService {

    private static final Duration RECHECK = Duration.ofMillis(500);

    private static final int MAX_KEY = 160;
    private static final Set<String> AUTHORIZED = Set.of("AUTHORIZED", "PARTIALLY_CAPTURED", "CAPTURED");
    private static final Set<String> FAILED = Set.of("FAILED", "CANCELED");
    private static final String SUPERSEDED = "Replaced by a newer checkout";

    private final OrdersAccess access;
    private final CheckoutRequestRepository requests;
    private final OrderRepository orders;
    private final CartClient cart;
    private final AddressBook addresses;
    private final CheckoutWorkflows workflows;
    private final PaymentsClient payments;
    private final OrderNumberGenerator numbers;
    private final HandoverCodeVault vault;
    private final OrderPlacementService placement;
    private final OrdersSettings settings;
    private final DeliveryQuoteRedemptionService quotes;
    private final DeliveryQuoteRepository quoteRepository;
    private final ProductFactsClient catalog;
    private final Clock clock;

    CheckoutServiceImpl(OrdersAccess access, CheckoutRequestRepository requests, OrderRepository orders,
                        CartClient cart, AddressBook addresses, CheckoutWorkflows workflows, PaymentsClient payments,
                        OrderNumberGenerator numbers, HandoverCodeVault vault, OrderPlacementService placement,
                        OrdersSettings settings, DeliveryQuoteRedemptionService quotes, Clock clock) {
        this(access, requests, orders, cart, addresses, workflows, payments, numbers, vault, placement, settings,
                quotes, null, null, clock);
    }

    @Autowired
    CheckoutServiceImpl(OrdersAccess access, CheckoutRequestRepository requests, OrderRepository orders,
                        CartClient cart, AddressBook addresses, CheckoutWorkflows workflows, PaymentsClient payments,
                        OrderNumberGenerator numbers, HandoverCodeVault vault, OrderPlacementService placement,
                        OrdersSettings settings, DeliveryQuoteRedemptionService quotes,
                        DeliveryQuoteRepository quoteRepository, ProductFactsClient catalog, Clock clock) {
        this.access = access;
        this.requests = requests;
        this.orders = orders;
        this.cart = cart;
        this.addresses = addresses;
        this.workflows = workflows;
        this.payments = payments;
        this.numbers = numbers;
        this.vault = vault;
        this.placement = placement;
        this.settings = settings;
        this.quotes = quotes;
        this.quoteRepository = quoteRepository;
        this.catalog = catalog;
        this.clock = clock;
    }

    @Override
    public CheckoutView checkout(CheckoutCommand cmd) {
        Actor customer = access.customer();
        String key = cmd.idempotencyKey() == null ? "" : cmd.idempotencyKey().trim();
        if (key.isEmpty() || key.length() > MAX_KEY) {
            throw new OrdersRuleViolation("orders.idempotency-key-required",
                    "An Idempotency-Key header (1-" + MAX_KEY + " characters) is required");
        }
        if (cmd.addressId() == null || cmd.addressId().isBlank()) {
            throw new OrdersRuleViolation("orders.address-required", "Choose a delivery address");
        }
        String fingerprint = Fingerprint.of(cmd.addressId().trim() + "|" + cmd.selections() + "|" + cmd.lines()
                + (cmd.couponCode() == null ? "" : "|" + cmd.couponCode()) + (cmd.savePaymentMethod() ? "|save" : "")
                + (cmd.useCredit() ? "|credit" : ""));
        Claimed claimed = claim(customer.subject(), key, fingerprint);
        CheckoutRequest request = claimed.request();
        boolean start = claimed.fresh()
                || "STARTED".equals(request.status()) && !workflows.exists(request.workflowId());
        if (start) {
            try {
                workflows.start(input(request, cmd));
            } catch (RuntimeException e) {
                // The saga never started: a delivery quote this attempt used goes back, the key can be retried.
                quotes.restore(request.orderId());
                requests.release(customer.subject(), key);
                throw e;
            }
        }
        return await(request.orderId());
    }

    @Override
    public CheckoutView confirmPayment(String orderNumber) {
        CheckoutRequest request = ownRequest(orderNumber);
        if (OrderPlacementServiceImpl.STATUS_AWAITING.equals(request.status()) && request.paymentId() != null) {
            PaymentsClient.Intent intent = payments.get(request.paymentId(), true);
            if (AUTHORIZED.contains(intent.status())) {
                workflows.signalPayment(request.workflowId(), true, null);
            } else if (FAILED.contains(intent.status())) {
                workflows.signalPayment(request.workflowId(), false, intent.failureMessage());
            }
            return awaitChange(request);
        }
        return view(request);
    }

    @Override
    public CheckoutView status(String orderNumber) {
        return view(ownRequest(orderNumber));
    }

    // ------------------------------------------------------------------ claim + input

    private record Claimed(CheckoutRequest request, boolean fresh) {
    }

    private Claimed claim(String customerId, String key, String fingerprint) {
        int year = Instant.now(clock).atZone(ZoneId.of(settings.zone())).getYear();
        boolean superseded = false;
        for (int attempt = 0; attempt < 5; attempt++) {
            String orderId = UUID.randomUUID().toString();
            CheckoutRequest candidate = new CheckoutRequest(customerId, key, fingerprint, orderId,
                    numbers.next(year), "checkout-" + orderId, "STARTED", null, null, null, null, Instant.now(clock));
            CheckoutRequestRepository.Claim result = requests.claimCheckout(candidate);
            if (result.claimed()) {
                return new Claimed(candidate, true);
            }
            if (result.existing() != null) {
                if (!result.existing().fingerprint().equals(fingerprint)) {
                    throw new ConflictException("orders.idempotency-key-reused", "Idempotency-Key " + key
                            + " was already used for a different checkout");
                }
                return new Claimed(result.existing(), false);
            }
            CheckoutRequest open = result.open();
            if (open != null) {
                if (open.fingerprint().equals(fingerprint)) {
                    return new Claimed(open, false);
                }
                if (superseded) {
                    throw inProgress(open);
                }
                supersede(open);
                superseded = true;
            }
        }
        throw new IllegalStateException("Could not allocate an order number");
    }

    /**
     * Cancels the customer's open checkout before a different one may start: the PaymentIntent first (so it can never
     * be confirmed or captured), then the saga (stock released, order voided). Waits a bounded time for the slot.
     */
    private void supersede(CheckoutRequest open) {
        if (open.paymentId() != null) {
            PaymentsClient.Intent intent = payments.get(open.paymentId(), true);
            if (AUTHORIZED.contains(intent.status())) {
                workflows.signalPayment(open.workflowId(), true, null);
                throw new ConflictException(CheckoutCodes.PREVIOUS_CHECKOUT_PAID, "Your previous checkout "
                        + open.orderNumber() + " is paid and is being placed; check your orders before buying again");
            }
            if ("PROCESSING".equals(intent.status())) {
                throw inProgress(open);
            }
            if (!"CANCELED".equals(intent.status())) {
                payments.cancel(open.paymentId(), SUPERSEDED);
            }
        }
        workflows.signalPayment(open.workflowId(), false, SUPERSEDED);
        long deadline = System.nanoTime() + settings.checkoutResponseTimeout().toNanos() / 2;
        CompletableFuture<Void> change = requests.nextChange(open.orderId());
        while (requests.findOpen(open.customerId()).filter(r -> r.orderId().equals(open.orderId())).isPresent()) {
            if (System.nanoTime() >= deadline) {
                if (!workflows.exists(open.workflowId())) {
                    // No saga left to compensate (history gone): void it here; its intent is already cancelled.
                    placement.abandon(open.orderId(), CheckoutCodes.CHECKOUT_SUPERSEDED, SUPERSEDED);
                    return;
                }
                throw inProgress(open);
            }
            pause(change, deadline);
            change = requests.nextChange(open.orderId());
        }
    }

    private static ConflictException inProgress(CheckoutRequest open) {
        return new ConflictException(CheckoutCodes.CHECKOUT_IN_PROGRESS, "Your previous checkout "
                + open.orderNumber() + " is still being closed; try again in a moment");
    }

    private CheckoutInput input(CheckoutRequest request, CheckoutCommand cmd) {
        CartClient.Snapshot snapshot = cart.cart(cmd.customerBearer());
        ShipTo shipTo = addresses.find(cmd.customerBearer(), cmd.addressId().trim())
                .orElseThrow(() -> new OrdersRuleViolation(CheckoutCodes.ADDRESS_NOT_FOUND,
                        "Address " + cmd.addressId() + " is not in your address book"));
        List<String> quoteIds = cmd.selections().stream().filter(s -> s.quote() != null)
                .map(s -> s.quote().quoteId()).distinct().toList();
        boolean ownsQuote = quoteIds.size() == 1 && quoteRepository != null && hasOwnedQuote(quoteIds.getFirst(),
                request.customerId());
        List<CartClient.Item> items = DeliveryQuoteServiceImpl.resolveItems(snapshot, cmd.lines(), catalog, settings,
                !ownsQuote);
        String currency = snapshot.currency() == null || snapshot.currency().isBlank()
                ? items.stream().map(CartClient.Item::currency).filter(c -> c != null && !c.isBlank()).findFirst()
                .orElse("USD")
                : snapshot.currency();
        return new CheckoutInput(request.orderId(), request.orderNumber(), request.customerId(),
                request.idempotencyKey(), request.workflowId(), currency, shipTo, items,
                redeemQuote(request, cmd.selections(), items, shipTo), settings.paymentTimeout().toSeconds(),
                Instant.now(clock), cmd.couponCode(),
                cmd.attribution(), snapshot.preorderFulfilment(), null, cmd.savePaymentMethod(), cmd.useCredit(),
                cmd.taxGuard());
    }

    private boolean hasOwnedQuote(String id, String customerId) {
        try {
            return quoteRepository.findById(UUID.fromString(id).toString())
                    .filter(q -> q.customerId().equals(customerId)).isPresent();
        } catch (IllegalArgumentException | NullPointerException e) {
            return false;
        }
    }

    /**
     * The delivery quote the shopper applied (listing rules D20), validated for their cart and address and used by this
     * order in one step; its agreed amount replaces what the client sent. At most one quote per checkout.
     */
    private List<CheckoutInput.Selection> redeemQuote(CheckoutRequest request, List<CheckoutInput.Selection> selections,
                                                      List<CartClient.Item> items, ShipTo shipTo) {
        List<String> ids = selections.stream().filter(s -> s.quote() != null).map(s -> s.quote().quoteId())
                .distinct().toList();
        if (ids.isEmpty()) {
            return selections;
        }
        if (ids.size() > 1) {
            throw new OrdersRuleViolation(CheckoutCodes.INVALID_SELECTION, "Use one delivery quote per order");
        }
        DeliveryQuoteRedemptionService.Redeemed redeemed = quotes.redeem(request.customerId(), ids.getFirst(), items,
                shipTo, request.orderId());
        CheckoutInput.QuoteRef checked = new CheckoutInput.QuoteRef(redeemed.quoteId(), redeemed.reference(),
                redeemed.amountMinor());
        return selections.stream().map(s -> s.quote() == null ? s : s.withQuote(checked)).toList();
    }

    /** Every available line, or the requested subset (quantities never above what is in the cart). */
    static List<CartClient.Item> select(CartClient.Snapshot snapshot, List<CheckoutCommand.SelectedLine> lines) {
        if (lines.isEmpty()) {
            return snapshot.items();
        }
        Map<String, CartClient.Item> byAtin = new LinkedHashMap<>();
        snapshot.items().forEach(i -> byAtin.put(i.variantAtin(), i));
        List<CartClient.Item> out = new ArrayList<>();
        for (CheckoutCommand.SelectedLine l : lines) {
            CartClient.Item item = byAtin.get(l.variantAtin());
            if (item == null) {
                throw new OrdersRuleViolation("orders.line-not-in-cart", "An item you selected is no longer in your cart");
            }
            int qty = l.quantity() <= 0 ? item.quantity() : l.quantity();
            if (qty > item.quantity()) {
                throw new OrdersRuleViolation("orders.cart-changed", "Your cart has changed: only " + item.quantity()
                        + " of this item are in your cart");
            }
            out.add(new CartClient.Item(item.variantAtin(), item.productAtin(), item.title(), item.imageUrl(),
                    item.sellerOrgId(), item.sellerName(), item.sellerKind(), item.fulfilment(), item.priceMinor(),
                    item.currency(), qty, item.unavailable(), item.offerId()));
        }
        return out;
    }

    // ------------------------------------------------------------------ outcome

    private CheckoutRequest ownRequest(String orderNumber) {
        Actor customer = access.customer();
        return requests.findByNumber(orderNumber)
                .filter(r -> OrdersAccess.superAdmin(customer) || r.customerId().equals(customer.subject()))
                .orElseThrow(() -> new NotFoundException("orders.order-not-found", "Order " + orderNumber
                        + " not found"));
    }

    /** Waits until the saga reached awaiting-payment, placed or failed (or the response timeout passed). */
    private CheckoutView await(String orderId) {
        long deadline = System.nanoTime() + settings.checkoutResponseTimeout().toNanos();
        CompletableFuture<Void> change = requests.nextChange(orderId);
        CheckoutRequest current = requests.findByOrderId(orderId).orElseThrow();
        while (!settled(current) && System.nanoTime() < deadline) {
            pause(change, deadline);
            change = requests.nextChange(orderId);
            current = requests.findByOrderId(orderId).orElseThrow();
        }
        return view(current);
    }

    /** After a payment signal: waits for the saga to move past awaiting-payment. */
    private CheckoutView awaitChange(CheckoutRequest request) {
        long deadline = System.nanoTime() + settings.checkoutResponseTimeout().toNanos();
        CheckoutRequest current = request;
        CompletableFuture<Void> change = requests.nextChange(request.orderId());
        // The request was read before we asked to be told: read once more, so a change in between is not waited for.
        current = requests.findByOrderId(request.orderId()).orElseThrow();
        while (OrderPlacementServiceImpl.STATUS_AWAITING.equals(current.status()) && System.nanoTime() < deadline) {
            pause(change, deadline);
            change = requests.nextChange(request.orderId());
            current = requests.findByOrderId(request.orderId()).orElseThrow();
        }
        return view(current);
    }

    private static boolean settled(CheckoutRequest r) {
        return !"STARTED".equals(r.status());
    }

    /** Waits for the change, or {@link #RECHECK} at most (the change may be made by another instance). */
    private static void pause(CompletableFuture<Void> change, long deadline) {
        long wait = Math.max(1, Math.min(RECHECK.toNanos(), deadline - System.nanoTime()));
        try {
            change.get(wait, TimeUnit.NANOSECONDS);
        } catch (TimeoutException e) {
            // Nothing signalled: the caller reads again.
        } catch (ExecutionException e) {
            throw new IllegalStateException("Waiting for checkout failed", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while waiting for checkout", e);
        }
    }

    private CheckoutView view(CheckoutRequest r) {
        if (OrderPlacementServiceImpl.STATUS_FAILED.equals(r.status())) {
            throw CheckoutFailed.of(r.failureCode(), r.failureMessage(), r.orderNumber());
        }
        Optional<Order> order = orders.findById(r.orderId());
        String status = switch (r.status()) {
            case OrderPlacementServiceImpl.STATUS_PLACED -> "placed";
            case OrderPlacementServiceImpl.STATUS_AWAITING -> "awaiting_payment";
            default -> "processing";
        };
        if (order.isEmpty()) {
            return new CheckoutView(r.orderId(), r.orderNumber(), status, r.clientSecret(), r.clientSecret(),
                    null, null, null, null, null, null, List.of(), null, creditOf(r));
        }
        Order o = order.get();
        int count = o.shipments().size();
        return new CheckoutView(o.id(), o.number(), status, r.clientSecret(), r.clientSecret(),
                o.totals().grandTotalMinor(), o.currency(),
                o.totals().itemsMinor(), o.totals().shippingMinor(), o.totals().taxMinor(), o.totals().discountMinor(),
                o.shipments().stream().map(s -> shipment(s, count)).toList(), preorder(o), creditOf(r));
    }

    /**
     * What AfroTransact credit paid of the order (S320), read from its payment once there is one. Unknown (null) when
     * payments cannot answer: the answer never fails because of it.
     */
    private Long creditOf(CheckoutRequest r) {
        if (r.paymentId() == null) {
            return null;
        }
        try {
            return payments.get(r.paymentId(), false).creditMinor();
        } catch (UpstreamFailure f) {
            return null;
        }
    }

    /** The "You're in" facts (S272): the first pre-order window of the order and what ships now besides it. */
    private CheckoutView.Preorder preorder(Order o) {
        return o.preorderShipments().stream().findFirst().map(s -> {
            int others = o.shipments().stream().filter(x -> !x.preorderShipment())
                    .mapToInt(x -> x.lines().stream().mapToInt(OrderLine::quantity).sum()).sum();
            return new CheckoutView.Preorder(o.number(), s.preorder().windowName(), s.preorder().windowId(),
                    s.preorder().windowCode(), s.preorder().deliversOn(), s.preorder().closesAt(), settings.zone(),
                    s.preorder().fulfilment().name(), others, s.preorder().source().name());
        }).orElse(null);
    }

    private CheckoutView.Shipment shipment(Shipment s, int count) {
        String code = s.handoverRequired() && s.handoverCodeSealed() != null
                ? vault.reveal(s.id(), s.handoverCodeSealed()) : null;
        String label = "Shipment " + s.seq() + " of " + count + (s.sellerName() == null ? "" : " · " + s.sellerName());
        if (s.preorderShipment()) {
            label = (s.preorder().run() ? "Delivery run · delivered " : "Pre-order · delivered ")
                    + s.preorder().deliversOn() + (s.sellerName() == null ? "" : " · " + s.sellerName());
        }
        return new CheckoutView.Shipment(s.id(), label, s.promisedBy() == null ? null : s.promisedBy().toString(),
                s.promisedBy(), s.deliveryMethod().name(), code, s.fulfilmentType().name(),
                s.preorderShipment() ? s.preorder().windowId() : null,
                s.preorderShipment() ? s.preorder().fulfilment().name() : null,
                s.preorderShipment() ? s.preorder().closesAt() : null);
    }
}
