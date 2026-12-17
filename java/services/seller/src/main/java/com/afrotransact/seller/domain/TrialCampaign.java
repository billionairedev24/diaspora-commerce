package com.afrotransact.seller.domain;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

/**
 * A trial override for sign-ups in a window ({@code signupFrom}–{@code signupTo}) and/or with a promo code, e.g.
 * "60-day trial for sign-ups in October" or a user-bound promo code for one invited seller. Without a promo code it
 * applies to every sign-up in the window; when {@link CampaignTarget#SPECIFIC}, it requires a promo code and applies
 * only to the listed user IDs or verified account emails.
 *
 * @param eligiblePlans  plan codes it applies to (empty = every paid plan)
 * @param targetType     {@link CampaignTarget#GENERIC} for all eligible applicants, {@link CampaignTarget#SPECIFIC} for targeted accounts
 * @param allowedUserIds identity user IDs allowed to redeem when {@code SPECIFIC}
 * @param allowedEmails  lowercase verified account emails allowed to redeem when {@code SPECIFIC}
 */
public record TrialCampaign(UUID id, String name, String promoCode, int trialDays, Instant signupFrom,
                            Instant signupTo, OrgKind kind, List<String> eligiblePlans, Integer maxRedemptions,
                            int redemptions, CampaignStatus status, CampaignTarget targetType,
                            List<String> allowedUserIds, List<String> allowedEmails, String createdBy,
                            Instant createdAt, String updatedBy, Instant updatedAt, long version) {

    public TrialCampaign {
        eligiblePlans = eligiblePlans == null ? List.of() : List.copyOf(eligiblePlans);
        promoCode = normalise(promoCode);
        targetType = targetType == null ? CampaignTarget.GENERIC : targetType;
        allowedUserIds = normaliseIds(allowedUserIds);
        allowedEmails = normaliseEmails(allowedEmails);
    }

    /** Backwards-compatible constructor for generic campaigns. */
    public TrialCampaign(UUID id, String name, String promoCode, int trialDays, Instant signupFrom,
                         Instant signupTo, OrgKind kind, List<String> eligiblePlans, Integer maxRedemptions,
                         int redemptions, CampaignStatus status, String createdBy, Instant createdAt,
                         String updatedBy, Instant updatedAt, long version) {
        this(id, name, promoCode, trialDays, signupFrom, signupTo, kind, eligiblePlans, maxRedemptions, redemptions,
                status, CampaignTarget.GENERIC, List.of(), List.of(), createdBy, createdAt, updatedBy, updatedAt,
                version);
    }

    public static String normalise(String code) {
        return code == null || code.isBlank() ? null : code.trim().toUpperCase(Locale.ROOT);
    }

    public static String normaliseEmail(String email) {
        return email == null || email.isBlank() ? null : email.trim().toLowerCase(Locale.ROOT);
    }

    public static List<String> normaliseIds(List<String> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        return ids.stream().filter(s -> s != null && !s.isBlank()).map(String::trim).distinct().toList();
    }

    public static List<String> normaliseEmails(List<String> emails) {
        if (emails == null || emails.isEmpty()) {
            return List.of();
        }
        return emails.stream().map(TrialCampaign::normaliseEmail).filter(s -> s != null).distinct().toList();
    }

    /** Applies to this sign-up without user identity (generic campaigns only). */
    public boolean appliesTo(Instant signupAt, OrgKind orgKind, String planCode, String enteredCode) {
        return appliesTo(signupAt, orgKind, planCode, enteredCode, null, null);
    }

    /** Applies to this sign-up (time, kind, plan, entered promo code and targeted account when SPECIFIC). */
    public boolean appliesTo(Instant signupAt, OrgKind orgKind, String planCode, String enteredCode,
                             String userId, String verifiedEmail) {
        return rejectionReason(signupAt, orgKind, planCode, enteredCode, userId, verifiedEmail, false).isEmpty();
    }

    /** Whether this user/email is permitted to use this campaign. */
    public boolean matchesTarget(String userId, String verifiedEmail) {
        if (targetType == CampaignTarget.GENERIC) {
            return true;
        }
        String uid = userId == null || userId.isBlank() ? null : userId.trim();
        if (uid != null && allowedUserIds.contains(uid)) {
            return true;
        }
        String email = normaliseEmail(verifiedEmail);
        return email != null && allowedEmails.contains(email);
    }

    /** Strict rejection reason if the campaign does not apply, else empty. */
    public Optional<String> rejectionReason(Instant signupAt, OrgKind orgKind, String planCode, String enteredCode,
                                            String userId, String verifiedEmail, boolean alreadyRedeemed) {
        if (status != CampaignStatus.ACTIVE) {
            return Optional.of("This promo code isn't active");
        }
        if (maxRedemptions != null && redemptions >= maxRedemptions) {
            return Optional.of("This promo code has reached its redemption limit");
        }
        if (alreadyRedeemed) {
            return Optional.of("You have already redeemed this promo code");
        }
        if (signupFrom != null && signupAt.isBefore(signupFrom)) {
            return Optional.of("This promo code isn't open yet");
        }
        if (signupTo != null && !signupAt.isBefore(signupTo)) {
            return Optional.of("This promo code has expired");
        }
        if (kind != null && kind != orgKind) {
            return Optional.of("This promo code isn't valid for this account type");
        }
        if (!eligiblePlans.isEmpty() && !eligiblePlans.contains(planCode)) {
            return Optional.of("This code isn't valid for this plan");
        }
        if (promoCode != null && !promoCode.equals(normalise(enteredCode))) {
            return Optional.of("This code isn't valid for this plan");
        }
        if (!matchesTarget(userId, verifiedEmail)) {
            return Optional.of("This promo code isn't valid for your account");
        }
        return Optional.empty();
    }
}
