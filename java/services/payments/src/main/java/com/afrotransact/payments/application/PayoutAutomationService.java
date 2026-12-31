package com.afrotransact.payments.application;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.afrotransact.payments.domain.PayoutAutomation;
import com.afrotransact.payments.port.PayoutAutomationRepository;

/** Staff settings and reports of automatic payouts, and each seller's choice. */
public interface PayoutAutomationService {

    /** The settings, the change waiting for a second person, and when the next runs are. */
    Overview overview();

    /** Switches between paying automatically and on request, at once. */
    PayoutAutomation setMode(PayoutAutomation.Mode mode, String reason, long expectedVersion);

    /**
     * Changes the conditions. A change that lets more money out waits for a second person; anything else applies at
     * once.
     */
    Overview change(Conditions conditions, String reason, long expectedVersion);

    /** Developers only. Running more often than before waits for a second person. */
    Overview schedule(String cron, String zone, String reason, long expectedVersion);

    /** Someone other than the proposer, who may configure payments. */
    Overview decide(UUID proposalId, boolean approve);

    List<PayoutAutomationRepository.Change> history(int limit);

    /** The last run and what it decided for each seller. */
    RunReport latestRun();

    /** What a run would do now. Sends nothing and records nothing. */
    RunReport preview();

    SellerView seller(String orgId);

    /** The seller's own choice: FOLLOW, AUTOMATIC or ON_REQUEST. */
    SellerView choose(String orgId, String choice);

    /** Finance: never pay this seller automatically, with a reason. */
    SellerView block(String orgId, boolean blocked, String reason);

    record Conditions(boolean reportOnly, long minimumMinor, Long reviewLimitMinor, int newSellerDays,
                      int bankChangeDays, boolean skipDisputes) {
    }

    record Overview(PayoutAutomation settings, PayoutAutomationRepository.Proposal pending, List<Instant> nextRuns) {
    }

    record RunReport(PayoutAutomationRepository.Run run, List<Line> lines) {
    }

    record Line(String orgId, String outcome, String reason, long amountMinor, UUID requestId) {
    }

    record SellerView(String orgId, String choice, boolean blocked, String blockedReason, boolean automatic,
                      Instant nextRun) {
    }
}
