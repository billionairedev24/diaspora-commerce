package com.afrotransact.seller.adapter.out.persistence;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import com.afrotransact.seller.domain.CampaignStatus;
import com.afrotransact.seller.domain.CampaignTarget;
import com.afrotransact.seller.domain.OrgKind;
import com.afrotransact.seller.domain.TrialCampaign;
import com.afrotransact.seller.port.TrialCampaignRepository;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcTrialCampaignRepository implements TrialCampaignRepository {

    private final JdbcClient jdbc;
    private final JsonCodec json;

    JdbcTrialCampaignRepository(JdbcClient jdbc, JsonCodec json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @Override
    public List<TrialCampaign> list() {
        return jdbc.sql("select * from trial_campaign order by created_at desc").query(this::map).list();
    }

    @Override
    public List<TrialCampaign> active() {
        return jdbc.sql("select * from trial_campaign where status = 'ACTIVE' order by trial_days desc")
                .query(this::map).list();
    }

    @Override
    public Optional<TrialCampaign> find(UUID id) {
        return jdbc.sql("select * from trial_campaign where id = :id").param("id", id).query(this::map).optional();
    }

    @Override
    public Optional<TrialCampaign> byPromoCode(String code) {
        String c = TrialCampaign.normalise(code);
        if (c == null) {
            return Optional.empty();
        }
        return jdbc.sql("select * from trial_campaign where promo_code = :c").param("c", c).query(this::map)
                .optional();
    }

    @Override
    public void insert(TrialCampaign c) {
        jdbc.sql("""
                insert into trial_campaign (id, name, promo_code, trial_days, signup_from, signup_to, org_kind,
                    eligible_plans, max_redemptions, redemptions, status, target_type, allowed_user_ids,
                    allowed_emails, created_by, created_at, updated_by, updated_at, version)
                values (:id, :name, :code, :days, :from, :to, :kind, cast(:plans as jsonb), :max, 0, :status,
                        :targetType, cast(:allowedUserIds as jsonb), cast(:allowedEmails as jsonb), :by, :at,
                        :by, :at, 0)
                """).param("id", c.id()).param("name", c.name()).param("code", c.promoCode())
                .param("days", c.trialDays()).param("from", Sql.ts(c.signupFrom())).param("to", Sql.ts(c.signupTo()))
                .param("kind", c.kind() == null ? null : c.kind().name()).param("plans", json.write(c.eligiblePlans()))
                .param("max", c.maxRedemptions()).param("status", c.status().name())
                .param("targetType", c.targetType().name())
                .param("allowedUserIds", json.write(c.allowedUserIds()))
                .param("allowedEmails", json.write(c.allowedEmails()))
                .param("by", c.createdBy()).param("at", Sql.ts(c.createdAt())).update();
    }

    @Override
    public boolean update(TrialCampaign c) {
        return jdbc.sql("""
                update trial_campaign set name = :name, promo_code = :code, trial_days = :days, signup_from = :from,
                    signup_to = :to, org_kind = :kind, eligible_plans = cast(:plans as jsonb), max_redemptions = :max,
                    status = :status, target_type = :targetType, allowed_user_ids = cast(:allowedUserIds as jsonb),
                    allowed_emails = cast(:allowedEmails as jsonb), updated_by = :by, updated_at = :at,
                    version = version + 1
                where id = :id and version = :version
                """).param("id", c.id()).param("name", c.name()).param("code", c.promoCode())
                .param("days", c.trialDays()).param("from", Sql.ts(c.signupFrom())).param("to", Sql.ts(c.signupTo()))
                .param("kind", c.kind() == null ? null : c.kind().name()).param("plans", json.write(c.eligiblePlans()))
                .param("max", c.maxRedemptions()).param("status", c.status().name())
                .param("targetType", c.targetType().name())
                .param("allowedUserIds", json.write(c.allowedUserIds()))
                .param("allowedEmails", json.write(c.allowedEmails()))
                .param("by", c.updatedBy()).param("at", Sql.ts(c.updatedAt())).param("version", c.version())
                .update() == 1;
    }

    @Override
    public Set<UUID> redeemedCampaignIds(String userId, String orgId) {
        if (userId == null && orgId == null) {
            return Set.of();
        }
        List<UUID> ids = jdbc.sql("""
                select distinct campaign_id from trial_campaign_redemption
                where (:user is not null and user_id = :user) or (:org is not null and org_id = :org)
                """).param("user", userId).param("org", orgId).query(UUID.class).list();
        return new HashSet<>(ids);
    }

    @Override
    public boolean hasRedeemed(UUID id, String userId, String orgId) {
        if (userId == null && orgId == null) {
            return false;
        }
        return Boolean.TRUE.equals(jdbc.sql("""
                select exists(select 1 from trial_campaign_redemption
                              where campaign_id = :id
                                and ((:user is not null and user_id = :user) or (:org is not null and org_id = :org)))
                """).param("id", id).param("user", userId).param("org", orgId).query(Boolean.class).single());
    }

    @Override
    public boolean redeem(UUID id, String orgId, String userId, String email, Instant redeemedAt) {
        int updated = jdbc.sql("""
                update trial_campaign set redemptions = redemptions + 1
                where id = :id and status = 'ACTIVE'
                  and (max_redemptions is null or redemptions < max_redemptions)
                  and not exists (
                      select 1 from trial_campaign_redemption r
                      where r.campaign_id = :id
                        and ((:user is not null and r.user_id = :user) or (:org is not null and r.org_id = :org))
                  )
                """).param("id", id).param("user", userId).param("org", orgId).update();
        if (updated == 0) {
            return false;
        }
        jdbc.sql("""
                insert into trial_campaign_redemption (id, campaign_id, org_id, user_id, email, redeemed_at)
                values (:rid, :id, :org, :user, :email, :at)
                """).param("rid", UUID.randomUUID()).param("id", id).param("org", orgId)
                .param("user", userId).param("email", TrialCampaign.normaliseEmail(email))
                .param("at", Sql.ts(redeemedAt)).update();
        return true;
    }

    @Override
    public boolean redeem(UUID id) {
        return jdbc.sql("update trial_campaign set redemptions = redemptions + 1 where id = :id and status = 'ACTIVE' "
                + "and (max_redemptions is null or redemptions < max_redemptions)").param("id", id).update() == 1;
    }

    private TrialCampaign map(ResultSet rs, int n) throws SQLException {
        String kind = rs.getString("org_kind");
        String target = rs.getString("target_type");
        return new TrialCampaign(rs.getObject("id", UUID.class), rs.getString("name"), rs.getString("promo_code"),
                rs.getInt("trial_days"), Sql.instant(rs, "signup_from"), Sql.instant(rs, "signup_to"),
                kind == null ? null : OrgKind.valueOf(kind), json.strings(rs.getString("eligible_plans")),
                Sql.integer(rs, "max_redemptions"), rs.getInt("redemptions"),
                CampaignStatus.valueOf(rs.getString("status")),
                target == null ? CampaignTarget.GENERIC : CampaignTarget.valueOf(target),
                json.strings(rs.getString("allowed_user_ids")), json.strings(rs.getString("allowed_emails")),
                rs.getString("created_by"), Sql.instant(rs, "created_at"), rs.getString("updated_by"),
                Sql.instant(rs, "updated_at"), rs.getLong("version"));
    }
}
