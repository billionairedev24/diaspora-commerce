package com.afrotransact.seller.port;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import com.afrotransact.seller.domain.TrialCampaign;

/** Trial campaigns (staff-managed). */
public interface TrialCampaignRepository {

    List<TrialCampaign> list();

    /** ACTIVE campaigns (the caller filters by window, plan, target and code). */
    List<TrialCampaign> active();

    Optional<TrialCampaign> find(UUID id);

    Optional<TrialCampaign> byPromoCode(String code);

    void insert(TrialCampaign c);

    /** Optimistic locking on {@code c.version()}; false when another change won. */
    boolean update(TrialCampaign c);

    /** Campaign IDs already redeemed by this user or organisation. */
    Set<UUID> redeemedCampaignIds(String userId, String orgId);

    /** Whether this user or organisation already redeemed {@code id}. */
    boolean hasRedeemed(UUID id, String userId, String orgId);

    /** Atomically checks ACTIVE/cap/per-user uniqueness, records redemption, and increments {@code redemptions}. */
    boolean redeem(UUID id, String orgId, String userId, String email, Instant redeemedAt);

    /** Counts a redemption unless paused/ended/full; false when it cannot be redeemed. */
    boolean redeem(UUID id);
}
