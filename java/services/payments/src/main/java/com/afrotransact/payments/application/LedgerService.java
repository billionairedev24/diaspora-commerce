package com.afrotransact.payments.application;

import java.util.List;

import com.afrotransact.payments.domain.AccountBalance;
import java.time.Instant;

import com.afrotransact.payments.domain.Journal;
import com.afrotransact.payments.domain.LedgerLineView;

/** Read side of the double-entry ledger (staff, payments:read). */
public interface LedgerService {

    /** Balance of every (sub-)account per currency. */
    List<AccountBalance> balances();

    /** Balances of the lines attributed to one seller / provider organisation. */
    List<AccountBalance> balancesOfOrg(String orgId);

    List<Journal> journalsOfOrder(String orderId);

    /** Activity of every account in [from, to): what came in and went out in the period. */
    List<AccountBalance> activity(Instant from, Instant to);

    /** One page of ledger lines in [from, to), newest first, with the total; any filter may be null. */
    LinesPage lines(Instant from, Instant to, String accountCode, String orgId, String orderId, int page, int size);

    record LinesPage(List<LedgerLineView> items, long total, int page, int size) {
    }
}
