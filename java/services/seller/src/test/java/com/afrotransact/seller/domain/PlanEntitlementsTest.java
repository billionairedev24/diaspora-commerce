package com.afrotransact.seller.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

/** Plan entitlements fail closed to NONE when AI tier is omitted and derive AI writer availability from lolaTier. */
class PlanEntitlementsTest {

    @Test
    void missingOrOmittedLolaTierDefaultsToNoneWithZeroAi() {
        PlanEntitlements none = PlanEntitlements.of(Map.of());
        assertThat(none.listings()).isNull();
        assertThat(none.lolaTier()).isEqualTo(PlanEntitlements.LolaTier.NONE);
        assertThat(none.lolaIncluded()).isFalse();
        assertThat(none.aiListingWriter(AiTierLimits.DEFAULT)).isFalse();
        assertThat(none.lolaDailyMessages(AiTierLimits.DEFAULT)).isZero();
        assertThat(none.aiWriterDailyDrafts(AiTierLimits.DEFAULT)).isZero();
        assertThat(none.allowsAnotherListing(1_000_000)).isTrue();
    }

    @Test
    void aiListingWriterAvailabilityIsBoundToLolaTierAndConfiguredSettings() {
        PlanEntitlements growth = PlanEntitlements.of(Map.of("listings", "1,000", "lolaTier", "growth"));
        assertThat(growth.listings()).isEqualTo(1000);
        assertThat(growth.lolaTier()).isEqualTo(PlanEntitlements.LolaTier.GROWTH);
        assertThat(growth.aiListingWriter(AiTierLimits.DEFAULT)).isTrue();
        assertThat(growth.lolaDailyMessages(AiTierLimits.DEFAULT)).isEqualTo(100);
        assertThat(growth.aiWriterDailyDrafts(AiTierLimits.DEFAULT)).isEqualTo(20);
        assertThat(growth.allowsAnotherListing(999)).isTrue();
        assertThat(growth.allowsAnotherListing(1000)).as("the 1,001st is over the cap").isFalse();

        // Setting dailyWritings = 0 in settings switches AI writer off without changing plan limits
        AiTierLimits zeroWritings = new AiTierLimits(
                new AiTierLimits.TierQuota(15, 0),
                new AiTierLimits.TierQuota(50, 0),
                new AiTierLimits.TierQuota(200, 25));
        assertThat(growth.aiListingWriter(zeroWritings)).isFalse();
        assertThat(growth.lolaDailyMessages(zeroWritings)).isEqualTo(50);

        PlanEntitlements essentials = PlanEntitlements.of(Map.of("lolaTier", "ESSENTIALS"));
        assertThat(essentials.lolaIncluded(AiTierLimits.DEFAULT)).isTrue();
        assertThat(essentials.aiListingWriter(AiTierLimits.DEFAULT)).isFalse();
    }

    @Test
    void malformedValuesFailClosedToNoneAndReportErrors() {
        Map<String, String> bad = Map.of("listings", "lots", "lolaTier", "GOLD");
        PlanEntitlements read = PlanEntitlements.of(bad);
        assertThat(read.listings()).isNull();
        assertThat(read.lolaTier()).isEqualTo(PlanEntitlements.LolaTier.NONE);
        assertThat(read.aiListingWriter(AiTierLimits.DEFAULT)).isFalse();
        assertThat(PlanEntitlements.validate(bad)).containsKeys("limits.listings", "limits.lolaTier");
        assertThat(PlanEntitlements.validate(Map.of("listings", "50", "lolaTier", "PRO", "support", "Priority")))
                .isEmpty();
        assertThat(PlanEntitlements.validate(Map.of("listings", "-5"))).containsKey("limits.listings");
        assertThat(PlanEntitlements.validate(Map.of("listings", "99999999999"))).containsKey("limits.listings");
    }

    @Test
    void capabilitiesAreOffUnlessThePlanSwitchesThemOn() {
        PlanEntitlements none = PlanEntitlements.of(Map.of("listings", "50"));
        assertThat(none.bulkUpload()).isFalse();
        assertThat(none.imageLibrary()).isFalse();
        assertThat(none.coupons()).isFalse();
        PlanEntitlements on = PlanEntitlements.of(Map.of("bulkUpload", "true", "imageLibrary", "TRUE", "coupons",
                "true"));
        assertThat(on.bulkUpload()).isTrue();
        assertThat(on.imageLibrary()).isTrue();
        assertThat(on.coupons()).isTrue();
        assertThat(PlanEntitlements.validate(Map.of("bulkUpload", "yes"))).containsKey("limits.bulkUpload");
    }

    @Test
    void theFeatureListNamesOnlyWhatThePlanAllows() {
        assertThat(PlanEntitlements.of(Map.of("listings", "50")).featureList())
                .containsExactly("Up to 50 listings");
        assertThat(PlanEntitlements.of(Map.of("listings", "1,000", "bulkUpload", "true", "imageLibrary", "true",
                "coupons", "true", "lolaTier", "GROWTH")).featureList())
                .containsExactly("Up to 1,000 listings", "Bulk upload", "Image library", "Coupons",
                        "AI listing writer", "Lola Growth assistant");
        assertThat(PlanEntitlements.of(Map.of("listings", "unlimited", "lolaTier", "NONE")).featureList())
                .containsExactly("Unlimited listings");
        assertThat(PlanEntitlements.of(Map.of("listings", "50", "absorbStripeFees", "true", "lolaTier", "NONE"))
                .featureList()).containsExactly("Up to 50 listings", "Stripe processing fees included");
        assertThat(PlanEntitlements.validate(Map.of("absorbStripeFees", "maybe"))).containsKey("limits.absorbStripeFees");
        assertThat(PlanEntitlements.of(Map.of("absorbStripeFees", "true")).absorbStripeFees()).isTrue();
        assertThat(PlanEntitlements.of(Map.of()).absorbStripeFees()).isFalse();
    }

    @Test
    void validatesConfigurableAiTierLimits() {
        assertThat(AiTierLimits.DEFAULT.validate()).isEmpty();
        assertThat(new AiTierLimits(
                new AiTierLimits.TierQuota(-1, 0),
                new AiTierLimits.TierQuota(100, 1001),
                new AiTierLimits.TierQuota(5001, 50)).validate())
                .containsKeys("aiLimits.essentials.dailyMessages", "aiLimits.growth.dailyWritings",
                        "aiLimits.pro.dailyMessages");
    }
}
