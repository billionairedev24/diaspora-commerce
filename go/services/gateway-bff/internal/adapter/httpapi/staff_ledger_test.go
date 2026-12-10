package httpapi_test

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/xuri/excelize/v2"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/httpapi"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/httpclient"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/upstreams"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/app"
)

// TestStaffLedgerConformance: Finance > Ledger reads payments' ledger and nowhere else. Money in is grouped by where it came from and
// held-for-others stays apart from revenue; every seller is a store name (never a bare id), every order shows its number and opens
// its sheet, a Stripe reference links only to the Stripe dashboard, and a bad filter is refused before payments is asked.
func TestStaffLedgerConformance(t *testing.T) {
	var asked []string
	f := &fakePlatform{payoutSt: "REQUESTED"}
	f.override = func(w http.ResponseWriter, r *http.Request, _ map[string]any) bool {
		switch r.URL.Path {
		case "/v1/ledger/summary":
			asked = append(asked, r.URL.RawQuery)
			if r.URL.Query().Get("types") != "" {
				// Only the journals where a customer's money arrives: 5,175 reached us (5,000 after Stripe's 175 fee ... plus the fee itself),
				// and every dollar of it is a credit: own products 4,000, sales tax 175, shipping 1,000.
				writeJ(w, 200, []any{
					map[string]any{"code": "1000", "currency": "USD", "debitsMinor": 5000, "creditsMinor": 0, "balanceMinor": 5000},
					map[string]any{"code": "5000", "currency": "USD", "debitsMinor": 175, "creditsMinor": 0, "balanceMinor": 175},
					map[string]any{"code": "4400", "currency": "USD", "debitsMinor": 0, "creditsMinor": 4000, "balanceMinor": 4000},
					map[string]any{"code": "2100", "key": "TX", "currency": "USD", "debitsMinor": 0, "creditsMinor": 175, "balanceMinor": 175},
					map[string]any{"code": "4200", "currency": "USD", "debitsMinor": 0, "creditsMinor": 1000, "balanceMinor": 1000}})
				return true
			}
			writeJ(w, 200, []any{
				map[string]any{"code": "4000", "currency": "USD", "debitsMinor": 0, "creditsMinor": 1200, "balanceMinor": 1200},
				map[string]any{"code": "4400", "currency": "USD", "debitsMinor": 0, "creditsMinor": 5000, "balanceMinor": 5000},
				map[string]any{"code": "4700", "currency": "USD", "debitsMinor": 0, "creditsMinor": 900, "balanceMinor": 900},
				map[string]any{"code": "2000", "key": "org-1", "currency": "USD", "debitsMinor": 0, "creditsMinor": 7000, "balanceMinor": 7000},
				map[string]any{"code": "2000", "key": "org-2", "currency": "USD", "debitsMinor": 0, "creditsMinor": 3000, "balanceMinor": 3000},
				map[string]any{"code": "2650", "currency": "USD", "debitsMinor": 0, "creditsMinor": 2500, "balanceMinor": 2500},
				map[string]any{"code": "5000", "currency": "USD", "debitsMinor": 300, "creditsMinor": 0, "balanceMinor": 300}})
			return true
		case "/v1/ledger/capture-fees":
			// Stripe took 275 on the captures: 175 is booked as AfroTransact's own cost, 100 came out of a seller's and Retail's share.
			asked = append(asked, r.URL.RawQuery)
			writeJ(w, 200, map[string]any{"feeMinor": 275})
			return true
		case "/v1/ledger/lines":
			asked = append(asked, r.URL.RawQuery)
			writeJ(w, 200, map[string]any{"total": 2, "page": 0, "size": 25, "items": []any{
				map[string]any{"journalId": "j-1", "journalKey": "capture:1", "type": "CAPTURE", "occurredAt": time.Now().UTC().Format(time.RFC3339), "orderId": "ord-1",
					"stripeRef": "ch_1AbCdEfGh", "stripeUrl": "https://dashboard.stripe.com/test/payments/ch_1AbCdEfGh", "description": "Order paid",
					"accountCode": "2000", "accountKey": "org-1", "side": "C", "amountMinor": 7000, "currency": "USD", "orgId": "org-1"},
				map[string]any{"journalId": "j-2", "journalKey": "capture:2", "type": "CAPTURE", "occurredAt": time.Now().UTC().Format(time.RFC3339), "orderId": "",
					"stripeRef": "ch_Evil", "stripeUrl": "https://evil.example/steal", "description": "Strange link",
					"accountCode": "4000", "accountKey": "", "side": "C", "amountMinor": 100, "currency": "USD", "orgId": ""}}})
			return true
		}
		return false
	}
	raw := staffBFFWith(t, f, func(d app.StaffDeps, staff *httpapi.StaffServices) {
		srv := httptest.NewServer(f)
		t.Cleanup(srv.Close)
		d.Up.Payments = upstreams.NewStaffUpstream(httpclient.New(httpclient.Options{Name: "payments", BaseURL: srv.URL, Timeout: 3 * time.Second,
			Metrics: httpclient.NewMetrics(prometheus.NewRegistry()), Transport: http.DefaultTransport}))
		staff.Ledger = app.NewStaffLedgerService(d)
	})

	// Summary: money in by source, liabilities apart from revenue, costs apart again.
	rec := raw("admin", "GET", "/v1/staff/finance/ledger/summary?from=2026-12-01&to=2026-12-09", nil)
	if rec.Code != 200 {
		t.Fatalf("summary = %d: %s", rec.Code, rec.Body.String())
	}
	got := jsonOf(t, rec)
	bySource := map[string]float64{}
	for _, s := range got["bySource"].([]any) {
		m := s.(map[string]any)
		bySource[m["key"].(string)] = m["netMinor"].(float64)
	}
	if bySource["own"] != 5000 || bySource["sellers"] != 1200 || bySource["subscriptions"] != 900 {
		t.Fatalf("money in by source = %v", bySource)
	}
	if len(got["moneyIn"].([]any)) != 3 || len(got["costs"].([]any)) != 1 {
		t.Fatalf("sections = %v", got)
	}
	var held float64
	for _, h := range got["heldForOthers"].([]any) {
		held += h.(map[string]any)["netMinor"].(float64)
	}
	if held != 12500 { // sellers 7000 + 3000 added up under one account, gift cards 2500: owed onward, never revenue
		t.Fatalf("held for others = %v", held)
	}
	if len(asked) != 4 || !strings.Contains(asked[0], "from=2026-12-01") || !strings.Contains(asked[0], "to=2026-12-09") || !strings.Contains(asked[1], "types=CAPTURE") {
		t.Fatalf("payments asked %v", asked)
	}
	// What customers paid and where it went add up exactly: received 5,000 + Stripe fees 175 = own products + tax + shipping.
	col := got["collected"].(map[string]any)
	if col["grossMinor"].(float64) != 5275 || col["receivedMinor"].(float64) != 5000 || col["feesMinor"].(float64) != 275 ||
		col["allocatedMinor"].(float64) != 5275 || col["differenceMinor"].(float64) != 0 || len(col["allocation"].([]any)) != 4 {
		t.Fatalf("collected = %v", col)
	}

	// Lines: the store is named, the order opens its sheet, a Stripe link is only ever a Stripe dashboard address.
	rec = raw("admin", "GET", "/v1/staff/finance/ledger/lines?from=2026-12-01&to=2026-12-09&account=2000", nil)
	if rec.Code != 200 {
		t.Fatalf("lines = %d: %s", rec.Code, rec.Body.String())
	}
	lines := jsonOf(t, rec)["items"].([]any)
	first, second := lines[0].(map[string]any), lines[1].(map[string]any)
	if first["seller"] != "Kente Naturals" || !strings.Contains(first["account"].(string), "Kente Naturals") {
		t.Fatalf("the store should be named, not its id: %v", first)
	}
	if first["orderHref"] != "/orders?open=ord-1" || first["stripeUrl"] != "https://dashboard.stripe.com/test/payments/ch_1AbCdEfGh" || first["creditMinor"].(float64) != 7000 {
		t.Fatalf("first line = %v", first)
	}
	if second["stripeUrl"] != "" {
		t.Fatalf("a link that is not a Stripe address must never be passed on: %v", second["stripeUrl"])
	}
	if strings.Contains(rec.Body.String(), "org-1\"") && first["seller"] == "org-1" {
		t.Fatalf("a bare seller id leaked as the name")
	}

	// The report: the journal as rows, the statement and its charts computed by the ledger, in all three formats; refused without access.
	post := func(body map[string]any, want int) map[string]any {
		rec := raw("admin", "POST", "/v1/staff/exports", body)
		if rec.Code != want {
			t.Fatalf("export %v = %d: %s", body, rec.Code, rec.Body.String())
		}
		return jsonOf(t, rec)
	}
	csv := post(map[string]any{"resource": "ledger", "format": "csv", "from": "2026-12-01", "to": "2026-12-09"}, 201)
	text := string(download(t, raw, csv["id"].(string)))
	if !strings.Contains(text, "Date,What happened,Store,Order,Stripe id,Account,Code,Debit,Credit") || !strings.Contains(text, "ch_1AbCdEfGh") ||
		!strings.Contains(text, "Kente") && !strings.Contains(text, "Unknown seller") {
		t.Fatalf("csv = %s", text)
	}
	x := post(map[string]any{"resource": "ledger", "format": "xlsx", "from": "2026-12-01", "to": "2026-12-09"}, 201)
	xl := download(t, raw, x["id"].(string))
	if charts := chartParts(t, xl); charts < 3 {
		t.Fatalf("ledger charts = %d", charts)
	}
	wb, err := excelize.OpenReader(bytes.NewReader(xl))
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = wb.Close() }()
	if scope, _ := wb.GetCellValue("Summary", "A2"); !strings.Contains(scope, "add up exactly") {
		t.Fatalf("scope = %q", scope)
	}
	pdf := post(map[string]any{"resource": "ledger", "format": "pdf", "from": "2026-12-01", "to": "2026-12-09"}, 201)
	if !bytes.HasPrefix(download(t, raw, pdf["id"].(string)), []byte("%PDF-")) {
		t.Fatal("not a pdf")
	}
	if rec := raw("customer", "POST", "/v1/staff/exports", map[string]any{"resource": "ledger", "format": "csv"}); rec.Code != 403 {
		t.Errorf("customer report = %d", rec.Code)
	}
	post(map[string]any{"resource": "ledger", "format": "csv", "from": "2026-12-09", "to": "2026-12-01"}, 422)

	// Bad input is refused before payments is asked.
	before := len(asked)
	for _, bad := range []string{"/v1/staff/finance/ledger/lines?account=40a0", "/v1/staff/finance/ledger/lines?orgId=x%20y", "/v1/staff/finance/ledger/lines?orderId=" + strings.Repeat("a", 90),
		"/v1/staff/finance/ledger/summary?from=2026-13-40", "/v1/staff/finance/ledger/summary?from=2026-12-09&to=2026-12-01"} {
		if rec := raw("admin", "GET", bad, nil); rec.Code != 422 {
			t.Errorf("%s = %d, want 422", bad, rec.Code)
		}
	}
	if len(asked) != before {
		t.Fatalf("a refused request reached payments: %v", asked[before:])
	}

	// Who may: staff with payments:read; a shopper is refused as not staff and a guest is signed out.
	if rec := raw("customer", "GET", "/v1/staff/finance/ledger/summary", nil); rec.Code != 403 {
		t.Errorf("customer = %d", rec.Code)
	}
	if rec := raw("", "GET", "/v1/staff/finance/ledger/lines", nil); rec.Code != 401 {
		t.Errorf("guest = %d", rec.Code)
	}
}
