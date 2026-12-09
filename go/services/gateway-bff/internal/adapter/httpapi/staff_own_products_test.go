package httpapi_test

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/prometheus/client_golang/prometheus"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/exportfiles"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/httpapi"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/httpclient"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/upstreams"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/app"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// fakeOwn serves identity, catalog, offers and inventory for the AfroTransact products routes.
type fakeOwn struct {
	mu      sync.Mutex
	calls   []string
	bodies  map[string]map[string]any
	headers map[string]http.Header
}

func (f *fakeOwn) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	p := r.URL.Path
	token := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	var body map[string]any
	_ = json.NewDecoder(r.Body).Decode(&body)
	f.mu.Lock()
	call := r.Method + " " + p
	if r.URL.RawQuery != "" {
		call += "?" + r.URL.RawQuery
	}
	f.calls = append(f.calls, call)
	f.bodies[r.Method+" "+p] = body
	f.headers[r.Method+" "+p] = r.Header.Clone()
	f.mu.Unlock()
	offer := func(id, seller string) map[string]any {
		return map[string]any{"id": id, "atin": "AT00000042", "productId": "11111111-0000-4000-8000-000000000001", "sellerOrgId": seller,
			"fulfilment": "AFROTRANSACT", "status": "ACTIVE", "priceMinor": 1199, "currency": "USD", "availableQty": 12, "version": 4}
	}
	switch {
	case p == "/v1/me":
		roles, ok := hubStaff[token]
		if !ok {
			writeJ(w, 200, map[string]any{"id": "cus-1", "principalType": "CUSTOMER", "roles": []string{"account.customer"}})
			return
		}
		writeJ(w, 200, map[string]any{"id": "stf-" + token, "firstName": "Test", "lastName": token, "email": token + "@afrotransact.test",
			"principalType": "STAFF", "roles": roles, "permissions": []string{"inventory:read", "inventory:receive", "offers:write", "catalog:read"}})
	case p == "/v1/admin/module-access":
		problemJ(w, 403, "identity.forbidden")
	case p == "/v1/products" && r.Method == http.MethodGet:
		writeJ(w, 200, map[string]any{"items": []any{map[string]any{"id": "11111111-0000-4000-8000-000000000001", "title": "Egusi Seeds"}}, "total": 1, "page": 0, "size": 25})
	case strings.HasPrefix(p, "/v1/products/"):
		writeJ(w, 200, map[string]any{"id": "11111111-0000-4000-8000-000000000001", "title": "Egusi Seeds",
			"variants": []any{map[string]any{"atin": "AT00000042", "options": map[string]any{"size": "1 lb"}}}})
	case p == "/v1/offers" && r.Method == http.MethodGet:
		writeJ(w, 200, map[string]any{"items": []any{offer("of-own", "org-retail")}, "total": 1, "page": 0, "size": 25})
	case p == "/v1/offers" && r.Method == http.MethodPost:
		writeJ(w, 201, offer("of-new", "org-retail"))
	case p == "/v1/offers/of-own", p == "/v1/offers/of-own/withdraw":
		writeJ(w, 200, offer("of-own", "org-retail"))
	case p == "/v1/offers/of-seller":
		writeJ(w, 200, offer("of-seller", "org_mama_put_pantry"))
	case p == "/v1/positions":
		writeJ(w, 200, map[string]any{"items": []any{map[string]any{"sku": "AT00000042", "nodeId": "HOU-FC", "onHand": 12, "available": 12}}, "total": 1, "page": 0, "size": 25})
	case p == "/v1/nodes":
		writeJ(w, 200, map[string]any{"items": []any{map[string]any{"id": "HOU-FC", "name": "Houston FC"}}})
	case p == "/v1/receipts" && r.Method == http.MethodPost:
		writeJ(w, 201, map[string]any{"receiptRef": body["receiptRef"], "lots": []any{}, "replayed": false})
	default:
		problemJ(w, 404, "test.not-found")
	}
}

func (f *fakeOwn) seen(prefix string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, c := range f.calls {
		if strings.HasPrefix(c, prefix) {
			return true
		}
	}
	return false
}

