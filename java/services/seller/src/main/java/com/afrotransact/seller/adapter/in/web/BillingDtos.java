package com.afrotransact.seller.adapter.in.web;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.afrotransact.seller.application.BillingOverview;
import com.afrotransact.seller.application.EntitlementsService;
import com.afrotransact.seller.application.PlanChangePreview;
import com.afrotransact.seller.application.PlanFeePaymentService;
import com.afrotransact.seller.application.PlanOffer;
import com.afrotransact.seller.domain.PlanAssignment;
import com.afrotransact.seller.domain.AiTierLimits;
import com.afrotransact.seller.domain.ChargeGate;
import com.afrotransact.seller.domain.FirstCharge;
import com.afrotransact.seller.domain.Invoice;
import com.afrotransact.seller.domain.InvoiceLine;
import com.afrotransact.seller.domain.InvoicePayment;
import com.afrotransact.seller.domain.PaymentMethod;
import com.afrotransact.seller.domain.PaymentSource;
import com.afrotransact.seller.domain.PlanChargePolicy;
import com.afrotransact.seller.domain.PlanEntitlements;
import com.afrotransact.seller.domain.PlanFeeDispute;
import com.afrotransact.seller.domain.PlanFeeRefund;
import com.afrotransact.seller.domain.PlanPricing;
import com.afrotransact.seller.domain.PlanQuote;
import com.afrotransact.seller.domain.Subscription;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

/** Plans, billing page, payment methods and invoices. */
final class BillingDtos {

    private BillingDtos() {
    }

    @Schema(name = "PlanPrice", description = "Price of a plan for one cadence; amounts in cents (USD)")
    record PriceView(String cadence, int months, long totalCents, long perMonthCents, long savingCents,
                     String perMonthLabel, String billedLabel, String savingLabel, FirstCharge firstCharge) {

        static PriceView of(PlanQuote q, FirstCharge first, boolean free) {
            return new PriceView(q.cadence().name(), q.cadence().months(), q.totalCents(), q.perMonthCents(),
                    q.savingCents(), free ? "Free" : PlanPricing.usd(q.perMonthCents()) + "/mo",
                    free ? "No subscription fee" : "Billed " + PlanPricing.usd(q.totalCents()) + " "
                            + q.cadence().every(),
                    q.savingCents() > 0 ? "Save " + PlanPricing.usd(q.savingCents()) + " vs monthly" : null, first);
        }
    }

    @Schema(name = "PlanEntitlements", description = "What a plan lets an organisation do; staff set them per plan. "
            + "A capability that is off is not offered to the plan's members at all")
    record EntitlementsView(@Schema(description = "The most live listings; null = unlimited") Long listings,
                            boolean listingsUnlimited,
                            @Schema(description = "Derived strictly from lolaTier and platform AI limits")
                            boolean aiListingWriter,
                            @Schema(allowableValues = {"NONE", "ESSENTIALS", "GROWTH", "PRO"},
                                    description = "What Lola, the seller assistant, can do; NONE = not included")
                            String lolaTier,
                            @Schema(description = "Daily Lola assistant messages per seller account")
                            int lolaDailyMessages,
                            @Schema(description = "Daily AI listing writer drafts per seller account")
                            int aiWriterDailyDrafts,
                            @Schema(description = "Listings can be uploaded in bulk") boolean bulkUpload,
                            @Schema(description = "The bulk image library is included") boolean imageLibrary,
                            @Schema(description = "Coupon codes for the seller's listings are included")
                            boolean coupons,
                            @Schema(description = "AfroTransact absorbs Stripe card processing fees out of commission")
                            boolean absorbStripeFees) {

        static EntitlementsView of(PlanEntitlements e, AiTierLimits limits) {
            AiTierLimits active = limits == null ? AiTierLimits.DEFAULT : limits;
            return new EntitlementsView(e.listings(), e.listings() == null, e.aiListingWriter(active),
                    e.lolaTier().name(), e.lolaDailyMessages(active), e.aiWriterDailyDrafts(active),
                    e.bulkUpload(), e.imageLibrary(), e.coupons(), e.absorbStripeFees());
        }
    }

    @Schema(name = "OrganisationEntitlements", description = "The entitlements of an organisation's plan")
    record OrgEntitlementsResponse(String orgId, String planCode, String planName, EntitlementsView entitlements) {

