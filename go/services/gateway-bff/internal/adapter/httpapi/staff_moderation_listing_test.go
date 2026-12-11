package httpapi_test

import (
	"net/http"
	"strings"
	"testing"
)

// A moderation item for a new listing opens with what a reviewer needs: the seller's photos, the listing and why it is waiting, in plain words.
func TestStaffModerationItemShowsTheListing(t *testing.T) {
	f := &fakePlatform{payoutSt: "REQUESTED"}
	f.override = func(w http.ResponseWriter, r *http.Request, _ map[string]any) bool {
		switch r.URL.Path {
		case "/v1/moderation/items/mod-1":
			writeJ(w, 200, map[string]any{"id": "mod-1", "productId": "p-1", "atin": "ATGK014QC5", "title": "Shea butter", "type": "NEW_LISTING", "status": "PENDING",
				"sellerOrgId": "org-1", "productTypeCode": "beauty", "version": 1})
			return true
		case "/v1/products/p-1":
			writeJ(w, 200, map[string]any{"id": "p-1", "title": "Shea butter", "productTypeCode": "beauty", "moderationNote": "We are checking the tax details for this item.",
				"images":   []any{map[string]any{"url": "https://media.example.com/a.jpg"}, map[string]any{"url": "javascript:alert(1)"}},
				"variants": []any{map[string]any{"atin": "ATGK014QC5", "priceMinor": 1999}, map[string]any{"atin": "ATGK014QC6", "priceMinor": 2999}}})
			return true
		}
		return false
	}
	raw := staffBFF(t, f)
	rec := raw("admin", "GET", "/v1/staff/resources/moderation/mod-1", nil)
	if rec.Code != 200 {
		t.Fatalf("sheet = %d: %s", rec.Code, rec.Body.String())
	}
	body := rec.Body.String()
	for _, want := range []string{"https://media.example.com/a.jpg", "Why it is here", "tax details are still being checked", "$19.99 to $29.99", "Shea butter"} {
		if !strings.Contains(body, want) {
			t.Errorf("the sheet lacks %q: %s", want, body)
		}
	}
	if strings.Contains(body, "javascript:") {
		t.Errorf("only web addresses are shown as photos: %s", body)
	}
}
