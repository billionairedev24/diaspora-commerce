package com.afrotransact.payments.adapter.in.scheduling;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;

import com.afrotransact.payments.application.GiftCardService;
import com.afrotransact.payments.application.MembershipBillingService;
import com.afrotransact.payments.application.NegotiatedRateService;
import com.afrotransact.payments.application.PayoutRunService;
import com.afrotransact.payments.application.ProviderFeeService;
import com.afrotransact.payments.application.ReferralProgram;
import com.afrotransact.payments.application.ReconciliationService;
import com.afrotransact.payments.application.SettlementService;
import com.afrotransact.payments.application.WebhookService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Scheduled inbound adapter. Safe on several replicas: the inbox and the settlement job lock rows with
 * {@code FOR UPDATE SKIP LOCKED}; every handler is idempotent.
 */
@Component
@ConditionalOnProperty(prefix = "at.payments.jobs", name = "enabled", havingValue = "true", matchIfMissing = true)
class PaymentsJobs {

    private static final Logger LOG = LoggerFactory.getLogger(PaymentsJobs.class);

    private final WebhookService webhooks;
    private final SettlementService settlements;
    private final ProviderFeeService providerFees;
    private final ReconciliationService reconciliation;
    private final NegotiatedRateService negotiatedRates;
    private final GiftCardService giftCards;
    private final MembershipBillingService membership;
    private final ReferralProgram referrals;
    private final PayoutRunService payoutRuns;
    private final Clock clock;
    private final int webhookBatch;
    private final int settlementBatch;
    private final int referralBatch;
    private final ZoneId zone;

    PaymentsJobs(WebhookService webhooks, SettlementService settlements, ProviderFeeService providerFees,
                 ReconciliationService reconciliation, NegotiatedRateService negotiatedRates, GiftCardService giftCards,
                 MembershipBillingService membership, ReferralProgram referrals, PayoutRunService payoutRuns,
                 Clock clock,
                 @Value("${at.payments.jobs.webhook-batch:100}") int webhookBatch,
                 @Value("${at.payments.jobs.settlement-batch:200}") int settlementBatch,
                 @Value("${at.payments.jobs.referral-batch:100}") int referralBatch,
                 @Value("${at.payments.zone:UTC}") String zone) {
        this.webhooks = webhooks;
        this.settlements = settlements;
        this.providerFees = providerFees;
        this.reconciliation = reconciliation;
        this.negotiatedRates = negotiatedRates;
        this.giftCards = giftCards;
        this.membership = membership;
        this.referrals = referrals;
        this.payoutRuns = payoutRuns;
        this.clock = clock;
        this.webhookBatch = webhookBatch;
        this.settlementBatch = settlementBatch;
        this.referralBatch = referralBatch;
        this.zone = ZoneId.of(zone);
    }

    @Scheduled(fixedDelayString = "${at.payments.jobs.webhook-interval:1s}")
    void processWebhooks() {
        run("webhook-inbox", () -> webhooks.processPending(webhookBatch));
    }

    @Scheduled(cron = "${at.payments.jobs.settlement-cron:0 */15 * * * *}")
    void releaseMaturedSettlements() {
        run("settlement-transfers", () -> {
            int created = settlements.releaseMatured(settlementBatch);
            if (created > 0) {
                LOG.info("Created {} settlement transfers", created);
            }
        });
        // New transfers fund connected accounts: retry provider fees that could not be debited yet.
        run("provider-fees", () -> {
            int collected = providerFees.collectOutstanding(settlementBatch);
            if (collected > 0) {
                LOG.info("Collected {} outstanding provider fees", collected);
            }
        });
    }

    /** Automatic payouts: the schedule itself is a setting, so this only asks every minute whether it is time. */
    @Scheduled(fixedDelayString = "${at.payments.jobs.payout-run-interval:60s}")
    void runAutomaticPayouts() {
        run("automatic-payouts", () -> {
            int sent = payoutRuns.recover() + payoutRuns.runDue();
            if (sent > 0) {
                LOG.info("Sent {} automatic payouts", sent);
            }
        });
    }

    /** Payouts whose paid or failed message never arrived. */
    @Scheduled(cron = "${at.payments.jobs.payout-refresh-cron:0 40 * * * *}")
    void refreshPayouts() {
        run("payout-refresh", () -> payoutRuns.refreshInTransit());
    }

    @Scheduled(cron = "${at.payments.jobs.reconciliation-cron:0 10 3 * * *}", zone = "${at.payments.zone:UTC}")
    void reconcileYesterday() {
        run("reconciliation", () -> reconciliation.runDaily(LocalDate.now(clock.withZone(zone)).minusDays(1)));
    }

    /** Records the expiry of negotiated rates that reached their end date (they stop applying at it anyway). */
    @Scheduled(cron = "${at.payments.jobs.negotiated-rate-expiry-cron:0 */5 * * * *}")
    void expireNegotiatedRates() {
        run("negotiated-rate-expiry", () -> {
            int expired = negotiatedRates.expireDue();
            if (expired > 0) {
                LOG.info("Expired {} negotiated rates", expired);
            }
        });
    }

    /** Emails the gift cards whose send date has come (S321); the code is generated at this moment. */
    @Scheduled(fixedDelayString = "${at.payments.jobs.gift-card-interval:30s}")
    void deliverGiftCards() {
        run("gift-card-delivery", () -> {
            int sent = giftCards.deliverDue();
            if (sent > 0) {
                LOG.info("Handed {} gift cards to notifications", sent);
            }
            // The code travels in the event only; once relayed it is removed, so the database holds the hash alone.
            giftCards.scrubDeliveredCodes();
        });
    }

    /**
     * Grants the referral rewards whose return window has passed and expires referrals whose friend never qualified
     * (S322). Safe on several replicas: each referral is locked while it is settled and the ledger key is once per side.
     */
    @Scheduled(fixedDelayString = "${at.payments.jobs.referral-interval:5m}")
    void settleReferrals() {
        run("referral-rewards", () -> {
            int settled = referrals.grantDue(referralBatch);
            int expired = referrals.expireStale(referralBatch);
            if (settled > 0 || expired > 0) {
                LOG.info("Referrals: {} settled, {} expired", settled, expired);
            }
        });
    }

    /** Charges memberships whose period ended: renewals, trial conversions, retries, lapses (S323). */
    @Scheduled(cron = "${at.payments.jobs.membership-renewal-cron:0 */5 * * * *}")
    void renewMemberships() {
        run("membership-renewals", () -> {
            int processed = membership.renewDue(settlementBatch);
            if (processed > 0) {
                LOG.info("Processed {} membership renewals", processed);
            }
        });
    }

    /** The monthly credit of tiers that have one, and any cashback the delivery hook missed (S323). */
    @Scheduled(cron = "${at.payments.jobs.membership-credit-cron:0 20 * * * *}")
    void grantMembershipCredits() {
        run("membership-monthly-credit", () -> {
            int granted = membership.grantMonthlyCredits(settlementBatch);
            if (granted > 0) {
                LOG.info("Granted {} membership monthly credits", granted);
            }
        });
        run("membership-cashback-sweep", () -> membership.grantDueCashback(settlementBatch));
        run("membership-trial-reminders", () -> membership.remindTrialsEnding(settlementBatch));
    }

    private static void run(String job, Runnable body) {
        try {
            body.run();
        } catch (RuntimeException e) {
            LOG.error("Payments job {} failed; it will run again on schedule", job, e);
        }
    }
}
