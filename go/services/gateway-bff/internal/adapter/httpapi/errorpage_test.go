package httpapi

import (
	"io"
	"log/slog"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
)

func TestRateLimitIsAPageForANavigationAndAProblemForAnAPICall(t *testing.T) {
	for _, tc := range []struct{ accept, wantType string }{
		{"text/html,application/xhtml+xml,*/*;q=0.8", "text/html; charset=utf-8"},
		{"application/json", "application/problem+json"},
	} {
		p := domain.NewProblem(429, domain.CodeRateLimited, "Too many requests", "Please wait a moment and try again.")
		p.RetryAfter = 42
		r := httptest.NewRequestWithContext(t.Context(), "GET", "/v1/auth/login", nil)
		r.Header.Set("Accept", tc.accept)
		w := httptest.NewRecorder()
		writeProblem(w, r, slog.New(slog.NewTextHandler(io.Discard, nil)), p)
		if w.Code != 429 || w.Header().Get("Content-Type") != tc.wantType || w.Header().Get("Retry-After") != "42" {
			t.Fatalf("%s: %d %v", tc.accept, w.Code, w.Header())
		}
		if tc.wantType != "application/problem+json" && !strings.Contains(w.Body.String(), "try again by itself in 42 seconds") {
			t.Fatalf("page = %s", w.Body)
		}
	}
}
