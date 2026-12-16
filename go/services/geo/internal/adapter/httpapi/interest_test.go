package httpapi_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/pkg/tenanttest"
	"github.com/billionairedev24/diaspora-commerce/go/services/geo/internal/adapter/httpapi"
	"github.com/billionairedev24/diaspora-commerce/go/services/geo/internal/domain"
)

type interestBook struct{ saved []domain.Interest }

func (b *interestBook) Save(_ context.Context, i domain.Interest) error {
	b.saved = append(b.saved, i)
	return nil
}

func (b *interestBook) List(context.Context, int, int) ([]domain.Interest, error) {
	return b.saved, nil
}

// TestInterestIsWriteOnlyForThePublicAndStaffReadOnly: anyone can leave an email for a place that is not open yet (always the same
// 202, nothing comes back), but the list of emails is staff data.
func TestInterestIsWriteOnlyForThePublicAndStaffReadOnly(t *testing.T) {
	w := tenanttest.NewWorld(tenanttest.StaffPerms(httpapi.InterestRead))
	book := &interestBook{}
	mux := http.NewServeMux()
	httpapi.NewInterest(book).Register(mux, w.Auth(true), w.Auth(false))

	body := `{"email":"  ada@example.com ","name":"Ada","country":"us","region":"tx","city":"Georgetown","postalCode":"78626","source":"checkout"}`
	for _, p := range []tenanttest.Principal{w.Anonymous, w.CustomerA, w.SellerA} {
		res := tenanttest.Do(mux, p, tenanttest.Send(http.MethodPost, "/v1/interest", body))
		tenanttest.All(tenanttest.Status(http.StatusAccepted), tenanttest.Leaks("ada@example.com"))(t, res)
	}
	if len(book.saved) != 3 || book.saved[0].Email != "ada@example.com" || book.saved[0].Region != "TX" || book.saved[0].Country != "US" {
		t.Fatalf("saved = %+v", book.saved)
	}

	for _, bad := range []string{`{"email":"not-an-email","region":"TX"}`, `{"email":"a@b.co"}`, `{"email":"a@b.co","region":"TEXAS!!"}`, `nope`} {
		res := tenanttest.Do(mux, w.Anonymous, tenanttest.Send(http.MethodPost, "/v1/interest", bad))
		if res.Status < 400 || res.Status >= 500 {
			t.Fatalf("%q should be refused, got %d", bad, res.Status)
		}
	}
	before := len(book.saved)

	tenanttest.Run(t, mux, []tenanttest.Case{
		{Name: "anonymous cannot read the list", As: w.Anonymous, Req: tenanttest.Get("/v1/interest"), Expect: tenanttest.Status(http.StatusUnauthorized)},
		{Name: "a seller cannot read the list", As: w.SellerA, Req: tenanttest.Get("/v1/interest"), Expect: tenanttest.Status(http.StatusForbidden)},
		{Name: "a customer cannot read the list", As: w.CustomerA, Req: tenanttest.Get("/v1/interest"), Expect: tenanttest.Status(http.StatusForbidden)},
		{Name: "staff read it", As: w.Staff, Req: tenanttest.Get("/v1/interest"), Expect: tenanttest.Contains("ada@example.com")},
	})
	if len(book.saved) != before {
		t.Fatal("reading changed the list")
	}
}

// The public form is rate limited per address.
func TestInterestIsRateLimited(t *testing.T) {
	w := tenanttest.NewWorld(tenanttest.StaffPerms(httpapi.InterestRead))
	mux := http.NewServeMux()
	httpapi.NewInterest(&interestBook{}).Register(mux, w.Auth(true), w.Auth(false))
	var last int
	for i := 0; i < 12; i++ {
		req := httptest.NewRequestWithContext(context.Background(), http.MethodPost, "/v1/interest", strings.NewReader(`{"email":"a@b.co","region":"TX"}`))
		req.RemoteAddr = "203.0.113.9:1234"
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		last = rec.Code
	}
	if last != http.StatusTooManyRequests {
		t.Fatalf("12th request = %d, want 429", last)
	}
}
