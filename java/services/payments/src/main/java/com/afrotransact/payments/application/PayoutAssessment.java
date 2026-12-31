package com.afrotransact.payments.application;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

import com.afrotransact.payments.domain.HeldOrder;
import com.afrotransact.payments.domain.PayoutAutomation;
import com.afrotransact.payments.domain.PayoutBalance;
import com.afrotransact.payments.domain.PayoutDecision;
import com.afrotransact.payments.domain.PayoutStatus;
import com.afrotransact.payments.port.ConnectedAccountRepository;
import com.afrotransact.payments.port.PayoutAutomationRepository;
import com.afrotransact.payments.port.PayoutRepository;
import com.afrotransact.payments.port.StripeGateway;
import org.springframework.stereotype.Component;

/** Reads everything a payout decision rests on. The same reading serves a run and its preview. */
@Component
class PayoutAssessment {

    private final PayoutAutomationRepository automation;
    private final PayoutRepository payouts;
    private final ConnectedAccountRepository accounts;
    private final PayoutLedger ledger;
    private final StripeGateway stripe;
    private final PaymentsSettings settings;
    private final Clock clock;

    PayoutAssessment(PayoutAutomationRepository automation, PayoutRepository payouts,
                     ConnectedAccountRepository accounts, PayoutLedger ledger, StripeGateway stripe,
                     PaymentsSettings settings, Clock clock) {
        this.automation = automation;
        this.payouts = payouts;
        this.accounts = accounts;
        this.ledger = ledger;
        this.stripe = stripe;
        this.settings = settings;
        this.clock = clock;
    }

    record AtStripe(boolean payoutsEnabled, String destination, long availableMinor) {
    }

    AtStripe askStripe(String orgId) {
        return accounts.find(orgId).map(account -> {
            StripeGateway.PayoutDestination d = stripe.payoutDestination(account);
            long available = d.payoutsEnabled() ? stripe.connectedBalance(account).availableMinor() : 0;
            return new AtStripe(d.payoutsEnabled(), d.destinationId(), available);
        }).orElse(new AtStripe(false, null, 0));
    }

    /** {@code remember}: note a changed bank account, so the wait after the change starts now. */
    PayoutDecision decide(String orgId, PayoutAutomation s, AtStripe atStripe, boolean remember) {
        Instant now = Instant.now(clock);
        PayoutBalance balance = ledger.compute(orgId, settings.currency());
        Map<PayoutStatus, Long> totals = payouts.totals(orgId, settings.currency());
        var choice = automation.choice(orgId);
        boolean bankChanged = false;
        if (atStripe.destination() != null) {
            var seen = automation.destination(orgId);
            boolean differs = seen.isPresent() && !Objects.equals(seen.get().id(), atStripe.destination());
            Instant changedAt = differs ? now : seen.map(PayoutAutomationRepository.Destination::changedAt).orElse(null);
            if (remember && (seen.isEmpty() || differs)) {
                automation.saveDestination(orgId,
                        new PayoutAutomationRepository.Destination(atStripe.destination(), changedAt));
            }
            bankChanged = changedAt != null && changedAt.isAfter(now.minus(Duration.ofDays(s.bankChangeDays())));
        }
        boolean newSeller = automation.firstTransferAt(orgId)
                .map(first -> first.isAfter(now.minus(Duration.ofDays(s.newSellerDays())))).orElse(true);
        return PayoutDecision.of(new PayoutDecision.Facts(balance.available().minor(), atStripe.availableMinor(),
                settings.retailOrgId().equals(orgId), choice.blocked(), "ON_REQUEST".equals(choice.choice()), balance.payoutsPaused(),
                balance.connectedAccount(), atStripe.payoutsEnabled(),
                automation.openDispute(orgId, balance.onHold().stream().map(HeldOrder::orderId).toList()), bankChanged,
                newSeller, totals.containsKey(PayoutStatus.REQUESTED) || totals.containsKey(PayoutStatus.HELD),
                !balance.canRequestToday(),
                totals.containsKey(PayoutStatus.PAID) || totals.containsKey(PayoutStatus.IN_TRANSIT),
                lastFailed(orgId, automation.destination(orgId)
                        .map(PayoutAutomationRepository.Destination::changedAt).orElse(null))), s);
    }

    /** A failed payout is not tried again until the bank details change or someone pays this seller by hand. */
    private boolean lastFailed(String orgId, Instant bankChangedAt) {
        return payouts.list(Optional.empty(), Optional.of(orgId), 1).stream()
                .anyMatch(r -> r.status() == PayoutStatus.FAILED
                        && (bankChangedAt == null || bankChangedAt.isBefore(r.requestedAt())));
    }
}
