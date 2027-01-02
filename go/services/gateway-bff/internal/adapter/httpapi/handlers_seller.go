package httpapi

import (
	"context"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/app"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
)

// Seller Center & Provider Hub operations (contracts/openapi/gateway-bff-seller.yaml). They sit behind the same chain
// as the storefront routes: CORS, CSRF Origin check, body limit and session resolution (token relay).

func (h *handlersImpl) registerSeller(route func(pattern string, fn http.HandlerFunc)) {
	if h.s.SellerShell == nil {
		return
	}
	// Shell
	route("GET /v1/seller/session", h.sellerSession)
	route("PUT /v1/seller/session/active-org", h.setActiveOrg)
	route("GET /v1/seller/onboarding", h.sellerOnboarding)
	route("POST /v1/seller/onboarding", h.startOnboarding)
	route("PUT /v1/seller/onboarding/business", h.saveOnboardingBusiness)
	route("PUT /v1/seller/onboarding/business-details", h.saveOnboardingDetails)
	route("PUT /v1/seller/onboarding/owners", onboardingSave(h, h.s.SellerShell.SaveOnboardingOwners))
	route("PUT /v1/seller/onboarding/plan", onboardingSave(h, h.s.SellerShell.SaveOnboardingPlan))
	route("PUT /v1/seller/onboarding/catalog-compliance", onboardingSave(h, h.s.SellerShell.SaveOnboardingCompliance))
	route("GET /v1/seller/onboarding/plans", h.onboardingPlans)
	route("POST /v1/seller/onboarding/stripe/session", h.onboardingStripeSession)
	route("POST /v1/seller/onboarding/stripe/refresh", h.onboardingStripeRefresh)
	route("POST /v1/seller/onboarding/submit", h.submitOnboarding)
	route("POST /v1/seller/onboarding/uploads", h.onboardingUpload)
	route("POST /v1/seller/onboarding/uploads/{assetId}/complete", h.completeOnboardingUpload)
	route("GET /v1/seller/compliance", h.sellerCompliance)
	route("POST /v1/seller/stripe/session", h.sellerStripeSession)
	route("GET /v1/seller/dashboard", h.sellerDashboard)
	// Orders
	route("GET /v1/seller/orders", h.sellerOrders)
	route("GET /v1/seller/orders/{orderNumber}", h.sellerOrder)
	route("POST /v1/seller/orders/{orderNumber}/shipments/{shipmentId}/status", h.shipmentStatus)
	route("GET /v1/seller/self-shipping", h.sellerSelfShipping)
	route("PUT /v1/seller/self-shipping", h.setSellerSelfShipping)
	route("POST /v1/seller/orders/{orderNumber}/shipments/{shipmentId}/rates", h.shippingRates)
	route("POST /v1/seller/orders/{orderNumber}/shipments/{shipmentId}/labels", h.buyLabel)
	route("GET /v1/seller/orders/{orderNumber}/shipments/{shipmentId}/label", h.downloadLabel)
	route("GET /v1/seller/business-page", h.businessPageGet)
	route("PUT /v1/seller/business-page", h.businessPageUpdate)
	if h.s.SellerStorePage != nil {
		route("GET /v1/seller/store-page", h.storePageGet)
		route("PUT /v1/seller/store-page", h.storePageSave)
		route("POST /v1/seller/store-page/publish", h.storePagePublish)
		route("POST /v1/seller/store-page/unpublish", h.storePageUnpublish)
		route("GET /v1/seller/store-page/audit", h.storePageAudit)
		route("GET /v1/seller/store-page/preview", h.storePagePreview)
		route("GET /v1/seller/store-page/featured-search", h.storePageFind)
	}
	if h.s.SellerRunPickups != nil {
		route("GET /v1/seller/run-pickups", h.sellerRunPickups)
		route("GET /v1/seller/run-pickups/{runId}", h.sellerRunPickup)
	}
	route("GET /v1/seller/ship-from-addresses", h.shipFromList)
	route("POST /v1/seller/ship-from-addresses", h.shipFromCreate)
	route("PUT /v1/seller/ship-from-addresses/{addressId}", h.shipFromUpdate)
	route("POST /v1/seller/ship-from-addresses/{addressId}/default", h.shipFromDefault)
	route("DELETE /v1/seller/ship-from-addresses/{addressId}", h.shipFromDelete)
	route("PUT /v1/seller/ship-from-addresses/{addressId}/afrotransact-pickup", h.shipFromPickup)
	route("PUT /v1/seller/ship-from-addresses/{addressId}/customer-pickup", h.shipFromCustomerPickup)
	route("GET /v1/seller/pickup-prompt", h.pickupPrompt)
	route("PUT /v1/seller/pickup-prompt", h.answerPickupPrompt)
	if h.s.SellerAssistant != nil {
		route("GET /v1/seller/assistant", h.sellerAssistantStatus)
		route("POST /v1/seller/assistant/chat", h.sellerAssistantChat)
	}
	if h.s.SellerOffers != nil {
		route("GET /v1/seller/offers", h.sellerOffers)
		route("PUT /v1/seller/offers/{offerId}/fulfilment", h.offerFulfilment)
		route("PATCH /v1/seller/offers/{offerId}", h.offerTerms)
		route("POST /v1/seller/offers/{offerId}/pause", h.offerPause)
		route("POST /v1/seller/offers/{offerId}/resume", h.offerResume)
	}
	if h.s.SellerCases != nil {
		route("GET /v1/seller/returns", h.sellerReturns)
		route("GET /v1/seller/disputes", h.sellerDisputes)
	}
	if h.s.SellerReviews != nil {
		h.registerSellerReviews(route)
	}
	if h.s.SellerTax != nil {
		route("GET /v1/seller/tax/statement", h.sellerTaxStatement)
		route("GET /v1/seller/tax/statement/export", h.sellerTaxStatementExport)
	}
	if h.s.SellerCoupons != nil {
		route("GET /v1/seller/coupons", h.sellerCoupons)
		route("POST /v1/seller/coupons", h.sellerCreateCoupon)
		route("POST /v1/seller/coupons/{couponId}/status", h.sellerCouponStatus)
		route("DELETE /v1/seller/coupons/{couponId}", h.sellerDeleteCoupon)
		route("POST /v1/seller/coupons/{couponId}/restore", h.sellerRestoreCoupon)
	}
	// Listings, builder, stock
	route("GET /v1/seller/listings", h.listings)
	route("POST /v1/seller/listings/{productId}/status", h.listingStatus)
	route("POST /v1/seller/products", h.submitProduct)
	if h.s.SellerListing != nil {
		route("GET /v1/seller/listings/{productId}", h.sellerProduct)
		route("PUT /v1/seller/products/{productId}", h.updateProduct)
		route("PATCH /v1/seller/products/{productId}/price", h.updateProductPrice)
		route("GET /v1/seller/product-drafts", h.productDrafts)
		route("POST /v1/seller/product-drafts", h.createProductDraft)
		route("GET /v1/seller/product-drafts/{draftId}", h.productDraft)
		route("PUT /v1/seller/product-drafts/{draftId}", h.saveProductDraft)
		route("DELETE /v1/seller/product-drafts/{draftId}", h.deleteProductDraft)
		route("GET /v1/seller/catalog/listing-context", h.listingContext)
		route("POST /v1/seller/catalog/listing-writer", h.writeListing)
	}
	if h.s.SellerImports != nil {
		route("GET /v1/seller/imports/template", h.importTemplate)
		route("GET /v1/seller/imports", h.imports)
		route("POST /v1/seller/imports", h.uploadImport)
		route("GET /v1/seller/imports/{importId}", h.importDetail)
		route("GET /v1/seller/imports/{importId}/rows", h.importRows)
		route("GET /v1/seller/imports/{importId}/report", h.importReport)
		route("POST /v1/seller/imports/{importId}/start", h.startImport)
		route("GET /v1/seller/image-library", h.imageLibrary)
		route("PATCH /v1/seller/image-library/{assetId}", h.renameLibraryImage)
		route("DELETE /v1/seller/image-library/{assetId}", h.removeLibraryImage)
		route("POST /v1/seller/image-library/attach", h.attachLibraryImages)
		route("GET /v1/seller/catalog/brands", h.brands)
		route("POST /v1/seller/catalog/brands", h.createBrand)
		route("GET /v1/seller/catalog/brands/similar", h.suggestBrands)
	}
	if h.s.SellerStockImports != nil {
		route("GET /v1/seller/stock/imports/template", h.stockImportTemplate)
		route("GET /v1/seller/stock/imports", h.stockImports)
		route("POST /v1/seller/stock/imports", h.uploadStockImport)
		route("GET /v1/seller/stock/imports/{importId}", h.stockImportDetail)
		route("GET /v1/seller/stock/imports/{importId}/rows", h.stockImportRows)
		route("GET /v1/seller/stock/imports/{importId}/report", h.stockImportReport)
		route("POST /v1/seller/stock/imports/{importId}/start", h.startStockImport)
	}
	if h.s.SellerScope != nil {
		h.registerSellerScope(route)
	}
	if h.s.SellerMatch != nil {
		h.registerSellerMatch(route)
	}
	if h.s.SellerSelling != nil {
		h.registerSellerSelling(route)
	}
	if h.s.SellerProductTax != nil {
		route("GET /v1/seller/products/{productId}/tax-readiness", h.productTaxReadiness)
		route("GET /v1/seller/variants/{atin}/tax-evidence", h.variantTaxEvidence)
		route("POST /v1/seller/variants/{atin}/tax-evidence", h.uploadVariantTaxEvidence)
		route("GET /v1/seller/tax-evidence/{id}/file", h.taxEvidenceFile)
	}
	if h.s.SellerSizeCharts != nil {
		route("GET /v1/seller/size-charts", h.sizeCharts)
		route("POST /v1/seller/size-charts", h.createSizeChart)
		route("GET /v1/seller/size-charts/suggestions", h.sizeChartSuggestions)
		route("GET /v1/seller/size-charts/import-template", h.sizeChartTemplate)
		route("POST /v1/seller/size-charts/import", h.importSizeCharts)
		route("GET /v1/seller/size-charts/{chartId}", h.sizeChart)
		route("PUT /v1/seller/size-charts/{chartId}", h.updateSizeChart)
		route("DELETE /v1/seller/size-charts/{chartId}", h.retireSizeChart)
		route("POST /v1/seller/size-charts/{chartId}/duplicate", h.duplicateSizeChart)
	}
	route("GET /v1/seller/catalog/categories", h.categoryTree)
	route("GET /v1/seller/catalog/product-types/{code}", h.productType)
	route("GET /v1/seller/catalog/listing-rules", h.listingRules)
	route("GET /v1/seller/picture-rules", h.pictureRules)
	route("GET /v1/seller/catalog/gtin/{code}", h.checkGTIN)
	route("GET /v1/seller/category-requests", h.categoryRequests)
	route("POST /v1/seller/category-requests", h.requestCategory)
	route("POST /v1/seller/uploads", h.requestUpload)
	route("POST /v1/seller/uploads/{assetId}/complete", h.completeUpload)
	route("GET /v1/seller/inventory", h.inventory)
	route("POST /v1/seller/inventory/adjustments", h.adjustStock)
	// Exports (every table: CSV, Excel with charts, PDF with charts)
	if h.s.SellerExports != nil {
		route("GET /v1/seller/exports", h.sellerExports)
		route("POST /v1/seller/exports", h.sellerCreateExport)
		route("GET /v1/seller/exports/{exportId}", h.sellerExport)
		route("GET /v1/seller/exports/{exportId}/download", h.sellerDownload)
		route("GET /v1/seller/export-files/{exportId}", h.sellerExportFile)
	}
	// Money
	route("GET /v1/seller/payouts", h.payouts)
	route("POST /v1/seller/payouts", h.requestPayout)
	route("PUT /v1/seller/payouts/choice", h.setPayoutChoice)
	if h.s.SellerFees != nil {
		route("GET /v1/seller/fees", h.sellerFees)
	}
	route("GET /v1/seller/billing", h.billing)
	route("POST /v1/seller/billing/plan", h.changePlan)
	route("POST /v1/seller/billing/payment-methods/{paymentMethodId}/default", h.defaultBillingMethod)
	route("DELETE /v1/seller/billing/payment-methods/{paymentMethodId}", h.removeBillingMethod)
	h.registerSellerBilling(route)
	// Team
	route("GET /v1/seller/team", h.team)
	route("POST /v1/seller/team/invitations", h.invite)
	route("PUT /v1/seller/team/members/{userId}", h.assignRole)
	route("DELETE /v1/seller/team/members/{userId}", h.removeMember)
	route("DELETE /v1/seller/team/invitations/{invitationId}", h.revokeInvitation)
	route("POST /v1/seller/invitations/lookup", h.lookupInvitation)
	route("POST /v1/seller/invitations/accept", h.acceptInvitation)
	// Provider Hub
	route("GET /v1/seller/bookings/calendar", h.calendar)
	route("GET /v1/seller/bookings/requests", h.bookingRequests)
	route("POST /v1/seller/bookings/{bookingId}/actions", h.bookingAction)
	route("GET /v1/seller/provider/hours", h.workingHours)
	route("PUT /v1/seller/provider/hours", h.saveWorkingHours)
	route("GET /v1/seller/provider/services", h.services)
	route("POST /v1/seller/provider/services", h.createService)
	route("PATCH /v1/seller/provider/services/{serviceId}", h.updateService)
	route("GET /v1/seller/provider/service-area", h.serviceArea)
	route("PUT /v1/seller/provider/service-area", h.saveServiceArea)
	route("GET /v1/seller/provider/service-area/preview", h.previewServiceArea)
	route("GET /v1/seller/provider/cancellation-policy", h.cancellationPolicy)
	route("PUT /v1/seller/provider/cancellation-policy", h.saveCancellationPolicy)
	route("GET /v1/seller/provider/earnings", h.earnings)
}

