package com.afrotransact.payments.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.afrotransact.payments.domain.PaymentsRuleViolation;
import com.afrotransact.payments.domain.PaymentsStateConflict;
import com.afrotransact.payments.domain.PayoutAutomation;
import com.afrotransact.payments.domain.PayoutDecision;
import com.afrotransact.payments.port.PayoutAutomationRepository;
import com.afrotransact.platform.security.Actor;
import org.springframework.stereotype.Service;

@Service
class PayoutAutomationServiceImpl implements PayoutAutomationService {

    private static final int MIN_REASON = 15;
    private static final int UPCOMING = 3;
    private static final Set<String> CHOICES = Set.of("FOLLOW", "AUTOMATIC", "ON_REQUEST");

    private final PayoutAutomationRepository automation;
    private final PayoutAssessment assessment;
    private final MoneyTransactions tx;
    private final PaymentsAccess access;
    private final PaymentsSettings settings;
    private final Clock clock;

    PayoutAutomationServiceImpl(PayoutAutomationRepository automation, PayoutAssessment assessment,
                                MoneyTransactions tx, PaymentsAccess access, PaymentsSettings settings, Clock clock) {
        this.automation = automation;
        this.assessment = assessment;
        this.tx = tx;
        this.access = access;
        this.settings = settings;
        this.clock = clock;
    }

    @Override
    public Overview overview() {
        access.automationReader();
        return tx.requiresNew(this::read);
    }

    @Override
    public PayoutAutomation setMode(PayoutAutomation.Mode mode, String reason, long expectedVersion) {
        Actor actor = access.configure();
        String why = reason(reason);
        return tx.serializable(() -> {
            PayoutAutomation before = locked(expectedVersion);
            PayoutAutomation next = new PayoutAutomation(mode, before.reportOnly(), before.cron(), before.zone(),
                    before.minimumMinor(), before.reviewLimitMinor(), before.newSellerDays(), before.bankChangeDays(),
                    before.skipDisputes(), before.lastRunAt(), before.updatedBy(), before.updatedAt(),
                    before.version());
            return apply(next, before, actor.subject(), null, why);
        });
    }

    @Override
    public Overview change(Conditions c, String reason, long expectedVersion) {
        Actor actor = access.configure();
        String why = reason(reason);
        if (c.minimumMinor() < 100 || c.reviewLimitMinor() != null && c.reviewLimitMinor() < c.minimumMinor()) {
            throw new PaymentsRuleViolation("payments.invalid-settings", "The minimum is at least 1.00 and the review "
                    + "limit is at least the minimum", Map.of("minimumMinor", "Invalid"));
        }
        if (c.newSellerDays() < 0 || c.newSellerDays() > 365 || c.bankChangeDays() < 0 || c.bankChangeDays() > 90) {
            throw new PaymentsRuleViolation("payments.invalid-settings", "Days are 0 to 365 for new sellers and 0 to "
                    + "90 after a bank change", Map.of("newSellerDays", "Invalid"));
        }
        return tx.serializable(() -> {
            PayoutAutomation before = locked(expectedVersion);
            PayoutAutomation next = new PayoutAutomation(before.mode(), c.reportOnly(), before.cron(), before.zone(),
                    c.minimumMinor(), c.reviewLimitMinor(), c.newSellerDays(), c.bankChangeDays(), c.skipDisputes(),
                    before.lastRunAt(), before.updatedBy(), before.updatedAt(), before.version());
            applyOrPropose(next, before, actor, why, before.looserThan(next));
            return read();
        });
    }

    @Override
    public Overview schedule(String cron, String zone, String reason, long expectedVersion) {
        Actor actor = access.developer();
        String why = reason(reason);
        Instant now = Instant.now(clock);
        PayoutSchedule.validate(cron, zone, now);
        return tx.serializable(() -> {
            PayoutAutomation before = locked(expectedVersion);
            PayoutAutomation next = new PayoutAutomation(before.mode(), before.reportOnly(), cron.trim(), zone,
                    before.minimumMinor(), before.reviewLimitMinor(), before.newSellerDays(), before.bankChangeDays(),
                    before.skipDisputes(), before.lastRunAt(), before.updatedBy(), before.updatedAt(),
                    before.version());
            boolean moreOften = PayoutSchedule.perYear(next.cron(), next.zone(), now)
                    > PayoutSchedule.perYear(before.cron(), before.zone(), now);
            applyOrPropose(next, before, actor, why, moreOften);
            return read();
        });
    }

    @Override
    public Overview decide(UUID proposalId, boolean approve) {
        Actor actor = access.configure();
        return tx.serializable(() -> {
            PayoutAutomation before = automation.lock();
            PayoutAutomationRepository.Proposal p = automation.pending().filter(x -> x.id().equals(proposalId))
                    .orElseThrow(() -> new PaymentsStateConflict("payments.proposal-gone",
                            "That change is no longer waiting"));
            // The proposer may withdraw their own change, never approve it.
            if (approve && p.proposedBy().equals(actor.subject())) {
                throw new PaymentsRuleViolation("payments.second-person", "Someone else has to approve your change",
                        Map.of());
            }
            if (approve && p.baseVersion() != before.version()) {
                throw new PaymentsStateConflict("payments.payout-settings-changed",
                        "The settings changed since this was proposed; reject it and propose again");
            }
            automation.decide(p.id(), approve, actor.subject(), Instant.now(clock));
            if (approve) {
                apply(p.proposed(), before, p.proposedBy(), actor.subject(), p.reason());
            }
            return read();
        });
    }

