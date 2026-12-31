package com.afrotransact.payments.port;

import java.util.Collection;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.afrotransact.payments.domain.PayoutAutomation;
import com.afrotransact.payments.domain.PayoutDecision;

/** Settings, proposals, runs and seller choices of automatic payouts. */
public interface PayoutAutomationRepository {

    PayoutAutomation get();

    /** The settings row, locked until the transaction ends. */
    PayoutAutomation lock();

    /** Saves new settings (version + 1) and records who changed what. */
    PayoutAutomation save(PayoutAutomation next, PayoutAutomation before, String by, String approvedBy, String reason,
                          Instant at);

    void markRun(Instant at);

    Optional<Proposal> pending();

    void propose(Proposal proposal);

    void decide(UUID proposalId, boolean approved, String by, Instant at);

    List<Change> changes(int limit);

    void startRun(UUID runId, Instant at, boolean reportOnly);

    void finishRun(UUID runId, Instant at);

    /** Runs started before {@code before} that never finished (the server stopped in the middle). */
    List<Run> unfinished(Instant before);

    Optional<Run> latestRun();

    void item(UUID runId, String orgId, PayoutDecision decision, UUID requestId);

    List<Item> items(UUID runId);

    void markAuto(UUID requestId, String reviewReason, String account, Instant at);

    /** The Stripe account an automatic payout was decided for. */
    Optional<String> accountOf(UUID requestId);

    void needsReview(UUID requestId, String reason);

    /** Requests the job made and has not managed to send yet. */
    List<UUID> unsent(Instant createdBefore);

    Choice choice(String orgId);

    void saveChoice(Choice choice, String by, Instant at);

    /** The destination last seen and when it last changed; empty when none has been seen. */
    Optional<Destination> destination(String orgId);

    void saveDestination(String orgId, Destination destination);

    /** Organisations with a connected account: the sellers and providers a run looks at. */
    List<String> sellers();

    /** When money first reached the seller's account. */
    Optional<Instant> firstTransferAt(String orgId);

    /** Whether a chargeback is open on an order the seller was paid for or is owed for. */
    boolean openDispute(String orgId, Collection<String> heldOrderIds);

    record Proposal(UUID id, String proposedBy, Instant proposedAt, String reason, PayoutAutomation proposed,
                    long baseVersion) {
    }

    record Change(UUID id, String changedBy, String approvedBy, Instant changedAt, String reason, String before,
                  String after) {
    }

    record Run(UUID id, Instant startedAt, Instant finishedAt, boolean reportOnly) {
    }

    record Item(String orgId, PayoutDecision.Outcome outcome, String reason, long amountMinor, UUID requestId) {
    }

    /** {@code choice}: FOLLOW, AUTOMATIC or ON_REQUEST. {@code blocked}: Finance never pays this seller automatically. */
    record Choice(String orgId, String choice, boolean blocked, String blockedReason) {
    }

    record Destination(String id, Instant changedAt) {
    }
}
