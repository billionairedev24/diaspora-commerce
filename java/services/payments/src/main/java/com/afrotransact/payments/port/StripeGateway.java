package com.afrotransact.payments.port;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import com.afrotransact.payments.domain.Money;

/**
 * Outbound port to Stripe (PaymentIntents with manual capture, Connect transfers and payouts, balance
 * transactions). Every mutating call takes an idempotency key that callers derive from business ids
 * ({@code <orderId>:capture:<shipmentId>} …) so retries never move money twice. There is deliberately no hosted
 * payment page (Checkout Session / Payment Link): customers always pay on AfroTransact's own pages with Stripe
 * Elements, confirming the order's PaymentIntent (docs/engineering/payments-idempotency.md).
 */
public interface StripeGateway {

    /**
     * PaymentIntent with capture_method=manual and automatic (or the given) payment methods. Multicapture
     * ({@code request_multicapture=if_available}) is requested only when the adapter is configured for it, i.e. Stripe
     * enabled flexible payments for the account; an account that is not eligible answers "This account is not eligible
     * for the requested card features", and the adapter then creates a single-capture intent instead. The snapshot's
     * {@link IntentSnapshot#multicapture()} says which one was created.
     */
    IntentSnapshot createIntent(CreateIntent request, String idempotencyKey);

    /** Reads the current status (confirmation / 3-D Secure / authorisation). */
    IntentSnapshot retrieveIntent(String intentId);

    /** The {@code capture_before} of the intent's card charge; empty when it has none. */
    default Optional<Instant> captureBefore(String intentId) {
        return Optional.empty();
    }

    /**
     * The PaymentIntent's metadata (to recognise a seller plan fee, {@code purpose=plan_fee}, from a charge or dispute
     * that does not carry it). Empty when unknown.
     */
    default Map<String, String> intentMetadata(String intentId) {
        return Map.of();
    }

    /**
     * Captures {@code amount} (amount_to_capture). {@code finalCapture=false} keeps the rest capturable (multicapture
     * intents only); {@code null} sends no final_capture at all, as single-capture intents need: Stripe releases the
     * uncaptured rest.
     */
    IntentSnapshot capture(String intentId, Money amount, Boolean finalCapture, Map<String, String> metadata,
                           String idempotencyKey);

    IntentSnapshot cancel(String intentId, String idempotencyKey);

    /**
     * Releases what is still authorised but uncaptured after one or more partial captures. Stripe models this as
     * cancelling a {@code requires_capture} PaymentIntent that already has captures (multicapture): the remainder
     * is released and the intent ends {@code succeeded} for the captured amount. (The alternative, a final capture,
     * needs a positive amount to capture.)
     */
    IntentSnapshot releaseUncaptured(String intentId, String idempotencyKey);

    /**
     * Creates and confirms a manual-capture PaymentIntent off-session on a saved payment method of the customer.
     * Never throws for card errors that leave an intent behind (e.g. {@code authentication_required},
     * {@code card_declined}): they come back as the attempt's error with the intent's state.
     */
    OffSessionAttempt createOffSessionIntent(OffSessionIntent request, String idempotencyKey);

    /**
     * Account debit: moves {@code amount} from a connected account's Stripe balance to the platform balance
     * (a Charge whose source is the connected account, {@code acct_…}). Used for fees a provider owes that are not
     * tied to one transfer.
     */
    AccountDebitSnapshot debitConnectedAccount(String connectedAccount, Money amount, String description,
                                               Map<String, String> metadata, String idempotencyKey);

    /** Partial refund of a PaymentIntent; transfer reversals are done separately by AfroTransact. */
    RefundSnapshot refund(String intentId, Money amount, Map<String, String> metadata, String idempotencyKey);

    /** Balance transactions created by a charge (fee and net of each capture). */
    List<BalanceTxn> chargeBalanceTransactions(String chargeId);

