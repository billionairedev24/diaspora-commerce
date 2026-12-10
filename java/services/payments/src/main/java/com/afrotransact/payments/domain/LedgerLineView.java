package com.afrotransact.payments.domain;

import java.time.Instant;
import java.util.UUID;

/**
 * One ledger line with the journal it belongs to, for the Finance ledger screen.
 *
 * @param side         D (debit) or C (credit)
 * @param amountMinor  always positive; the side says which way it moves
 */
public record LedgerLineView(UUID journalId, String journalKey, JournalType type, Instant occurredAt, String orderId,
                             String stripeRef, String description, String accountCode, String accountKey, String side,
                             long amountMinor, String currency, String orgId) {
}
