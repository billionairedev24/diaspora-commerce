package httpclient

import (
	"context"
	"net/http"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
)

func TestDisabledAnswersListedReadsEmptyAndRefusesTheRest(t *testing.T) {
	d := NewDisabled("delivery-runs", map[string]string{"/v1/public/preorders/open": `{"windows":[]}`})
	res, err := d.Do(context.Background(), Request{Path: "/v1/public/preorders/open"})
	if err != nil || res.Status != http.StatusOK || string(res.Body) != `{"windows":[]}` {
		t.Fatalf("listed read: res=%+v err=%v", res, err)
	}
	for _, req := range []Request{{Path: "/v1/public/other"}, {Method: http.MethodPost, Path: "/v1/public/preorders/open"}} {
		_, err := d.Do(context.Background(), req)
		p, ok := domain.AsProblem(err)
		if !ok || p.Status != http.StatusNotFound || p.Code != CodeModuleDisabled {
			t.Fatalf("%s %s: want 404 %s, got %v", req.Method, req.Path, CodeModuleDisabled, err)
		}
	}
	if _, err := d.Stream(context.Background(), Request{Path: "/x"}, "text/csv", 0); err == nil {
		t.Fatal("stream must be refused")
	}
	if d.BreakerState() != StateClosed {
		t.Fatal("a switched-off module never opens its breaker")
	}
}
