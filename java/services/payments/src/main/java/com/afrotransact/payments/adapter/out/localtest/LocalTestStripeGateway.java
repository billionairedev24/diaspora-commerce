package com.afrotransact.payments.adapter.out.localtest;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

import com.afrotransact.payments.domain.LocalTestPaymentsPolicy;
import com.afrotransact.payments.domain.Money;
import com.afrotransact.payments.port.StripeGateway;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * The local profile's stand-in for Stripe ({@link LocalTestPaymentsPolicy}), wired only when the policy allows it. It
 * keeps PaymentIntents in memory and behaves like Stripe in test mode with the card 4242 4242 4242 4242: an intent
 * waits for its payment method until the shopper confirms (the storefront's labelled test card form, or the seeder),
 * and the first status read after that finds it authorised ({@code requires_capture}). Captures, refunds, transfers
 * and payouts succeed at once. Ids start with {@code _localtest_} ({@code pi_localtest_…}) so they are never mistaken
 * for Stripe's. After a restart an unknown intent reads as authorised; payments keeps the amounts itself.
 *
 * <p>Saving at checkout works like Stripe's {@code setup_future_usage}: when an intent created to save the method
 * reads as authorised, the test Visa ending 4242 is attached to the shopper's customer and listed by
 * {@link #customerWallet}. The stand-in remembers methods only until it restarts, so its wallet is not authoritative:
 * payments adds what it lists and removes nothing.
 */
public class LocalTestStripeGateway implements StripeGateway {

    private static final Logger LOG = LoggerFactory.getLogger(LocalTestStripeGateway.class);
    private static final String REQUIRES_PAYMENT_METHOD = "requires_payment_method";
    private static final String REQUIRES_CAPTURE = "requires_capture";
    private static final String SUCCEEDED = "succeeded";
    private static final String CANCELED = "canceled";

    private final SecureRandom random = new SecureRandom();
    private final Map<String, Intent> intents = new ConcurrentHashMap<>();
    private final Map<String, String> byIdempotencyKey = new ConcurrentHashMap<>();
    /** Intents created to save the method (setup_future_usage) → the customer it is attached to once authorised. */
    private final Map<String, String> savingFor = new ConcurrentHashMap<>();
    /** Methods attached per customer, in attachment order. */
    private final Map<String, List<PaymentMethodSnapshot>> wallets = new ConcurrentHashMap<>();
    private final Map<String, String> defaults = new ConcurrentHashMap<>();

    public LocalTestStripeGateway() {
        LOG.warn("[local] Payments use the local test stand-in for Stripe: every payment is authorised like test card "
                + "4242 4242 4242 4242 and no money moves. Put STRIPE_SECRET_KEY in .local/secrets.env for Stripe test "
                + "mode.");
    }

    /** One in-memory PaymentIntent. */
    private record Intent(String id, long amount, String status, long captured) {

        Intent with(String nextStatus, long nextCaptured) {
            return new Intent(id, amount, nextStatus, nextCaptured);
        }

        IntentSnapshot snapshot() {
            long capturable = REQUIRES_CAPTURE.equals(status) ? Math.max(0, amount - captured) : 0;
            return new IntentSnapshot(id, status, id + "_secret_localtest", amount, capturable, captured,
                    captured > 0 ? "ch" + id.substring(2) : null, null, null, true);
        }
    }

    private String id(String prefix) {
        byte[] bytes = new byte[12];
        random.nextBytes(bytes);
        return prefix + "_localtest_" + HexFormat.of().formatHex(bytes);
    }

    private Intent create(long amount, String status, String idempotencyKey) {
        String key = idempotencyKey == null ? id("key") : idempotencyKey;
        String existing = byIdempotencyKey.computeIfAbsent(key, k -> {
            Intent intent = new Intent(id("pi"), amount, status, 0);
            intents.put(intent.id(), intent);
            return intent.id();
        });
        return intents.get(existing);
    }

    /** An intent this process created, or (after a restart) one that reads as authorised. */
    private Intent find(String intentId) {
        return intents.computeIfAbsent(intentId, id -> new Intent(id, 0, REQUIRES_CAPTURE, 0));
    }

    @Override
    public IntentSnapshot createIntent(CreateIntent request, String idempotencyKey) {
        Intent intent = create(request.amount().minor(), REQUIRES_PAYMENT_METHOD, idempotencyKey);
        if (request.saveForOffSession() && request.customerId() != null && !request.customerId().isBlank()) {
            savingFor.put(intent.id(), request.customerId());
        }
        return intent.snapshot();
    }

    /** The shopper confirmed with the test card: the first read after creation finds the intent authorised. */
    @Override
    public IntentSnapshot retrieveIntent(String intentId) {
        IntentSnapshot snapshot = intents.compute(intentId, (id, i) -> {
            if (i == null) {
                return new Intent(id, 0, REQUIRES_CAPTURE, 0);
            }
            return REQUIRES_PAYMENT_METHOD.equals(i.status()) ? i.with(REQUIRES_CAPTURE, 0) : i;
        }).snapshot();
        String customer = REQUIRES_CAPTURE.equals(snapshot.status()) ? savingFor.remove(intentId) : null;
        if (customer != null) {
            attach(customer);
        }
        return snapshot;
    }

    /** The test Visa ending 4242, attached to the customer (the first one becomes its default). */
    private void attach(String customer) {
        PaymentMethodSnapshot pm = new PaymentMethodSnapshot(id("pm"), "card", customer, "visa", "4242", 12, 2034,
                null, null, null);
        wallets.computeIfAbsent(customer, c -> new CopyOnWriteArrayList<>()).add(pm);
        defaults.putIfAbsent(customer, pm.id());
    }

    @Override
    public IntentSnapshot capture(String intentId, Money amount, Boolean finalCapture, Map<String, String> metadata,
                                  String idempotencyKey) {
        find(intentId);
        boolean last = finalCapture == null || finalCapture;
        return intents.computeIfPresent(intentId, (id, i) -> i.with(last ? SUCCEEDED : REQUIRES_CAPTURE,
                i.captured() + amount.minor())).snapshot();
    }

    @Override
    public IntentSnapshot cancel(String intentId, String idempotencyKey) {
        find(intentId);
        return intents.computeIfPresent(intentId, (id, i) -> i.with(CANCELED, i.captured())).snapshot();
    }

    @Override
    public IntentSnapshot releaseUncaptured(String intentId, String idempotencyKey) {
        find(intentId);
        return intents.computeIfPresent(intentId, (id, i) -> i.with(i.captured() > 0 ? SUCCEEDED : CANCELED,
                i.captured())).snapshot();
    }

    @Override
    public OffSessionAttempt createOffSessionIntent(OffSessionIntent request, String idempotencyKey) {
        return new OffSessionAttempt(create(request.amount().minor(), REQUIRES_CAPTURE, idempotencyKey).snapshot(),
                null, null, null);
    }

    @Override
    public AccountDebitSnapshot debitConnectedAccount(String connectedAccount, Money amount, String description,
                                                      Map<String, String> metadata, String idempotencyKey) {
        return new AccountDebitSnapshot(id("py"), amount.minor(), SUCCEEDED);
    }

    @Override
    public RefundSnapshot refund(String intentId, Money amount, Map<String, String> metadata, String idempotencyKey) {
        return new RefundSnapshot(id("re"), SUCCEEDED, amount.minor());
    }

    /** No balance transactions: payments books the fee schedule's estimate instead. */
    @Override
    public List<BalanceTxn> chargeBalanceTransactions(String chargeId) {
        return List.of();
    }

    @Override
    public TransferSnapshot createTransfer(Money amount, String destinationAccount, String transferGroup,
                                           Map<String, String> metadata, String idempotencyKey) {
        return new TransferSnapshot(id("tr"), amount.minor(), destinationAccount);
    }

    @Override
    public ReversalSnapshot reverseTransfer(String transferId, Money amount, Map<String, String> metadata,
                                            String idempotencyKey) {
        return new ReversalSnapshot(id("trr"), transferId, amount.minor());
    }

    @Override
    public PayoutSnapshot createPayout(String connectedAccount, Money amount, Map<String, String> metadata,
                                       String idempotencyKey) {
        return new PayoutSnapshot(id("po"), "pending", amount.minor());
    }

    @Override
    public Optional<PayoutSnapshot> findPayout(String connectedAccount, String payoutRequestId, Instant since) {
        return Optional.empty();
    }

    @Override
    public PayoutDestination payoutDestination(String connectedAccount) {
        return new PayoutDestination(true, "ba_localtest");
    }

    @Override
    public List<BalanceTxn> balanceTransactions(Instant from, Instant to) {
        return List.of();
    }

    @Override
    public Optional<ObjectSnapshot> lookup(String ref, String connectedAccount) {
        String prefix = ref.contains("_") ? ref.substring(0, ref.indexOf('_')) : ref;
        String kind = switch (prefix) {
            case "po" -> "Payout";
            case "tr" -> "Transfer";
            case "pi" -> "Payment intent";
            case "ch", "py" -> "Charge";
            case "re", "pyr" -> "Refund";
            case "txn" -> "Balance transaction";
            case "dp" -> "Dispute";
            case "acct" -> "Connected account";
            default -> null;
        };
        if (kind == null || !ref.contains("_localtest_")) {
            return Optional.empty();
        }
        return Optional.of(new ObjectSnapshot(ref, kind, "local test (not Stripe)", 0, "USD", null,
                "Local stand-in: nothing here exists at Stripe", null, Map.of()));
    }

    @Override
    public ConnectedBalanceSnapshot connectedBalance(String connectedAccount) {
        return new ConnectedBalanceSnapshot(connectedAccount, "USD", 0, 0);
    }

    @Override
    public String createCustomer(String afroCustomerId, String idempotencyKey) {
        return id("cus");
    }

    @Override
    public SetupIntentSnapshot createSetupIntent(String stripeCustomerId, List<String> paymentMethodTypes,
                                                 String idempotencyKey) {
        String id = id("seti");
        return new SetupIntentSnapshot(id, id + "_secret_localtest", REQUIRES_PAYMENT_METHOD);
    }

    /** Every saved method reads as the test Visa ending 4242. */
    @Override
    public PaymentMethodSnapshot retrievePaymentMethod(String paymentMethodId) {
        return wallets.values().stream().flatMap(List::stream).filter(pm -> pm.id().equals(paymentMethodId))
                .findFirst()
                .orElseGet(() -> new PaymentMethodSnapshot(paymentMethodId, "card", null, "visa", "4242", 12, 2034,
                        null, null, null));
    }

    @Override
    public CustomerWalletSnapshot customerWallet(String stripeCustomerId) {
        return new CustomerWalletSnapshot(defaults.get(stripeCustomerId),
                List.copyOf(wallets.getOrDefault(stripeCustomerId, List.of())), false);
    }

    @Override
    public void detachPaymentMethod(String paymentMethodId, String idempotencyKey) {
        wallets.values().forEach(w -> w.removeIf(pm -> pm.id().equals(paymentMethodId)));
        defaults.values().removeIf(paymentMethodId::equals);
    }

    @Override
    public void setDefaultPaymentMethod(String stripeCustomerId, String paymentMethodId, String idempotencyKey) {
        defaults.put(stripeCustomerId, paymentMethodId);
    }

    @Override
    public EphemeralKeySnapshot createEphemeralKey(String stripeCustomerId, String stripeVersion,
                                                   String idempotencyKey) {
        return new EphemeralKeySnapshot(id("ephkey"), id("ek_test"), Instant.now().plusSeconds(3600));
    }
}