func intQuery(r *http.Request, name string, def int) (int, error) {
	v := r.URL.Query().Get(name)
	if v == "" {
		return def, nil
	}
	n, err := strconv.Atoi(v)
	if err != nil {
		return 0, domain.ValidationProblem(map[string]string{name: "Must be a whole number"})
	}
	return n, nil
}

// ---------------------------------------------------------------- shell

func (h *handlersImpl) sellerSession(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShell.Session(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) setActiveOrg(w http.ResponseWriter, r *http.Request) {
	var b struct {
		OrgID string `json:"orgId"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerShell.SetActiveOrg(r.Context(), callerFrom(r.Context()), b.OrgID)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerOnboarding(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShell.Onboarding(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) startOnboarding(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Kind string `json:"kind"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, created, err := h.s.SellerShell.StartOnboarding(r.Context(), callerFrom(r.Context()), b.Kind)
	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}
	h.reply(w, r, status, v, err)
}

func (h *handlersImpl) saveOnboardingBusiness(w http.ResponseWriter, r *http.Request) {
	var b domain.OnboardingBusinessInput
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerShell.SaveOnboardingBusiness(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) saveOnboardingDetails(w http.ResponseWriter, r *http.Request) {
	var b domain.OnboardingDetailsInput
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerShell.SaveOnboardingDetails(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusOK, v, err)
}

// onboardingSave decodes a wizard step's body and saves it with fn.
func onboardingSave[T any](h *handlersImpl, fn func(context.Context, *domain.Caller, T) (domain.OnboardingStatus, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var b T
		if err := decode(r, &b, false); err != nil {
			h.reply(w, r, 0, nil, err)
			return
		}
		v, err := fn(r.Context(), callerFrom(r.Context()), b)
		h.reply(w, r, http.StatusOK, v, err)
	}
}

func (h *handlersImpl) onboardingPlans(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShell.OnboardingPlans(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) onboardingStripeSession(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShell.OnboardingStripeSession(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerStripeSession(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShell.SellerStripeSession(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) onboardingStripeRefresh(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShell.RefreshOnboardingStripe(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) submitOnboarding(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShell.SubmitOnboarding(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) onboardingUpload(w http.ResponseWriter, r *http.Request) {
	var b struct {
		FileName    string `json:"fileName"`
		ContentType string `json:"contentType"`
		Size        int64  `json:"size"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerShell.OnboardingUpload(r.Context(), callerFrom(r.Context()), b.FileName, b.ContentType, b.Size)
	h.reply(w, r, http.StatusCreated, v, err)
}

func (h *handlersImpl) completeOnboardingUpload(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShell.CompleteOnboardingUpload(r.Context(), callerFrom(r.Context()), r.PathValue("assetId"))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerCompliance(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShell.Compliance(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerDashboard(w http.ResponseWriter, r *http.Request) {
	if from, to := r.URL.Query().Get("from"), r.URL.Query().Get("to"); from != "" || to != "" {
		v, err := h.s.SellerDashboard.DashboardBetween(r.Context(), callerFrom(r.Context()), from, to)
		h.reply(w, r, http.StatusOK, v, err)
		return
	}
	days, err := intQuery(r, "rangeDays", 30)
	if err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerDashboard.Dashboard(r.Context(), callerFrom(r.Context()), days)
	h.reply(w, r, http.StatusOK, v, err)
}

// ---------------------------------------------------------------- orders

func (h *handlersImpl) sellerOrders(w http.ResponseWriter, r *http.Request) {
	limit, err := intQuery(r, "limit", 20)
	if err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	q := r.URL.Query()
	v, err := h.s.SellerOrders.List(r.Context(), callerFrom(r.Context()), app.SellerTableQuery{Q: strings.TrimSpace(q.Get("q")), Status: q.Get("status"),
		Cursor: q.Get("cursor"), Sort: q["sort"], Size: limit})
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerOrder(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerOrders.Get(r.Context(), callerFrom(r.Context()), r.PathValue("orderNumber"))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) shipmentStatus(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Status       string `json:"status"`
		HandoverCode string `json:"handoverCode"`
		// How a seller who ships it themselves sent it (Mark shipped): a tracking number, an optional courier name, or details.
		// Only for the seller's own shipping, which exists only behind the staff switch (off by default).
		ShipNote        string `json:"shipNote"`
		TrackingNumber  string `json:"trackingNumber"`
		TrackingCarrier string `json:"trackingCarrier"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerOrders.UpdateStatus(r.Context(), callerFrom(r.Context()), r.Header.Get("Idempotency-Key"),
		r.PathValue("orderNumber"), r.PathValue("shipmentId"), b.Status, b.HandoverCode,
		domain.ShipDetails{Note: b.ShipNote, TrackingNumber: b.TrackingNumber, TrackingCarrier: b.TrackingCarrier})
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerSelfShipping(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerOrders.SelfShipping(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) setSellerSelfShipping(w http.ResponseWriter, r *http.Request) {
	var b domain.SellerSelfShippingInput
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerOrders.SetSelfShipping(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusOK, v, err)
}

type labelBody struct {
	Carrier  string               `json:"carrier"`
	Service  string               `json:"service"`
	Parcel   domain.Parcel        `json:"parcel"`
	ShipFrom domain.SellerAddress `json:"shipFrom"`
}

func (h *handlersImpl) shippingRates(w http.ResponseWriter, r *http.Request) {
	var b labelBody
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerOrders.Rates(r.Context(), callerFrom(r.Context()), r.PathValue("orderNumber"), r.PathValue("shipmentId"), b.Parcel, b.ShipFrom, b.Carrier)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) buyLabel(w http.ResponseWriter, r *http.Request) {
	var b labelBody
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerOrders.BuyLabel(r.Context(), callerFrom(r.Context()), r.Header.Get("Idempotency-Key"), r.PathValue("orderNumber"),
		r.PathValue("shipmentId"), b.Carrier, b.Service, b.Parcel, b.ShipFrom)
	h.reply(w, r, http.StatusCreated, v, err)
}

// ---------------------------------------------------------------- listings

func (h *handlersImpl) listings(w http.ResponseWriter, r *http.Request) {
	page, err := intQuery(r, "page", 0)
	if err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	size, err := intQuery(r, "size", 25)
	if err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	q := r.URL.Query()
	v, err := h.s.SellerCatalog.Listings(r.Context(), callerFrom(r.Context()), app.SellerTableQuery{Q: strings.TrimSpace(q.Get("q")), Status: q.Get("status"),
		Sort: q["sort"], Page: page, Size: size})
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) listingStatus(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Active *bool `json:"active"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	if b.Active == nil {
		h.reply(w, r, 0, nil, domain.ValidationProblem(map[string]string{"active": "Required"}))
		return
	}
	v, err := h.s.SellerCatalog.SetActive(r.Context(), callerFrom(r.Context()), r.PathValue("productId"), *b.Active)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) submitProduct(w http.ResponseWriter, r *http.Request) {
	var b domain.ProductDraft
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	if h.s.SellerListing != nil {
		v, err := h.s.SellerListing.Submit(r.Context(), callerFrom(r.Context()), b)
		h.reply(w, r, http.StatusCreated, v, err)
		return
	}
	v, err := h.s.SellerCatalog.Submit(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusCreated, v, err)
}

func (h *handlersImpl) categoryTree(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerCatalog.Categories(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) productType(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerCatalog.ProductType(r.Context(), callerFrom(r.Context()), r.PathValue("code"))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) listingRules(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerCatalog.ListingRules(r.Context(), callerFrom(r.Context()), r.URL.Query().Get("categoryCode"))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) checkGTIN(w http.ResponseWriter, r *http.Request) {
	isbn := r.URL.Query().Get("isbn") == "true"
	v, err := h.s.SellerCatalog.CheckGTIN(r.Context(), callerFrom(r.Context()), r.PathValue("code"), isbn)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) categoryRequests(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerCatalog.CategoryRequests(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) requestCategory(w http.ResponseWriter, r *http.Request) {
	var b domain.CategoryRequestInput
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerCatalog.RequestCategory(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusCreated, v, err)
}

func (h *handlersImpl) downloadLabel(w http.ResponseWriter, r *http.Request) {
	f, err := h.s.SellerOrders.Label(r.Context(), callerFrom(r.Context()), r.PathValue("orderNumber"), r.PathValue("shipmentId"))
	if err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	sendFile(w, f)
}

func (h *handlersImpl) requestUpload(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Purpose         string `json:"purpose"`
		FileName        string `json:"fileName"`
		ContentType     string `json:"contentType"`
		Size            int64  `json:"size"`
		Library         bool   `json:"library"`
		Slot            string `json:"slot"`
		Title           string `json:"title"`
		Brand           string `json:"brand"`
		ProductTypeCode string `json:"productTypeCode"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerCatalog.Upload(r.Context(), callerFrom(r.Context()), app.UploadInput{Purpose: b.Purpose, FileName: b.FileName, ContentType: b.ContentType,
		Size: b.Size, Library: b.Library, Slot: b.Slot, Title: b.Title, Brand: b.Brand, ProductTypeCode: b.ProductTypeCode})
	h.reply(w, r, http.StatusCreated, v, err)
}

func (h *handlersImpl) completeUpload(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerCatalog.CompleteUpload(r.Context(), callerFrom(r.Context()), r.PathValue("assetId"))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) inventory(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerCatalog.Inventory(r.Context(), callerFrom(r.Context()), r.URL.Query().Get("lowStock") == "true")
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) adjustStock(w http.ResponseWriter, r *http.Request) {
	var b struct {
		SKU      string `json:"sku"`
		Quantity int    `json:"quantity"`
		Reason   string `json:"reason"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerCatalog.AdjustStock(r.Context(), callerFrom(r.Context()), r.Header.Get("Idempotency-Key"), b.SKU, b.Quantity, b.Reason)
	h.reply(w, r, http.StatusOK, v, err)
}

// ---------------------------------------------------------------- money

func (h *handlersImpl) payouts(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerMoney.Payouts(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) setPayoutChoice(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Choice string `json:"choice"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerMoney.SetPayoutChoice(r.Context(), callerFrom(r.Context()), b.Choice)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerFees(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerFees.Fees(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) requestPayout(w http.ResponseWriter, r *http.Request) {
	var b struct {
		AmountMinor int64 `json:"amountMinor"`
		All         bool  `json:"all"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerMoney.RequestPayout(r.Context(), callerFrom(r.Context()), r.Header.Get("Idempotency-Key"), b.AmountMinor, b.All)
	h.reply(w, r, http.StatusCreated, v, err)
}

func (h *handlersImpl) billing(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerMoney.Billing(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) changePlan(w http.ResponseWriter, r *http.Request) {
	var b struct {
		PlanCode string `json:"planCode"`
		Cadence  string `json:"cadence"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerMoney.ChangePlan(r.Context(), callerFrom(r.Context()), b.PlanCode, b.Cadence)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) defaultBillingMethod(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerMoney.MakeDefaultPaymentMethod(r.Context(), callerFrom(r.Context()), r.PathValue("paymentMethodId"))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) removeBillingMethod(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerMoney.RemovePaymentMethod(r.Context(), callerFrom(r.Context()), r.PathValue("paymentMethodId"))
	h.reply(w, r, http.StatusOK, v, err)
}

// ---------------------------------------------------------------- team

func (h *handlersImpl) team(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerTeam.Team(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) invite(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Email   string `json:"email"`
		RoleKey string `json:"roleKey"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerTeam.Invite(r.Context(), callerFrom(r.Context()), b.Email, b.RoleKey)
	h.reply(w, r, http.StatusCreated, v, err)
}

func (h *handlersImpl) assignRole(w http.ResponseWriter, r *http.Request) {
	var b struct {
		RoleKey string `json:"roleKey"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerTeam.AssignRole(r.Context(), callerFrom(r.Context()), r.PathValue("userId"), b.RoleKey)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) removeMember(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerTeam.RemoveMember(r.Context(), callerFrom(r.Context()), r.PathValue("userId"))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) revokeInvitation(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerTeam.RevokeInvitation(r.Context(), callerFrom(r.Context()), r.PathValue("invitationId"))
	h.reply(w, r, http.StatusOK, v, err)
}

type invitationTokenBody struct {
	Token string `json:"token"`
}

func (h *handlersImpl) lookupInvitation(w http.ResponseWriter, r *http.Request) {
	var b invitationTokenBody
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerTeam.LookupInvitation(r.Context(), b.Token)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) acceptInvitation(w http.ResponseWriter, r *http.Request) {
	var b invitationTokenBody
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerTeam.AcceptInvitation(r.Context(), callerFrom(r.Context()), b.Token)
	h.reply(w, r, http.StatusOK, v, err)
}

// ---------------------------------------------------------------- provider hub

func (h *handlersImpl) calendar(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	v, err := h.s.ProviderHub.Calendar(r.Context(), callerFrom(r.Context()), q.Get("from"), q.Get("to"))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) bookingRequests(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.ProviderHub.Requests(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) bookingAction(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Action          string     `json:"action"`
		Reason          string     `json:"reason"`
		ProposedStartAt *time.Time `json:"proposedStartAt"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.ProviderHub.Act(r.Context(), callerFrom(r.Context()), r.Header.Get("Idempotency-Key"), r.PathValue("bookingId"), b.Action, b.Reason, b.ProposedStartAt)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) workingHours(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.ProviderHub.Hours(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) saveWorkingHours(w http.ResponseWriter, r *http.Request) {
	var b domain.Availability
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.ProviderHub.SaveHours(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) services(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.ProviderHub.Services(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) createService(w http.ResponseWriter, r *http.Request) {
	var b domain.ServiceInput
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.ProviderHub.CreateService(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusCreated, v, err)
}

func (h *handlersImpl) updateService(w http.ResponseWriter, r *http.Request) {
	var b domain.ServiceInput
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.ProviderHub.UpdateService(r.Context(), callerFrom(r.Context()), r.PathValue("serviceId"), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) serviceArea(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.ProviderHub.ServiceArea(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) saveServiceArea(w http.ResponseWriter, r *http.Request) {
	var b domain.ServiceAreaInput
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.ProviderHub.SaveServiceArea(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) previewServiceArea(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	miles, err := strconv.Atoi(firstQuery(q.Get("radiusMiles"), "20"))
	if err != nil {
		h.reply(w, r, 0, nil, domain.ValidationProblem(map[string]string{"radiusMiles": "Enter a number of miles"}))
		return
	}
	v, err := h.s.ProviderHub.PreviewServiceArea(r.Context(), callerFrom(r.Context()), q.Get("zip"), miles)
	h.reply(w, r, http.StatusOK, v, err)
}

func firstQuery(v, fallback string) string {
	if v == "" {
		return fallback
	}
	return v
}

func (h *handlersImpl) cancellationPolicy(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.ProviderHub.Policy(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) saveCancellationPolicy(w http.ResponseWriter, r *http.Request) {
	var b domain.PolicyInput
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.ProviderHub.SavePolicy(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) earnings(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	v, err := h.s.ProviderHub.Earnings(r.Context(), callerFrom(r.Context()), q.Get("from"), q.Get("to"))
	h.reply(w, r, http.StatusOK, v, err)
}

// ---------------------------------------------------------------- ship-from addresses

func (h *handlersImpl) sellerRunPickups(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerRunPickups.List(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerRunPickup(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerRunPickups.Get(r.Context(), callerFrom(r.Context()), r.PathValue("runId"))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) shipFromList(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShipFrom.List(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, map[string]any{"items": v}, err)
}

func (h *handlersImpl) shipFromCreate(w http.ResponseWriter, r *http.Request) {
	var b domain.ShipFromInput
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerShipFrom.Create(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusCreated, v, err)
}

func (h *handlersImpl) shipFromUpdate(w http.ResponseWriter, r *http.Request) {
	var b domain.ShipFromInput
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerShipFrom.Update(r.Context(), callerFrom(r.Context()), r.PathValue("addressId"), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) shipFromDefault(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShipFrom.MakeDefault(r.Context(), callerFrom(r.Context()), r.PathValue("addressId"))
	h.reply(w, r, http.StatusOK, map[string]any{"items": v}, err)
}

func (h *handlersImpl) shipFromDelete(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShipFrom.Delete(r.Context(), callerFrom(r.Context()), r.PathValue("addressId"))
	h.reply(w, r, http.StatusOK, map[string]any{"items": v}, err)
}

func (h *handlersImpl) shipFromPickup(w http.ResponseWriter, r *http.Request) {
	var b domain.AfrotransactPickupRequest
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerShipFrom.SetPickup(r.Context(), callerFrom(r.Context()), r.PathValue("addressId"), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) shipFromCustomerPickup(w http.ResponseWriter, r *http.Request) {
	var b domain.CustomerPickupRequest
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerShipFrom.SetCustomerPickup(r.Context(), callerFrom(r.Context()), r.PathValue("addressId"), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) pickupPrompt(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerShipFrom.PickupPrompt(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) answerPickupPrompt(w http.ResponseWriter, r *http.Request) {
	var b domain.PickupPromptAnswer
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerShipFrom.AnswerPickupPrompt(r.Context(), callerFrom(r.Context()), b.Answer)
	h.reply(w, r, http.StatusOK, v, err)
}

// ---------------------------------------------------------------- offers: fulfilment choice (S255)

func (h *handlersImpl) sellerOffers(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerOffers.List(r.Context(), callerFrom(r.Context()), r.URL.Query().Get("productId"))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) offerFulfilment(w http.ResponseWriter, r *http.Request) {
	var b domain.OfferFulfilmentRequest
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerOffers.SetFulfilment(r.Context(), callerFrom(r.Context()), r.PathValue("offerId"), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) offerTerms(w http.ResponseWriter, r *http.Request) {
	var b domain.OfferTermsRequest
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerOffers.SetTerms(r.Context(), callerFrom(r.Context()), r.PathValue("offerId"), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) offerPause(w http.ResponseWriter, r *http.Request) {
	var b domain.OfferStatusRequest
	if err := decode(r, &b, true); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerOffers.Pause(r.Context(), callerFrom(r.Context()), r.PathValue("offerId"), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) offerResume(w http.ResponseWriter, r *http.Request) {
	var b domain.OfferStatusRequest
	if err := decode(r, &b, true); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerOffers.Resume(r.Context(), callerFrom(r.Context()), r.PathValue("offerId"), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerReturns(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerCases.Returns(r.Context(), callerFrom(r.Context()), r.URL.Query().Get("status"))
	h.reply(w, r, http.StatusOK, map[string]any{"items": v, "total": len(v)}, err)
}

func (h *handlersImpl) sellerDisputes(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerCases.Disputes(r.Context(), callerFrom(r.Context()), r.URL.Query().Get("status"))
	h.reply(w, r, http.StatusOK, map[string]any{"items": v, "total": len(v)}, err)
}

func (h *handlersImpl) sellerCoupons(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerCoupons.List(r.Context(), callerFrom(r.Context()), r.URL.Query().Get("deleted") == "true")
	h.reply(w, r, http.StatusOK, map[string]any{"items": v}, err)
}

func (h *handlersImpl) sellerCreateCoupon(w http.ResponseWriter, r *http.Request) {
	var b domain.CreateSellerCoupon
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerCoupons.Create(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusCreated, v, err)
}

func (h *handlersImpl) sellerCouponStatus(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Status string `json:"status"`
	}
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerCoupons.SetStatus(r.Context(), callerFrom(r.Context()), r.PathValue("couponId"), b.Status)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerDeleteCoupon(w http.ResponseWriter, r *http.Request) {
	err := h.s.SellerCoupons.Delete(r.Context(), callerFrom(r.Context()), r.PathValue("couponId"))
	h.reply(w, r, http.StatusNoContent, nil, err)
}

func (h *handlersImpl) sellerRestoreCoupon(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerCoupons.Restore(r.Context(), callerFrom(r.Context()), r.PathValue("couponId"))
	h.reply(w, r, http.StatusOK, v, err)
}

// ---------------------------------------------------------------- exports

func (h *handlersImpl) sellerExports(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerExports.List(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, map[string]any{"items": v}, err)
}

func (h *handlersImpl) sellerCreateExport(w http.ResponseWriter, r *http.Request) {
	var b app.ExportRequest
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, ready, err := h.s.SellerExports.Create(r.Context(), callerFrom(r.Context()), b)
	status := http.StatusAccepted
	if ready {
		status = http.StatusCreated
	}
	h.reply(w, r, status, v, err)
}

func (h *handlersImpl) sellerExport(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerExports.Get(r.Context(), callerFrom(r.Context()), r.PathValue("exportId"))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerDownload(w http.ResponseWriter, r *http.Request) {
	u, err := h.s.SellerExports.Download(r.Context(), callerFrom(r.Context()), r.PathValue("exportId"))
	if err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	h.finish(w, callerFrom(r.Context()))
	w.Header().Set("Cache-Control", "no-store")
	// The location is a link signed by the BFF's export store or media-service, never request input.
	w.Header().Set("Location", u)
	w.WriteHeader(http.StatusFound)
}

func (h *handlersImpl) sellerExportFile(w http.ResponseWriter, r *http.Request) {
	h.serveExportFile(w, r, h.s.SellerExportFiles)
}

func (h *handlersImpl) sellerAssistantStatus(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerAssistant.Status(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerAssistantChat(w http.ResponseWriter, r *http.Request) {
	var b domain.AssistantChatRequest
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerAssistant.Chat(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusOK, v, err)
}

// ---------------------------------------------------------------- business page settings

func (h *handlersImpl) businessPageGet(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerBusinessPage.Get(r.Context(), callerFrom(r.Context()))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) businessPageUpdate(w http.ResponseWriter, r *http.Request) {
	var b domain.BusinessPageSettingsInput
	if err := decode(r, &b, false); err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	v, err := h.s.SellerBusinessPage.Update(r.Context(), callerFrom(r.Context()), b)
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerTaxStatement(w http.ResponseWriter, r *http.Request) {
	v, err := h.s.SellerTax.Statement(r.Context(), callerFrom(r.Context()), r.URL.Query().Get("month"))
	h.reply(w, r, http.StatusOK, v, err)
}

func (h *handlersImpl) sellerTaxStatementExport(w http.ResponseWriter, r *http.Request) {
	f, err := h.s.SellerTax.Export(r.Context(), callerFrom(r.Context()), r.URL.Query().Get("month"))
	if err != nil {
		h.reply(w, r, 0, nil, err)
		return
	}
	sendFile(w, f)
}

// pictureRules answers the picture rules in force (profile, knobs, formats and the rule in plain words) so Seller Center words
// its messages from the active rule. Public data: it is the rule sellers are held to.
func (h *handlersImpl) pictureRules(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "public, max-age=15")
	h.reply(w, r, http.StatusOK, app.PictureRulesView(app.CurrentPictureRules(r.Context())), nil)
}
