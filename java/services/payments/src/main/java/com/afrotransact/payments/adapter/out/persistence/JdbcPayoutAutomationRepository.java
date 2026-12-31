package com.afrotransact.payments.adapter.out.persistence;

import java.util.Collection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.afrotransact.payments.domain.PayoutAutomation;
import com.afrotransact.payments.domain.PayoutDecision;
import com.afrotransact.payments.port.PayoutAutomationRepository;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcPayoutAutomationRepository implements PayoutAutomationRepository {

    private static final String SELECT = "select * from payout_automation where id = 1";

    private final JdbcClient jdbc;
    private final JsonCodec json;

    JdbcPayoutAutomationRepository(JdbcClient jdbc, JsonCodec json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @Override
    public PayoutAutomation get() {
        return jdbc.sql(SELECT).query(JdbcPayoutAutomationRepository::settings).single();
    }

    @Override
    public PayoutAutomation lock() {
        return jdbc.sql(SELECT + " for update").query(JdbcPayoutAutomationRepository::settings).single();
    }

    @Override
    public PayoutAutomation save(PayoutAutomation next, PayoutAutomation before, String by, String approvedBy,
                                 String reason, Instant at) {
        int updated = jdbc.sql("""
                update payout_automation set mode = :mode, report_only = :reportOnly, cron = :cron, zone = :zone,
                    minimum_minor = :minimum, review_limit_minor = cast(:limit as bigint), new_seller_days = :newSeller,
                    bank_change_days = :bank, skip_disputes = :disputes, updated_by = :by, updated_at = :at,
                    version = version + 1
                where id = 1 and version = :version
                """)
                .param("mode", next.mode().name()).param("reportOnly", next.reportOnly()).param("cron", next.cron())
                .param("zone", next.zone()).param("minimum", next.minimumMinor())
                .param("limit", next.reviewLimitMinor()).param("newSeller", next.newSellerDays())
                .param("bank", next.bankChangeDays()).param("disputes", next.skipDisputes()).param("by", by)
                .param("at", Sql.ts(at)).param("version", before.version()).update();
        if (updated != 1) {
            throw new OptimisticLockingFailureException("Payout settings were changed concurrently");
        }
        PayoutAutomation saved = get();
        jdbc.sql("""
                insert into payout_automation_change (id, changed_by, approved_by, changed_at, reason, before, after)
                values (:id, :by, :approvedBy, :at, :reason, cast(:before as jsonb), cast(:after as jsonb))
                """)
                .param("id", UUID.randomUUID()).param("by", by).param("approvedBy", approvedBy)
                .param("at", Sql.ts(at)).param("reason", reason).param("before", json.write(before))
                .param("after", json.write(saved)).update();
        return saved;
    }

    @Override
    public void markRun(Instant at) {
        jdbc.sql("update payout_automation set last_run_at = :at where id = 1").param("at", Sql.ts(at)).update();
    }

    @Override
    public Optional<Proposal> pending() {
        return jdbc.sql("""
                select id, proposed_by, proposed_at, reason, proposed::text as proposed, base_version
                from payout_automation_proposal where status = 'PENDING'
                """)
                .query((rs, n) -> new Proposal(rs.getObject("id", UUID.class), rs.getString("proposed_by"),
                        Sql.instant(rs, "proposed_at"), rs.getString("reason"),
                        json.read(rs.getString("proposed"), PayoutAutomation.class), rs.getLong("base_version")))
                .optional();
    }

    @Override
    public void propose(Proposal p) {
        jdbc.sql("""
                insert into payout_automation_proposal (id, proposed_by, proposed_at, reason, proposed, base_version,
                    status)
                values (:id, :by, :at, :reason, cast(:proposed as jsonb), :version, 'PENDING')
                """)
                .param("id", p.id()).param("by", p.proposedBy()).param("at", Sql.ts(p.proposedAt()))
                .param("reason", p.reason()).param("proposed", json.write(p.proposed()))
                .param("version", p.baseVersion()).update();
    }

    @Override
    public void decide(UUID proposalId, boolean approved, String by, Instant at) {
        jdbc.sql("""
                update payout_automation_proposal set status = :status, decided_by = :by, decided_at = :at
                where id = :id and status = 'PENDING'
                """)
                .param("status", approved ? "APPROVED" : "REJECTED").param("by", by).param("at", Sql.ts(at))
                .param("id", proposalId).update();
    }

    @Override
    public List<Change> changes(int limit) {
        return jdbc.sql("""
                select id, changed_by, approved_by, changed_at, reason, before::text as before, after::text as after
                from payout_automation_change order by changed_at desc, id limit :limit
                """)
                .param("limit", limit)
                .query((rs, n) -> new Change(rs.getObject("id", UUID.class), rs.getString("changed_by"),
                        rs.getString("approved_by"), Sql.instant(rs, "changed_at"), rs.getString("reason"),
                        rs.getString("before"), rs.getString("after")))
                .list();
    }

    @Override
    public void startRun(UUID runId, Instant at, boolean reportOnly) {
        jdbc.sql("insert into payout_run (id, started_at, report_only) values (:id, :at, :reportOnly)")
                .param("id", runId).param("at", Sql.ts(at)).param("reportOnly", reportOnly).update();
    }

    @Override
    public void finishRun(UUID runId, Instant at) {
        jdbc.sql("update payout_run set finished_at = :at where id = :id").param("at", Sql.ts(at)).param("id", runId)
                .update();
    }

    @Override
    public List<Run> unfinished(Instant before) {
        return jdbc.sql("select * from payout_run where finished_at is null and started_at < :before")
                .param("before", Sql.ts(before)).query(JdbcPayoutAutomationRepository::run).list();
    }

    @Override
    public Optional<Run> latestRun() {
        return jdbc.sql("select * from payout_run order by started_at desc limit 1")
                .query(JdbcPayoutAutomationRepository::run).optional();
    }

    @Override
    public void item(UUID runId, String orgId, PayoutDecision d, UUID requestId) {
        jdbc.sql("""
                insert into payout_run_item (run_id, org_id, outcome, reason, amount_minor, request_id)
                values (:run, :org, :outcome, :reason, :amount, cast(:request as uuid))
                on conflict (run_id, org_id) do nothing
                """)
                .param("run", runId).param("org", orgId).param("outcome", d.outcome().name())
                .param("reason", d.reason()).param("amount", d.amountMinor())
                .param("request", requestId == null ? null : requestId.toString()).update();
    }

    @Override
    public List<Item> items(UUID runId) {
        return jdbc.sql("select * from payout_run_item where run_id = :run order by amount_minor desc, org_id")
                .param("run", runId)
                .query((rs, n) -> new Item(rs.getString("org_id"),
                        PayoutDecision.Outcome.valueOf(rs.getString("outcome")), rs.getString("reason"),
                        rs.getLong("amount_minor"), rs.getObject("request_id", UUID.class)))
                .list();
    }

    @Override
    public void markAuto(UUID requestId, String reviewReason, String account, Instant at) {
        jdbc.sql("insert into payout_auto (request_id, review_reason, account, created_at) "
                        + "values (:id, :reason, :account, :at)")
                .param("id", requestId).param("reason", reviewReason).param("account", account)
                .param("at", Sql.ts(at)).update();
    }

    @Override
    public Optional<String> accountOf(UUID requestId) {
        return jdbc.sql("select account from payout_auto where request_id = :id").param("id", requestId)
                .query(String.class).optional();
    }

    @Override
    public void needsReview(UUID requestId, String reason) {
        jdbc.sql("update payout_auto set review_reason = :reason where request_id = :id").param("reason", reason)
                .param("id", requestId).update();
    }

    @Override
    public List<UUID> unsent(Instant createdBefore) {
        return jdbc.sql("""
                select a.request_id from payout_auto a join payout_request r on r.id = a.request_id
                where a.review_reason is null and r.status = 'REQUESTED' and a.created_at < :before
                order by a.created_at limit 200
                """)
                .param("before", Sql.ts(createdBefore)).query(UUID.class).list();
    }

    @Override
    public Choice choice(String orgId) {
        return jdbc.sql("select * from payout_seller_choice where org_id = :org").param("org", orgId)
                .query((rs, n) -> new Choice(orgId, rs.getString("choice"), rs.getBoolean("blocked"),
                        rs.getString("blocked_reason")))
                .optional().orElseGet(() -> new Choice(orgId, "FOLLOW", false, null));
    }

    @Override
    public void saveChoice(Choice c, String by, Instant at) {
        jdbc.sql("""
                insert into payout_seller_choice (org_id, choice, blocked, blocked_reason, updated_by, updated_at)
                values (:org, :choice, :blocked, :reason, :by, :at)
                on conflict (org_id) do update set choice = :choice, blocked = :blocked, blocked_reason = :reason,
                    updated_by = :by, updated_at = :at
                """)
                .param("org", c.orgId()).param("choice", c.choice()).param("blocked", c.blocked())
                .param("reason", c.blockedReason()).param("by", by).param("at", Sql.ts(at)).update();
    }

    @Override
    public Optional<Destination> destination(String orgId) {
        return jdbc.sql("select * from payout_destination where org_id = :org").param("org", orgId)
                .query((rs, n) -> new Destination(rs.getString("destination"), Sql.instant(rs, "changed_at")))
                .optional();
    }

    @Override
    public void saveDestination(String orgId, Destination d) {
        jdbc.sql("""
                insert into payout_destination (org_id, destination, changed_at)
                values (:org, :destination, cast(:at as timestamptz))
                on conflict (org_id) do update set destination = :destination,
                    changed_at = cast(:at as timestamptz)
                """)
                .param("org", orgId).param("destination", d.id())
                .param("at", d.changedAt() == null ? null : Sql.ts(d.changedAt())).update();
    }

    @Override
    public List<String> sellers() {
        return jdbc.sql("select org_id from connected_account order by org_id").query(String.class).list();
    }

    @Override
    public Optional<Instant> firstTransferAt(String orgId) {
        return jdbc.sql("select created_at from settlement_transfer where org_id = :org order by created_at limit 1")
                .param("org", orgId).query((rs, n) -> Sql.instant(rs, "created_at")).optional();
    }

    @Override
    public boolean openDispute(String orgId, Collection<String> heldOrderIds) {
        List<String> held = heldOrderIds.isEmpty() ? List.of("") : List.copyOf(heldOrderIds);
        return jdbc.sql("""
                select exists (select 1 from dispute d where d.status = 'OPEN' and (d.order_id in (:held)
                    or exists (select 1 from settlement_transfer t where t.order_id = d.order_id and t.org_id = :org)))
                """)
                .param("org", orgId).param("held", held).query(Boolean.class).single();
    }

    private static PayoutAutomation settings(ResultSet rs, int row) throws SQLException {
        long limit = rs.getLong("review_limit_minor");
        Long reviewLimit = rs.wasNull() ? null : limit;
        return new PayoutAutomation(PayoutAutomation.Mode.valueOf(rs.getString("mode")), rs.getBoolean("report_only"),
                rs.getString("cron"), rs.getString("zone"), rs.getLong("minimum_minor"), reviewLimit,
                rs.getInt("new_seller_days"), rs.getInt("bank_change_days"), rs.getBoolean("skip_disputes"),
                Sql.instant(rs, "last_run_at"), rs.getString("updated_by"), Sql.instant(rs, "updated_at"),
                rs.getLong("version"));
    }

    private static Run run(ResultSet rs, int row) throws SQLException {
        return new Run(rs.getObject("id", UUID.class), Sql.instant(rs, "started_at"), Sql.instant(rs, "finished_at"),
                rs.getBoolean("report_only"));
    }
}
