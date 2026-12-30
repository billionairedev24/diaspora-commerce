package com.afrotransact.orders.application;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.regex.Pattern;

import com.afrotransact.orders.domain.BusinessDays;
import com.afrotransact.orders.domain.DeliveryMethod;
import com.afrotransact.orders.domain.DeliveryPreferences;
import com.afrotransact.orders.domain.FeeRuleSnapshot;
import com.afrotransact.orders.domain.FulfilmentType;
import com.afrotransact.orders.domain.HandoverPolicy;
import com.afrotransact.orders.domain.LocalDelivery;
import com.afrotransact.orders.domain.MembershipWaiver;
import com.afrotransact.orders.domain.Order;
import com.afrotransact.orders.domain.OrdersRuleViolation;
import com.afrotransact.orders.domain.OrdersStateConflict;
import com.afrotransact.orders.domain.OrderOrigin;
import com.afrotransact.orders.domain.PickupEligibility;
import com.afrotransact.orders.domain.PreorderFulfilment;
import com.afrotransact.orders.domain.PreorderPackage;
import com.afrotransact.orders.domain.PreorderSource;
import com.afrotransact.orders.domain.PreorderStage;
import com.afrotransact.orders.domain.ShipTo;
import com.afrotransact.orders.domain.ShippingPolicy;
import com.afrotransact.orders.port.CartClient;
import com.afrotransact.orders.port.CouponsClient;
import com.afrotransact.orders.port.HandoverCodeVault;
import com.afrotransact.orders.port.InventoryClient;
import com.afrotransact.orders.port.MemberBenefits;
import com.afrotransact.orders.port.OfferInventory;
import com.afrotransact.orders.port.MarketEligibility;
import com.afrotransact.orders.port.OrderCouponRepository;
import com.afrotransact.orders.port.OrderRepository;
import com.afrotransact.orders.port.PaymentsClient;
import com.afrotransact.orders.port.PickupLocations;
import com.afrotransact.orders.port.PickupPoints;
import com.afrotransact.orders.port.DeliveryFeeRules;
import com.afrotransact.orders.port.DeliveryRunSlots;
import com.afrotransact.orders.port.PreorderEligibility;
import com.afrotransact.orders.port.ProductFactsClient;
import com.afrotransact.orders.port.PromiseClient;
import com.afrotransact.orders.port.UpstreamFailure;
import io.temporal.failure.ApplicationFailure;
import io.temporal.spring.boot.ActivityImpl;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Activities of the checkout saga, calling the upstream ports and the order placement use case. */
@Component
@ActivityImpl(taskQueues = CheckoutWorkflow.TASK_QUEUE)
class CheckoutActivitiesImpl implements CheckoutActivities {

    private static final Logger LOG = LoggerFactory.getLogger(CheckoutActivitiesImpl.class);
    private static final Pattern ZIP = Pattern.compile("\\d{5}");
    /** {@link FeeRuleSnapshot#source()} of a shipment charged by an agreed delivery quote: never waived by a membership. */
    static final String QUOTE_SOURCE = "DELIVERY_QUOTE";
    /** The fee rule source of a seller's own flat shipping charge (behind the staff switch). */
    static final String SELLER_CHARGE_SOURCE = "SELLER_SELF_SHIPPING";

    private final MarketEligibility markets;
    private final ProductFactsClient catalog;
    private final PromiseClient promises;
    private final CheckoutTax checkoutTax;
    private final ShippingPolicy shipping;
    private final HandoverPolicy handover;
    private final HandoverCodeVault vault;
    private final InventoryClient inventory;
    private final OfferInventory offerInventory;
    private final PaymentsClient payments;
    private final CartClient cart;
    private final CouponsClient coupons;
    private final OrderCouponRepository orderCoupons;
    private final OrderRepository orderRepository;
    private final OrderPlacementService placement;
    private final LocalDeliveryQuotes localDelivery;
    private final PickupPoints pickupPoints;
    private final PreorderEligibility preorders;
    private final DeliveryRunSlots runSlots;
    private final DeliveryFeeRules deliveryFees;
    private final MemberBenefits memberBenefits;
    private final SellerSelfShippingService selfShipping;
    private final PreorderSettings preorderSettings;
    private final OrdersSettings settings;
    private final Clock clock;

    CheckoutActivitiesImpl(MarketEligibility markets, ProductFactsClient catalog, PromiseClient promises,
                           CheckoutTax checkoutTax, ShippingPolicy shipping,
                           HandoverPolicy handover, HandoverCodeVault vault, InventoryClient inventory,
                           OfferInventory offerInventory, PaymentsClient payments, CartClient cart, CouponsClient coupons,
                           OrderCouponRepository orderCoupons, OrderRepository orderRepository,
                           OrderPlacementService placement, LocalDeliveryQuotes localDelivery,
                           PickupPoints pickupPoints, PreorderEligibility preorders, DeliveryRunSlots runSlots,
                           DeliveryFeeRules deliveryFees, MemberBenefits memberBenefits,
                           SellerSelfShippingService selfShipping, PreorderSettings preorderSettings,
                           OrdersSettings settings, Clock clock) {
        this.markets = markets;
        this.catalog = catalog;
        this.promises = promises;
        this.checkoutTax = checkoutTax;
        this.shipping = shipping;
        this.handover = handover;
        this.vault = vault;
        this.inventory = inventory;
        this.offerInventory = offerInventory;
        this.payments = payments;
        this.cart = cart;
        this.coupons = coupons;
        this.orderCoupons = orderCoupons;
        this.orderRepository = orderRepository;
        this.placement = placement;
        this.localDelivery = localDelivery;
        this.pickupPoints = pickupPoints;
        this.preorders = preorders;
        this.runSlots = runSlots;
        this.deliveryFees = deliveryFees;
        this.memberBenefits = memberBenefits;
        this.selfShipping = selfShipping;
        this.preorderSettings = preorderSettings;
        this.settings = settings;
        this.clock = clock;
    }

    // ------------------------------------------------------------------ validate + price + tax

    @Override
    public CheckoutPlan prepare(CheckoutInput in) {
        return guard(() -> plan(in));
    }

