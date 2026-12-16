package httpapi

import (
	"net/http"
	"slices"
	"strings"
)

// The staff console's product builder (Inventory › New product) is Seller Center's builder: the same handlers and
// services, run for staff holding catalog:retail as AfroTransact Retail (app.SellerDeps.RetailStaffOrg), under
// /v1/staff/own/seller/. Only the builder's routes are mounted: orders, money, team, onboarding and everything else of
// Seller Center stays out of reach.

const (
	sellerPrefix        = "/v1/seller/"
	retailBuilderPrefix = "/v1/staff/own/seller/"
)

// retailBuilderRoutes are the Seller Center routes the product builder uses (method and path after /v1/seller/).
var retailBuilderRoutes = map[string]bool{
	"GET listings/{productId}":                   true,
	"POST products":                              true,
	"PUT products/{productId}":                   true,
	"PATCH products/{productId}/price":           true,
	"GET product-drafts":                         true,
	"POST product-drafts":                        true,
	"GET product-drafts/{draftId}":               true,
	"PUT product-drafts/{draftId}":               true,
	"DELETE product-drafts/{draftId}":            true,
	"GET catalog/listing-context":                true,
	"POST catalog/listing-writer":                true,
	"GET image-library":                          true,
	"PATCH image-library/{assetId}":              true,
	"DELETE image-library/{assetId}":             true,
	"POST image-library/attach":                  true,
	"GET catalog/brands":                         true,
	"POST catalog/brands":                        true,
	"GET catalog/brands/similar":                 true,
	"GET products/{productId}/tax-readiness":     true,
	"GET variants/{atin}/tax-evidence":           true,
	"POST variants/{atin}/tax-evidence":          true,
	"GET tax-evidence/{id}/file":                 true,
	"GET size-charts":                            true,
	"POST size-charts":                           true,
	"GET size-charts/suggestions":                true,
	"GET size-charts/import-template":            true,
	"POST size-charts/import":                    true,
	"GET size-charts/{chartId}":                  true,
	"PUT size-charts/{chartId}":                  true,
	"DELETE size-charts/{chartId}":               true,
	"POST size-charts/{chartId}/duplicate":       true,
	"GET catalog/categories":                     true,
	"GET catalog/product-types/{code}":           true,
	"GET catalog/listing-rules":                  true,
	"GET picture-rules":                          true,
	"GET catalog/gtin/{code}":                    true,
	"GET category-requests":                      true,
	"POST category-requests":                     true,
	"POST uploads":                               true,
	"POST uploads/{assetId}/complete":            true,
	"GET imports/template":                       true,
	"GET imports":                                true,
	"POST imports":                               true,
	"GET imports/{importId}":                     true,
	"GET imports/{importId}/rows":                true,
	"GET imports/{importId}/report":              true,
	"POST imports/{importId}/start":              true,
	"GET ship-from-addresses":                    true,
	"GET image-tasks":                            true,
	"GET selling-status":                         true,
	"GET catalog-scope":                          true,
	"GET departments":                            true,
	"POST onboarding/uploads":                    true,
	"POST onboarding/uploads/{assetId}/complete": true,
}

// retailBuilderRoute maps a Seller Center route pattern ("POST /v1/seller/product-drafts") to its staff builder
// pattern ("POST /v1/staff/own/seller/product-drafts"); ok is false for routes the builder does not use.
func retailBuilderRoute(pattern string) (string, bool) {
	method, path, found := strings.Cut(pattern, " ")
	if !found || !strings.HasPrefix(path, sellerPrefix) {
		return "", false
	}
	rest := strings.TrimPrefix(path, sellerPrefix)
	if !retailBuilderRoutes[method+" "+rest] {
		return "", false
	}
	return method + " " + retailBuilderPrefix + rest, true
}

func (h *handlersImpl) registerRetailBuilder(route func(pattern string, fn http.HandlerFunc)) {
	if h.s.RetailBuilder == nil {
		return
	}
	rh := &handlersImpl{s: *h.s.RetailBuilder, o: h.o, log: h.log, rl: h.rl}
	mounted := map[string]bool{}
	rh.registerSeller(func(pattern string, fn http.HandlerFunc) {
		if staff, ok := retailBuilderRoute(pattern); ok {
			mounted[pattern] = true
			route(staff, fn)
		}
	})
	// A builder route whose service is missing from the RetailBuilder set is not mounted: the staff console then
	// reaches the generic /v1/staff/own/ handler and gets a 404. Say so at start-up.
	if missing := MissingRetailBuilderRoutes(mounted); len(missing) > 0 && h.log != nil {
		h.log.Warn("staff product builder routes not mounted (service missing from RetailBuilder)", "routes", missing)
	}
}

// MissingRetailBuilderRoutes lists the allowlisted builder routes ("METHOD rest") absent from mounted, keyed by the
// Seller Center pattern ("GET /v1/seller/imports").
func MissingRetailBuilderRoutes(mounted map[string]bool) []string {
	var out []string
	for r := range retailBuilderRoutes {
		method, rest, _ := strings.Cut(r, " ")
		if !mounted[method+" "+sellerPrefix+rest] {
			out = append(out, r)
		}
	}
	slices.Sort(out)
	return out
}
