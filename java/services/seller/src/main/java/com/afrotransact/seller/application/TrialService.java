package com.afrotransact.seller.application;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.afrotransact.seller.domain.CampaignInput;
import com.afrotransact.seller.domain.CampaignStatus;
import com.afrotransact.seller.domain.OrgKind;
import com.afrotransact.seller.domain.Plan;
import com.afrotransact.seller.domain.TrialCampaign;
import com.afrotransact.seller.domain.TrialDecision;

/**
 * Trials: the plan's default, campaigns (a promo code and/or a sign-up window, staff with plans:manage) and the
 * per-seller override (see {@link BillingAdjustmentService#setTrial}). The chosen length becomes the Stripe
 * subscription's {@code trial_end}.
 */
public interface TrialService {

    List<TrialCampaign> campaigns();

    TrialCampaign create(CampaignInput in);

    /** {@code expectedVersion} is the campaign's version (optimistic locking). */
    TrialCampaign update(UUID id, CampaignInput in, long expectedVersion);

    TrialCampaign setStatus(UUID id, CampaignStatus status);

    /** The trial for a sign-up at {@code signupAt} (generic eligibility; user/org-bound campaigns require identity). */
    TrialDecision decide(Plan plan, OrgKind kind, Instant signupAt, String promoCode, Integer overrideDays);

    /** The trial for an applicant sign-up, enforcing SPECIFIC account targeting and prior-redemption rules. */
    TrialDecision decide(Plan plan, OrgKind kind, Instant signupAt, String promoCode, String userId, String email,
                         String orgId, Integer overrideDays);

    /** Same as {@link #decide(Plan, OrgKind, Instant, String, String, String, String, Integer)}, excluding {@code excludedCampaignId}. */
    default TrialDecision decideExcluding(Plan plan, OrgKind kind, Instant signupAt, String promoCode, String userId,
                                          String email, String orgId, Integer overrideDays, UUID excludedCampaignId) {
        return decide(plan, kind, signupAt, null, userId, email, orgId, overrideDays);
    }

    /** Atomically records redemption at activation for user/org; false if full, inactive, or already redeemed. */
    boolean redeem(UUID campaignId, String orgId, String userId, String email);

    /** Counts a redemption at activation; false when the campaign is full or inactive. */
    boolean redeem(UUID campaignId);

    /** Checks an entered promo code strictly, throwing 422 seller.invalid-promo-code on any violation. */
    void requireValidPromo(String code, OrgKind kind, String planCode, Instant at, String userId, String email,
                           String orgId);

    /** The campaign a promo code names, if it applies to this sign-up. */
    Optional<TrialCampaign> promo(String code, OrgKind kind, String planCode, Instant at);
}
