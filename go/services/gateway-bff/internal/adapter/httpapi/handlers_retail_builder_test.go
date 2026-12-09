package httpapi

import "testing"

// Only the product builder's Seller Center routes are mounted for staff, under /v1/staff/own/seller/.
func TestRetailBuilderMountsOnlyTheBuilderRoutes(t *testing.T) {
	for pattern, want := range map[string]string{
		"POST /v1/seller/product-drafts":             "POST /v1/staff/own/seller/product-drafts",
		"PUT /v1/seller/products/{productId}":        "PUT /v1/staff/own/seller/products/{productId}",
		"POST /v1/seller/uploads/{assetId}/complete": "POST /v1/staff/own/seller/uploads/{assetId}/complete",
		"GET /v1/seller/catalog/categories":          "GET /v1/staff/own/seller/catalog/categories",
	} {
		if got, ok := retailBuilderRoute(pattern); !ok || got != want {
			t.Errorf("%s -> %q %v, want %q", pattern, got, ok, want)
		}
	}
	for _, pattern := range []string{
		"GET /v1/seller/orders", "POST /v1/seller/onboarding/submit", "GET /v1/seller/payouts", "POST /v1/seller/team/invitations",
		"GET /v1/seller/session", "DELETE /v1/seller/products/{productId}", "GET /v1/account/orders",
	} {
		if got, ok := retailBuilderRoute(pattern); ok {
			t.Errorf("%s must not be mounted (got %s)", pattern, got)
		}
	}
}
