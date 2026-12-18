package com.afrotransact.seller.domain;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Configurable daily quotas (per seller account, UTC day) bound to each Lola plan tier.
 * {@link PlanEntitlements.LolaTier#NONE} always yields 0 messages and 0 AI listing writings.
 */
public record AiTierLimits(TierQuota essentials, TierQuota growth, TierQuota pro) {

    public static final int MAX_DAILY_MESSAGES = 5_000;
    public static final int MAX_DAILY_WRITINGS = 1_000;

    public static final TierQuota ZERO = new TierQuota(0, 0);
    public static final AiTierLimits DEFAULT = new AiTierLimits(
            new TierQuota(15, 0),
            new TierQuota(100, 20),
            new TierQuota(400, 100));

    public AiTierLimits {
        essentials = essentials == null ? DEFAULT.essentials() : essentials;
        growth = growth == null ? DEFAULT.growth() : growth;
        pro = pro == null ? DEFAULT.pro() : pro;
    }

    /** Daily quotas for {@code tier}; NONE and null always resolve to 0. */
    public TierQuota of(PlanEntitlements.LolaTier tier) {
        if (tier == null) {
            return ZERO;
        }
        return switch (tier) {
            case NONE -> ZERO;
            case ESSENTIALS -> essentials;
            case GROWTH -> growth;
            case PRO -> pro;
        };
    }

    /** Field validation errors for admin settings updates. */
    public Map<String, String> validate() {
        Map<String, String> errors = new LinkedHashMap<>();
        validateTier("aiLimits.essentials", essentials, errors);
        validateTier("aiLimits.growth", growth, errors);
        validateTier("aiLimits.pro", pro, errors);
        return errors;
    }

    private static void validateTier(String prefix, TierQuota q, Map<String, String> errors) {
        if (q.dailyMessages() < 0 || q.dailyMessages() > MAX_DAILY_MESSAGES) {
            errors.put(prefix + ".dailyMessages", "Enter 0 to " + MAX_DAILY_MESSAGES);
        }
        if (q.dailyWritings() < 0 || q.dailyWritings() > MAX_DAILY_WRITINGS) {
            errors.put(prefix + ".dailyWritings", "Enter 0 to " + MAX_DAILY_WRITINGS);
        }
    }

    /** Daily message and AI listing-writer quotas for one active Lola tier. */
    public record TierQuota(int dailyMessages, int dailyWritings) {
    }
}