        static OrgEntitlementsResponse of(EntitlementsService.Entitlements e, AiTierLimits limits) {
            return new OrgEntitlementsResponse(e.orgId(), e.planCode(), e.planName(),
                    EntitlementsView.of(e.plan(), limits));
        }
    }

    @Schema(name = "Plan")
    record PlanResponse(String code, String kind, String name, String tagline, long monthlyCents,
                        @Schema(description = "The trial a sign-up gets today (plan default or a running campaign)")
                        int trialDays, List<String> features, List<PriceView> prices,
                        @Schema(description = "Current version (prices)") int version,
                        @Schema(allowableValues = {"PUBLIC", "HIDDEN", "INVITE_ONLY"}) String visibility,
                        Map<String, String> limits, EntitlementsView entitlements,
                        @Schema(description = "What the plan charges, in words (free months, conditions)")
                        String chargeTerms) {

        static PlanResponse of(PlanOffer o, AiTierLimits aiLimits) {
            var p = o.plan();
            List<PriceView> prices = new ArrayList<>();
            for (int i = 0; i < o.quotes().size(); i++) {
                prices.add(PriceView.of(o.quotes().get(i), o.firstCharges().get(i), p.isFree()));
            }
            PlanEntitlements ent = PlanEntitlements.of(p.limits());
            return new PlanResponse(p.code(), p.kind().name(), p.name(), p.tagline(), p.monthlyCents(), o.trialDays(),
                    ent.featureList(aiLimits), prices, p.version(), p.visibility().name(),
                    p.limits(), EntitlementsView.of(ent, aiLimits), PlanChargePolicy.termsOf(p));
        }
    }

    @Schema(name = "PaymentMethod", description = "Card (brand, last 4, expiry) or bank (name, type, last 4)")
    record PaymentMethodResponse(UUID id, String kind, String brand, String last4, Integer expMonth, Integer expYear,
                                 String bankName, String accountType, boolean verified, boolean receivesPayouts,
                                 boolean isDefault, String label) {

        static PaymentMethodResponse of(PaymentMethod m) {
            return new PaymentMethodResponse(m.id(), m.kind().name(), m.brand(), m.last4(), m.expMonth(),
                    m.expYear(), m.bankName(), m.accountType(), m.verified(), m.receivesPayouts(), m.isDefault(),
                    m.label());
        }
    }

    @Schema(name = "PendingPlanChange", description = "Downgrade or cadence change applied at renewal")
    record PendingChange(String planCode, String planName, String cadence, Instant effectiveAt) {
    }

    @Schema(name = "Billing")
    record BillingResponse(String orgId, String planCode, String planName, String cadence, String status,
                           PriceView price, Instant trialEndsAt, Instant currentPeriodEnd, Instant nextChargeAt,
                           long nextChargeCents, String nextChargeLabel, boolean cancelAtPeriodEnd,
                           PendingChange pendingChange, String dunning, int failedPaymentAttempts,
                           List<PaymentMethodResponse> paymentMethods,
                           @Schema(description = "Plan version (prices) the organisation is on") int planVersion,
                           @Schema(description = "Platform credit the next invoices use first")
                           long creditBalanceCents,
                           @Schema(allowableValues = {"PLAN", "CAMPAIGN", "OVERRIDE", "NONE"}) String trialSource,
                           Integer trialDaysOverride,
                           @Schema(allowableValues = {"EARNINGS_FIRST", "CARD"}, description = "How the plan is paid "
                                   + "(S298); details: GET /v1/orgs/{orgId}/billing/plan-fee-collection")
                           String planFeeCollection,
                           @Schema(description = "A condition staff put on the plan charges, with progress; null "
                                   + "when charges apply as normal") ChargeGateView chargeGate,
                           @Schema(description = "What the plan allows (listing cap, AI writer, Lola tier)")
                           EntitlementsView entitlements) {

        static BillingResponse of(BillingOverview b, AiTierLimits aiLimits) {
            Subscription s = b.subscription();
            PendingChange pending = s.pendingPlanCode() == null ? null : new PendingChange(s.pendingPlanCode(),
                    b.pendingPlan() == null ? null : b.pendingPlan().name(),
                    s.pendingCadence() == null ? null : s.pendingCadence().name(), s.pendingEffectiveAt());
            return new BillingResponse(s.orgId(), s.planCode(), b.plan().name(), s.cadence().name(), s.status().name(),
                    PriceView.of(b.quote(), null, b.plan().isFree()), s.trialEndsAt(), s.currentPeriodEnd(),
                    b.nextChargeAt(), b.nextChargeCents(), b.nextChargeLabel(), s.cancelAtPeriodEnd(), pending,
                    s.dunning().name(), s.failedPaymentAttempts(),
                    b.paymentMethods().stream().map(PaymentMethodResponse::of).toList(), s.planVersion(),
                    b.terms().creditBalanceCents(), b.terms().trialSource() == null ? null
                            : b.terms().trialSource().name(), b.terms().trialDaysOverride(),
                    b.terms().planFeeCollection().name(), ChargeGateView.of(b),
                    EntitlementsView.of(PlanEntitlements.of(b.plan().limits()), aiLimits));
        }
    }

