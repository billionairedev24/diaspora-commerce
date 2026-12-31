package com.afrotransact.payments.application;

import com.afrotransact.payments.domain.Money;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.afrotransact.payments.domain.PayoutAutomation;
import com.afrotransact.payments.domain.PayoutDecision;
import com.afrotransact.payments.domain.PayoutRequest;
import com.afrotransact.payments.domain.PayoutStatus;
import com.afrotransact.payments.port.ConnectedAccountRepository;
import com.afrotransact.payments.port.PayoutAutomationRepository;
import com.afrotransact.payments.port.PayoutRepository;
import com.afrotransact.platform.events.DomainEventPublisher;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * A run looks at every seller and either pays, hands the payout to Finance, or records why not. Each seller is its own
 * transaction, decided on a balance read inside it, so two instances cannot pay the same money. The request is saved
 * before Stripe is called.
 */
@Service
class PayoutRunServiceImpl implements PayoutRunService {

    static final String SYSTEM = "system:auto-payout";
    private static final Logger LOG = LoggerFactory.getLogger(PayoutRunServiceImpl.class);
    private static final Duration STUCK = Duration.ofMinutes(10);
    private static final Duration SEND_GRACE = Duration.ofMinutes(2);

    private final PayoutAutomationRepository automation;
    private final PayoutRepository payouts;
    private final ConnectedAccountRepository accounts;
    private final PayoutLedger ledger;
    private final PayoutAssessment assessment;
    private final MoneyTransactions tx;
    private final DomainEventPublisher events;
    private final PaymentsSettings settings;
    private final Clock clock;

    PayoutRunServiceImpl(PayoutAutomationRepository automation, PayoutRepository payouts,
                         ConnectedAccountRepository accounts, PayoutLedger ledger, PayoutAssessment assessment,
                         MoneyTransactions tx, DomainEventPublisher events, PaymentsSettings settings, Clock clock) {
        this.automation = automation;
        this.payouts = payouts;
        this.accounts = accounts;
        this.ledger = ledger;
        this.assessment = assessment;
        this.tx = tx;
        this.events = events;
        this.settings = settings;
        this.clock = clock;
    }

    @Override
    public int runDue() {
        // Claiming the slot under the row lock is what stops a second instance running it too. A slot missed while the
        // server was down runs once when it comes back.
        Optional<PayoutAutomationRepository.Run> claimed = tx.requiresNew(() -> {
            PayoutAutomation s = automation.lock();
            Instant now = Instant.now(clock);
            if (!s.runs() || PayoutSchedule.next(s.cron(), s.zone(), s.lastRunAt()).isAfter(now)) {
                return Optional.empty();
            }
            automation.markRun(now);
            var run = new PayoutAutomationRepository.Run(UUID.randomUUID(), now, null, !s.pays());
            automation.startRun(run.id(), now, run.reportOnly());
            return Optional.of(run);
        });
        return claimed.map(this::work).orElse(0);
    }

    @Override
    public int recover() {
        int sent = 0;
        for (var run : tx.requiresNew(() -> automation.unfinished(Instant.now(clock).minus(STUCK)))) {
            sent += work(run);
        }
        for (UUID id : tx.requiresNew(() -> automation.unsent(Instant.now(clock).minus(SEND_GRACE)))) {
            sent += send(id) ? 1 : 0;
        }
        return sent;
    }

    @Override
    public int refreshInTransit() {
        int closed = 0;
        for (PayoutRequest r : tx.requiresNew(() -> payouts.list(Optional.of(PayoutStatus.IN_TRANSIT),
                Optional.empty(), 500))) {
            try {
                PayoutRequest after = tx.serializable(() -> ledger.refresh(payouts.lock(r.id()).orElseThrow()));
                closed += after.status() == PayoutStatus.IN_TRANSIT ? 0 : 1;
            } catch (RuntimeException e) {
                LOG.warn("Could not check payout {} with Stripe", r.id(), e);
            }
        }
        return closed;
    }

    private int work(PayoutAutomationRepository.Run run) {
        List<String> done = tx.requiresNew(() -> automation.items(run.id()).stream()
                .map(PayoutAutomationRepository.Item::orgId).toList());
        int sent = 0;
        for (String org : tx.requiresNew(automation::sellers)) {
            if (done.contains(org)) {
                continue;
            }
            try {
                sent += seller(run, org);
            } catch (RuntimeException e) {
                LOG.error("Automatic payout for {} failed", org, e);
                tx.requiresNew(() -> {
                    automation.item(run.id(), org, new PayoutDecision(PayoutDecision.Outcome.FAILED, "error", 0), null);
                    return null;
                });
            }
        }
        tx.requiresNew(() -> {
            automation.finishRun(run.id(), Instant.now(clock));
            return null;
        });
        return sent;
    }

    private int seller(PayoutAutomationRepository.Run run, String org) {
        // Stripe is asked before the money transaction, never while it holds its view of the ledger.
        PayoutAssessment.AtStripe atStripe = assessment.askStripe(org);
        UUID requestId = tx.serializable(() -> {
            PayoutAutomation s = automation.get();
            PayoutDecision d = assessment.decide(org, s, atStripe, true);
            // The mode may have been switched to "on request" since the run began.
            boolean reportOnly = run.reportOnly() || !s.pays();
            UUID id = null;
            if (!reportOnly && (d.outcome() == PayoutDecision.Outcome.PAY
                    || d.outcome() == PayoutDecision.Outcome.REVIEW)) {
                id = request(org, d);
            }
            if (!"below_minimum".equals(d.reason()) || d.amountMinor() > 0) {
                automation.item(run.id(), org, d, id);
            }
            return d.outcome() == PayoutDecision.Outcome.PAY ? id : null;
        });
        return requestId != null && send(requestId) ? 1 : 0;
    }

    private UUID request(String org, PayoutDecision d) {
        Instant now = Instant.now(clock);
        PayoutRequest r = PayoutRequest.request(UUID.randomUUID(), org,
                Money.of(d.amountMinor(), settings.currency()), SYSTEM, now,
                LocalDate.ofInstant(now, settings.payoutZone()));
        payouts.insert(r);
        automation.markAuto(r.id(), d.outcome() == PayoutDecision.Outcome.REVIEW ? d.reason() : null,
                accounts.find(org).orElseThrow(), now);
        events.publish(PaymentsEvents.PAYOUT_REQUESTED, PaymentsEvents.AGGREGATE_PAYOUT, r.orgId(),
                PaymentsEventPayloads.PayoutPayload.of(r));
        return r.id();
    }

    private boolean send(UUID id) {
        try {
            return tx.serializable(() -> {
                PayoutRequest r = payouts.lock(id).orElseThrow();
                if (r.status() != PayoutStatus.REQUESTED) {
                    return false;
                }
                // Switched to "on request" since it was made: a person decides instead.
                if (!automation.get().pays()) {
                    automation.needsReview(id, "switched_to_on_request");
                    return false;
                }
                // A payout already made would be on the old account, where the look-up before sending cannot see it.
                if (!accounts.find(r.orgId()).equals(automation.accountOf(id))) {
                    automation.needsReview(id, "stripe_account_changed");
                    return false;
                }
                ledger.send(r, SYSTEM);
                return true;
            });
        } catch (RuntimeException e) {
            // Left for Finance. Approving it looks for a payout already made before it creates one.
            LOG.error("Could not send automatic payout {}; it now waits for Finance", id, e);
            tx.requiresNew(() -> {
                automation.needsReview(id, "send_failed");
                return null;
            });
            return false;
        }
    }
}