    private CheckoutPlan plan(CheckoutInput in) {
        List<CartClient.Item> items = in.items();
        if (items.isEmpty()) {
            throw new OrdersRuleViolation(CheckoutCodes.CART_EMPTY, "The cart has nothing to check out");
        }
        List<String> unavailable = items.stream().filter(CartClient.Item::unavailable)
                .map(CartClient.Item::variantAtin).toList();
        if (!unavailable.isEmpty()) {
            throw ApplicationFailure.newNonRetryableFailure("Some items can no longer be bought: "
                    + String.join(", ", unavailable), CheckoutCodes.CART_NOT_CHECKOUTABLE, String.join("\n",
                    unavailable));
        }
        if (items.stream().anyMatch(i -> i.currency() != null && !i.currency().equalsIgnoreCase(in.currency()))) {
            throw new OrdersRuleViolation(CheckoutCodes.CURRENCY_MISMATCH, "All items must be in " + in.currency());
        }
        ShipTo to = in.shipTo();
        boolean hasDeliveryQuote = in.selections().stream().anyMatch(s -> s.quote() != null);
        if (!hasDeliveryQuote) {
            markets.check(to.country(), to.state(), to.postalCode()).ifPresent(r -> {
                if (!r.deliveryAllowed()) {
                    throw new OrdersRuleViolation(CheckoutCodes.MARKET_DISABLED, r.message() != null ? r.message()
                            : "We don't deliver to " + to.summary() + " yet");
                }
            });
        }
        Map<String, ProductFactsClient.Facts> facts = catalog.facts(items.stream()
                .map(CartClient.Item::variantAtin).distinct().toList());
        // S272: lines delivery-runs sells as a pre-order where the customer is go into one package per open window.
        Map<String, PreorderEligibility.Line> eligibility = preorderLines(in, to, items);
        Map<String, List<CartClient.Item>> byWindow = new LinkedHashMap<>();
        List<CartClient.Item> shipsNow = new ArrayList<>();
        List<String> notOpen = new ArrayList<>();
        for (CartClient.Item i : items) {
            PreorderEligibility.Line e = eligibility.get(i.variantAtin());
            if (e != null && e.preorder()) {
                if (orderable(in, e)) {
                    byWindow.computeIfAbsent(e.windowId(), k -> new ArrayList<>()).add(i);
                } else {
                    notOpen.add(i.variantAtin());
                }
            } else if (in.lateAdd() != null) {
                throw new OrdersRuleViolation(CheckoutCodes.PREORDER_NOT_ELIGIBLE, i.variantAtin()
                        + " is not sold in pre-order " + in.lateAdd().windowId() + " at this address");
            } else {
                shipsNow.add(i);
            }
        }
        if (!notOpen.isEmpty()) {
            throw ApplicationFailure.newNonRetryableFailure("Some items are pre-orders whose window is not open: "
                    + String.join(", ", notOpen), CheckoutCodes.PREORDER_NOT_OPEN, String.join("\n", notOpen));
        }
        Map<String, Integer> promised = shipsNow.isEmpty() ? Map.of() : promises.days(to.postalCode(), shipsNow
                .stream().map(i -> new PromiseClient.Item(i.variantAtin(), i.fulfilment(), i.sellerOrgId())).toList());

        // S255: AfroTransact Delivery offers are collected at the seller's pickup location; one package per location.
        Map<String, PickupLocations.PickupLocation> pickups = new HashMap<>();
        for (CartClient.Item i : shipsNow) {
            if (fromSellerStore(i)) {
                pickups.computeIfAbsent(offerKey(i), k -> localDelivery.pickupFor(i));
            }
        }
        Map<String, List<CartClient.Item>> byPackage = new LinkedHashMap<>();
        for (CartClient.Item i : shipsNow) {
            String key = fromSellerStore(i) ? packageId(i) + ":" + pickups.get(offerKey(i)).locationId()
                    : packageId(i);
            byPackage.computeIfAbsent(key, k -> new ArrayList<>()).add(i);
        }
        Map<String, CheckoutInput.Selection> selections = new LinkedHashMap<>();
        for (CheckoutInput.Selection s : in.selections()) {
            if (s.packageId() != null) {
                selections.put(s.packageId(), s);
            }
        }
        List<CheckoutPlan.Package> packages = new ArrayList<>();
        int lineNo = 0;
        for (Map.Entry<String, List<CartClient.Item>> e : byPackage.entrySet()) {
            CartClient.Item first = e.getValue().getFirst();
            boolean sellerStore = fromSellerStore(first);
            // Clients key selections by the cart's package (seller + fulfilment); a store's package inherits it.
            CheckoutInput.Selection sel = selections.getOrDefault(e.getKey(), selections.get(packageId(first)));
            DeliveryMethod method = method(sel);
            if (sellerStore) {
                // From the seller's store: AfroTransact Delivery, or collected by the customer at the seller's own
                // pickup location (e.g. the store itself).
                if (sel != null && sel.option() != null && !sel.option().isBlank()
                        && method != DeliveryMethod.AFROTRANSACT_DELIVERY && method != DeliveryMethod.PICKUP
                        && method != DeliveryMethod.SELLER_SELF_SHIPS) {
                    throw new OrdersRuleViolation(CheckoutCodes.INVALID_SELECTION, (first.sellerName() == null
                            ? first.sellerOrgId() : first.sellerName()) + " delivers this package with AfroTransact "
                            + "Delivery from its store or has it picked up there; choose afrotransact_delivery or "
                            + "pickup");
                }
                method = method == DeliveryMethod.PICKUP || method == DeliveryMethod.SELLER_SELF_SHIPS ? method
                        : DeliveryMethod.AFROTRANSACT_DELIVERY;
            }
            if (method == DeliveryMethod.SELLER_SELF_SHIPS) {
                requireSelfShipping(first, sellerStore, in.currency());
            } else if (!sellerStore && method != DeliveryMethod.PICKUP && (sel == null || sel.quote() == null)
                    && fulfilmentType(first) == FulfilmentType.SELLER_FULFILLED) {
                // The seller is not Fulfilled by AfroTransact (no collection location) and AfroTransact does not hold the
                // stock, so the only way to get this package is Seller pickup (or the seller's own shipping, only when the
                // staff switch is on and the shopper chose it). Never guess a mode (docs/engineering/delivery-fulfilment.md).
                throw new OrdersRuleViolation(CheckoutCodes.FULFILMENT_UNAVAILABLE, (first.sellerName() == null
                        ? first.sellerOrgId() : first.sellerName()) + " does not offer delivery for this item. "
                        + "Choose pickup if the seller offers it, or remove the item");
            }
            String level = sel != null && sel.serviceLevel() != null && !sel.serviceLevel().isBlank()
                    ? sel.serviceLevel().trim().toLowerCase(Locale.ROOT)
                    : shipping.defaultServiceLevel(method);
            String pickup = sel == null ? null : sel.pickupLocationId();
            if (method == DeliveryMethod.PICKUP && (pickup == null || pickup.isBlank())) {
                throw new OrdersRuleViolation(CheckoutCodes.INVALID_SELECTION, "Choose a pickup location for "
                        + (first.sellerName() == null ? e.getKey() : first.sellerName()));
            }
            if (method == DeliveryMethod.PICKUP) {
                checkPickupPoint(pickup.trim(), fulfilmentType(first), first);
            }
            DeliveryPreferences prefs = sel == null || sel.preferences() == null ? DeliveryPreferences.defaults()
                    : sel.preferences();
            int fallback = shipping.estimatedDays(method, level);
            List<CheckoutPlan.Line> lines = new ArrayList<>();
            int days = 0;
            for (CartClient.Item i : e.getValue()) {
                lineNo++;
                Optional<ProductFactsClient.Facts> f = Optional.ofNullable(facts.get(i.variantAtin()));
                int lineDays = method == DeliveryMethod.CARRIER && promised.containsKey(i.variantAtin())
                        ? Math.max(1, promised.get(i.variantAtin())) : fallback;
                days = Math.max(days, lineDays);
                lines.add(new CheckoutPlan.Line(UUID.randomUUID().toString(), lineNo, i.variantAtin(),
                        i.productAtin(), i.title(), i.imageUrl(), i.quantity(), i.priceMinor(),
                        0, f.map(ProductFactsClient.Facts::category).orElse(null),
                        f.map(ProductFactsClient.Facts::perishable).orElse(false), null, lineDays,
                        i.offerId(), 0, f.map(ProductFactsClient.Facts::productType).orElse(null), null, 0,
                        i.sellerOrgId(), i.sellerName(), null, null,
                        f.map(x -> x.behaviourFor(i.sellerOrgId())).orElse(Map.of())));
            }
            LocalDelivery quoted = sellerStore && method == DeliveryMethod.AFROTRANSACT_DELIVERY
                    && (sel == null || sel.quote() == null)
                    ? localDelivery.quote(first.sellerOrgId(), first.sellerName(), pickups.get(offerKey(first)), to)
                    : null;
            if (quoted != null) {
                // Listing rules D16: AfroTransact collects from the store and delivers at the same flat fee as every
                // other delivery; the distance quote only keeps the route and the seller's pickup fee.
                long packageItems = lines.stream().mapToLong(CheckoutPlan.Line::itemsMinor).sum();
                quoted = quoted.withCustomerCharge(shipping.fee(method, level, packageItems));
            }
            CheckoutPlan.Package pack = new CheckoutPlan.Package(e.getKey(), first.sellerOrgId(), first.sellerName(),
                    fulfilmentType(first), method, level, method == DeliveryMethod.PICKUP ? pickup.trim() : null,
                    prefs, days, lines, quoted);
            if (sel != null && sel.quote() != null) {
                if (method == DeliveryMethod.PICKUP) {
                    throw new OrdersRuleViolation(CheckoutCodes.INVALID_SELECTION,
                            "A delivery quote is for delivery, not pickup");
                }
                pack = pack.withQuote(sel.quote());
            }
            packages.add(pack);
        }
        List<Set<String>> allowedMethods = new ArrayList<>();
        for (Map.Entry<String, List<CartClient.Item>> w : byWindow.entrySet()) {
            PreorderEligibility.Line window = eligibility.get(w.getValue().getFirst().variantAtin());
            allowedMethods.add(window.allowedMethods());
            List<CheckoutPlan.Line> lines = new ArrayList<>();
            for (CartClient.Item i : w.getValue()) {
                lineNo++;
                lines.add(planLine(i, lineNo, facts, 0));
            }
            packages.add(preorderPackage(in, window, selections.get(PREORDER_PACKAGE + w.getKey()), lines));
        }
        requireQuoteApplied(in, packages);
        return new CheckoutPlan(in.currency(), packages,
                PreorderPayments.stripeTypes(PreorderPayments.allowed(allowedMethods)));
    }