func ownBFF(t *testing.T) (*fakeOwn, func(token, method, path string, body any, headers ...string) *httptest.ResponseRecorder) {
	t.Helper()
	f := &fakeOwn{bodies: map[string]map[string]any{}, headers: map[string]http.Header{}}
	srv := httptest.NewServer(f)
	t.Cleanup(srv.Close)
	metrics := httpclient.NewMetrics(prometheus.NewRegistry())
	up := func(name string) port.StaffUpstream {
		return upstreams.NewStaffUpstream(httpclient.New(httpclient.Options{Name: name, BaseURL: srv.URL, Timeout: 3 * time.Second, Metrics: metrics, Transport: http.DefaultTransport}))
	}
	files, err := exportfiles.NewLocal(exportfiles.Options{Dir: t.TempDir(), SigningKey: "test-key", BasePath: "/api/bff"})
	if err != nil {
		t.Fatal(err)
	}
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	d := app.StaffDeps{Up: port.StaffUpstreams{Identity: up("identity"), Catalog: up("catalog"), Inventory: up("inventory"), Offers: up("offers")},
		Matrix: upstreams.NewOrgAccess(httpclient.New(httpclient.Options{Name: "identity", BaseURL: srv.URL, Metrics: metrics, Transport: http.DefaultTransport})),
		Jobs:   exportfiles.NewMemoryJobs(), Blobs: files, Renderer: exportfiles.NewRenderer(), Log: log, Background: func(fn func()) { fn() }, RetailOrgID: "org-retail"}
	staff := httpapi.StaffServices{Shell: app.NewStaffShellService(d), Records: app.NewStaffRecordsService(d), Dashboard: app.NewStaffDashboardService(d),
		Exports: app.NewStaffExportsService(d), Support: app.NewStaffSupportService(d), Inventory: app.NewStaffInventoryService(d)}
	mux := http.NewServeMux()
	httpapi.New(httpapi.Services{Sessions: staffSessions{}, Staff: staff}, nil, httpapi.SecurityOptions{AllowedOrigins: []string{"http://localhost:3002"}}, log).Register(mux)
	return f, func(token, method, path string, body any, headers ...string) *httptest.ResponseRecorder {
		return serveStaff(mux, token, method, path, body, headers...)
	}
}

