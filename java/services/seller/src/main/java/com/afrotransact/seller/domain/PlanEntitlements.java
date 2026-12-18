package com.afrotransact.seller.domain;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * What a plan lets an organisation do. Staff configure it per plan in {@code limits}; a capability that is not
 * switched on is not offered to the plan's members at all (the BFF refuses it and Seller Center does not show it):
 * <ul>
 *   <li>{@code listings}: the most live listings (a number, or {@code unlimited}; absent = unlimited);</li>
 *   <li>{@code bulkUpload}: {@code true} when listings can be uploaded in bulk (CSV/Excel import);</li>
 *   <li>{@code imageLibrary}: {@code true} when the bulk image library is included;</li>
 *   <li>{@code coupons}: {@code true} when the seller can create coupon codes for their listings;</li>
 *   <li>{@code absorbStripeFees}: {@code true} when AfroTransact absorbs Stripe processing fees out of commission;</li>
 *   <li>{@code lolaTier}: {@code NONE} (default when absent — no AI bot or AI listing writer), {@code ESSENTIALS},
 *       {@code GROWTH} or {@code PRO}. AI listing writer availability and daily quotas derive strictly from this tier
 *       and platform {@link AiTierLimits}.</li>
 * </ul>
 * There is no limit on users. Any other key in {@code limits} is shown as plan information only.
 *
 * @param listings the live-listing cap, null when unlimited
 */
public record PlanEntitlements(Long listings, LolaTier lolaTier, boolean bulkUpload, boolean imageLibrary,
                               boolean coupons, boolean absorbStripeFees) {

    public static final String LISTINGS = "listings";
    public static final String BULK_UPLOAD = "bulkUpload";
    public static final String IMAGE_LIBRARY = "imageLibrary";
    public static final String COUPONS = "coupons";
    public static final String ABSORB_STRIPE_FEES = "absorbStripeFees";
    public static final String LOLA_TIER = "lolaTier";
    public static final String UNLIMITED = "unlimited";
    /** The largest listing cap staff can set (use {@code unlimited} beyond it). */
    public static final long MAX_LISTINGS = 10_000_000L;

    /** Lola's tiers; NONE switches both Lola AI chat and the AI listing writer off for the plan. */
    public enum LolaTier { NONE, ESSENTIALS, GROWTH, PRO }

    /** What a plan with no entitlements configured gives: nothing capped, no extras, no AI ({@code NONE}). */
    public static final PlanEntitlements NONE = new PlanEntitlements(null, LolaTier.NONE, false, false, false, false);

    public PlanEntitlements {
        lolaTier = lolaTier == null ? LolaTier.NONE : lolaTier;
    }

    /** Reads the entitlements from a plan's limits; a missing or malformed tier fails closed to {@code NONE}. */
    public static PlanEntitlements of(Map<String, String> limits) {
        if (limits == null || limits.isEmpty()) {
            return NONE;
        }
        return new PlanEntitlements(parseListings(limits.get(LISTINGS)), parseTier(limits.get(LOLA_TIER)),
                flag(limits.get(BULK_UPLOAD)), flag(limits.get(IMAGE_LIBRARY)),
                flag(limits.get(COUPONS)), flag(limits.get(ABSORB_STRIPE_FEES)));
    }

    /** Whether {@code live} listings leave room for another one. */
    public boolean allowsAnotherListing(long live) {
        return listings == null || live < listings;
    }

    /** Whether Lola is enabled for this plan under default settings. */
    public boolean lolaIncluded() {
        return lolaIncluded(AiTierLimits.DEFAULT);
    }

    /** Whether Lola is enabled for this plan under the active {@link AiTierLimits}. */
    public boolean lolaIncluded(AiTierLimits limits) {
        return lolaTier != LolaTier.NONE && limits.of(lolaTier).dailyMessages() > 0;
    }

    /** Daily Lola chat messages allowed per seller account under {@code limits}. */
    public int lolaDailyMessages(AiTierLimits limits) {
        return lolaTier == LolaTier.NONE ? 0 : Math.max(0, limits.of(lolaTier).dailyMessages());
    }

    /** Daily AI listing writer drafts allowed per seller account under {@code limits}. */
    public int aiWriterDailyDrafts(AiTierLimits limits) {
        return lolaIncluded(limits) ? Math.max(0, limits.of(lolaTier).dailyWritings()) : 0;
    }

    /** Whether the AI listing writer is available (bound strictly to Lola tier + configured writing quota > 0). */
    public boolean aiListingWriter(AiTierLimits limits) {
        return aiWriterDailyDrafts(limits) > 0;
    }

    /** Feature list under default AI limits. */
    public List<String> featureList() {
        return featureList(AiTierLimits.DEFAULT);
    }

    /**
     * What the plan includes, in plain words, for plan cards and the plan page. Only what is allowed is listed:
     * a capability the plan does not include is not mentioned.
     */
    public List<String> featureList(AiTierLimits limits) {
        List<String> out = new ArrayList<>();
        out.add(listings == null ? "Unlimited listings" : "Up to " + String.format(Locale.ROOT, "%,d", listings)
                + " listings");
        if (bulkUpload) {
            out.add("Bulk upload");
        }
        if (imageLibrary) {
            out.add("Image library");
        }
        if (coupons) {
            out.add("Coupons");
        }
        if (aiListingWriter(limits)) {
            out.add("AI listing writer");
        }
        if (lolaIncluded(limits)) {
            out.add("Lola " + capitalise(lolaTier.name()) + " assistant");
        }
        if (absorbStripeFees) {
            out.add("Stripe processing fees included");
        }
        return out;
    }

    /** Field errors of the entitlement keys in {@code limits} (empty when they are valid). */
    public static Map<String, String> validate(Map<String, String> limits) {
        Map<String, String> errors = new LinkedHashMap<>();
        String l = limits.get(LISTINGS);
        if (l != null && !UNLIMITED.equalsIgnoreCase(l.trim())) {
            Long n = number(l);
            if (n == null || n < 0 || n > MAX_LISTINGS) {
                errors.put("limits.listings", "A number from 0 to " + MAX_LISTINGS + ", or unlimited");
            }
        }
        for (String key : List.of(BULK_UPLOAD, IMAGE_LIBRARY, COUPONS, ABSORB_STRIPE_FEES)) {
            String v = limits.get(key);
            if (v != null && !"true".equalsIgnoreCase(v) && !"false".equalsIgnoreCase(v)) {
                errors.put("limits." + key, "true or false");
            }
        }
        String tier = limits.get(LOLA_TIER);
        if (tier != null && !tier.isBlank() && parseTierExact(tier) == null) {
            errors.put("limits.lolaTier", "NONE, ESSENTIALS, GROWTH or PRO");
        }
        return errors;
    }

    private static boolean flag(String raw) {
        return "true".equalsIgnoreCase(raw);
    }

    private static String capitalise(String s) {
        return s.charAt(0) + s.substring(1).toLowerCase(Locale.ROOT);
    }

    private static Long parseListings(String raw) {
        if (raw == null || UNLIMITED.equalsIgnoreCase(raw.trim())) {
            return null;
        }
        Long n = number(raw);
        return n == null || n < 0 ? null : n;
    }

    private static Long number(String raw) {
        try {
            return Long.parseLong(raw.trim().replace(",", ""));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static LolaTier parseTier(String raw) {
        LolaTier parsed = parseTierExact(raw);
        return parsed == null ? LolaTier.NONE : parsed;
    }

    private static LolaTier parseTierExact(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return LolaTier.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