    /**
     * A delivery quote the shopper named must charge some delivered package (never a pre-order or pickup one): else the
     * quote would be used up without changing the order, so the checkout is refused (and the quote restored).
     */
    private static void requireQuoteApplied(CheckoutInput in, List<CheckoutPlan.Package> packages) {
        boolean named = in.selections().stream().anyMatch(s -> s.quote() != null);
        if (named && packages.stream().noneMatch(p -> p.quote() != null)) {
            throw new OrdersRuleViolation(CheckoutCodes.INVALID_SELECTION, "The delivery quote doesn't match a "
                    + "package that is delivered to you. Pickup and pre-order packages don't use quotes.");
        }
    }

    /**
     * The chosen pickup point exists, takes orders and fits the package: an AfroTransact counter or locker for
     * platform-fulfilled packages, one of the seller's own pickup locations for the seller's packages
     * (422 orders.invalid-selection otherwise).
     */
    private void checkPickupPoint(String pointId, FulfilmentType fulfilment, CartClient.Item first) {
        Optional<PickupPoints.PickupPoint> point = pickupPoints.find(pointId);
        String refusal = PickupEligibility.refusal(point.map(PickupPoints.PickupPoint::kind).orElse(null),
                point.map(PickupPoints.PickupPoint::ownerOrg).orElse(null),
                point.map(PickupPoints.PickupPoint::active).orElse(false), fulfilment, first.sellerOrgId());
        if (refusal != null) {
            throw new OrdersRuleViolation(CheckoutCodes.INVALID_SELECTION, refusal + " ("
                    + (first.sellerName() == null ? first.sellerOrgId() : first.sellerName()) + ")");
        }
    }

    /** Package id prefix of a pre-order window's package (also the delivery selection key). */
    static final String PREORDER_PACKAGE = "preorder:";

    /** Late adds may add to a CLOSED window (not delivered yet); shoppers only to an OPEN one. */
    private static boolean orderable(CheckoutInput in, PreorderEligibility.Line e) {
        if (e.stage() == PreorderStage.OPEN) {
            return in.lateAdd() == null || e.windowId().equals(in.lateAdd().windowId());
        }
        return in.lateAdd() != null && e.stage() == PreorderStage.CLOSED
                && e.windowId().equals(in.lateAdd().windowId());
    }

    /**
     * Which lines are sold as a pre-order here, and through what. Precedence (S261): AfroTransact-held goods (Retail
     * and FBA stock) go on the next open delivery run staff scheduled for the address when one takes orders; every
     * other line is asked about at delivery-runs' windows. A line is never offered both. A shopper's checkout degrades
     * to "ships now" when delivery-runs is unavailable (logged); a late add needs the answer.
     */
    private Map<String, PreorderEligibility.Line> preorderLines(CheckoutInput in, ShipTo to,
                                                                List<CartClient.Item> items) {
        if (!preorderSettings.enabled() && in.lateAdd() == null) {
            return Map.of();
        }
        Map<String, PreorderEligibility.Line> out = new LinkedHashMap<>();
        List<CartClient.Item> rest = items;
        if (in.lateAdd() == null && preorderSettings.runsEnabled()) {
            Optional<DeliveryRunSlots.OpenRun> run = nextOpenRun(in, to);
            if (run.isPresent()) {
                rest = new ArrayList<>();
                for (CartClient.Item i : items) {
                    if (deliveredByRun(i)) {
                        out.put(i.variantAtin(), runLine(i.variantAtin(), run.get()));
                    } else {
                        rest.add(i);
                    }
                }
            }
        }
        if (rest.isEmpty()) {
            return out;
        }
        try {
            out.putAll(preorders.eligibility(to.country(), to.state(), to.city(),
                    rest.stream().map(CartClient.Item::variantAtin).distinct().toList(),
                    memberBenefits.earlyAccessHours(in.customerId())));
        } catch (UpstreamFailure f) {
            if (in.lateAdd() != null) {
                throw f;
            }
            LOG.warn("delivery-runs pre-order eligibility unavailable for order {} ({}); lines without a run ship now",
                    in.orderNumber(), f.code());
        }
        return out;
    }

    /** Runs deliver AfroTransact's own stock (ADR 0005 §2): Retail and FBA lines that can be bought now. */
    private boolean deliveredByRun(CartClient.Item i) {
        return !i.unavailable() && fulfilmentType(i).inventoryTracked();
    }