    @Override
    public List<PayoutAutomationRepository.Change> history(int limit) {
        access.automationReader();
        return tx.requiresNew(() -> automation.changes(Math.max(1, Math.min(limit, 200))));
    }

    @Override
    public RunReport latestRun() {
        access.queueReader(null);
        return tx.requiresNew(() -> automation.latestRun().map(run -> new RunReport(run,
                automation.items(run.id()).stream().map(i -> new Line(i.orgId(), i.outcome().name(), i.reason(),
                        i.amountMinor(), i.requestId())).toList())).orElse(new RunReport(null, List.of())));
    }

    @Override
    public RunReport preview() {
        access.queueReader(null);
        List<Line> lines = tx.requiresNew(automation::sellers).stream().map(org -> {
            PayoutAssessment.AtStripe atStripe = assessment.askStripe(org);
            PayoutDecision d = tx.serializable(() -> assessment.decide(org, automation.get(), atStripe, false));
            return new Line(org, d.outcome().name(), d.reason(), d.amountMinor(), null);
        }).filter(l -> l.amountMinor() > 0).toList();
        return new RunReport(null, lines);
    }

    @Override
    public SellerView seller(String orgId) {
        String org = access.orgOf(orgId);
        access.balanceViewer(org);
        return tx.requiresNew(() -> view(org));
    }

    @Override
    public SellerView choose(String orgId, String choice) {
        String org = access.orgOf(orgId);
        String subject = access.payoutRequester(org).subject();
        if (choice == null || !CHOICES.contains(choice)) {
            throw new PaymentsRuleViolation("payments.invalid-choice", "Choose automatic, on request, or follow the "
                    + "platform", Map.of("choice", "Invalid"));
        }
        return tx.serializable(() -> {
            var before = automation.choice(org);
            automation.saveChoice(new PayoutAutomationRepository.Choice(org, choice, before.blocked(),
                    before.blockedReason()), subject, Instant.now(clock));
            return view(org);
        });
    }

    @Override
    public SellerView block(String orgId, boolean blocked, String reason) {
        Actor actor = access.approver();
        access.queueReader(orgId);
        String why = blocked ? reason(reason) : null;
        return tx.serializable(() -> {
            var before = automation.choice(orgId);
            automation.saveChoice(new PayoutAutomationRepository.Choice(orgId, before.choice(), blocked, why),
                    actor.subject(), Instant.now(clock));
            return view(orgId);
        });
    }

    private SellerView view(String org) {
        PayoutAutomation s = automation.get();
        var c = automation.choice(org);
        // "Automatic" is what will happen: nothing is paid while the platform is on request, whatever was chosen.
        boolean automatic = s.pays() && !c.blocked() && !"ON_REQUEST".equals(c.choice())
                && !settings.retailOrgId().equals(org);
        Instant next = automatic ? PayoutSchedule.next(s.cron(), s.zone(), Instant.now(clock)) : null;
        return new SellerView(org, c.choice(), c.blocked(), c.blockedReason(), automatic, next);
    }

    private Overview read() {
        PayoutAutomation s = automation.get();
        return new Overview(s, automation.pending().orElse(null),
                s.runs() ? PayoutSchedule.upcoming(s.cron(), s.zone(), Instant.now(clock), UPCOMING) : List.of());
    }

    private PayoutAutomation locked(long expectedVersion) {
        PayoutAutomation before = automation.lock();
        if (before.version() != expectedVersion) {
            throw new PaymentsStateConflict("payments.payout-settings-changed",
                    "The settings were changed by someone else; reload and try again");
        }
        return before;
    }

    private void applyOrPropose(PayoutAutomation next, PayoutAutomation before, Actor actor, String why,
                                boolean needsSecondPerson) {
        if (!needsSecondPerson) {
            apply(next, before, actor.subject(), null, why);
            return;
        }
        if (automation.pending().isPresent()) {
            throw new PaymentsStateConflict("payments.proposal-waiting",
                    "A change is already waiting for approval; approve or reject it first");
        }
        automation.propose(new PayoutAutomationRepository.Proposal(UUID.randomUUID(), actor.subject(),
                Instant.now(clock), why, next, before.version()));
    }

    private PayoutAutomation apply(PayoutAutomation next, PayoutAutomation before, String by, String approvedBy,
                                   String why) {
        Instant now = Instant.now(clock);
        PayoutAutomation saved = automation.save(next, before, by, approvedBy, why, now);
        // Turning runs on, or a new schedule, starts from now: it must not fire for a time already past.
        if ((!before.runs() && saved.runs()) || !before.cron().equals(saved.cron())
                || !before.zone().equals(saved.zone())) {
            automation.markRun(now);
        }
        return saved;
    }

    private static String reason(String reason) {
        if (reason == null || reason.trim().length() < MIN_REASON) {
            throw new PaymentsRuleViolation("payments.reason-required", "Say why (at least " + MIN_REASON
                    + " characters)", Map.of("reason", "Required"));
        }
        return reason.trim();
    }
}
