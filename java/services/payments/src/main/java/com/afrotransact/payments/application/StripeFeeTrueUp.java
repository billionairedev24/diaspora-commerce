package com.afrotransact.payments.application;

import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import com.afrotransact.payments.domain.Capture;
import com.afrotransact.payments.domain.Chart;
import com.afrotransact.payments.domain.Journal;
import com.afrotransact.payments.domain.JournalLine;
import com.afrotransact.payments.domain.JournalType;
import com.afrotransact.payments.domain.Money;
import com.afrotransact.payments.domain.Postings;
import com.afrotransact.payments.port.LedgerRepository;
import com.afrotransact.payments.port.PaymentRepository;
import com.afrotransact.payments.port.StripeGateway;
import com.afrotransact.payments.port.StripeGateway.BalanceTxn;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Brings the Stripe fee booked for each captured charge to the fee Stripe really took. A capture books Stripe's fee
 * when it can read it, else the fee schedule's estimate (which is zero when no card fee is configured), so the ledger
 * can be short of what Stripe took. Each day's reconciliation reads Stripe's balance transactions for the day and, per
 * charge, posts the difference as a FEE_TRUEUP journal (Dr 5000 / Cr 1000). Posting is exactly once per charge and
 * fee total; a later run that finds the books right posts nothing.
 */
@Component
class StripeFeeTrueUp {

    private static final Logger LOG = LoggerFactory.getLogger(StripeFeeTrueUp.class);
    private static final String BY = "system:fee-trueup";

    private final StripeGateway stripe;
    private final PaymentRepository payments;
    private final LedgerRepository ledger;
    private final LedgerPoster poster;
    private final MoneyTransactions tx;
    private final Clock clock;

    StripeFeeTrueUp(StripeGateway stripe, PaymentRepository payments, LedgerRepository ledger, LedgerPoster poster,
                    MoneyTransactions tx, Clock clock) {
        this.stripe = stripe;
        this.payments = payments;
        this.ledger = ledger;
        this.poster = poster;
        this.tx = tx;
        this.clock = clock;
    }

    /** @return how many charges were corrected */
    int run(Instant from, Instant to, String currency) {
        Map<String, Long> actualByCharge = new LinkedHashMap<>();
        List<BalanceTxn> balance;
        try {
            balance = stripe.balanceTransactions(from, to);
        } catch (RuntimeException ex) {
            // The comparison itself reads Stripe too and reports the failure; the fees are tried again at the next run.
            LOG.warn("Stripe fees could not be read for the true-up: {}", ex.getMessage());
            return 0;
        }
        for (BalanceTxn t : balance) {
            String type = t.type().toLowerCase(Locale.ROOT);
            if (currency.equalsIgnoreCase(t.currency()) && t.source() != null && t.source().startsWith("ch_")
                    && ("charge".equals(type) || "payment".equals(type))) {
                actualByCharge.merge(t.source(), t.fee(), Long::sum);
            }
        }
        int corrected = 0;
        for (Map.Entry<String, Long> e : actualByCharge.entrySet()) {
            try {
                if (tx.serializable(() -> correct(e.getKey(), e.getValue(), currency))) {
                    corrected++;
                }
            } catch (RuntimeException ex) {
                LOG.warn("Stripe fee of charge {} could not be trued up: {}", e.getKey(), ex.getMessage());
            }
        }
        return corrected;
    }

    private boolean correct(String chargeId, long actual, String currency) {
        List<Capture> captures = payments.capturesOfCharge(chargeId);
        if (captures.isEmpty()) {
            return false;
        }
        long booked = captures.stream().mapToLong(c -> c.stripeFee().minor()).sum();
        for (Journal j : ledger.journalsByStripeRef(chargeId)) {
            if (j.type() == JournalType.FEE_TRUEUP) {
                booked += j.lines().stream().filter(l -> Chart.STRIPE_FEES.code().equals(l.account().chart().code()))
                        .mapToLong(JournalLine::signedMinor).sum();
            }
        }
        long difference = actual - booked;
        if (difference == 0) {
            return false;
        }
        Capture first = captures.get(0);
        Instant now = Instant.now(clock);
        // One journal per charge and Stripe fee total: a repeat of the same day finds it posted.
        String key = "fee-trueup:" + chargeId + ":" + actual;
        UUID id = Fingerprint.id("journal", "fee-trueup", chargeId + ":" + actual);
        String orderId = payments.findById(first.paymentId()).map(p -> p.orderId()).orElse(null);
        Journal journal = Postings.feeTrueUp(id, now, key, orderId, first.paymentId().toString(), chargeId,
                Money.of(difference, currency));
        return poster.post(journal, BY);
    }
}