    /** The first open run covering the address that has room (the "next" run once an earlier one closed or filled). */
    private Optional<DeliveryRunSlots.OpenRun> nextOpenRun(CheckoutInput in, ShipTo to) {
        String zip = to.postalCode() == null ? "" : to.postalCode().trim();
        if (zip.length() > 5 && zip.charAt(5) == '-') {
            zip = zip.substring(0, 5);
        }
        if (!ZIP.matcher(zip).matches()) {
            return Optional.empty();
        }
        try {
            return runSlots.openRuns(zip, memberBenefits.earlyAccessHours(in.customerId())).stream()
                    .filter(r -> !r.full()).findFirst();
        } catch (UpstreamFailure f) {
            LOG.warn("delivery-runs open runs unavailable for order {} ({}); no run is offered", in.orderNumber(),
                    f.code());
            return Optional.empty();
        }
    }

    /** A run as an eligibility line: the run's own id, cutoff, date, fee and the rule behind it. */
    private static PreorderEligibility.Line runLine(String atin, DeliveryRunSlots.OpenRun run) {
        String name = run.town() == null || run.town().isBlank() ? "Delivery run" : run.town() + " delivery run";
        return new PreorderEligibility.Line(atin, true, run.runId(), null, name, PreorderStage.OPEN, run.deliversOn(),
                run.cutoffAt(), run.door(), run.pickup(), run.door() ? run.feeMinor() : 0,
                run.pickup() ? run.feeMinor() : 0, run.currency(), null, run.pickupPointId(),
                run.door() ? run.feeRule() : null, run.pickup() ? run.feeRule() : null, PreorderSource.RUN,
                run.minOrders(), run.ordersSoFar());
    }

    /**
     * One package for a pre-order window: door or pickup (delivery selection {@code preorder:<windowId>}, else the
     * cart's choice, else door when offered), the window's fee, delivered on the window's date.
     */
    private CheckoutPlan.Package preorderPackage(CheckoutInput in, PreorderEligibility.Line w,
                                                 CheckoutInput.Selection sel, List<CheckoutPlan.Line> lines) {
        if (sel != null && sel.quote() != null) {
            throw new OrdersRuleViolation(CheckoutCodes.INVALID_SELECTION,
                    "Pre-order delivery has its own fee; a delivery quote doesn't apply to it");
        }
        String chosen = sel != null && sel.option() != null && !sel.option().isBlank() ? sel.option()
                : in.preorderFulfilment().get(w.windowId());
        PreorderFulfilment fulfilment = chosen == null || chosen.isBlank() ? w.defaultFulfilment()
                : PreorderFulfilment.parse(chosen);
        if (!w.offers(fulfilment)) {
            throw new OrdersRuleViolation(CheckoutCodes.INVALID_SELECTION, (w.windowName() == null ? "This pre-order"
                    : w.windowName()) + " does not offer " + fulfilment.name().toLowerCase(Locale.ROOT));
        }
        long fee = w.feeMinor(fulfilment);
        if (fee > 0 && !w.currency().equalsIgnoreCase(in.currency())) {
            throw new OrdersRuleViolation(CheckoutCodes.CURRENCY_MISMATCH, "The pre-order delivery fee is in "
                    + w.currency() + ", the cart in " + in.currency());
        }
        String pickupPoint = fulfilment == PreorderFulfilment.PICKUP ? (w.pickupPointId() != null
                ? w.pickupPointId() : PREORDER_PACKAGE + w.windowId()) : null;
        DeliveryPreferences prefs = sel == null || sel.preferences() == null ? DeliveryPreferences.defaults()
                : sel.preferences();
        PreorderPackage preorder = PreorderPackage.placed(w.windowId(), w.windowCode(), w.windowName(),
                w.deliversOn(), w.closesAt(), fulfilment, w.source());
        return new CheckoutPlan.Package(PREORDER_PACKAGE + w.windowId(), lines.isEmpty() ? null
                : sellerOf(in, lines.getFirst()), w.windowName(), FulfilmentType.PREORDER, fulfilment.method(),
                "preorder_" + fulfilment.name().toLowerCase(Locale.ROOT), pickupPoint, prefs, 0, lines, null,
                preorder, fee, w.feeRule(fulfilment));
    }

    private static String sellerOf(CheckoutInput in, CheckoutPlan.Line line) {
        return in.items().stream().filter(i -> i.variantAtin().equals(line.variantAtin()))
                .map(CartClient.Item::sellerOrgId).findFirst().orElse(null);
    }

    private static CheckoutPlan.Line planLine(CartClient.Item i, int lineNo,
                                              Map<String, ProductFactsClient.Facts> facts,
                                              int lineDays) {
        Optional<ProductFactsClient.Facts> f = Optional.ofNullable(facts.get(i.variantAtin()));
        return new CheckoutPlan.Line(UUID.randomUUID().toString(), lineNo, i.variantAtin(), i.productAtin(),
                i.title(), i.imageUrl(), i.quantity(), i.priceMinor(), 0,
                f.map(ProductFactsClient.Facts::category).orElse(null),
                f.map(ProductFactsClient.Facts::perishable).orElse(false), null, lineDays,
                i.offerId(), 0, f.map(ProductFactsClient.Facts::productType).orElse(null), null, 0,
                i.sellerOrgId(), i.sellerName(), null, null,
                f.map(x -> x.behaviourFor(i.sellerOrgId())).orElse(Map.of()));
    }

    // ------------------------------------------------------------------ reserve + split

    /**
     * What inventory holds the line's stock under: the offer's {@code inventorySku} (FBA stock is received under the
     * seller's AT-FN code by default, Retail's under its own SKU), else the variant ATIN (catalog-only lines and
     * offers without an inventory SKU).
     */
    private String reservationSku(CheckoutPlan.Line l) {
        return offerInventory.inventorySku(l.offerId()).orElse(l.variantAtin());
    }

    @Override
    public OrderDraft reserve(CheckoutInput in, CheckoutPlan plan) {
        return guard(() -> draft(in, plan));
    }

