package com.afrotransact.payments.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** Daily reconciliation of ledger 1000 Stripe clearing against Stripe balance transactions. */
class ReconciliationIT extends PaymentsIntegrationTest {

    private void capturedOn(Instant day, String order, long amount, long fee) {
        TestSupport.CLOCK.setNow(day.plusSeconds(12 * 3600));
        JsonNode payment = createAuthorisedPayment(order, List.of(line("L1", "org_rec", "Books", "SELF", 1, amount, 0,
                0)));
        STRIPE.chargeFees("ch_" + order, new long[] {amount, fee});
        capture(payment.path("id").asString(), order, "S1", List.of(), amount, fee, true);
    }

    private JsonNode reconcile(String date) {
        TestSupport.as(TestSupport.FINANCE);
        return ok(send("POST", "/v1/reconciliation/runs", Map.of("date", date), null), 201);
    }

    private long driftMetric() {
        String metrics = send("GET", "/actuator/prometheus", null, null).body();
        return metrics.lines().filter(l -> l.startsWith("payments_reconciliation_drift_minor"))
                .map(l -> l.substring(l.lastIndexOf(' ') + 1)).mapToLong(v -> (long) Double.parseDouble(v))
                .findFirst().orElseThrow();
    }

    @Test
    void matchingStripeActivityHasNoDrift() {
        Instant day = Instant.parse("2031-03-10T00:00:00Z");
        String order = id("ORD");
        capturedOn(day, order, 5000, 175);
        STRIPE.balanceTransactions(day.getEpochSecond(), StripeStubs.txn("txn_" + order, "charge", "ch_" + order,
                5000, 175, day.plusSeconds(43_200)) + "," + StripeStubs.txn("txn_po", "payout", "po_platform", -9000, 0,
                day.plusSeconds(50_000)));
        JsonNode run = reconcile("2031-03-10");
        assertThat(run.path("driftMinor").asLong()).isZero();
        assertThat(run.path("ledgerNetMinor").asLong()).isEqualTo(4825);
        assertThat(run.path("stripeNetMinor").asLong()).isEqualTo(4825);
        assertThat(driftMetric()).isZero();
    }

    @Test
    void driftIsDetectedAndExported() {
        Instant day = Instant.parse("2031-03-11T00:00:00Z");
        String order = id("ORD");
        capturedOn(day, order, 5000, 175);
        STRIPE.balanceTransactions(day.getEpochSecond(), StripeStubs.txn("txn_" + order, "charge", "ch_" + order,
                5000, 200, day.plusSeconds(43_200)) + "," + StripeStubs.txn("txn_x", "charge", "ch_outside", 1000, 0,
                day.plusSeconds(43_300)));
        JsonNode run = reconcile("2031-03-11");
        // Stripe's real fee (200) is booked by the run (a 25 true-up), so only the charge nobody booked drifts.
        assertThat(run.path("driftMinor").asLong()).isEqualTo(1000);
        assertThat(run.path("drifts").size()).isEqualTo(1);
        assertThat(driftMetric()).isEqualTo(1000);
        // This run, found by its id: another test's run can be newer, so the first listed one is not necessarily this one.
        String runId = run.path("id").asString();
        JsonNode listed = null;
        for (JsonNode r : ok(send("GET", "/v1/reconciliation/runs?limit=30", null, null))) {
            if (runId.equals(r.path("id").asString())) {
                listed = r;
            }
        }
        assertThat(listed).as("the run is listed").isNotNull();
        assertThat(listed.path("driftMinor").asLong()).isEqualTo(1000);
        TestSupport.as(TestSupport.ORDERS_SERVICE);
        problem(send("POST", "/v1/reconciliation/runs", Map.of("date", "2031-03-11"), null), 403,
                "auth.missing-permission");
    }

    @Test
    void stripeFeeNeverBookedIsTrueUpOnceAndShownInTheCaptureFees() {
        Instant day = Instant.parse("2031-03-12T00:00:00Z");
        String order = id("ORD");
        // The capture booked no fee at all; Stripe took 175.
        capturedOn(day, order, 5000, 0);
        STRIPE.balanceTransactions(day.getEpochSecond(), StripeStubs.txn("txn_" + order, "charge", "ch_" + order,
                5000, 175, day.plusSeconds(43_200)));
        JsonNode first = reconcile("2031-03-12");
        assertThat(first.path("driftMinor").asLong()).isZero();
        assertThat(first.path("ledgerNetMinor").asLong()).isEqualTo(4825);
        // A second run finds the books right and posts nothing more.
        JsonNode second = reconcile("2031-03-12");
        assertThat(second.path("driftMinor").asLong()).isZero();
        assertThat(second.path("ledgerNetMinor").asLong()).isEqualTo(4825);
        JsonNode fees = ok(send("GET", "/v1/ledger/capture-fees?from=2031-03-12&to=2031-03-12", null, null));
        assertThat(fees.path("feeMinor").asLong()).isEqualTo(175);
        JsonNode journals = ok(send("GET", "/v1/ledger/journals?orderId=" + order, null, null));
        assertThat(journals.findValuesAsString("type").stream().filter("FEE_TRUEUP"::equals).count()).isEqualTo(1);
    }
}
