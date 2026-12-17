package com.afrotransact.seller.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import com.afrotransact.platform.security.Actor;
import com.afrotransact.platform.web.error.ConflictException;
import com.afrotransact.platform.web.error.NotFoundException;
import com.afrotransact.seller.domain.CampaignInput;
import com.afrotransact.seller.domain.CampaignStatus;
import com.afrotransact.seller.domain.OrgKind;
import com.afrotransact.seller.domain.Plan;
import com.afrotransact.seller.domain.SellerRuleViolation;
import com.afrotransact.seller.domain.TrialCampaign;
import com.afrotransact.seller.domain.TrialDecision;
import com.afrotransact.seller.port.TrialCampaignRepository;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class TrialServiceImpl implements TrialService {

    private final TrialCampaignRepository campaigns;
    private final AccessGuard access;
    private final Clock clock;

    TrialServiceImpl(TrialCampaignRepository campaigns, AccessGuard access, Clock clock) {
        this.campaigns = campaigns;
        this.access = access;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public List<TrialCampaign> campaigns() {
        access.staffAny(SellerPermissions.PLANS_MANAGE, SellerPermissions.BILLING, SellerPermissions.BILLING_ADJUST);
        return campaigns.list();
    }

    @Override
    @Transactional
    public TrialCampaign create(CampaignInput in) {
        Actor actor = access.staff(SellerPermissions.PLANS_MANAGE);
        in.validate();
        Instant now = Instant.now(clock);
        TrialCampaign c = new TrialCampaign(UUID.randomUUID(), in.name().trim(), in.promoCode(), in.trialDays(),
                in.signupFrom(), in.signupTo(), in.kind(), in.eligiblePlans(), in.maxRedemptions(), 0,
                in.status() == null ? CampaignStatus.ACTIVE : in.status(), in.targetType(), in.allowedUserIds(),
                in.allowedEmails(), actor.subject(), now, actor.subject(), now, 0);
        try {
            campaigns.insert(c);
        } catch (DuplicateKeyException e) {
            throw duplicateCode();
        }
        return campaigns.find(c.id()).orElseThrow();
    }

    @Override
    @Transactional
    public TrialCampaign update(UUID id, CampaignInput in, long expectedVersion) {
        Actor actor = access.staff(SellerPermissions.PLANS_MANAGE);
        in.validate();
        TrialCampaign old = campaign(id);
        if (in.maxRedemptions() != null && in.maxRedemptions() < old.redemptions()) {
            throw new SellerRuleViolation("seller.invalid-campaign",
                    "Max redemptions cannot be below already-completed redemptions (" + old.redemptions() + ")",
                    Map.of("maxRedemptions", "At least " + old.redemptions()));
        }
        TrialCampaign next = new TrialCampaign(id, in.name().trim(), in.promoCode(), in.trialDays(), in.signupFrom(),
                in.signupTo(), in.kind(), in.eligiblePlans(), in.maxRedemptions(), old.redemptions(),
                in.status() == null ? old.status() : in.status(), in.targetType(), in.allowedUserIds(),
                in.allowedEmails(), old.createdBy(), old.createdAt(), actor.subject(), Instant.now(clock),
                expectedVersion);
        try {
            if (!campaigns.update(next)) {
                throw new ConflictException("seller.concurrent-update", "The campaign changed; reload and retry");
            }
        } catch (DuplicateKeyException e) {
            throw duplicateCode();
        }
        return campaign(id);
    }

    @Override
    @Transactional
    public TrialCampaign setStatus(UUID id, CampaignStatus status) {
        Actor actor = access.staff(SellerPermissions.PLANS_MANAGE);
        TrialCampaign c = campaign(id);
        TrialCampaign next = new TrialCampaign(id, c.name(), c.promoCode(), c.trialDays(), c.signupFrom(),
                c.signupTo(), c.kind(), c.eligiblePlans(), c.maxRedemptions(), c.redemptions(), status,
                c.targetType(), c.allowedUserIds(), c.allowedEmails(), c.createdBy(), c.createdAt(), actor.subject(),
                Instant.now(clock), c.version());
        if (!campaigns.update(next)) {
            throw new ConflictException("seller.concurrent-update", "The campaign changed; reload and retry");
        }
        return campaign(id);
    }

    @Override
    public TrialDecision decide(Plan plan, OrgKind kind, Instant signupAt, String promoCode, Integer overrideDays) {
        return decideExcluding(plan, kind, signupAt, promoCode, null, null, null, overrideDays, null);
    }

    @Override
    public TrialDecision decide(Plan plan, OrgKind kind, Instant signupAt, String promoCode, String userId,
                                String email, String orgId, Integer overrideDays) {
        return decideExcluding(plan, kind, signupAt, promoCode, userId, email, orgId, overrideDays, null);
    }

    @Override
    public TrialDecision decideExcluding(Plan plan, OrgKind kind, Instant signupAt, String promoCode, String userId,
                                         String email, String orgId, Integer overrideDays, UUID excludedCampaignId) {
        Instant at = signupAt == null ? Instant.now(clock) : signupAt;
        Set<UUID> redeemed = campaigns.redeemedCampaignIds(userId, orgId);
        List<TrialCampaign> matching = campaigns.active().stream()
                .filter(c -> !c.id().equals(excludedCampaignId))
                .filter(c -> !redeemed.contains(c.id()))
                .filter(c -> c.appliesTo(at, kind, plan.code(), promoCode, userId, email))
                .toList();
        return TrialDecision.decide(plan, overrideDays, matching);
    }

    @Override
    public boolean redeem(UUID campaignId, String orgId, String userId, String email) {
        if (campaignId == null) {
            return false;
        }
        if (userId == null || userId.isBlank()) {
            return campaigns.redeem(campaignId);
        }
        return campaigns.redeem(campaignId, orgId, userId, email, Instant.now(clock));
    }

    @Override
    public boolean redeem(UUID campaignId) {
        return campaigns.redeem(campaignId);
    }

    @Override
    public void requireValidPromo(String code, OrgKind kind, String planCode, Instant at, String userId, String email,
                                  String orgId) {
        String norm = TrialCampaign.normalise(code);
        if (norm == null) {
            return;
        }
        Instant when = at == null ? Instant.now(clock) : at;
        TrialCampaign campaign = campaigns.byPromoCode(norm)
                .orElseThrow(() -> invalidPromo("Promo code " + norm + " isn't valid for this plan",
                        "This code isn't valid for this plan"));
        boolean already = campaigns.hasRedeemed(campaign.id(), userId, orgId);
        Optional<String> reason = campaign.rejectionReason(when, kind, planCode, norm, userId, email, already);
        if (reason.isPresent()) {
            throw invalidPromo(reason.get(), reason.get());
        }
    }

    @Override
    public Optional<TrialCampaign> promo(String code, OrgKind kind, String planCode, Instant at) {
        return campaigns.byPromoCode(code).filter(c -> c.appliesTo(at, kind, planCode, code));
    }

    private TrialCampaign campaign(UUID id) {
        return campaigns.find(id).orElseThrow(() -> new NotFoundException("seller.campaign-not-found",
                "Campaign " + id + " not found"));
    }

    private static SellerRuleViolation duplicateCode() {
        return new SellerRuleViolation("seller.invalid-campaign", "Another campaign uses this promo code",
                Map.of("promoCode", "Already used"));
    }

    private static SellerRuleViolation invalidPromo(String detail, String fieldError) {
        return new SellerRuleViolation("seller.invalid-promo-code", detail, Map.of("promoCode", fieldError));
    }
}