    @Schema(name = "ChargeGate", description = "A condition on the plan charges: START_AFTER (no charge until the "
            + "seller reaches the threshold), WAIVE_WHILE (free while they keep it) or WAIVE_UNTIL (free until a date)")
    record ChargeGateView(@Schema(allowableValues = {"START_AFTER", "WAIVE_WHILE", "WAIVE_UNTIL"}) String mode,
                          @Schema(allowableValues = {"GROSS_SALES", "COMPLETED_ORDERS", "COMPLETED_BOOKINGS",
                                  "ACTIVE_LISTINGS"}) String metric,
                          Long threshold, @Schema(description = "Where the seller is now (cents for sales)")
                          long progress, Instant since, Instant until, String reasonCode, String note,
                          Instant setAt, Instant metAt, @Schema(description = "One sentence for the seller")
                          String label) {

        static ChargeGateView of(BillingOverview b) {
            ChargeGate g = b.terms().chargeGate();
            if (g == null) {
                return null;
            }
            return new ChargeGateView(g.mode().name(), g.metric() == null ? null : g.metric().name(), g.threshold(),
                    b.gateProgress(), g.since(), g.until(), g.reasonCode(), g.note(), g.setAt(), g.metAt(),
                    b.gateLabel());
        }
    }

    @Schema(name = "ChangePlanRequest")
    record ChangePlanRequest(@NotBlank String planCode,
                             @Schema(allowableValues = {"MONTHLY", "QUARTERLY", "ANNUAL"}) String cadence) {
    }

    @Schema(name = "AssignPlanRequest")
    record AssignPlanRequest(@NotBlank String planCode,
                             @Schema(allowableValues = {"MONTHLY", "QUARTERLY", "ANNUAL"}) String cadence,
                             @NotBlank @Schema(description = "Why, at least 10 characters; recorded with the assignment")
                             String reason) {
    }

    @Schema(name = "PlanAssignment")
    record PlanAssignmentResponse(UUID id, String fromPlan, String toPlan, String cadence, String applied,
                                  String reason, String assignedBy, Instant assignedAt) {

        static PlanAssignmentResponse of(PlanAssignment a) {
            return new PlanAssignmentResponse(a.id(), a.fromPlan(), a.toPlan(), a.cadence().name(), a.applied(),
                    a.reason(), a.assignedBy(), a.assignedAt());
        }
    }

    @Schema(name = "ChangePlanResponse", description = "applied: IMMEDIATE_UPGRADE (prorated now), AT_RENEWAL "
            + "(downgrade or cadence change) or NO_CHANGE")
    record ChangePlanResponse(String applied, BillingResponse billing) {
    }

    @Schema(name = "AddPaymentMethodRequest", description = "Tokenised client-side by Stripe.js (card) or Financial "
            + "Connections (bank); only display fields are stored")
    record AddPaymentMethodRequest(@NotBlank String stripePaymentMethodId,
                                   @Schema(allowableValues = {"CARD", "US_BANK_ACCOUNT"}) @NotBlank String kind,
                                   String brand, String last4, Integer expMonth, Integer expYear, String bankName,
                                   String accountType, Boolean makeDefault,
                                   @Schema(description = "The confirmed SetupIntent (seti_…): for a US bank account it "
                                           + "tells whether the account is verified (Financial Connections) or waits "
                                           + "for microdeposits, and carries the ACH mandate")
                                   String setupIntentId) {
    }

    @Schema(name = "InvoiceLine", description = "Plan, proration, usage, coupon or waiver line (S206)")
    record InvoiceLineResponse(@Schema(allowableValues = {"PLAN", "USAGE", "COUPON", "PRORATION", "WAIVER"})
                               String kind, String description, long amountCents, Long quantity, boolean metered,
                               @Schema(allowableValues = {"FBA_STORAGE", "ADS_SPEND", "AI_CREDITS"},
                                       description = "Usage meter of a metered line") String meter,
                               Instant periodStart, Instant periodEnd) {

        static InvoiceLineResponse of(InvoiceLine l) {
            return new InvoiceLineResponse(l.kind(), l.description(), l.amountCents(), l.quantity(), l.metered(),
                    l.meter() == null ? null : l.meter().name(), l.periodStart(), l.periodEnd());
        }
    }