    /** Connect transfer to a connected account with {@code transfer_group} = order id. */
    TransferSnapshot createTransfer(Money amount, String destinationAccount, String transferGroup,
                                    Map<String, String> metadata, String idempotencyKey);

    ReversalSnapshot reverseTransfer(String transferId, Money amount, Map<String, String> metadata,
                                     String idempotencyKey);

    /** Payout from a connected account's balance (accounts use the manual payout schedule). */
    PayoutSnapshot createPayout(String connectedAccount, Money amount, Map<String, String> metadata,
                                String idempotencyKey);

    /**
     * The payout already made for a payout request, if any, found by its metadata. Asked before every send: Stripe
     * forgets idempotency keys after a day, so the key alone does not stop a later retry paying twice.
     */
    Optional<PayoutSnapshot> findPayout(String connectedAccount, String payoutRequestId, Instant since);

    /** Whether Stripe lets the account be paid out, and which bank account or card it pays. */
    PayoutDestination payoutDestination(String connectedAccount);

    /** Platform balance transactions created in [from, to) (all pages). */
    List<BalanceTxn> balanceTransactions(Instant from, Instant to);

    /**
     * Reads one Stripe object by its id (po_, tr_, pi_, ch_, re_, txn_, dp_, acct_) for Finance's lookups.
     * {@code connectedAccount} is where a payout ({@code po_}) lives; null means the platform account. Empty when
     * Stripe has no such object or the id is of a kind this does not read.
     */
    Optional<ObjectSnapshot> lookup(String ref, String connectedAccount);

    /** Available and pending balance of a connected account. */
    ConnectedBalanceSnapshot connectedBalance(String connectedAccount);

    /** Creates the Stripe Customer of an AfroTransact customer (idempotent per customer). Returns cus_…. */
    String createCustomer(String afroCustomerId, String idempotencyKey);

    /** SetupIntent to save a method for future (off-session) payments; bank accounts verify via Financial
     *  Connections, else microdeposits. */
    SetupIntentSnapshot createSetupIntent(String stripeCustomerId, List<String> paymentMethodTypes,
                                          String idempotencyKey);

    PaymentMethodSnapshot retrievePaymentMethod(String paymentMethodId);

    /**
     * The payment methods attached to a Stripe Customer now (every page) and its
     * {@code invoice_settings.default_payment_method}. The shopper's saved methods are read from here, so a method
     * saved at checkout ({@code setup_future_usage}) or on Your Payments shows at once, whether or not the
     * {@code payment_method.attached} / {@code setup_intent.succeeded} webhooks were delivered.
     */
    CustomerWalletSnapshot customerWallet(String stripeCustomerId);

    void detachPaymentMethod(String paymentMethodId, String idempotencyKey);

    /** Sets {@code invoice_settings.default_payment_method} of the customer. */
    void setDefaultPaymentMethod(String stripeCustomerId, String paymentMethodId, String idempotencyKey);

    /**
     * Ephemeral key of a Stripe Customer for the mobile PaymentSheet (S241).
     *
     * @param stripeVersion the Stripe API version the mobile SDK asked for
     */
    EphemeralKeySnapshot createEphemeralKey(String stripeCustomerId, String stripeVersion, String idempotencyKey);

    /** An ephemeral key: the secret is handed to the shopper's app only. */
    record EphemeralKeySnapshot(String id, String secret, Instant expiresAt) {
    }

    /** A SetupIntent. */
    record SetupIntentSnapshot(String id, String clientSecret, String status) {
    }

    /**
     * Display data of a payment method (never the full number).
     *
     * @param wallet the wallet a card came from ({@code card.wallet.type}: apple_pay, google_pay, link, samsung_pay
     *               …), null for a card typed in
     */
    record PaymentMethodSnapshot(String id, String type, String customer, String brand, String last4,
                                 Integer expMonth, Integer expYear, String bankName, String accountType,
                                 String wallet) {
    }

