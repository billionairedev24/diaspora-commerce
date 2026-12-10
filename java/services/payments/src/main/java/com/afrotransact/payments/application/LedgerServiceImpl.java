package com.afrotransact.payments.application;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import com.afrotransact.payments.domain.AccountBalance;
import com.afrotransact.payments.domain.Chart;
import com.afrotransact.payments.domain.Journal;
import com.afrotransact.payments.domain.JournalType;
import com.afrotransact.payments.port.LedgerRepository;
import org.springframework.stereotype.Service;

@Service
class LedgerServiceImpl implements LedgerService {

    private final LedgerRepository ledger;
    private final PaymentsAccess access;
    private final PaymentsSettings settings;

    LedgerServiceImpl(LedgerRepository ledger, PaymentsAccess access, PaymentsSettings settings) {
        this.ledger = ledger;
        this.access = access;
        this.settings = settings;
    }

    @Override
    public List<AccountBalance> balances() {
        access.reader();
        return ledger.balances(Optional.empty());
    }

    @Override
    public List<AccountBalance> balancesOfOrg(String orgId) {
        access.orgReader(orgId);
        return ledger.balances(Optional.of(orgId));
    }

    @Override
    public List<Journal> journalsOfOrder(String orderId) {
        access.reader();
        return ledger.journalsOfOrder(orderId);
    }

    @Override
    public List<AccountBalance> activity(Instant from, Instant to, String types) {
        access.reader();
        return ledger.balancesBetween(from, to, types);
    }

    @Override
    public long captureFees(Instant from, Instant to) {
        access.reader();
        String currency = settings.currency();
        long trueUps = ledger.balancesBetween(from, to, JournalType.FEE_TRUEUP.name()).stream()
                .filter(b -> b.account().chart() == Chart.STRIPE_FEES && currency.equals(b.currency()))
                .mapToLong(b -> b.debits() - b.credits()).sum();
        return ledger.captureFees(from, to, currency) + trueUps;
    }

    @Override
    public LinesPage lines(Instant from, Instant to, String accountCode, String orgId, String orderId,
                           String stripeRefs, int page, int size) {
        access.reader();
        int s = Math.max(1, Math.min(size, 100));
        int p = Math.max(0, page);
        return new LinesPage(ledger.lines(from, to, accountCode, orgId, orderId, stripeRefs, s, p * s),
                ledger.countLines(from, to, accountCode, orgId, orderId, stripeRefs), p, s);
    }
}