    @Schema(name = "InvoicePayment", description = "What settled part of an invoice, in the order tried: platform "
            + "credit, the seller's earnings (only if they chose that), the saved card or bank, or a waiver")
    record InvoicePaymentResponse(UUID id, @Schema(allowableValues = {"CREDIT", "EARNINGS", "CARD", "WAIVER"})
                                  String source, long amountCents,
                                  @Schema(allowableValues = {"APPLIED", "PENDING", "FAILED", "REVERSED",
                                          "ACTION_REQUIRED"}, description = "PENDING: a bank debit (up to 4 business "
                                          + "days) or card charge in progress; ACTION_REQUIRED: the seller must "
                                          + "confirm it (3-D Secure); REVERSED: taken back (bank return, lost dispute)")
                                  String status,
                                  String note, Instant createdAt) {

        static InvoicePaymentResponse of(InvoicePayment p) {
            return new InvoicePaymentResponse(p.id(), p.source().name(), p.amountCents(), p.status(), p.note(),
                    p.createdAt());
        }
    }

    @Schema(name = "Invoice", description = "A plan invoice AfroTransact issued: the plan for one billing period "
            + "(and metered usage), less coupons and anything a charge condition waived")
    record InvoiceResponse(String id, String number, Instant periodStart, Instant periodEnd, long subtotalCents,
                           long discountCents, long amountDueCents, long amountPaidCents, String currency,
                           @Schema(allowableValues = {"open", "paid", "void", "uncollectible"}) String status,
                           @Schema(allowableValues = {"subscription_create", "subscription_cycle",
                                   "subscription_update"}) String billingReason,
                           String planCode, String cadence, Instant dueAt, Instant paidAt, int attempts,
                           Instant nextAttemptAt, String lastError, Instant createdAt,
                           List<InvoiceLineResponse> lines, List<InvoicePaymentResponse> payments,
                           @Schema(description = "Sum of the metered usage lines") long meteredAmountCents,
                           @Schema(description = "Paid from platform credit") long paidFromCreditCents,
                           @Schema(description = "Paid from the organisation's sales (S298): withheld from its "
                                   + "earnings, only if it chose that") long paidFromSalesCents,
                           @Schema(description = "Paid (or, while open, due) by card or bank") long paidByCardCents,
                           @Schema(description = "Waived by staff") long waivedCents,
                           @Schema(description = "A charge waits for the seller to confirm it (3-D Secure): show "
                                   + "Confirm payment (POST …/invoices/{id}/confirm-payment)") boolean actionRequired,
                           @Schema(description = "A bank debit or card charge is in progress; lastError says which "
                                   + "(\"Bank debit in progress (up to 4 business days)\")") boolean paymentInProgress) {

        static InvoiceResponse of(Invoice i) {
            long card = i.isOpen() ? i.remainingCents() + i.paidBy(PaymentSource.CARD) : i.paidBy(PaymentSource.CARD);
            return new InvoiceResponse(i.id(), i.number(), i.periodStart(), i.periodEnd(), i.subtotalCents(),
                    i.discountCents(), i.amountDueCents(), i.amountPaidCents(), i.currency(), i.status(),
                    i.billingReason(), i.planCode(), i.cadence() == null ? null : i.cadence().name(), i.dueAt(),
                    i.paidAt(), i.attempts(), i.nextAttemptAt(), i.lastError(), i.createdAt(),
                    i.lines().stream().map(InvoiceLineResponse::of).toList(),
                    i.payments().stream().map(InvoicePaymentResponse::of).toList(),
                    i.meteredLines().stream().mapToLong(InvoiceLine::amountCents).sum(),
                    i.paidBy(PaymentSource.CREDIT), i.paidBy(PaymentSource.EARNINGS), card,
                    i.paidBy(PaymentSource.WAIVER),
                    i.payments().stream().anyMatch(p -> InvoicePayment.ACTION_REQUIRED.equals(p.status())),
                    i.payments().stream().anyMatch(p -> InvoicePayment.PENDING.equals(p.status())
                            && p.source() == PaymentSource.CARD));
        }
    }

