package com.afrotransact.payments.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.afrotransact.payments.domain.AccountBalance;
import com.afrotransact.payments.domain.LedgerLineView;
import com.afrotransact.payments.port.LedgerRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * The ledger read side behind Finance > Ledger: activity of every account in a date range, and the lines behind it with
 * filters and paging. The journals sit in September 2077 so no other test's postings fall inside the window (the
 * reconciliation tests use 2031).
 */
class LedgerReadIT extends PaymentsIntegrationTest {

    private static final Instant FROM = Instant.parse("2077-09-01T00:00:00Z");
    private static final Instant TO = Instant.parse("2077-10-01T00:00:00Z");

    private LedgerRepository ledger;
    private TransactionTemplate tx;

    @BeforeEach
    void wire(@Autowired PlatformTransactionManager transactionManager, @Autowired LedgerRepository repository) {
        this.tx = new TransactionTemplate(transactionManager);
        this.ledger = repository;
    }

    @Test
    void activityAndLinesCoverOnlyTheDaysAskedFor() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String org = "org_lr_" + suffix;
        String order = "ORD-LR-" + suffix;
        // Inside the window: a sale (Dr 1000 / Cr 4000), 700, on 10 September; outside: the same on 2 October.
        journal("lr-in-" + suffix, "2077-09-10T10:00:00Z", order, org, "ch_lr_" + suffix, 700);
        journal("lr-out-" + suffix, "2077-10-02T10:00:00Z", order, org, "ch_lr2_" + suffix, 900);

        List<AccountBalance> activity = ledger.balancesBetween(FROM, TO, null);
        assertThat(activity).anySatisfy(b -> {
            assertThat(b.account().chart().code()).isEqualTo("4000");
            assertThat(b.credits()).isEqualTo(700);
            assertThat(b.debits()).isZero();
        });
        assertThat(activity).anySatisfy(b -> {
            assertThat(b.account().chart().code()).isEqualTo("1000");
            assertThat(b.debits()).isEqualTo(700);
        });

        // Only some journal types: the capture is counted, a type with no journal in the window is not.
        assertThat(ledger.balancesBetween(FROM, TO, "CAPTURE")).anySatisfy(b -> assertThat(b.credits()).isEqualTo(700));
        assertThat(ledger.balancesBetween(FROM, TO, "REFUND")).isEmpty();
        assertThat(ledger.countLines(FROM, TO, null, null, null, null)).isEqualTo(2);
        assertThat(ledger.countLines(FROM, TO, "4000", null, null, null)).isEqualTo(1);
        assertThat(ledger.countLines(FROM, TO, null, org, null, null)).isEqualTo(2);
        assertThat(ledger.countLines(FROM, TO, null, null, order, null)).isEqualTo(2);
        assertThat(ledger.countLines(FROM, TO, null, "org_nobody", null, null)).isZero();

        List<LedgerLineView> page = ledger.lines(FROM, TO, null, null, null, null, 25, 0);
        assertThat(page).hasSize(2).allSatisfy(l -> {
            assertThat(l.orgId()).isEqualTo(org);
            assertThat(l.orderId()).isEqualTo(order);
            assertThat(l.stripeRef()).isEqualTo("ch_lr_" + suffix);
            assertThat(l.amountMinor()).isEqualTo(700);
            assertThat(l.currency()).isEqualTo("USD");
        });
        assertThat(page).extracting(LedgerLineView::side).containsExactlyInAnyOrder("D", "C");
        assertThat(ledger.lines(FROM, TO, null, null, null, null, 1, 0)).hasSize(1);
        assertThat(ledger.lines(FROM, TO, null, null, null, null, 1, 1)).hasSize(1);
        assertThat(ledger.lines(FROM, TO, null, null, null, null, 1, 2)).isEmpty();
        // By Stripe reference: only the journal booked against it, and nothing for an id that has no journal.
        assertThat(ledger.countLines(FROM, TO, null, null, null, "ch_lr_" + suffix + ",ch_none")).isEqualTo(2);
        assertThat(ledger.lines(FROM, TO, null, null, null, "ch_none", 25, 0)).isEmpty();
        assertThat(ledger.lines(FROM, TO, "4000", null, null, null, 25, 0)).singleElement()
                .satisfies(l -> assertThat(l.side()).isEqualTo("C"));
    }

    private void journal(String key, String occurredAt, String order, String org, String stripeRef, long amount) {
        UUID id = UUID.randomUUID();
        Timestamp at = Timestamp.from(Instant.parse(occurredAt));
        tx.executeWithoutResult(status -> {
            jdbc.sql("""
                    insert into journal_entry (id, journal_key, type, order_id, stripe_ref, occurred_at, posted_at,
                        posted_by)
                    values (:id, :key, 'CAPTURE', :order, :ref, :at, :at, 'test')
                    """).param("id", id).param("key", key).param("order", order).param("ref", stripeRef).param("at", at)
                    .update();
            jdbc.sql("""
                    insert into journal_line (journal_id, line_no, account_code, account_key, side, amount_minor,
                        currency, org_id, order_id)
                    values (:id, 1, '1000', '', 'D', :amount, 'USD', :org, :order)
                    """).param("id", id).param("amount", amount).param("org", org).param("order", order).update();
            jdbc.sql("""
                    insert into journal_line (journal_id, line_no, account_code, account_key, side, amount_minor,
                        currency, org_id, order_id)
                    values (:id, 2, '4000', '', 'C', :amount, 'USD', :org, :order)
                    """).param("id", id).param("amount", amount).param("org", org).param("order", order).update();
        });
    }
}