    private OrderDraft draft(CheckoutInput in, CheckoutPlan plan) {
        List<InventoryClient.Item> tracked = new ArrayList<>();
        for (CheckoutPlan.Package p : plan.packages()) {
            if (p.fulfilmentType().inventoryTracked()) {
                p.lines().forEach(l -> tracked.add(new InventoryClient.Item(reservationSku(l), l.quantity(),
                        l.lineId())));
            } else if (p.preorder() != null) {
                // Pre-order and run lines of AfroTransact's own stock hold a real reservation, so cancelling gives
                // the units back; a seller's own goods in a window are not AfroTransact's to reserve.
                p.lines().stream().filter(l -> heldByAfroTransact(in, l)).forEach(l -> tracked.add(
                        new InventoryClient.Item(reservationSku(l), l.quantity(), l.lineId())));
            }
        }
        Map<String, String> nodeBySku = new LinkedHashMap<>();
        Map<String, String> nodeByLine = new LinkedHashMap<>();
        boolean reserved = false;
        if (!tracked.isEmpty()) {
            // One reservation line per order line, grouped by the line id: a shipment's lines can then be shipped
            // or released on their own (inventory /groups/commit and /groups/release).
            List<InventoryClient.Reserved> held = inventory.reserve(in.orderId(), tracked);
            held.forEach(r -> {
                nodeBySku.putIfAbsent(r.sku().toUpperCase(Locale.ROOT), r.nodeId());
                if (r.group() != null) {
                    nodeByLine.put(r.group(), r.nodeId());
                }
            });
            reserved = true;
        }
        LocalDate today = LocalDate.now(clock.withZone(ZoneId.of(settings.zone())));
        List<OrderDraft.DraftShipment> shipments = new ArrayList<>();
        int seq = 0;
        boolean quoteCharged = false;
        for (CheckoutPlan.Package p : plan.packages()) {
            if (p.preorder() != null) {
                for (OrderDraft.DraftShipment s : preorderShipments(in, p, seq)) {
                    shipments.add(s);
                    seq = s.seq();
                }
                continue;
            }
            Map<String, List<CheckoutPlan.Line>> byNode = new LinkedHashMap<>();
            for (CheckoutPlan.Line l : p.lines()) {
                String node = p.fulfilmentType().inventoryTracked() ? nodeByLine.getOrDefault(l.lineId(),
                        nodeBySku.getOrDefault(l.variantAtin().toUpperCase(Locale.ROOT), "")) : "";
                byNode.computeIfAbsent(node, k -> new ArrayList<>()).add(l);
            }
            for (Map.Entry<String, List<CheckoutPlan.Line>> group : byNode.entrySet()) {
                seq++;
                String id = UUID.randomUUID().toString();
                List<CheckoutPlan.Line> lines = group.getValue();
                long items = lines.stream().mapToLong(l -> Math.multiplyExact(l.unitPriceMinor(), (long) l.quantity()))
                        .sum();
                boolean perishable = lines.stream().anyMatch(CheckoutPlan.Line::perishable);
                boolean codeNeeded = handover.required(perishable, p.method(), p.preferences());
                String hash = null;
                String sealed = null;
                if (codeNeeded) {
                    String code = handover.newCode();
                    hash = handover.hash(id, code);
                    sealed = vault.seal(id, code);
                }
                int days = lines.stream().mapToInt(CheckoutPlan.Line::promiseDays).max().orElse(p.promiseDays());
                int slack = p.method() == DeliveryMethod.CARRIER ? 2 : 0;
                // An agreed delivery quote is the shipping of the order's first delivered shipment (once, whatever the
                // number of packages or fulfilment nodes), recorded on the shipment; later ones carry 0.
                FeeRuleSnapshot rule = p.quote() != null ? quoteRule(p, plan.currency(), quoteCharged)
                        : p.method() == DeliveryMethod.SELLER_SELF_SHIPS ? sellerChargeRule(p, plan.currency())
                        : carrierRule(p, items, plan.currency());
                long shippingMinor = p.quote() != null ? rule.amountMinor() : shippingOf(p, items, rule);
                quoteCharged |= p.quote() != null;
                shipments.add(new OrderDraft.DraftShipment(id, seq, p.sellerOrgId(), p.sellerName(),
                        p.fulfilmentType(), group.getKey().isEmpty() ? null : group.getKey(), p.method(),
                        p.serviceLevel(), p.pickupLocationId(), p.preferences(), perishable, codeNeeded, hash, sealed,
                        shippingMinor, BusinessDays.add(today, days),
                        BusinessDays.add(today, days + slack), lines, p.localDelivery(), null, rule));
            }
        }
        OrderOrigin origin = in.lateAdd() != null ? null : OrderOrigin.checkout(in.attribution());
        return checkoutTax.tax(new OrderDraft(in.orderId(), in.orderNumber(), in.customerId(), in.workflowId(),
                plan.currency(), in.shipTo(), reserved, withMembership(in, plan.currency(), shipments),
                Instant.now(clock), null, origin,
                plan.paymentMethodTypes(), in.savePaymentMethod(), in.useCredit()));
    }

    /**
     * The shipping fees the customer's membership waives (S323, ADR 0006): the fee rules above priced every shipment,
     * payments applies the tier's order minimum and per-order cap, and each waived fee is charged less and records the
     * tier and benefit on the shipment. Fees are keyed by the shipment's number in the order. Checkout never fails over
     * it: without an answer the customer pays the fees.
     */
    private List<OrderDraft.DraftShipment> withMembership(CheckoutInput in, String currency,
                                                          List<OrderDraft.DraftShipment> shipments) {
        // The seller's own shipping is the seller's revenue: no AfroTransact plan waives it.
        List<MemberBenefits.Fee> fees = shipments.stream().filter(s -> s.shippingMinor() > 0)
                .filter(s -> s.method() != DeliveryMethod.SELLER_SELF_SHIPS)
                .filter(s -> s.feeRule() == null || !QUOTE_SOURCE.equals(s.feeRule().source()))
                .map(s -> new MemberBenefits.Fee(Integer.toString(s.seq()), feeKind(s), s.shippingMinor())).toList();
        long items = shipments.stream().flatMap(s -> s.lines().stream()).mapToLong(CheckoutPlan.Line::itemsMinor).sum();
        Optional<MemberBenefits.Waivers> answer = memberBenefits.waivers(in.customerId(), items, currency, fees);
        if (answer.isEmpty()) {
            return shipments;
        }
        Map<String, MemberBenefits.Waiver> byShipment = new LinkedHashMap<>();
        answer.get().waivers().forEach(w -> byShipment.put(w.key(), w));
        List<OrderDraft.DraftShipment> out = new ArrayList<>();
        for (OrderDraft.DraftShipment s : shipments) {
            MemberBenefits.Waiver w = byShipment.get(Integer.toString(s.seq()));
            if (w == null) {
                out.add(s);
                continue;
            }
            long waived = Math.min(w.waivedMinor(), s.shippingMinor());
            out.add(s.waived(new MembershipWaiver(answer.get().tierCode(), answer.get().tierName(), w.benefit(),
                    waived), s.shippingMinor() - waived));
        }
        return out;
    }

    /** Which kind of delivery fee a shipment's shipping is: only delivery and standard shipping can be waived. */
    private static MemberBenefits.FeeKind feeKind(OrderDraft.DraftShipment s) {
        if (s.preorder() != null && s.feeRule() != null) {
            return switch (s.feeRule().method()) {
                case "PICKUP" -> MemberBenefits.FeeKind.PICKUP;
                case "CARRIER" -> MemberBenefits.FeeKind.CARRIER;
                default -> MemberBenefits.FeeKind.AFROTRANSACT_DELIVERY;
            };
        }
        if (s.localDelivery() != null) {
            return MemberBenefits.FeeKind.AFROTRANSACT_DELIVERY;
        }
        return switch (s.method()) {
            case PICKUP -> MemberBenefits.FeeKind.PICKUP;
            case AFROTRANSACT_DELIVERY, SELLER_SHIPS, SELLER_SELF_SHIPS -> MemberBenefits.FeeKind.AFROTRANSACT_DELIVERY;
            case CARRIER -> MemberBenefits.FeeKind.CARRIER;
        };
    }