    @Schema(name = "PaymentConfirmation", description = "Confirm with Stripe.js confirmCardPayment(clientSecret, "
            + "{payment_method}); the invoice settles when Stripe's event arrives. clientSecret is null when the "
            + "payment already succeeded")
    record PaymentConfirmationResponse(String invoiceId, String paymentIntentId, String clientSecret,
                                       String paymentMethodId,
                                       @Schema(allowableValues = {"SUCCEEDED", "PROCESSING", "REQUIRES_ACTION",
                                               "FAILED"}) String status) {

        static PaymentConfirmationResponse of(PlanFeePaymentService.PaymentConfirmation c) {
            return new PaymentConfirmationResponse(c.invoiceId(), c.paymentIntentId(), c.clientSecret(),
                    c.paymentMethodId(), c.status());
        }
    }

    @Schema(name = "PlanFeeRefund", description = "A refund of a plan fee: a credit on the invoice")
    record RefundResponse(UUID id, String invoiceId, String orgId, long amountCents,
                          @Schema(allowableValues = {"PENDING", "SUCCEEDED", "FAILED"}) String status,
                          @Schema(allowableValues = {"STAFF", "DASHBOARD"}) String origin, String reasonCode,
                          String note, String requestedBy, String stripeRefundId, Instant createdAt) {

        static RefundResponse of(PlanFeeRefund r) {
            return new RefundResponse(r.id(), r.invoiceId(), r.orgId(), r.amountCents(), r.status(), r.origin(),
                    r.reasonCode(), r.note(), r.requestedBy(), r.stripeRefundId(), r.createdAt());
        }
    }

    @Schema(name = "PlanFeeDispute", description = "A dispute (chargeback, ACH unauthorised return) on a plan fee")
    record DisputeResponse(UUID id, String stripeDisputeId, String invoiceId, String orgId, long amountCents,
                           String reason, String stripeStatus,
                           @Schema(allowableValues = {"OPEN", "WON", "LOST"}) String outcome,
                           boolean fundsWithdrawn, Instant createdAt, Instant closedAt) {

        static DisputeResponse of(PlanFeeDispute d) {
            return new DisputeResponse(d.id(), d.stripeDisputeId(), d.invoiceId(), d.orgId(), d.amountCents(),
                    d.reason(), d.stripeStatus(), d.outcome(), d.fundsWithdrawn(), d.createdAt(), d.closedAt());
        }
    }

    @Schema(name = "InvoiceAdjustments", description = "Refunds (credits) and disputes of one invoice")
    record AdjustmentsResponse(String invoiceId, long refundedCents, List<RefundResponse> refunds,
                               List<DisputeResponse> disputes) {

        static AdjustmentsResponse of(PlanFeePaymentService.InvoiceAdjustments a) {
            return new AdjustmentsResponse(a.invoiceId(), a.refundedCents(),
                    a.refunds().stream().map(RefundResponse::of).toList(),
                    a.disputes().stream().map(DisputeResponse::of).toList());
        }
    }

    @Schema(name = "PlanFeeRefundRequest", description = "Full or partial refund; reasonCode from the adjustment reason "
            + "codes (OTHER needs a note)")
    record RefundRequest(@Schema(description = "1 to what is left of the payment") long amountCents,
                         @NotBlank String reasonCode, String note) {
    }

    @Schema(name = "PlanChangePreview")
    record PlanChangePreviewResponse(@Schema(allowableValues = {"IMMEDIATE_UPGRADE", "AT_RENEWAL", "NO_CHANGE"})
                                     String change, String planCode, String planName, String cadence,
                                     Instant effectiveAt,
                                     @Schema(description = "Invoiced now: the proration of an upgrade (0 in a trial)")
                                     long amountDueNowCents,
                                     @Schema(description = "The new plan's charge at the next renewal")
                                     long nextChargeCents, Instant nextChargeAt, boolean trialing) {

        static PlanChangePreviewResponse of(PlanChangePreview p) {
            return new PlanChangePreviewResponse(p.change().name(), p.planCode(), p.planName(), p.cadence().name(),
                    p.effectiveAt(), p.amountDueNowCents(), p.nextChargeCents(), p.nextChargeAt(), p.trialing());
        }
    }

    @Schema(name = "BillingSetupIntent")
    record SetupIntentResponse(String customerId, String setupIntentId,
                               @Schema(description = "Confirm with Stripe.js / PaymentSheet") String clientSecret) {
    }
}
