package com.afrotransact.seller.domain;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Staff input for a trial campaign. */
public record CampaignInput(String name, String promoCode, Integer trialDays, Instant signupFrom, Instant signupTo,
                            OrgKind kind, List<String> eligiblePlans, Integer maxRedemptions, CampaignStatus status,
                            CampaignTarget targetType, List<String> allowedUserIds, List<String> allowedEmails) {

    private static final Pattern CODE = Pattern.compile("[A-Z0-9][A-Z0-9_-]{2,39}");
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}$");
    private static final int MAX_TARGETS = 50;

    public CampaignInput {
        eligiblePlans = eligiblePlans == null ? List.of() : List.copyOf(eligiblePlans);
        promoCode = TrialCampaign.normalise(promoCode);
        targetType = targetType == null ? CampaignTarget.GENERIC : targetType;
        allowedUserIds = TrialCampaign.normaliseIds(allowedUserIds);
        allowedEmails = TrialCampaign.normaliseEmails(allowedEmails);
    }

    /** Backwards-compatible constructor for generic campaigns. */
    public CampaignInput(String name, String promoCode, Integer trialDays, Instant signupFrom, Instant signupTo,
                         OrgKind kind, List<String> eligiblePlans, Integer maxRedemptions, CampaignStatus status) {
        this(name, promoCode, trialDays, signupFrom, signupTo, kind, eligiblePlans, maxRedemptions, status,
                CampaignTarget.GENERIC, List.of(), List.of());
    }

    /** 422 seller.invalid-campaign with every field error. */
    public void validate() {
        Map<String, String> e = new LinkedHashMap<>();
        if (name == null || name.isBlank() || name.length() > 120) {
            e.put("name", "A name of up to 120 characters");
        }
        if (trialDays == null || trialDays < 1 || trialDays > 365) {
            e.put("trialDays", "1 to 365 days");
        }
        if (promoCode != null && !CODE.matcher(promoCode).matches()) {
            e.put("promoCode", "3–40 letters, digits, - or _");
        }
        if (targetType == CampaignTarget.SPECIFIC) {
            if (promoCode == null) {
                e.put("promoCode", "Specific campaigns require a promo code");
            }
            if (allowedUserIds.isEmpty() && allowedEmails.isEmpty()) {
                e.put("allowedEmails", "Add at least one account email or user ID");
            }
        } else {
            if (!allowedUserIds.isEmpty() || !allowedEmails.isEmpty()) {
                e.put("targetType", "Generic campaigns cannot list allowed users or emails");
            }
            if (promoCode == null && signupFrom == null && signupTo == null) {
                e.put("signupFrom", "Give a promo code, a sign-up window, or both");
            }
        }
        if (allowedUserIds.size() > MAX_TARGETS) {
            e.put("allowedUserIds", "At most " + MAX_TARGETS + " user IDs");
        } else if (allowedUserIds.stream().anyMatch(id -> id.length() > 120)) {
            e.put("allowedUserIds", "User IDs are at most 120 characters");
        }
        if (allowedEmails.size() > MAX_TARGETS) {
            e.put("allowedEmails", "At most " + MAX_TARGETS + " emails");
        } else if (allowedEmails.stream().anyMatch(em -> !EMAIL.matcher(em).matches() || em.length() > 320)) {
            e.put("allowedEmails", "Enter valid email addresses");
        }
        if (signupFrom != null && signupTo != null && !signupTo.isAfter(signupFrom)) {
            e.put("signupTo", "Ends after it starts");
        }
        if (maxRedemptions != null && maxRedemptions < 1) {
            e.put("maxRedemptions", "At least 1");
        }
        if (!e.isEmpty()) {
            throw new SellerRuleViolation("seller.invalid-campaign", "Check the campaign: "
                    + String.join(", ", e.keySet()), e);
        }
    }
}