    /**
     * A pre-order window's package becomes one shipment per seller (sellers hand their part over at the window's
     * batched pickup); the window's fee is spread over them by items (largest remainder), so cancelling every
     * shipment refunds the whole fee. Promised for the window's delivery date.
     */
    private List<OrderDraft.DraftShipment> preorderShipments(CheckoutInput in, CheckoutPlan.Package p, int seqBefore) {
        Map<String, List<CheckoutPlan.Line>> bySeller = new LinkedHashMap<>();
        Map<String, String> sellerNames = new HashMap<>();
        for (CheckoutPlan.Line l : p.lines()) {
            CartClient.Item item = in.items().stream().filter(i -> i.variantAtin().equals(l.variantAtin()))
                    .findFirst().orElseThrow();
            bySeller.computeIfAbsent(item.sellerOrgId(), k -> new ArrayList<>()).add(l);
            sellerNames.putIfAbsent(item.sellerOrgId(), item.sellerName());
        }
        List<List<CheckoutPlan.Line>> groups = new ArrayList<>(bySeller.values());
        long[] weights = groups.stream().mapToLong(g -> g.stream().mapToLong(CheckoutPlan.Line::itemsMinor).sum())
                .toArray();
        long[] fees = spread(p.preorderFeeMinor(), weights);
        List<OrderDraft.DraftShipment> out = new ArrayList<>();
        int seq = seqBefore;
        int g = 0;
        for (Map.Entry<String, List<CheckoutPlan.Line>> e : bySeller.entrySet()) {
            seq++;
            String id = UUID.randomUUID().toString();
            List<CheckoutPlan.Line> lines = e.getValue();
            boolean perishable = lines.stream().anyMatch(CheckoutPlan.Line::perishable);
            boolean codeNeeded = handover.required(perishable, p.method(), p.preferences());
            String hash = null;
            String sealed = null;
            if (codeNeeded) {
                String code = handover.newCode();
                hash = handover.hash(id, code);
                sealed = vault.seal(id, code);
            }
            LocalDate deliversOn = p.preorder().deliversOn();
            out.add(new OrderDraft.DraftShipment(id, seq, e.getKey(), sellerNames.get(e.getKey()),
                    FulfilmentType.PREORDER, null, p.method(), p.serviceLevel(), p.pickupLocationId(),
                    p.preferences(), perishable, codeNeeded, hash, sealed, fees[g++], deliversOn, deliversOn, lines,
                    null, p.preorder(), p.feeRule()));
        }
        return out;
    }

    /** Largest-remainder split of {@code total} by weights (all on the first part when every weight is 0). */
    static long[] spread(long total, long[] weights) {
        long[] out = new long[weights.length];
        if (total <= 0 || weights.length == 0) {
            return out;
        }
        long sum = 0;
        for (long w : weights) {
            sum += Math.max(0, w);
        }
        if (sum == 0) {
            out[0] = total;
            return out;
        }
        long given = 0;
        double[] remainders = new double[weights.length];
        for (int i = 0; i < weights.length; i++) {
            double exact = (double) total * Math.max(0, weights[i]) / sum;
            out[i] = (long) Math.floor(exact);
            remainders[i] = exact - out[i];
            given += out[i];
        }
        for (long left = total - given; left > 0; left--) {
            int best = 0;
            for (int i = 1; i < remainders.length; i++) {
                if (remainders[i] > remainders[best]) {
                    best = i;
                }
            }
            out[best]++;
            remainders[best] = -1;
        }
        return out;
    }

    // ------------------------------------------------------------------ coupons (offers-service)

    @Override
    public void validateCoupon(CheckoutInput in, CheckoutPlan plan) {
        guard(() -> {
            long shippingEstimate = 0;
            List<CouponsClient.Line> lines = new ArrayList<>();
            for (CheckoutPlan.Package p : plan.packages()) {
                long items = p.lines().stream().mapToLong(CheckoutPlan.Line::itemsMinor).sum();
                shippingEstimate += p.quote() != null ? p.quote().amountMinor()
                        : shippingOf(p, items, carrierRule(p, items, in.currency()));
                p.lines().stream().filter(l -> l.offerId() != null)
                        .forEach(l -> lines.add(new CouponsClient.Line(l.offerId(), l.quantity())));
            }
            CouponsClient.Quote quote = coupons.validate(new CouponsClient.Request(in.couponCode(), in.customerId(),
                    null, in.currency(), lines, shippingEstimate, firstOrder(in)));
            if (!quote.applicable()) {
                throw ApplicationFailure.newNonRetryableFailure(quote.message() != null ? quote.message()
                        : "Coupon " + in.couponCode() + " can't be used on this order",
                        CheckoutCodes.COUPON_NOT_APPLICABLE, quote.rejection() == null ? "" : quote.rejection());
            }
            return null;
        });
    }

    @Override
    public OrderDraft redeemCoupon(CheckoutInput in, OrderDraft draft) {
        return guard(() -> {
            CouponsClient.Redemption r;
            try {
                r = coupons.redeem(in.orderId(), couponRequest(in, draft));
            } catch (UpstreamFailure f) {
                if (f.status() == 422 || "offers.coupon-not-applicable".equals(f.code())) {
                    throw ApplicationFailure.newNonRetryableFailure(f.getMessage(),
                            CheckoutCodes.COUPON_NOT_APPLICABLE, f.code());
                }
                throw f;
            }
            // Discounts change the taxable amounts (and shipping discounts the taxable shipping): quote again.
            return checkoutTax.tax(applyCoupon(draft, in.couponCode(), r));
        });
    }

    @Override
    public void releaseCoupon(CheckoutInput in, OrderDraft draft, String redemptionId) {
        guard(() -> {
            String id = redemptionId;
            if (id == null) {
                try {
                    id = coupons.redeem(in.orderId(), couponRequest(in, draft)).id();
                } catch (UpstreamFailure f) {
                    if (f.retryable()) {
                        throw f;
                    }
                    LOG.debug("No coupon redemption to release for order {} ({})", in.orderId(), f.code());
                    return null;
                }
            }
            try {
                coupons.release(id);
            } catch (UpstreamFailure f) {
                if (f.status() != 404) {
                    throw f;
                }
            }
            orderCoupons.markReleased(in.orderId(), Instant.now(clock));
            return null;
        });
    }

    private CouponsClient.Request couponRequest(CheckoutInput in, OrderDraft draft) {
        List<CouponsClient.Line> lines = draft.shipments().stream().flatMap(s -> s.lines().stream())
                .filter(l -> l.offerId() != null).map(l -> new CouponsClient.Line(l.offerId(), l.quantity()))
                .toList();
        return new CouponsClient.Request(in.couponCode(), in.customerId(), in.orderId(), draft.currency(), lines,
                draft.shippingMinor(), firstOrder(in));
    }

    /** True when the shopper has no earlier placed order (FIRST_ORDER coupons). */
    private boolean firstOrder(CheckoutInput in) {
        return orderRepository.byCustomer(in.customerId(), 0, 5).items().stream()
                .noneMatch(o -> !o.id().equals(in.orderId()) && o.placedAt() != null);
    }