    /**
     * A Stripe Customer's payment methods.
     *
     * @param authoritative true when {@code methods} is everything the customer has (Stripe): a saved method missing
     *                      from it was detached. False for the local stand-in, which keeps methods in memory only:
     *                      what it lists is added, nothing is removed
     */
    record CustomerWalletSnapshot(String defaultPaymentMethodId, List<PaymentMethodSnapshot> methods,
                                  boolean authoritative) {

        public CustomerWalletSnapshot {
            methods = methods == null ? List.of() : List.copyOf(methods);
        }
    }

    /**
     * PaymentIntent creation parameters.
     *
     * @param saveForOffSession {@code setup_future_usage=off_session}: the confirmed method is attached to the
     *                          customer for later off-session charges (needs a customer)
     */
    record CreateIntent(Money amount, String customerId, List<String> paymentMethodTypes, String description,
                        Map<String, String> metadata, String transferGroup, boolean saveForOffSession) {

        public CreateIntent {
            paymentMethodTypes = paymentMethodTypes == null ? List.of() : List.copyOf(paymentMethodTypes);
            metadata = Map.copyOf(metadata);
        }
    }

    /**
     * What AfroTransact needs from a PaymentIntent.
     *
     * @param multicapture the intent was created with multicapture requested (several partial captures possible);
     *                     false for a single-capture intent, whose first capture releases the uncaptured rest
     */
    record IntentSnapshot(String id, String status, String clientSecret, long amount, long amountCapturable,
                          long amountReceived, String latestChargeId, String failureMessage, String nextActionType,
                          boolean multicapture) {
    }

    /** Off-session PaymentIntent parameters (confirm=true, off_session=true, capture_method=manual). */
    record OffSessionIntent(Money amount, String customerId, String paymentMethodId, String description,
                            Map<String, String> metadata, String transferGroup) {

        public OffSessionIntent {
            metadata = Map.copyOf(metadata);
        }
    }

    /**
     * Result of an off-session confirmation.
     *
     * @param errorCode   Stripe error code when the confirmation failed, e.g. {@code authentication_required}
     * @param declineCode card decline code, if any
     */
    record OffSessionAttempt(IntentSnapshot intent, String errorCode, String declineCode, String errorMessage) {

        public static final String AUTHENTICATION_REQUIRED = "authentication_required";

        public boolean authenticationRequired() {
            return AUTHENTICATION_REQUIRED.equals(errorCode) || AUTHENTICATION_REQUIRED.equals(declineCode)
                    || intent != null && "requires_action".equals(intent.status());
        }
    }

    /** A Stripe account debit (py_…). */
    record AccountDebitSnapshot(String id, long amount, String status) {
    }

    record RefundSnapshot(String id, String status, long amount) {
    }

    record TransferSnapshot(String id, long amount, String destination) {
    }

    record ReversalSnapshot(String id, String transferId, long amount) {
    }

    /**
     * One Stripe object as Finance reads it: {@code kind} is a label ("Payout", "Transfer"), {@code links} the ids it
     * relates to and other facts worth showing (arrival date, destination, charge, balance transaction).
     */
    record ObjectSnapshot(String id, String kind, String status, long amountMinor, String currency, Instant created,
                          String description, String failure, Map<String, String> links) {
    }

    record ConnectedBalanceSnapshot(String account, String currency, long availableMinor, long pendingMinor) {
    }

    /** {@code destinationId} is null when Stripe does not show it. */
    record PayoutDestination(boolean payoutsEnabled, String destinationId) {
    }

    record PayoutSnapshot(String id, String status, long amount) {
    }

    /**
     * One Stripe balance transaction.
     *
     * @param source charge / refund / transfer / transfer reversal / dispute id
     * @param net    amount − fee, signed (credit to the balance positive)
     */
    record BalanceTxn(String id, String type, String source, long amount, long fee, long net, String currency,
                      Instant created) {
    }
}
