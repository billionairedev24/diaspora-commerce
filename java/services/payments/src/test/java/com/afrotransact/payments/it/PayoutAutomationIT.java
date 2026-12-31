package com.afrotransact.payments.it;

import java.util.UUID;
import java.util.Set;
import java.util.Optional;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Collections;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import com.afrotransact.payments.application.PayoutRunService;
import com.afrotransact.payments.application.SettlementService;
import com.afrotransact.platform.security.Actor;
import com.afrotransact.platform.security.PrincipalType;
import com.github.tomakehurst.wiremock.client.WireMock;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

/** Automatic payouts move real money: two people to switch on, one payment per run, never twice. */
class PayoutAutomationIT extends PaymentsIntegrationTest {

    private static final String BASE = "/v1/payouts/automation";
    private static final Actor SECOND = new Actor("fin-2", PrincipalType.STAFF, Optional.empty(),
            Set.of("platform.finance"), TestSupport.FINANCE.permissions());

    private SettlementService settlements;
    private PayoutRunService runs;

    @BeforeEach
    void wire(@Autowired SettlementService settlementService, @Autowired PayoutRunService runService) {
        this.settlements = settlementService;
        this.runs = runService;
    }

    @AfterEach
    void switchOff() {
        jdbc.sql("update payout_automation set mode = 'ON_REQUEST', report_only = true, last_run_at = now() where id = 1").update();
        jdbc.sql("delete from payout_automation_proposal where status = 'PENDING'").update();
    }

    private long fund(String org, String account) {
        String order = id("ORD");
        TestSupport.as(TestSupport.FINANCE);
        ok(send("PUT", "/v1/connected-accounts/" + org, Map.of("stripeAccountId", account), null));
        JsonNode payment = createAuthorisedPayment(order, List.of(line("L1", org, "Groceries", "SELF", 1, 10_000, 0,
                825)));
        STRIPE.chargeFees("ch_" + order, new long[] {10_825, 320});
        capture(payment.path("id").asString(), order, order + "-S1", List.of(), 10_825, 320, true);
        TestSupport.as(TestSupport.ORDERS_SERVICE);
        ok(send("POST", "/v1/settlements/" + order + "/delivered", Map.of(), null));
        long net = 10_000 - 800 - 320;
        STRIPE.transfer(order, account, "tr_" + order, net);
        TestSupport.CLOCK.advance(Duration.ofDays(7).plusMinutes(5));
        settlements.releaseMatured(500);
        return net;
    }

    private long version() {
        TestSupport.as(TestSupport.FINANCE);
        return ok(send("GET", BASE, null, null)).path("settings").path("version").asLong();
    }

    private void switchOn() {
        TestSupport.as(TestSupport.FINANCE);
        ok(send("PUT", BASE + "/mode", Map.of("mode", "AUTOMATIC", "reason", "switch on for the test",
                "version", version()), null));
        Map<String, Object> conditions = Map.of("reportOnly", false, "minimumMinor", 2500, "reviewLimitMinor", 250_000,
                "newSellerDays", 0, "bankChangeDays", 3, "skipDisputes", true, "reason", "start paying for the test",
                "version", version());
        JsonNode proposed = ok(send("PUT", BASE + "/conditions", conditions, null));
        assertThat(proposed.path("settings").path("reportOnly").asBoolean()).as("not until a second person").isTrue();
        String proposal = proposed.path("pending").path("id").asString();
        problem(send("POST", BASE + "/proposals/" + proposal + "/decision", Map.of("approve", true), null), 422,
                "payments.second-person");
        TestSupport.as(SECOND);
        JsonNode approved = ok(send("POST", BASE + "/proposals/" + proposal + "/decision", Map.of("approve", true),
                null));
        assertThat(approved.path("settings").path("reportOnly").asBoolean()).isFalse();
    }

    private void nextWeek() {
        TestSupport.CLOCK.advance(Duration.ofDays(8));
    }

    private long sentTo(String account) {
        return WIREMOCK.findAll(WireMock.postRequestedFor(WireMock.urlPathEqualTo("/v1/payouts"))
                .withHeader("Stripe-Account", WireMock.equalTo(account))).size();
    }

    private List<String> requests(String org) {
        return jdbc.sql("select status from payout_request where org_id = :o order by requested_at").param("o", org)
                .query(String.class).list();
    }

