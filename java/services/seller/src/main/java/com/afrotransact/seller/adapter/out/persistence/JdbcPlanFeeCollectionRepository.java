package com.afrotransact.seller.adapter.out.persistence;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.afrotransact.seller.domain.AiTierLimits;
import com.afrotransact.seller.domain.PlanFeeCollection;
import com.afrotransact.seller.port.PlanFeeCollectionRepository;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcPlanFeeCollectionRepository implements PlanFeeCollectionRepository {

    static final String DEFAULT_KEY = "plan_fee_collection_default";
    private static final String AI_ESSENTIALS_MESSAGES = "ai_essentials_messages";
    private static final String AI_ESSENTIALS_WRITINGS = "ai_essentials_writings";
    private static final String AI_GROWTH_MESSAGES = "ai_growth_messages";
    private static final String AI_GROWTH_WRITINGS = "ai_growth_writings";
    private static final String AI_PRO_MESSAGES = "ai_pro_messages";
    private static final String AI_PRO_WRITINGS = "ai_pro_writings";

    private final JdbcClient jdbc;

    JdbcPlanFeeCollectionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public PlatformDefault platformDefault() {
        return jdbc.sql("select value, updated_by, updated_at from billing_setting where key = :k")
                .param("k", DEFAULT_KEY)
                .query((rs, n) -> new PlatformDefault(PlanFeeCollection.valueOf(rs.getString("value")),
                        rs.getString("updated_by"), Sql.instant(rs, "updated_at")))
                .optional().orElse(new PlatformDefault(PlanFeeCollection.EARNINGS_FIRST, "system", null));
    }

    @Override
    public void setPlatformDefault(PlanFeeCollection mode, String actor, Instant at) {
        upsertSetting(DEFAULT_KEY, mode.name(), actor, at);
    }

    @Override
    public AiTierLimits aiTierLimits() {
        Map<String, String> values = new LinkedHashMap<>();
        jdbc.sql("select key, value from billing_setting where key like 'ai\\_%' escape '\\'")
                .query(rs -> {
                    values.put(rs.getString("key"), rs.getString("value"));
                });
        return new AiTierLimits(
                new AiTierLimits.TierQuota(
                        parseInt(values.get(AI_ESSENTIALS_MESSAGES), AiTierLimits.DEFAULT.essentials().dailyMessages()),
                        parseInt(values.get(AI_ESSENTIALS_WRITINGS), AiTierLimits.DEFAULT.essentials().dailyWritings())),
                new AiTierLimits.TierQuota(
                        parseInt(values.get(AI_GROWTH_MESSAGES), AiTierLimits.DEFAULT.growth().dailyMessages()),
                        parseInt(values.get(AI_GROWTH_WRITINGS), AiTierLimits.DEFAULT.growth().dailyWritings())),
                new AiTierLimits.TierQuota(
                        parseInt(values.get(AI_PRO_MESSAGES), AiTierLimits.DEFAULT.pro().dailyMessages()),
                        parseInt(values.get(AI_PRO_WRITINGS), AiTierLimits.DEFAULT.pro().dailyWritings())));
    }

    @Override
    public void setAiTierLimits(AiTierLimits limits, String actor, Instant at) {
        upsertSetting(AI_ESSENTIALS_MESSAGES, String.valueOf(limits.essentials().dailyMessages()), actor, at);
        upsertSetting(AI_ESSENTIALS_WRITINGS, String.valueOf(limits.essentials().dailyWritings()), actor, at);
        upsertSetting(AI_GROWTH_MESSAGES, String.valueOf(limits.growth().dailyMessages()), actor, at);
        upsertSetting(AI_GROWTH_WRITINGS, String.valueOf(limits.growth().dailyWritings()), actor, at);
        upsertSetting(AI_PRO_MESSAGES, String.valueOf(limits.pro().dailyMessages()), actor, at);
        upsertSetting(AI_PRO_WRITINGS, String.valueOf(limits.pro().dailyWritings()), actor, at);
    }

    private void upsertSetting(String key, String value, String actor, Instant at) {
        jdbc.sql("""
                insert into billing_setting (key, value, updated_by, updated_at) values (:k, :v, :a, :at)
                on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by,
                    updated_at = excluded.updated_at, version = billing_setting.version + 1
                """).param("k", key).param("v", value).param("a", actor).param("at", Sql.ts(at))
                .update();
    }

    private static int parseInt(String raw, int fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        try {
            return Math.max(0, Integer.parseInt(raw.trim()));
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    @Override
    public void recordChange(Change c) {
        jdbc.sql("""
                insert into plan_fee_collection_change (id, org_id, previous, mode, source, actor_id, reason_code,
                                                        note, applies_from, created_at)
                values (:id, :o, :p, :m, :s, :a, :r, :n, :from, :at)
                """).param("id", c.id()).param("o", c.orgId())
                .param("p", c.previous() == null ? null : c.previous().name()).param("m", c.mode().name())
                .param("s", c.source()).param("a", c.actorId()).param("r", c.reasonCode()).param("n", c.note())
                .param("from", Sql.ts(c.appliesFrom())).param("at", Sql.ts(c.createdAt())).update();
    }

    @Override
    public List<Change> changes(String orgId, int limit) {
        return jdbc.sql("select * from plan_fee_collection_change where org_id = :o order by created_at desc, id "
                        + "limit :l").param("o", orgId).param("l", limit).query(this::change).list();
    }

    private Change change(ResultSet rs, int n) throws SQLException {
        String previous = rs.getString("previous");
        return new Change(rs.getObject("id", UUID.class), rs.getString("org_id"),
                previous == null ? null : PlanFeeCollection.valueOf(previous),
                PlanFeeCollection.valueOf(rs.getString("mode")), rs.getString("source"), rs.getString("actor_id"),
                rs.getString("reason_code"), rs.getString("note"), Sql.instant(rs, "applies_from"),
                Sql.instant(rs, "created_at"));
    }
}