    /** Line discounts by offer id; the shipping discount comes off the shipments' shipping in order. */
    static OrderDraft applyCoupon(OrderDraft draft, String code, CouponsClient.Redemption r) {
        Map<String, Long> byOffer = new LinkedHashMap<>();
        r.lines().forEach(l -> byOffer.merge(l.lineRef(), l.discountMinor(), Long::sum));
        long shippingLeft = r.shippingDiscountMinor();
        List<OrderDraft.DraftShipment> out = new ArrayList<>();
        for (OrderDraft.DraftShipment s : draft.shipments()) {
            List<CheckoutPlan.Line> lines = new ArrayList<>();
            for (CheckoutPlan.Line l : s.lines()) {
                Long d = l.offerId() == null ? null : byOffer.remove(l.offerId());
                lines.add(d == null ? l : l.withDiscount(d));
            }
            long off = Math.min(shippingLeft, s.shippingMinor());
            shippingLeft -= off;
            out.add(s.with(lines, s.shippingMinor() - off));
        }
        return draft.withCoupon(out, new OrderDraft.CouponRef(code, r.id(), r.discountMinor(),
                r.shippingDiscountMinor() - shippingLeft, r.funding(), r.fundedByOrg()));
    }

    // ------------------------------------------------------------------ payment + persistence

    @Override
    public String reserveRunSlot(CheckoutInput in, OrderDraft draft) {
        OrderDraft.DraftShipment onRun = draft.shipments().stream()
                .filter(s -> s.preorder() != null && s.preorder().run()).findFirst().orElse(null);
        if (onRun == null) {
            return null;
        }
        String runId = onRun.preorder().runId();
        DeliveryRunSlots.RunCharge charge = runCharge(onRun);
        return guard(() -> {
            try {
                runSlots.reserve(runId, in.orderId(), in.customerId(),
                        memberBenefits.earlyAccessHours(in.customerId()), charge);
            } catch (DeliveryRunSlots.RunUnavailable e) {
                throw new OrdersRuleViolation(e.code(), e.getMessage() + ". Your cart shows the next run, if there is "
                        + "one.");
            }
            return runId;
        });
    }

    /** What the shipment on the run is charged: its delivery fee and everything the customer pays for it (S265). */
    private static DeliveryRunSlots.RunCharge runCharge(OrderDraft.DraftShipment s) {
        long goods = s.lines().stream().mapToLong(l -> l.unitPriceMinor() * l.quantity() - l.discountMinor()
                + l.taxMinor() + l.shippingTaxMinor()).sum();
        String kind = s.preorder().fulfilment() == PreorderFulfilment.PICKUP ? "PICKUP" : "DOOR";
        return new DeliveryRunSlots.RunCharge(s.shippingMinor(), goods + s.shippingMinor(), kind);
    }

    @Override
    public void releaseRunSlot(String orderId, String runId) {
        guard(() -> {
            runSlots.release(runId, orderId);
            return null;
        });
    }

    @Override
    public PaymentRef createPayment(OrderDraft draft) {
        return guard(() -> {
            Order order = OrderDrafts.toOrder(draft, null);
            PaymentsClient.Intent intent = payments.createIntent(new PaymentsClient.NewIntent(order.id(),
                    order.totals().grandTotalMinor(), order.currency(), Instant.now(clock),
                    Map.of("order_number", order.number(), "customer_id", order.customerId()),
                    PaymentLines.of(order), order.customerId(), draft.paymentMethodTypes(), false,
                    draft.savePaymentMethod(), draft.useCredit(), waivedFees(order)));
            return new PaymentRef(intent.paymentId(), intent.clientSecret(), intent.status(), intent.creditMinor());
        });
    }

    /** The shipping fees the shopper's membership waived, for payments to record as the benefits used (S323). */
    private static List<PaymentsClient.WaivedFee> waivedFees(Order order) {
        return order.shipments().stream().filter(s -> s.membershipWaiver() != null)
                .map(s -> new PaymentsClient.WaivedFee(s.id(), s.membershipWaiver().benefit(),
                        s.membershipWaiver().waivedMinor(), s.membershipWaiver().tierCode())).toList();
    }

    @Override
    public void persistPending(OrderDraft draft, PaymentRef payment) {
        guard(() -> {
            placement.persistPending(OrderDrafts.toOrder(draft, payment.paymentId()), payment.clientSecret());
            OrderDraft.CouponRef c = draft.coupon();
            if (c != null) {
                orderCoupons.save(new OrderCouponRepository.OrderCoupon(draft.orderId(), c.code(), c.redemptionId(),
                        c.discountMinor(), c.shippingDiscountMinor(), c.funding(), c.fundedByOrg(), "REDEEMED",
                        Instant.now(clock), null));
            }
            return null;
        });
    }

    @Override
    public void place(String orderId, boolean reserved) {
        guard(() -> {
            if (reserved) {
                inventory.confirm(orderId);
            }
            placement.place(orderId);
            return null;
        });
    }

    @Override
    public void clearCart(String customerId, List<String> variantAtins) {
        guard(() -> {
            cart.clearOrdered(customerId, variantAtins);
            return null;
        });
    }

    @Override
    public void clearOrderedCart(String customerId, String orderId, Instant orderedAt,
                                 List<CartClient.OrderedLine> lines) {
        guard(() -> {
            cart.clearOrder(customerId, orderId, orderedAt, lines);
            return null;
        });
    }

    // ------------------------------------------------------------------ compensations

    @Override
    public void releaseReservation(String orderId, String reason) {
        guard(() -> {
            try {
                inventory.release(orderId, reason);
            } catch (UpstreamFailure f) {
                if (f.status() != 404) {
                    throw f;
                }
                LOG.debug("No reservation to release for order {}", orderId);
            }
            return null;
        });
    }

    @Override
    public void cancelPayment(String orderId, String paymentId, String reason) {
        guard(() -> {
            String id = paymentId != null ? paymentId
                    : payments.findByOrder(orderId).map(PaymentsClient.Intent::paymentId).orElse(null);
            if (id == null) {
                return null;
            }
            try {
                payments.cancel(id, reason);
            } catch (UpstreamFailure f) {
                if (f.status() != 404 && f.status() != 409) {
                    throw f;
                }
                LOG.info("Payment {} of order {} not cancellable ({}); leaving it", id, orderId, f.code());
            }
            return null;
        });
    }

    @Override
    public void abandon(String orderId, String code, String message) {
        guard(() -> {
            placement.abandon(orderId, code, message);
            return null;
        });
    }

    // ------------------------------------------------------------------ helpers

    /**
     * The quoted AfroTransact Delivery charge for a seller's store (S255), the pre-order window's fee (S272), else the
     * shipping policy's fee.
     */
    long shippingOf(CheckoutPlan.Package p, long itemsMinor, FeeRuleSnapshot rule) {
        if (p.preorder() != null) {
            return p.preorderFeeMinor();
        }
        if (p.localDelivery() != null) {
            return p.localDelivery().customerChargeMinor();
        }
        return rule != null ? rule.amountMinor() : shipping.fee(p.method(), p.serviceLevel(), itemsMinor);
    }

    /** The fee rule snapshot of a shipment charged by an agreed delivery quote ({@code source DELIVERY_QUOTE}). */
    private static FeeRuleSnapshot quoteRule(CheckoutPlan.Package p, String currency, boolean alreadyCharged) {
        CheckoutInput.QuoteRef q = p.quote();
        return new FeeRuleSnapshot(p.method().name(), q.quoteId(), 0, currency, alreadyCharged ? 0 : q.amountMinor(),
                QUOTE_SOURCE, q.reference(), null);
    }