    @Test
    void theFirstPayoutWaitsForFinanceAndLaterOnesAreSentOnce() {
        String org = id("org_a").toLowerCase(Locale.ROOT);
        String account = "acct_" + org.replace("-", "").replace("_", "");
        long net = fund(org, account);
        STRIPE.payoutAccount(account, "ba_1", net * 3);
        STRIPE.payouts(account);
        switchOn();

        nextWeek();
        runs.runDue();
        assertThat(requests(org)).as("first ever payout goes to a person").containsExactly("REQUESTED");
        assertThat(sentTo(account)).isZero();
        String first = jdbc.sql("select id::text from payout_request where org_id = :o").param("o", org)
                .query(String.class).single();
        STRIPE.payout(account, "po_first_" + org, net);
        TestSupport.as(TestSupport.FINANCE);
        ok(send("POST", "/v1/payouts/requests/" + first + "/approve", null, null));
        assertThat(sentTo(account)).isEqualTo(1);

        fund(org, account);
        nextWeek();
        STRIPE.payout(account, "po_second_" + org, net);
        runs.runDue();
        assertThat(requests(org)).containsExactly("IN_TRANSIT", "IN_TRANSIT");
        assertThat(sentTo(account)).isEqualTo(2);

        runs.runDue();
        runs.recover();
        assertThat(sentTo(account)).as("the same slot never pays twice").isEqualTo(2);
    }

    @Test
    void aPayoutMadeBeforeACrashIsTakenOverAndNotMadeAgain() {
        String org = id("org_c").toLowerCase(Locale.ROOT);
        String account = "acct_" + org.replace("-", "").replace("_", "");
        long net = fund(org, account);
        switchOn();
        // What a crash leaves behind: the job saved its request, Stripe paid, the database never heard.
        String request = UUID.randomUUID().toString();
        jdbc.sql("insert into payout_request (id, org_id, currency, amount_minor, status, requested_by, requested_at, "
                        + "request_day) values (cast(:id as uuid), :o, 'USD', :a, 'REQUESTED', 'system:auto-payout', "
                        + "now(), current_date)")
                .param("id", request).param("o", org).param("a", net).update();
        jdbc.sql("insert into payout_auto (request_id, account, created_at) values (cast(:id as uuid), :a, now())")
                .param("id", request).param("a", account).update();
        STRIPE.payouts(account, "{\"id\":\"po_" + org + "\",\"object\":\"payout\",\"amount\":" + net
                + ",\"status\":\"pending\",\"metadata\":{\"payout_request_id\":\"" + request + "\"}}");

        TestSupport.CLOCK.advance(Duration.ofMinutes(5));
        runs.recover();

        assertThat(requests(org)).containsExactly("IN_TRANSIT");
        assertThat(jdbc.sql("select stripe_payout_id from payout_request where org_id = :o").param("o", org)
                .query(String.class).single()).isEqualTo("po_" + org);
        assertThat(sentTo(account)).isZero();
    }

    @Test
    void jobsRunningAtTheSameMomentSendOnePayout() throws Exception {
        String org = id("org_p").toLowerCase(Locale.ROOT);
        String account = "acct_" + org.replace("-", "").replace("_", "");
        long net = fund(org, account);
        STRIPE.payoutAccount(account, "ba_1", net);
        STRIPE.payouts(account);
        STRIPE.payout(account, "po_" + org, net);
        switchOn();
        // Not their first payout, so the job sends it without a person.
        jdbc.sql("insert into payout_request (id, org_id, currency, amount_minor, status, requested_by, requested_at, "
                        + "request_day) values (gen_random_uuid(), :o, 'USD', 1, 'PAID', 'someone', "
                        + "now() - interval '40 days', current_date - 40)").param("o", org).update();
        nextWeek();

        List<Callable<Integer>> jobs = Collections.nCopies(4, () -> runs.runDue() + runs.recover());
        try (ExecutorService pool = Executors.newFixedThreadPool(4)) {
            for (Future<Integer> job : pool.invokeAll(jobs)) {
                job.get();
            }
        }

        assertThat(sentTo(account)).isEqualTo(1);
        assertThat(requests(org)).containsExactly("PAID", "IN_TRANSIT");
    }

    @Test
    void onRequestAndReportOnlyPayNothing() {
        String org = id("org_r").toLowerCase(Locale.ROOT);
        String account = "acct_" + org.replace("-", "").replace("_", "");
        long net = fund(org, account);
        STRIPE.payoutAccount(account, "ba_1", net);
        STRIPE.payouts(account);

        nextWeek();
        runs.runDue();

        assertThat(requests(org)).isEmpty();
        assertThat(sentTo(account)).isZero();
        TestSupport.as(TestSupport.FINANCE);
        assertThat(ok(send("GET", BASE + "/runs/latest", null, null)).path("run").path("reportOnly").asBoolean())
                .isTrue();
        TestSupport.as(TestSupport.seller(org, "seller.owner", "payouts:read", "payouts:request"));
        assertThat(ok(send("GET", "/v1/payouts/choice", null, null)).path("automatic").asBoolean()).isFalse();
        problem(send("PUT", BASE + "/mode", Map.of("mode", "AUTOMATIC", "reason", "a seller must not", "version", 0),
                null), 403, "auth.missing-permission");
    }
}
