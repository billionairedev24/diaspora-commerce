package com.afrotransact.payments.port;

import java.util.Map;
import java.util.Optional;

import com.afrotransact.payments.domain.OrgPlan;

/** payments' projection of organisations' current plans (seller.subscription.changed). */
public interface OrgPlanRepository {

    Optional<OrgPlan> find(String orgId);

    /**
     * Stores the plan unless the stored one is newer ({@code occurredAt}); an event always replaces a fallback read of
     * the same moment. Returns whether it was stored.
     */
    boolean upsertIfNewer(OrgPlan plan);

    /** Cached per-plan Stripe fee absorption flags (`planCode` lower-case -> boolean). */
    default Map<String, Boolean> absorptions() {
        return Map.of();
    }

    /** Upserts the latest per-plan Stripe fee absorption flags for offline fallback. */
    default void saveAbsorptions(Map<String, Boolean> map) {
    }
}