// TestStaffOwnProducts: AfroTransact sells its own stock without Retail (1P). Every /own route acts as AfroTransact
// Retail only: the seller is forced on offers, the owner on stock, another seller's offer cannot be changed, a
// receipt needs an Idempotency-Key, and the Inventory module levels apply.
func TestStaffOwnProducts(t *testing.T) {
	f, do := ownBFF(t)
	want := func(rec *httptest.ResponseRecorder, code int) {
		t.Helper()
		if rec.Code != code {
			t.Fatalf("status %d, want %d: %s", rec.Code, code, rec.Body.String())
		}
	}

	// Catalog reads (product search, one product with its variants).
	want(do("inv", "GET", "/v1/staff/own/products?q=egusi&evil=1", nil), 200)
	if !f.seen("GET /v1/products?q=egusi") {
		t.Fatalf("catalog search not relayed with its allow-listed query: %v", f.calls)
	}
	want(do("inv", "GET", "/v1/staff/own/products/11111111-0000-4000-8000-000000000001", nil), 200)

	// AfroTransact's offers only, whatever the caller asks for.
	want(do("inv", "GET", "/v1/staff/own/offers?sellerOrgId=org_mama_put_pantry", nil), 200)
	if !f.seen("GET /v1/offers?sellerOrgId=org-retail") || f.seen("GET /v1/offers?sellerOrgId=org_mama") {
		t.Fatalf("offer list not forced to AfroTransact Retail: %v", f.calls)
	}

	// A new offer: only atin, price and list price are taken; seller, fulfilment and terms are forced.
	want(do("inv", "POST", "/v1/staff/own/offers", map[string]any{"atin": " AT00000042 ", "priceMinor": 1299, "sellerOrgId": "org_mama_put_pantry",
		"fulfilment": "SELLER", "quantity": 999}), 201)
	sent := f.bodies["POST /v1/offers"]
	for k, v := range map[string]any{"atin": "AT00000042", "sellerOrgId": "org-retail", "fulfilment": "AFROTRANSACT", "inventorySku": "AT00000042",
		"quantity": float64(0), "currency": "USD", "condition": "NEW"} {
		if sent[k] != v {
			t.Errorf("offer %s = %v, want %v (body %v)", k, sent[k], v, sent)
		}
	}
	want(do("inv", "POST", "/v1/staff/own/offers", map[string]any{"atin": "AT00000042", "priceMinor": 0}), 422)

	// Repricing AfroTransact's own offer: read first, then only price fields relayed.
	want(do("inv", "PATCH", "/v1/staff/own/offers/of-own", map[string]any{"priceMinor": 1099, "version": 4, "sellerOrgId": "x", "status": "SUSPENDED"}), 200)
	if got := f.bodies["PATCH /v1/offers/of-own"]; got["priceMinor"] != float64(1099) || got["sellerOrgId"] != nil || got["status"] != nil {
		t.Fatalf("patch not limited to price fields: %v", got)
	}
	want(do("inv", "POST", "/v1/staff/own/offers/of-own/withdraw", nil), 200)
	// Another seller's offer: 404, and nothing is changed.
	want(do("inv", "PATCH", "/v1/staff/own/offers/of-seller", map[string]any{"priceMinor": 1}), 404)
	want(do("inv", "POST", "/v1/staff/own/offers/of-seller/withdraw", nil), 404)
	if f.seen("PATCH /v1/offers/of-seller") || f.seen("POST /v1/offers/of-seller/withdraw") {
		t.Fatalf("another seller's offer was changed: %v", f.calls)
	}

	// Stock: AfroTransact-owned positions only; a receipt needs an Idempotency-Key, and the owner is never relayed.
	want(do("inv", "GET", "/v1/staff/own/stock?ownerOrg=org_mama_put_pantry&sku=AT00000042", nil), 200)
	if !f.seen("GET /v1/positions?ownerOrg=org-retail&sku=AT00000042") {
		t.Fatalf("stock not forced to AfroTransact's own: %v", f.calls)
	}
	receipt := map[string]any{"receiptRef": "OWN-AT00000042-1", "nodeId": "HOU-FC", "ownerOrg": "org_mama_put_pantry", "inboundRef": "FBA-1",
		"lines": []any{map[string]any{"sku": "AT00000042", "lotNo": "L1", "qtyGood": 24, "qtyDamaged": 0, "unitLandedCostMinor": 0, "currency": "USD"}}}
	want(do("inv", "POST", "/v1/staff/own/receipts", receipt), 422)
	want(do("inv", "POST", "/v1/staff/own/receipts", receipt, "Idempotency-Key", "own-rcv-0001"), 201)
	if got := f.bodies["POST /v1/receipts"]; got["ownerOrg"] != nil || got["inboundRef"] != nil {
		t.Fatalf("receipt relayed an owner or inbound reference: %v", got)
	}
	if got := f.headers["POST /v1/receipts"].Get("Idempotency-Key"); got != "own-rcv-0001" {
		t.Fatalf("Idempotency-Key not relayed: %q", got)
	}

	// Module levels: finance has no Inventory Edit (and a customer no staff access at all).
	want(do("finance", "POST", "/v1/staff/own/offers", map[string]any{"atin": "AT00000042", "priceMinor": 1299}), 403)
	want(do("cus", "GET", "/v1/staff/own/offers", nil), 403)
	// Anything not in the table is a 404.
	want(do("inv", "GET", "/v1/staff/own/payouts", nil), 404)
}

func serveStaff(mux *http.ServeMux, token, method, path string, body any, headers ...string) *httptest.ResponseRecorder {
	var rd io.Reader
	if body != nil {
		raw, _ := json.Marshal(body)
		rd = strings.NewReader(string(raw))
	}
	req := httptest.NewRequestWithContext(context.Background(), method, "http://bff.internal"+path, rd)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	req.Header.Set("Authorization", "Bearer "+token)
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	return rec
}
