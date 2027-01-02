package com.afrotransact.seller.application;

import java.time.Instant;
import java.util.List;

import com.afrotransact.seller.domain.Application;
import com.afrotransact.seller.domain.DocumentAccess;
import com.afrotransact.seller.domain.FirstCharge;
import com.afrotransact.seller.domain.OnboardingStep;
import com.afrotransact.seller.domain.TimelineEntry;

/**
 * An application as one viewer may see it. The tax ID is never present in clear unless {@code pii == FULL}.
 *
 * @param taxIdMasked e.g. {@code •••-••-6789}
 * @param taxIdFull      formatted tax ID, only for {@link PiiLevel#FULL}
 * @param workflow       who holds the application and for how long (staff views only)
 * @param planFeeOptions whether the Plan step offers paying the plan from sales, and the platform default (S298)
 */
public record ApplicationView(Application application, PiiLevel pii, String taxIdMasked, String taxIdFull,
                              List<OnboardingStep> steps, List<OnboardingStep> completedSteps,
                              FirstCharge firstCharge, String planName, List<DocumentRef> documents,
                              List<TimelineEntry> timeline, List<DocumentAccess> accessLog,
                              PlanFeeCollectionService.Options planFeeOptions, ApplicationCaseView workflow, Instant deletedAt) {

    public ApplicationView(Application application, PiiLevel pii, String taxIdMasked, String taxIdFull,
                           List<OnboardingStep> steps, List<OnboardingStep> completedSteps, FirstCharge firstCharge,
                           String planName, List<DocumentRef> documents, List<TimelineEntry> timeline,
                           List<DocumentAccess> accessLog, PlanFeeCollectionService.Options planFeeOptions) {
        this(application, pii, taxIdMasked, taxIdFull, steps, completedSteps, firstCharge, planName, documents,
                timeline, accessLog, planFeeOptions, null, null);
    }

    /** The same view with who holds the application (staff only). */
    public ApplicationView withWorkflow(ApplicationCaseView next) {
        return new ApplicationView(application, pii, taxIdMasked, taxIdFull, steps, completedSteps, firstCharge,
                planName, documents, timeline, accessLog, planFeeOptions, next, deletedAt);
    }

    /** The same view saying when the application was deleted (staff only; null when it is not). */
    public ApplicationView withDeletedAt(Instant when) {
        return new ApplicationView(application, pii, taxIdMasked, taxIdFull, steps, completedSteps, firstCharge,
                planName, documents, timeline, accessLog, planFeeOptions, workflow, when);
    }

    public ApplicationView {
        steps = List.copyOf(steps);
        completedSteps = List.copyOf(completedSteps);
        documents = List.copyOf(documents);
        timeline = List.copyOf(timeline);
        accessLog = List.copyOf(accessLog);
    }
}
