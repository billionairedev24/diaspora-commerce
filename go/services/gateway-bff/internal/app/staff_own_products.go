package app

import (
	"context"
	"net/http"
	"net/url"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// AfroTransact products (Inventory › AfroTransact products): AfroTransact sells its own stock without the Retail (1P)
// purchasing module. /v1/staff/own/** reads the catalog, keeps AfroTransact Retail's offers (price per variant,
// Fulfilled by AfroTransact) and receives stock straight onto the shelf (inventory goods receipt, no purchase order).
// Every route acts as the AfroTransact Retail organisation only: the seller is forced on offers and the owner on stock,
// and an offer is changed only after the BFF has read it and seen that it is AfroTransact's. AfroTransact Retail pays no
// commission (payments, retailOrgId). Inventory module levels apply: View to read, Edit to change.

const (
	areaOwn = "own"

	ownUpCatalog = "catalog"
	ownUpOffers  = "offers"
	ownUpInv     = "inventory"

	opPatch = http.MethodPatch
)

// ownRule is what the BFF enforces on an /own route before relaying it.
type ownRule int

const (
	ownNone        ownRule = iota
	ownSellerQuery         // list AfroTransact's offers only (sellerOrgId forced)
	ownOwnerQuery          // stock positions of AfroTransact's own stock only (ownerOrg forced)
	ownOfferCreate         // a new AfroTransact offer on a catalog variant (seller, fulfilment and terms forced)
	ownOfferOwned          // change one of AfroTransact's offers (read first; another seller's offer is a 404)
	ownReceipt             // goods receipt of AfroTransact-owned stock (owner forced, Idempotency-Key required)
)

func ownRoute(method, path, target, level, up string, rule ownRule, query ...string) opsRoute {
	rt := route(areaOwn, method, path, target, level, query...)
	rt.up, rt.own = up, rule
	return rt
}

// ownRoutes are the AfroTransact products routes (appended to the mirrored-route table).
var ownRoutes = []opsRoute{
	ownRoute(opGet, "/products", "/v1/products", lvView, ownUpCatalog, ownNone, withPage("q", "status", "orgId")...),
	ownRoute(opGet, "/products/atin/{atin}", "/v1/products/atin/{atin}", lvView, ownUpCatalog, ownNone),
	ownRoute(opGet, "/products/{id}", "/v1/products/{id}", lvView, ownUpCatalog, ownNone),
	ownRoute(opGet, "/offers", "/v1/offers", lvView, ownUpOffers, ownSellerQuery, withPage("atin", "status")...),
	ownRoute(opPost, "/offers", "/v1/offers", lvEdit, ownUpOffers, ownOfferCreate),
	ownRoute(opPatch, "/offers/{id}", "/v1/offers/{id}", lvEdit, ownUpOffers, ownOfferOwned),
	ownRoute(opPost, "/offers/{id}/pause", "/v1/offers/{id}/pause", lvEdit, ownUpOffers, ownOfferOwned),
	ownRoute(opPost, "/offers/{id}/resume", "/v1/offers/{id}/resume", lvEdit, ownUpOffers, ownOfferOwned),
	ownRoute(opPost, "/offers/{id}/withdraw", "/v1/offers/{id}/withdraw", lvEdit, ownUpOffers, ownOfferOwned),
	ownRoute(opGet, "/nodes", "/v1/nodes", lvView, ownUpInv, ownNone),
	ownRoute(opGet, "/stock", "/v1/positions", lvView, ownUpInv, ownOwnerQuery, withPage("sku", "nodeId", "lowStock")...),
	ownRoute(opPost, "/receipts", "/v1/receipts", lvEdit, ownUpInv, ownReceipt),
}

func init() { opsRoutes = append(opsRoutes, ownRoutes...) }

// ownUpstream picks the service an /own route goes to.
func ownUpstream(sc staffCtx, up string) port.StaffUpstream {
	switch up {
	case ownUpCatalog:
		return sc.up.Catalog
	case ownUpOffers:
		return sc.up.Offers
	default:
		return sc.up.Inventory
	}
}

// offerFields are the only fields a staff member sets on an AfroTransact offer; the rest is forced.
var offerCreateFields = []string{"atin", "priceMinor", "listPriceMinor", "currency"}
var offerPatchFields = []string{"priceMinor", "listPriceMinor", "version"}

func pick(body map[string]any, keys []string) map[string]any {
	out := map[string]any{}
	for _, k := range keys {
		if v, ok := body[k]; ok && v != nil {
			out[k] = v
		}
	}
	return out
}

func positiveNumber(v any) bool {
	f, ok := v.(float64)
	return ok && f > 0
}

// applyOwn enforces the route's rule on the call before it is relayed.
func (s *staffInventoryImpl) applyOwn(ctx context.Context, sc staffCtx, rt opsRoute, up port.StaffUpstream, call *port.StaffCall) error {
	if s.retail == "" {
		return domain.UpstreamUnavailable("offers")
	}
	switch rt.own {
	case ownSellerQuery:
		call.Query = withQueryValue(call.Query, "sellerOrgId", s.retail)
	case ownOwnerQuery:
		call.Query = withQueryValue(call.Query, "ownerOrg", s.retail)
	case ownOfferCreate:
		in, _ := call.Body.(map[string]any)
		body := pick(in, offerCreateFields)
		atin, _ := body["atin"].(string)
		errs := map[string]string{}
		if strings.TrimSpace(atin) == "" {
			errs["atin"] = "Choose the variant to sell"
		}
		if !positiveNumber(body["priceMinor"]) {
			errs["priceMinor"] = "Enter a price above zero"
		}
		if len(errs) > 0 {
			return domain.ValidationProblem(errs)
		}
		atin = strings.TrimSpace(atin)
		body["atin"] = atin
		if c, _ := body["currency"].(string); strings.TrimSpace(c) == "" {
			body["currency"] = "USD"
		}
		body["sellerOrgId"] = s.retail
		body["fulfilment"] = "AFROTRANSACT" // stock comes from inventory, never a typed-in quantity
		body["condition"] = "NEW"
		body["sellerSku"] = atin
		body["inventorySku"] = atin // receipts post lots under the ATIN
		body["quantity"] = 0
		body["shippingMinor"] = 0
		body["handlingDays"] = 1
		call.Body = body
	case ownOfferOwned:
		target := call.Path
		if strings.Count(target, "/") > 3 { // /v1/offers/{id}/<action>
			target = target[:strings.LastIndex(target, "/")]
		}
		var offer struct {
			SellerOrgID string `json:"sellerOrgId"`
		}
		if err := sc.get(ctx, up, target, nil, &offer); err != nil {
			return err
		}
		if offer.SellerOrgID != s.retail {
			return domain.NewProblem(http.StatusNotFound, domain.CodeNotFound, "Not found", "No such AfroTransact offer.")
		}
		if call.Method == opPatch {
			in, _ := call.Body.(map[string]any)
			call.Body = pick(in, offerPatchFields)
		}
	case ownReceipt:
		if strings.TrimSpace(call.IdempotencyKey) == "" {
			return domain.ValidationProblem(map[string]string{"idempotencyKey": "Send an Idempotency-Key so a retry never receives the stock twice"})
		}
		in, _ := call.Body.(map[string]any)
		delete(in, "ownerOrg")   // AfroTransact Retail's own stock: inventory owns it as the retail organisation
		delete(in, "inboundRef") // no purchase order or FBA plan behind it
		call.Body = in
	case ownNone: // relayed as sent
	}
	return nil
}

func withQueryValue(q url.Values, key, value string) url.Values {
	out := url.Values{}
	for k, v := range q {
		out[k] = v
	}
	out.Set(key, value)
	return out
}