    /**
     * The seller's own shipping (behind the staff switch, off by default): the shopper chose it, so the switch must be on and
     * the seller must have opted in with a charge, and the package must be one the seller packs (never a package AfroTransact
     * holds or collects). Anything else is refused in plain words (422), never guessed.
     */
    private void requireSelfShipping(CartClient.Item first, boolean sellerStore, String currency) {
        String seller = first.sellerName() == null ? first.sellerOrgId() : first.sellerName();
        if (!shipping.selfShippingEnabled()) {
            throw new OrdersRuleViolation(CheckoutCodes.SELF_SHIPPING_UNAVAILABLE, "Shipping by the seller is not "
                    + "available. Reload the page and choose pickup or delivery by AfroTransact.");
        }
        if (sellerStore || fulfilmentType(first) != FulfilmentType.SELLER_FULFILLED
                || selfShipping.offered(List.of(first.sellerOrgId()), currency).isEmpty()) {
            throw new OrdersRuleViolation(CheckoutCodes.SELF_SHIPPING_UNAVAILABLE, seller + " does not ship this "
                    + "package themselves. Choose another option, or remove the item");
        }
    }

    /** The seller's flat charge for this package, kept on the shipment (the same source the shopper was shown). */
    private FeeRuleSnapshot sellerChargeRule(CheckoutPlan.Package p, String currency) {
        SellerSelfShippingService.Setting s = selfShipping.offered(List.of(p.sellerOrgId()), currency).stream()
                .findFirst().orElseThrow(() -> new OrdersRuleViolation(CheckoutCodes.SELF_SHIPPING_UNAVAILABLE,
                        "The seller no longer ships this package themselves. Reload and choose again."));
        return new FeeRuleSnapshot(DeliveryMethod.SELLER_SELF_SHIPS.name(), p.sellerOrgId(), s.version(), currency,
                s.chargeMinor(), SELLER_CHARGE_SOURCE, null, null);
    }

    /**
     * The staff carrier rate (ADR 0005 §3) of a standard carrier shipment, which is what an address beyond
     * AfroTransact's coverage pays; the rule is kept on the shipment. Null for every other method, and when staff
     * configured no carrier rule or delivery-runs cannot answer. Only reached while the seller carrier switch is on.
     */
    private FeeRuleSnapshot carrierRule(CheckoutPlan.Package p, long itemsMinor, String currency) {
        if (p.preorder() != null || p.localDelivery() != null || p.method() != DeliveryMethod.CARRIER) {
            return null;
        }
        return deliveryFees.carrier(currency, null, itemsMinor).orElse(null);
    }

    /** The pre-order line is AfroTransact's own stock (Retail or FBA), which inventory-service can reserve. */
    private boolean heldByAfroTransact(CheckoutInput in, CheckoutPlan.Line l) {
        return in.items().stream().filter(i -> i.variantAtin().equals(l.variantAtin())).findFirst()
                .map(i -> fulfilmentType(i).inventoryTracked()).orElse(false);
    }

    private static boolean fromSellerStore(CartClient.Item i) {
        return LocalDeliveryQuotes.FULFILMENT.equalsIgnoreCase(i.fulfilment());
    }

    private static String offerKey(CartClient.Item i) {
        return i.offerId() == null ? "" : i.offerId();
    }

    private String packageId(CartClient.Item i) {
        return i.sellerOrgId() + ":" + (i.fulfilment() == null ? "SELLER" : i.fulfilment().toUpperCase(Locale.ROOT));
    }

    private FulfilmentType fulfilmentType(CartClient.Item i) {
        if (i.fulfilment() == null || "SELLER".equalsIgnoreCase(i.fulfilment()) || fromSellerStore(i)) {
            return FulfilmentType.SELLER_FULFILLED;
        }
        boolean platform = "PLATFORM".equalsIgnoreCase(i.sellerKind())
                || settings.retailOrgId().equals(i.sellerOrgId());
        return platform ? FulfilmentType.RETAIL_1P : FulfilmentType.FBA_AFROTRANSACT;
    }

    /**
     * The delivery method a package's selection names. A package with no selection is delivered by AfroTransact (only
     * when it truly is, see the caller), and the retired options (carrier, standard, express) are refused in plain
     * words so a stale page is told to reload instead of being charged something it did not show.
     */
    private DeliveryMethod method(CheckoutInput.Selection sel) {
        String option = sel == null || sel.option() == null || sel.option().isBlank() ? null
                : sel.option().trim().toLowerCase(Locale.ROOT);
        if (option == null) {
            return DeliveryMethod.AFROTRANSACT_DELIVERY;
        }
        return switch (option) {
            case "afrotransact_delivery", "delivery", "local" -> DeliveryMethod.AFROTRANSACT_DELIVERY;
            case "pickup" -> DeliveryMethod.PICKUP;
            // Seller carrier labels are retired with self-shipping: the staff switch no longer creates carrier shipments.
            // The seller's own shipping: only while the staff switch is on (the caller checks), always the seller's own flat charge.
            case "seller_ships" -> DeliveryMethod.SELLER_SELF_SHIPS;
            case "carrier", "standard", "ship", "express" -> throw optionsChanged();
            case "quote_required" -> throw new OrdersRuleViolation(CheckoutCodes.INVALID_SELECTION,
                    "This address is too far for standard delivery. Ask us for a quote, or choose another address.");
            default -> throw new OrdersRuleViolation(CheckoutCodes.INVALID_SELECTION,
                    "We don't recognise that delivery option. Reload the page and choose again.");
        };
    }

    private static OrdersRuleViolation optionsChanged() {
        return new OrdersRuleViolation(CheckoutCodes.INVALID_SELECTION, "The delivery options have changed. Reload "
                + "the page and choose Delivery by AfroTransact or pickup.");
    }

    /** Maps business refusals to non-retryable failures typed with the checkout code; outages stay retryable. */
    private static <T> T guard(Supplier<T> step) {
        try {
            return step.get();
        } catch (OrdersRuleViolation e) {
            throw ApplicationFailure.newNonRetryableFailure(e.getMessage(), e.code());
        } catch (OrdersStateConflict e) {
            throw ApplicationFailure.newNonRetryableFailure(e.getMessage(), e.code());
        } catch (UpstreamFailure f) {
            if ("inventory.insufficient-stock".equals(f.code())) {
                throw ApplicationFailure.newNonRetryableFailure("Not enough stock for some items",
                        CheckoutCodes.INSUFFICIENT_STOCK, String.join("\n", f.details()));
            }
            if ("inventory.reservation-expired".equals(f.code())) {
                throw ApplicationFailure.newNonRetryableFailure(f.getMessage(), CheckoutCodes.RESERVATION_EXPIRED);
            }
            if (f.retryable()) {
                throw ApplicationFailure.newFailure(f.service() + " unavailable: " + f.getMessage(),
                        CheckoutCodes.UPSTREAM_UNAVAILABLE);
            }
            throw ApplicationFailure.newNonRetryableFailure(f.service() + " refused the request (" + f.code() + "): "
                    + f.getMessage(), CheckoutCodes.UPSTREAM_REJECTED);
        }
    }
}
